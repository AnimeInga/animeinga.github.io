import {AdventureApiError, type AdventureApi, type ProfileInput} from './aventureiro-api.ts';
import type {AdventureNotice} from './aventureiro-controller.ts';
import {canUseAdultArea, type EventFeature, type EventFeatures} from './evento-features.ts';

export interface ProfileState {
  profileStatus: 'idle' | 'loading' | 'ready' | 'error';
  raffleStatus: 'idle' | 'loading' | 'ready' | 'error';
  profile: any | null;
  raffle: any | null;
  contactConsent: boolean;
  pendingAction: 'profile' | 'consent' | null;
  notice: AdventureNotice | null;
}

interface ProfileContext {
  ageGroup: 'ADULT' | 'MINOR' | null;
  contactConsent: boolean;
  features: EventFeatures;
}

interface ProfileControllerConfig {
  api: AdventureApi;
  getToken: () => string | null;
  getContext: () => ProfileContext;
  onStateChange: (state: ProfileState) => void;
  onForbidden: (feature: EventFeature) => void | Promise<void>;
  onUnauthorized: () => void;
  onConsent: (consent: boolean) => void;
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

export function createProfileController({api, getToken, getContext, onStateChange, onForbidden, onUnauthorized, onConsent}: ProfileControllerConfig) {
  let state: ProfileState = {
    profileStatus: 'idle',
    raffleStatus: 'idle',
    profile: null,
    raffle: null,
    contactConsent: getContext().contactConsent,
    pendingAction: null,
    notice: null,
  };
  let generation = 0;

  function update(patch: Partial<ProfileState>) {
    state = {...state, ...patch};
    onStateChange(state);
  }

  function allowed(feature: 'ADULT_PROFILE' | 'LEADS' | 'RAFFLE'): boolean {
    const context = getContext();
    if (feature !== 'RAFFLE' && !canUseAdultArea(context, context.features)) return false;
    return context.features[feature];
  }

  async function handleError(error: unknown, feature: EventFeature, area: 'profile' | 'raffle' | null) {
    if (error instanceof AdventureApiError && error.status === 401) onUnauthorized();
    if (error instanceof AdventureApiError && error.status === 403) await onForbidden(feature);
    update({...(area ? {[`${area}Status`]: 'error'} : {}), notice: noticeFor(error)});
  }

  async function loadProfile() {
    const token = getToken();
    if (!token || !allowed('ADULT_PROFILE')) return;
    const currentGeneration = generation;
    update({profileStatus: 'loading', contactConsent: getContext().contactConsent, notice: null});
    try {
      const profile = await api.getProfile(token);
      if (currentGeneration !== generation) return;
      update({profileStatus: 'ready', profile, notice: null});
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, 'ADULT_PROFILE', 'profile');
    }
  }

  function validateProfile(input: ProfileInput): boolean {
    if (input.bio && input.bio.length > 500) return false;
    if (input.favoriteThemes && input.favoriteThemes.length > 200) return false;
    if (input.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.contactEmail)) return false;
    return true;
  }

  async function updateProfile(input: ProfileInput) {
    if (state.pendingAction || !getToken() || !allowed('ADULT_PROFILE')) return;
    if (!validateProfile(input)) {
      update({notice: {type: 'error', code: 'invalid_input', message: 'Revise os campos, seus limites e o formato do e-mail.'}});
      return;
    }
    const currentGeneration = generation;
    update({pendingAction: 'profile', notice: null});
    try {
      await api.updateProfile(getToken()!, input);
      if (currentGeneration !== generation) return;
      update({
        profile: {...(state.profile ?? {}), ...input, profileCompleted: true},
        notice: {type: 'success', code: 'profile_success', message: 'Perfil atualizado com sucesso.'},
      });
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, 'ADULT_PROFILE', null);
    } finally {
      if (currentGeneration === generation) update({pendingAction: null});
    }
  }

  async function updateConsent(consent: boolean) {
    if (state.pendingAction || !getToken() || !allowed('LEADS')) return;
    const currentGeneration = generation;
    update({pendingAction: 'consent', notice: null});
    try {
      const result = await api.updateConsent(getToken()!, consent);
      if (currentGeneration !== generation) return;
      const updated = result.consent === true;
      update({
        contactConsent: updated,
        notice: {type: 'success', code: 'consent_success', message: 'Preferência de contato atualizada.'},
      });
      onConsent(updated);
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, 'LEADS', null);
    } finally {
      if (currentGeneration === generation) update({pendingAction: null});
    }
  }

  async function loadParticipantRaffle() {
    const token = getToken();
    if (!token || !allowed('RAFFLE')) return;
    const currentGeneration = generation;
    update({raffleStatus: 'loading', notice: null});
    try {
      const raffle = await api.getParticipantRaffle(token);
      if (currentGeneration !== generation) return;
      update({raffleStatus: 'ready', raffle, notice: null});
    } catch (error) {
      if (currentGeneration === generation) await handleError(error, 'RAFFLE', 'raffle');
    }
  }

  function reset() {
    generation += 1;
    update({
      profileStatus: 'idle',
      raffleStatus: 'idle',
      profile: null,
      raffle: null,
      contactConsent: false,
      pendingAction: null,
      notice: null,
    });
  }

  return {loadProfile, updateProfile, updateConsent, loadParticipantRaffle, reset, getState: () => state};
}
