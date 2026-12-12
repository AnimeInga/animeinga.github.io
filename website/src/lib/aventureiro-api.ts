export interface AdventureApiConfig {
  baseUrl: string;
  publicKey: string;
  fetchImpl?: typeof fetch;
}

export interface LoginCredentials {
  publicCode: string;
  password: string;
}

export interface LoginSession {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface ReviewInput {
  contentRating: number;
  didacticsRating: number;
  comment?: string;
}

export interface NpsInput {
  score: number;
  comment?: string;
}

export interface QuizAnswerInput {
  questionId: number;
  selectedOptionId: string;
}

export interface ProfileInput {
  bio?: string;
  favoriteThemes?: string;
  contactEmail?: string;
}

export class AdventureApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfter: number | null;

  constructor(message: string, status: number, code: string, retryAfter: number | null = null) {
    super(message);
    this.name = 'AdventureApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export function createAdventureApi({baseUrl, publicKey, fetchImpl = fetch}: AdventureApiConfig) {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');

  async function request(path: string, method: 'GET' | 'POST' | 'PUT', token?: string, body?: unknown) {
    const signal = method === 'GET' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(12000) : undefined;
    const timeoutError = () => new AdventureApiError(
      'A consulta demorou demais. Confira a conexão e tente novamente.', 0, 'timeout',
    );
    let response: Response;
    try {
      response = await fetchImpl(`${normalizedBaseUrl}${path}`, {
        method,
        cache: 'no-store',
        ...(signal ? {signal} : {}),
        headers: {
          'x-evm-key': publicKey,
          ...(body !== undefined ? {'Content-Type': 'application/json'} : {}),
          ...(token ? {Authorization: `Bearer ${token}`} : {}),
        },
        ...(body !== undefined ? {body: JSON.stringify(body)} : {}),
      });
    } catch {
      if (signal?.aborted) throw timeoutError();
      throw new AdventureApiError(
        'Não foi possível conectar à plataforma. Verifique sua internet e tente novamente.',
        0,
        'network_error',
      );
    }

    if (response.status === 204) return undefined;

    let payload: any;
    try {
      payload = await response.json();
    } catch {
      if (signal?.aborted) throw timeoutError();
      throw new AdventureApiError(
        'A plataforma retornou uma resposta inválida.',
        response.status,
        'invalid_response',
      );
    }

    if (!response.ok) {
      const retryAfter = Number(response.headers.get('Retry-After'));
      throw new AdventureApiError(
        payload?.error?.message || 'Não foi possível concluir a solicitação. Tente novamente.',
        response.status,
        payload?.error?.code || 'http_error',
        Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
      );
    }

    if (!payload || typeof payload !== 'object' || !('data' in payload)) {
      throw new AdventureApiError(
        'A plataforma retornou uma resposta inválida.',
        response.status,
        'invalid_response',
      );
    }
    return payload.data;
  }

  type CollectionSelector = (data: any) => any;

  function invalidCollectionResponse() {
    return new AdventureApiError('A plataforma retornou uma coleção inválida.', 200, 'invalid_response');
  }

  async function collectPages(path: string, token: string | undefined, select: CollectionSelector, firstData?: any) {
    const first = firstData ?? await request(`${path}?page=1&pageSize=100`, 'GET', token);
    const firstPage = select(first);
    if (Array.isArray(firstPage)) return firstPage;
    if (!firstPage || !Array.isArray(firstPage.items) || !firstPage.pagination) throw invalidCollectionResponse();

    const items = [...firstPage.items];
    let pagination = firstPage.pagination;
    while (pagination.hasNextPage) {
      const nextData = await request(`${path}?page=${pagination.page + 1}&pageSize=100`, 'GET', token);
      const nextPage = select(nextData);
      if (!nextPage || !Array.isArray(nextPage.items) || !nextPage.pagination) throw invalidCollectionResponse();
      items.push(...nextPage.items);
      pagination = nextPage.pagination;
    }
    return items;
  }

  async function requestCollection(path: string, token?: string) {
    return collectPages(path, token, (data) => data);
  }

  async function requestComposite(path: string, token: string | undefined, selectors: Record<string, CollectionSelector>, firstData?: any) {
    const first = firstData ?? await request(`${path}?page=1&pageSize=100`, 'GET', token);
    const entries = await Promise.all(Object.entries(selectors).map(async ([field, select]) => [
      field,
      await collectPages(path, token, select, first),
    ]));
    return {...first, ...Object.fromEntries(entries)};
  }

  return {
    login: (credentials: LoginCredentials): Promise<LoginSession> =>
      request('/auth/login', 'POST', undefined, credentials),
    logout: (token: string): Promise<void> => request('/auth/logout', 'POST', token),
    getQuests: () => requestCollection('/quests'),
    getAdventurer: (token: string) => request('/adventurer', 'GET', token),
    getAdventurerQuests: (token: string) => requestCollection('/adventurer/quests', token),
    getProgress: (token: string) => requestComposite('/adventurer/progress', token, {rewards: (data) => data.rewards}),
    getConfig: () => request('/config', 'GET'),
    getStands: () => requestCollection('/stands'),
    getRanking: () => requestCollection('/ranking'),
    getTv: async () => {
      const data = await requestComposite('/tv', undefined, {
        schedule: (value) => value.schedule,
        leaderboard: (value) => value.leaderboard,
      });
      if (!data.raffle) return data;
      const raffle = await requestComposite('/tv', undefined, {
        prizes: (value) => value.raffle.prizes,
        winners: (value) => value.raffle.winners,
      }, data);
      return {...data, raffle: {...data.raffle, prizes: raffle.prizes, winners: raffle.winners}};
    },
    getPublicRaffle: () => requestComposite('/raffle', undefined, {
      prizes: (data) => data.prizes,
      winners: (data) => data.winners,
    }),
    getContent: (token: string) => requestComposite('/adventurer/content', token, {talks: (data) => data.talks}),
    submitReview: (token: string, talkId: string, input: ReviewInput) =>
      request(`/adventurer/talks/${encodeURIComponent(talkId)}/reviews`, 'POST', token, input),
    submitNps: (token: string, input: NpsInput) => request('/adventurer/nps', 'POST', token, input),
    getQuizzes: (token: string) => requestCollection('/adventurer/quizzes', token),
    answerQuiz: (token: string, input: QuizAnswerInput) => request('/adventurer/quizzes/answers', 'POST', token, input),
    updateConsent: (token: string, consent: boolean) =>
      request('/adventurer/contact-consent', 'PUT', token, {consent}),
    getParticipantRaffle: (token: string) => requestComposite('/adventurer/raffle', token, {
      myTickets: (data) => data.myTickets,
      myWins: (data) => data.myWins,
    }),
    getInventory: (token: string) => requestComposite('/adventurer/inventory', token, {items: (data) => data.items}),
    getProfile: (token: string) => request('/adventurer/profile', 'GET', token),
    updateProfile: (token: string, input: ProfileInput) => request('/adventurer/profile', 'PUT', token, input),
  };
}

export type AdventureApi = ReturnType<typeof createAdventureApi>;
