const ACCESS_TOKEN_KEY = 'animeinga.aventureiro.accessToken';

export type SessionStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function loadAccessToken(storage: SessionStorageLike): string | null {
  return storage.getItem(ACCESS_TOKEN_KEY);
}

export function saveAccessToken(storage: SessionStorageLike, token: string): void {
  storage.setItem(ACCESS_TOKEN_KEY, token);
}

export function clearAccessToken(storage: SessionStorageLike): void {
  storage.removeItem(ACCESS_TOKEN_KEY);
}
