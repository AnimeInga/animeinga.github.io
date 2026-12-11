import {AdventureApiError, type AdventureApi, type NpsInput, type ReviewInput} from './aventureiro-api.ts';
import type {AdventureNotice} from './aventureiro-controller.ts';
import type {EventFeature} from './evento-features.ts';

interface ContentControllerConfig {
  api: AdventureApi;
  getToken: () => string | null;
  onStateChange: (state: ContentState) => void;
  onForbidden: (feature: EventFeature) => void | Promise<void>;
  onUnauthorized: () => void;
  onProgress: () => void;
}

export interface ContentState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  data: {talks: any[]; nps: any | null; features: {talks: boolean; reviews: boolean; nps: boolean}};
  pendingAction: 'review' | 'nps' | null;
  notice: AdventureNotice | null;
}

function noticeFor(error: unknown): AdventureNotice {
  if (error instanceof AdventureApiError) {
    if (error.status === 429) {
      const minutes = error.retryAfter ? Math.ceil(error.retryAfter / 60) : 1;
      return {type: 'error', code: error.code, message: `Muitas requisições. Aguarde cerca de ${minutes} minuto(s) antes de tentar novamente.`};
    }
    return {type: 'error', code: error.code, message: error.message};
  }
  return {type: 'error', code: 'unknown_error', message: 'Não foi possível concluir a ação. Tente novamente.'};
}

export function createContentController({api, getToken, onStateChange, onForbidden, onUnauthorized, onProgress}: ContentControllerConfig) {
  let state: ContentState = {
    status: 'idle',
    data: {talks: [], nps: null, features: {talks: false, reviews: false, nps: false}},
    pendingAction: null,
    notice: null,
  };
  let generation = 0;

  function update(patch: Partial<ContentState>) {
    state = {...state, ...patch};
    onStateChange(state);
  }

  async function handleError(error: unknown, feature: EventFeature, write: boolean) {
    if (error instanceof AdventureApiError && error.status === 401) onUnauthorized();
    if (error instanceof AdventureApiError && error.status === 403) await onForbidden(feature);
    update({...(write ? {} : {status: 'error' as const}), notice: noticeFor(error)});
  }

  async function loadContent() {
    const token = getToken();
    if (!token) return;
    const currentGeneration = generation;
    update({status: 'loading', notice: null});
    try {
      const data = await api.getContent(token);
      if (currentGeneration !== generation) return;
      update({status: 'ready', data, notice: null});
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, 'TALKS', false);
    }
  }

  function validateReview(input: ReviewInput): AdventureNotice | null {
    if (![input.contentRating, input.didacticsRating].every((rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5)) {
      return {type: 'error', code: 'invalid_input', message: 'As notas de conteúdo e didática devem estar entre 1 e 5.'};
    }
    const comment = input.comment?.trim();
    if (comment && comment.split(/\s+/).length < 4) {
      return {type: 'error', code: 'invalid_input', message: 'O comentário deve ter pelo menos quatro palavras ou ficar vazio.'};
    }
    return null;
  }

  async function submitReview(talkId: number, input: ReviewInput) {
    if (state.pendingAction) return;
    const invalid = validateReview(input);
    if (invalid) {
      update({notice: invalid});
      return;
    }
    const token = getToken();
    if (!token) return;
    const currentGeneration = generation;
    update({pendingAction: 'review', notice: null});
    try {
      const result = await api.submitReview(token, talkId, input);
      if (currentGeneration !== generation) return;
      update({
        data: {
          ...state.data,
          talks: state.data.talks.map((talk) => talk.id === talkId ? {...talk, myReview: {...input, comment: input.comment ?? null}} : talk),
        },
        notice: {type: 'success', code: 'review_success', message: `Avaliação registrada. Você recebeu ${result.earnedXp} XP.`},
      });
      onProgress();
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, 'TALK_REVIEWS', true);
    } finally {
      if (currentGeneration === generation) update({pendingAction: null});
    }
  }

  async function submitNps(input: NpsInput) {
    if (state.pendingAction) return;
    if (!Number.isInteger(input.score) || input.score < 0 || input.score > 10) {
      update({notice: {type: 'error', code: 'invalid_input', message: 'Escolha uma nota inteira de 0 a 10.'}});
      return;
    }
    const token = getToken();
    if (!token) return;
    const currentGeneration = generation;
    update({pendingAction: 'nps', notice: null});
    try {
      const result = await api.submitNps(token, input);
      if (currentGeneration !== generation) return;
      update({
        data: {...state.data, nps: {score: input.score, comment: input.comment ?? null}},
        notice: {type: 'success', code: 'nps_success', message: `Resposta registrada. Você recebeu ${result.earnedXp} XP.`},
      });
      onProgress();
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, 'NPS', true);
    } finally {
      if (currentGeneration === generation) update({pendingAction: null});
    }
  }

  function reset() {
    generation += 1;
    update({
      status: 'idle',
      data: {talks: [], nps: null, features: {talks: false, reviews: false, nps: false}},
      pendingAction: null,
      notice: null,
    });
  }

  return {loadContent, submitReview, submitNps, reset, getState: () => state};
}
