import type {AdventureApi} from './aventureiro-api.ts';
import type {AdventureNotice} from './aventureiro-controller.ts';
import {canUseAdultArea, featuresFromConfig, type EventFeature, type EventFeatures} from './evento-features.ts';
import {loadAccessToken, type SessionStorageLike} from './aventureiro-session.ts';
import {normalizeParticipantPrefix} from './aventureiro-model.ts';

export type EventArea = 'live' | 'stands' | 'ranking' | 'raffle' | 'login' | 'passport' | 'quests' | 'content' | 'quizzes' | 'profile';

export interface EventState {
  configStatus: 'idle' | 'loading' | 'ready' | 'error';
  features: EventFeatures;
  participantPrefix: string;
  activeArea: EventArea | null;
  areas: EventArea[];
  authenticated: boolean;
  ageGroup: 'ADULT' | 'MINOR' | null;
  notice: AdventureNotice | null;
}

interface EventControllerConfig {
  api: AdventureApi;
  storage: SessionStorageLike;
  onStateChange: (state: EventState) => void;
}

const areaByFeature: Partial<Record<EventFeature, EventArea>> = {
  LIVE_TV: 'live',
  SPONSOR_STANDS: 'stands',
  RANKING: 'ranking',
  RAFFLE: 'raffle',
};

export function createEventController({api, storage, onStateChange}: EventControllerConfig) {
  let state: EventState = {
    configStatus: 'idle',
    features: featuresFromConfig(null),
    participantPrefix: 'AV',
    activeArea: null,
    areas: [],
    authenticated: loadAccessToken(storage) !== null,
    ageGroup: null,
    notice: null,
  };

  function update(patch: Partial<EventState>) {
    state = {...state, ...patch};
    onStateChange(state);
  }

  function availableAreas(): EventArea[] {
    const areas: EventArea[] = [];
    if (!state.authenticated && state.features.ACCOUNTS) areas.push('login');
    if (state.authenticated) {
      if (state.features.ACCOUNTS) areas.push('passport');
      if (state.features.ACCOUNTS && state.features.QUESTS) areas.push('quests');
    }
    if (state.features.LIVE_TV) areas.push('live');
    if (state.features.SPONSOR_STANDS) areas.push('stands');
    if (state.features.RANKING) areas.push('ranking');
    if (state.features.RAFFLE) areas.push('raffle');

    if (state.authenticated) {
      if (state.features.TALKS || state.features.TALK_REVIEWS || state.features.NPS) areas.push('content');
      if (state.features.QUIZZES) areas.push('quizzes');
      if (canUseAdultArea({ageGroup: state.ageGroup}, state.features)) areas.push('profile');
    }
    return areas;
  }

  function reconcileAreas() {
    const areas = availableAreas();
    let activeArea = state.activeArea;
    if (state.authenticated && (activeArea === null || activeArea === 'login') && areas.includes('passport')) {
      activeArea = 'passport';
    }
    if (!activeArea || !areas.includes(activeArea)) {
      activeArea = state.authenticated && areas.includes('passport') ? 'passport' : (areas[0] ?? null);
    }
    update({areas, activeArea});
  }

  async function refreshConfig() {
    if (state.configStatus === 'loading') return;
    update({configStatus: 'loading', notice: null});
    try {
      const config = await api.getConfig();
      update({
        configStatus: 'ready',
        features: featuresFromConfig(config),
        participantPrefix: normalizeParticipantPrefix(config?.participantPrefix),
        notice: null,
      });
      reconcileAreas();
    } catch (error) {
      update({
        configStatus: 'error',
        features: featuresFromConfig(null),
        areas: [],
        activeArea: null,
        notice: {
          type: 'error',
          code: 'config_error',
          message: error instanceof Error
            ? `Não foi possível carregar a configuração do evento. ${error.message}`
            : 'Não foi possível carregar a configuração do evento. Tente novamente.',
        },
      });
    }
  }

  async function restore() {
    await refreshConfig();
  }

  function activate(area: EventArea) {
    if (state.areas.includes(area)) update({activeArea: area});
  }

  async function recover(feature: EventFeature) {
    await refreshConfig();
    if (state.configStatus !== 'ready') return;
    update({features: {...state.features, [feature]: false}});
    reconcileAreas();
    const area = areaByFeature[feature];
    if (area && !state.areas.includes(area)) {
      update({
        notice: {type: 'info', code: 'feature_disabled', message: 'Este recurso foi desativado pela organização.'},
      });
    }
  }

  function setSession({authenticated, ageGroup}: {authenticated: boolean; ageGroup: 'ADULT' | 'MINOR' | null}) {
    const becameAuthenticated = authenticated && !state.authenticated;
    update({authenticated, ageGroup, ...(becameAuthenticated ? {activeArea: 'passport' as EventArea} : {})});
    reconcileAreas();
  }

  return {restore, activate, refreshConfig, recover, setSession, getState: () => state};
}

export type EventController = ReturnType<typeof createEventController>;
