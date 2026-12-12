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

  return {
    login: (credentials: LoginCredentials): Promise<LoginSession> =>
      request('/auth/login', 'POST', undefined, credentials),
    logout: (token: string): Promise<void> => request('/auth/logout', 'POST', token),
    getQuests: () => request('/quests', 'GET'),
    getAdventurer: (token: string) => request('/adventurer', 'GET', token),
    getAdventurerQuests: (token: string) => request('/adventurer/quests', 'GET', token),
    getProgress: (token: string) => request('/adventurer/progress', 'GET', token),
    getConfig: () => request('/config', 'GET'),
    getStands: () => request('/stands', 'GET'),
    getRanking: () => request('/ranking', 'GET'),
    getTv: () => request('/tv', 'GET'),
    getPublicRaffle: () => request('/raffle', 'GET'),
    getContent: (token: string) => request('/adventurer/content', 'GET', token),
    submitReview: (token: string, talkId: string, input: ReviewInput) =>
      request(`/adventurer/talks/${encodeURIComponent(talkId)}/reviews`, 'POST', token, input),
    submitNps: (token: string, input: NpsInput) => request('/adventurer/nps', 'POST', token, input),
    getQuizzes: (token: string) => request('/adventurer/quizzes', 'GET', token),
    answerQuiz: (token: string, input: QuizAnswerInput) => request('/adventurer/quizzes/answers', 'POST', token, input),
    updateConsent: (token: string, consent: boolean) =>
      request('/adventurer/contact-consent', 'PUT', token, {consent}),
    getParticipantRaffle: (token: string) => request('/adventurer/raffle', 'GET', token),
    getProfile: (token: string) => request('/adventurer/profile', 'GET', token),
    updateProfile: (token: string, input: ProfileInput) => request('/adventurer/profile', 'PUT', token, input),
  };
}

export type AdventureApi = ReturnType<typeof createAdventureApi>;
