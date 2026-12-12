import {AdventureApiError, type AdventureApi} from './aventureiro-api.ts';
import type {AdventureNotice} from './aventureiro-controller.ts';
import type {EventFeature} from './evento-features.ts';

export type PublicResource = 'stands' | 'ranking' | 'raffle' | 'tv';

export function publicStateKey(area: 'live' | 'stands' | 'ranking' | 'raffle'): PublicResource {
  return area === 'live' ? 'tv' : area;
}

export interface PublicState {
  status: Record<PublicResource, 'idle' | 'loading' | 'ready' | 'error'>;
  errors: Record<PublicResource, AdventureNotice | null>;
  data: {
    stands: any[];
    ranking: any[];
    raffle: {prizes: any[]; winners: any[]} | null;
    tv: any | null;
  };
}

interface PublicControllerConfig {
  api: AdventureApi;
  onStateChange: (state: PublicState) => void;
  onForbidden: (feature: EventFeature) => void | Promise<void>;
}

export function createPublicController({api, onStateChange, onForbidden}: PublicControllerConfig) {
  let state: PublicState = {
    status: {stands: 'idle', ranking: 'idle', raffle: 'idle', tv: 'idle'},
    errors: {stands: null, ranking: null, raffle: null, tv: null},
    data: {stands: [], ranking: [], raffle: null, tv: null},
  };
  const pending = new Set<PublicResource>();
  const retryAt = new Map<PublicResource, number>();

  function update(patch: Partial<PublicState>) {
    state = {...state, ...patch};
    onStateChange(state);
  }

  function noticeFor(error: unknown): AdventureNotice {
    if (error instanceof AdventureApiError) {
      if (error.status === 429) {
        const minutes = error.retryAfter ? Math.ceil(error.retryAfter / 60) : 1;
        return {type: 'error', code: error.code, message: `Muitas requisições. Aguarde cerca de ${minutes} minuto(s) antes de tentar novamente.`};
      }
      return {type: 'error', code: error.code, message: error.message};
    }
    return {type: 'error', code: 'unknown_error', message: 'Não foi possível carregar esta área. Tente novamente.'};
  }

  const loaders = {
    stands: {feature: 'SPONSOR_STANDS', request: api.getStands},
    ranking: {feature: 'RANKING', request: api.getRanking},
    raffle: {feature: 'RAFFLE', request: api.getPublicRaffle},
    tv: {feature: 'LIVE_TV', request: api.getTv},
  } as const;

  async function load(resource: PublicResource) {
    if (pending.has(resource) || Date.now() < (retryAt.get(resource) ?? 0)) return;
    pending.add(resource);
    update({status: {...state.status, [resource]: 'loading'}, errors: {...state.errors, [resource]: null}});
    try {
      const data = await loaders[resource].request();
      update({
        status: {...state.status, [resource]: 'ready'},
        data: {...state.data, [resource]: data},
      });
    } catch (error) {
      if (error instanceof AdventureApiError && error.status === 429) {
        retryAt.set(resource, Date.now() + (error.retryAfter ?? 60) * 1000);
      }
      const notice = noticeFor(error);
      update({
        status: {...state.status, [resource]: 'error'},
        errors: {...state.errors, [resource]: notice},
      });
      if (error instanceof AdventureApiError && error.status === 403) {
        await onForbidden(loaders[resource].feature);
      }
    } finally {
      pending.delete(resource);
    }
  }

  return {
    loadStands: () => load('stands'),
    loadRanking: () => load('ranking'),
    loadRaffle: () => load('raffle'),
    loadTv: () => load('tv'),
    getState: () => state,
  };
}
