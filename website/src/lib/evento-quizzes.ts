import {AdventureApiError, type AdventureApi} from './aventureiro-api.ts';
import type {AdventureNotice} from './aventureiro-controller.ts';
import type {EventFeature} from './evento-features.ts';

export interface QuizState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  data: any[];
  pendingQuestionId: number | null;
  notice: AdventureNotice | null;
}

interface QuizControllerConfig {
  api: AdventureApi;
  getToken: () => string | null;
  onStateChange: (state: QuizState) => void;
  onForbidden: (feature: EventFeature) => void | Promise<void>;
  onUnauthorized: () => void;
  onProgress: () => void;
}

function noticeFor(error: unknown): AdventureNotice {
  if (error instanceof AdventureApiError) {
    if (error.status === 429) {
      const minutes = error.retryAfter ? Math.ceil(error.retryAfter / 60) : 1;
      return {type: 'error', code: error.code, message: `Muitas requisições. Aguarde cerca de ${minutes} minuto(s) antes de tentar novamente.`};
    }
    return {type: 'error', code: error.code, message: error.message};
  }
  return {type: 'error', code: 'unknown_error', message: 'Não foi possível responder agora. Tente novamente.'};
}

export function createQuizController({api, getToken, onStateChange, onForbidden, onUnauthorized, onProgress}: QuizControllerConfig) {
  let state: QuizState = {status: 'idle', data: [], pendingQuestionId: null, notice: null};
  let generation = 0;

  function update(patch: Partial<QuizState>) {
    state = {...state, ...patch};
    onStateChange(state);
  }

  async function handleError(error: unknown, write: boolean) {
    if (error instanceof AdventureApiError && error.status === 401) onUnauthorized();
    if (error instanceof AdventureApiError && error.status === 403) await onForbidden('QUIZZES');
    update({...(write ? {} : {status: 'error' as const}), notice: noticeFor(error)});
  }

  async function loadQuizzes() {
    const token = getToken();
    if (!token) return;
    const currentGeneration = generation;
    update({status: 'loading', notice: null});
    try {
      const data = await api.getQuizzes(token);
      if (currentGeneration !== generation) return;
      update({status: 'ready', data, notice: null});
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, false);
    }
  }

  async function answer(questionId: number, selectedOptionId: string) {
    if (state.pendingQuestionId !== null) return;
    let quizForQuestion: any = null;
    let question: any = null;
    for (const quiz of state.data) {
      const found = quiz.questions.find((item: any) => item.id === questionId);
      if (found) {
        quizForQuestion = quiz;
        question = found;
        break;
      }
    }
    if (!question || question.selectedOptionId) {
      update({notice: {type: 'error', code: 'already_answered', message: 'Esta pergunta já foi respondida.'}});
      return;
    }
    if (!quizForQuestion?.unlocked) {
      update({notice: {type: 'error', code: 'quiz_locked', message: 'Visite o estande correspondente para desbloquear este quiz.'}});
      return;
    }
    if (!selectedOptionId) {
      update({notice: {type: 'error', code: 'invalid_input', message: 'Selecione uma alternativa.'}});
      return;
    }
    const token = getToken();
    if (!token) return;
    const currentGeneration = generation;
    update({pendingQuestionId: questionId, notice: null});
    try {
      const result = await api.answerQuiz(token, {questionId, selectedOptionId});
      if (currentGeneration !== generation) return;
      update({
        data: state.data.map((quiz) => ({
          ...quiz,
          questions: quiz.questions.map((item: any) => item.id === questionId
            ? {...item, selectedOptionId, correct: result.correct}
            : item),
        })),
        notice: {
          type: 'success',
          code: 'answer_success',
          message: `Resposta ${result.correct ? 'correta' : 'incorreta'}. Você recebeu ${result.earnedXp} XP.`,
        },
      });
      onProgress();
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, true);
    } finally {
      if (currentGeneration === generation) update({pendingQuestionId: null});
    }
  }

  function reset() {
    generation += 1;
    update({status: 'idle', data: [], pendingQuestionId: null, notice: null});
  }

  return {loadQuizzes, answer, reset, getState: () => state};
}
