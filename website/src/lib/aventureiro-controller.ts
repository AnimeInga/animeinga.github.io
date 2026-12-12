import {AdventureApiError, type AdventureApi} from './aventureiro-api.ts';
import {buildPassport, mergeQuests, normalizeCredentials, type InventoryItem, type Passport} from './aventureiro-model.ts';
import {clearAccessToken, loadAccessToken, saveAccessToken, type SessionStorageLike} from './aventureiro-session.ts';

export interface AdventureNotice {
  type: 'error' | 'success' | 'info';
  code: string;
  message: string;
}

export interface AdventureState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  authenticated: boolean;
  pendingAction: 'catalog' | 'login' | 'restore' | 'refresh' | 'logout' | null;
  passport: Passport | null;
  inventory: {
    status: 'idle' | 'loading' | 'ready' | 'error';
    items: InventoryItem[];
    updatedAt: string | null;
  };
  quests: ReturnType<typeof mergeQuests>;
  notice: AdventureNotice | null;
}

interface AdventureControllerConfig {
  api: AdventureApi;
  storage: SessionStorageLike;
  getParticipantPrefix?: () => string;
  onStateChange: (state: AdventureState) => void;
}

function errorNotice(error: unknown, privateRequest: boolean): AdventureNotice {
  if (error instanceof AdventureApiError) {
    if (error.status === 401 && privateRequest) {
      return {type: 'error', code: 'invalid_token', message: 'Sua sessão expirou. Entre novamente para atualizar seu passaporte.'};
    }
    if (error.status === 429) {
      const minutes = error.retryAfter ? Math.ceil(error.retryAfter / 60) : 15;
      return {type: 'error', code: 'too_many_attempts', message: `Muitas tentativas. Aguarde cerca de ${minutes} minutos antes de tentar novamente.`};
    }
    if (error.status === 403) {
      return {type: 'error', code: 'origin_not_allowed', message: 'Este endereço do site ainda não está autorizado. Avise a organização do evento.'};
    }
    return {type: 'error', code: error.code, message: error.message};
  }
  return {type: 'error', code: 'unknown_error', message: 'Ocorreu um erro inesperado. Tente novamente.'};
}

export function createAdventureController({api, storage, getParticipantPrefix = () => 'AV', onStateChange}: AdventureControllerConfig) {
  let state: AdventureState = {
    status: 'idle',
    authenticated: false,
    pendingAction: null,
    passport: null,
    inventory: {status: 'idle', items: [], updatedAt: null},
    quests: [],
    notice: null,
  };
  let sessionVersion = 0;

  function update(patch: Partial<AdventureState>) {
    state = {...state, ...patch};
    onStateChange(state);
  }

  function showLoggedOut(notice: AdventureNotice | null = null) {
    update({
      status: 'ready',
      authenticated: false,
      pendingAction: null,
      passport: null,
      inventory: {status: 'idle', items: [], updatedAt: null},
      quests: [],
      notice,
    });
  }

  async function loadPrivate(token: string, pendingAction: 'login' | 'restore' | 'refresh'): Promise<boolean> {
    const version = sessionVersion;
    update({status: 'loading', pendingAction, inventory: {...state.inventory, status: 'loading'}, notice: null});
    try {
      const inventoryRequest = api.getInventory(token).catch(() => null);
      const [adventurer, ownQuests, progress, inventory] = await Promise.all([
        api.getAdventurer(token),
        api.getAdventurerQuests(token),
        api.getProgress(token),
        inventoryRequest,
      ]);
      if (version !== sessionVersion) return false;
      const complete = Array.isArray(ownQuests) && ownQuests.length > 0 &&
        ownQuests.every((quest) => Number.isInteger(quest?.id) && typeof quest.code === 'string' &&
          typeof quest.title === 'string' && typeof quest.instructions === 'string' &&
          typeof quest.available === 'boolean' && Number.isFinite(quest.xpReward) &&
          'spotsLeft' in quest && 'validationMode' in quest);
      const catalog = complete ? ownQuests : await api.getQuests();
      if (version !== sessionVersion) return false;
      update({
        status: 'ready',
        authenticated: true,
        pendingAction: null,
        passport: buildPassport(adventurer, progress),
        inventory: inventory
          ? {status: 'ready', items: inventory.items, updatedAt: inventory.updatedAt}
          : {status: 'error', items: [], updatedAt: null},
        quests: mergeQuests(catalog, ownQuests),
      });
      return true;
    } catch (error) {
      if (version !== sessionVersion) return false;
      const notice = errorNotice(error, true);
      if (error instanceof AdventureApiError && error.status === 401) {
        clearAccessToken(storage);
        showLoggedOut(notice);
      } else {
        update({status: 'error', pendingAction: null, inventory: {...state.inventory, status: 'error'}, notice});
      }
      return false;
    }
  }

  async function restore() {
    if (state.pendingAction) return;
    const token = loadAccessToken(storage);
    if (token) await loadPrivate(token, 'restore');
    else showLoggedOut();
  }

  async function login(publicCode: string, password: string) {
    if (state.pendingAction) return;
    const validation = normalizeCredentials(publicCode, password, getParticipantPrefix());
    if (!validation.valid) {
      update({notice: {type: 'error', code: 'invalid_input', message: validation.message}});
      return validation;
    }

    update({status: 'loading', pendingAction: 'login', notice: null});
    try {
      const session = await api.login(validation.credentials);
      if (!session?.accessToken) {
        throw new AdventureApiError('A plataforma retornou uma resposta inválida.', 200, 'invalid_response');
      }
      saveAccessToken(storage, session.accessToken);
      if (await loadPrivate(session.accessToken, 'login')) {
        update({notice: {type: 'success', code: 'login_success', message: 'Login realizado. Seu passaporte está atualizado.'}});
      }
    } catch (error) {
      clearAccessToken(storage);
      update({
        status: 'error',
        authenticated: false,
        pendingAction: null,
        passport: null,
        inventory: {status: 'idle', items: [], updatedAt: null},
        quests: [],
        notice: errorNotice(error, false),
      });
    }
    return validation;
  }

  async function refresh() {
    if (state.pendingAction) return;
    const token = loadAccessToken(storage);
    if (token) await loadPrivate(token, 'refresh');
    else showLoggedOut();
  }

  async function logout() {
    if (state.pendingAction) return;
    const token = loadAccessToken(storage);
    update({pendingAction: 'logout', notice: null});
    let revoked = true;
    try {
      if (token) await api.logout(token);
    } catch {
      revoked = false;
    } finally {
      clearAccessToken(storage);
      update({
        status: 'ready',
        authenticated: false,
        pendingAction: null,
        passport: null,
        inventory: {status: 'idle', items: [], updatedAt: null},
        quests: [],
        notice: revoked
          ? {type: 'success', code: 'logout_success', message: 'Sessão encerrada com segurança.'}
          : {type: 'info', code: 'logout_unconfirmed', message: 'Sessão removida deste navegador. Não foi possível confirmar a revogação no servidor.'},
      });
    }
  }

  function expireSession() {
    sessionVersion++;
    clearAccessToken(storage);
    showLoggedOut({type: 'error', code: 'invalid_token', message: 'Sua sessão expirou. Entre novamente para continuar.'});
  }

  function getSessionContext() {
    return {
      authenticated: state.authenticated,
      ageGroup: state.passport?.ageGroup ?? null,
      contactConsent: state.passport?.contactConsent ?? false,
    };
  }

  function setContactConsent(contactConsent: boolean) {
    if (state.passport) update({passport: {...state.passport, contactConsent}});
  }

  return {restore, login, refresh, logout, expireSession, getSessionContext, setContactConsent, getState: () => state};
}
