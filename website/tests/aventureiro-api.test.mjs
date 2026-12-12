import {test} from 'node:test';
import assert from 'node:assert/strict';

import {AdventureApiError, createAdventureApi} from '../src/lib/aventureiro-api.ts';
import {clearAccessToken, loadAccessToken, saveAccessToken} from '../src/lib/aventureiro-session.ts';

const config = {
  baseUrl: 'https://eventos.example/api/public/v1/animeinga-2026/',
  publicKey: 'evm_pk_teste',
};

function response(body, init = {}) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status: 200,
    headers: {'Content-Type': 'application/json'},
    ...init,
  });
}

test('catálogo usa a URL sem barra duplicada, chave pública e sem Bearer', async () => {
  const calls = [];
  const quests = [{id: 1, title: 'Primeira quest'}];
  const api = createAdventureApi({
    ...config,
    fetchImpl: async (input, init) => {
      calls.push({input, init});
      return response({data: quests});
    },
  });

  assert.deepEqual(await api.getQuests(), quests);
  assert.equal(calls[0].input, 'https://eventos.example/api/public/v1/animeinga-2026/quests?page=1&pageSize=100');
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.cache, 'no-store');
  assert.equal(calls[0].init.headers['x-evm-key'], 'evm_pk_teste');
  assert.equal(calls[0].init.headers.Authorization, undefined);
});

test('login envia somente as credenciais no corpo e desempacota a sessão', async () => {
  let request;
  const session = {accessToken: 'token-de-teste', tokenType: 'Bearer', expiresIn: 28800};
  const api = createAdventureApi({
    ...config,
    fetchImpl: async (input, init) => {
      request = {input, init};
      return response({data: session});
    },
  });

  assert.deepEqual(await api.login({publicCode: 'AV-00001', password: '0427'}), session);
  assert.equal(request.input, 'https://eventos.example/api/public/v1/animeinga-2026/auth/login');
  assert.equal(request.init.method, 'POST');
  assert.equal(request.init.headers['Content-Type'], 'application/json');
  assert.equal(request.init.headers['x-evm-key'], 'evm_pk_teste');
  assert.equal(request.init.headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(request.init.body), {publicCode: 'AV-00001', password: '0427'});
});

test('rotas privadas enviam chave pública e Bearer sem persistir o token', async () => {
  const calls = [];
  const api = createAdventureApi({
    ...config,
    fetchImpl: async (input, init) => {
      const path = new URL(input).pathname;
      calls.push({input, init});
      if (path.endsWith('/adventurer/quests')) return response({data: []});
      if (path.endsWith('/adventurer/progress')) return response({data: {rewards: []}});
      return response({data: {ok: true}});
    },
  });

  await api.getAdventurer('token-privado');
  await api.getAdventurerQuests('token-privado');
  await api.getProgress('token-privado');

  assert.deepEqual(calls.map(({input}) => input), [
    'https://eventos.example/api/public/v1/animeinga-2026/adventurer',
    'https://eventos.example/api/public/v1/animeinga-2026/adventurer/quests?page=1&pageSize=100',
    'https://eventos.example/api/public/v1/animeinga-2026/adventurer/progress?page=1&pageSize=100',
  ]);
  for (const {init} of calls) {
    assert.equal(init.method, 'GET');
    assert.equal(init.headers['x-evm-key'], 'evm_pk_teste');
    assert.equal(init.headers.Authorization, 'Bearer token-privado');
  }
});

test('logout revoga o token atual e aceita resposta 204 sem corpo', async () => {
  let request;
  const api = createAdventureApi({
    ...config,
    fetchImpl: async (input, init) => {
      request = {input, init};
      return response(null, {status: 204, headers: {}});
    },
  });

  assert.equal(await api.logout('token-privado'), undefined);
  assert.equal(request.input, 'https://eventos.example/api/public/v1/animeinga-2026/auth/logout');
  assert.equal(request.init.method, 'POST');
  assert.equal(request.init.headers.Authorization, 'Bearer token-privado');
  assert.equal(request.init.headers['x-evm-key'], 'evm_pk_teste');
});

for (const fixture of [
  {status: 401, code: 'invalid_credentials', message: 'Código ou senha inválidos.'},
  {status: 401, code: 'invalid_token', message: 'Token ausente, expirado ou inválido.'},
  {status: 403, code: 'origin_not_allowed', message: 'Origem não autorizada.'},
  {status: 429, code: 'too_many_attempts', message: 'Muitas tentativas.', retryAfter: '900'},
]) {
  test(`API preserva ${fixture.status} ${fixture.code} sem expor credenciais`, async () => {
    const api = createAdventureApi({
      ...config,
      fetchImpl: async () => response(
        {error: {code: fixture.code, message: fixture.message}},
        {status: fixture.status, headers: fixture.retryAfter ? {'Retry-After': fixture.retryAfter} : {}},
      ),
    });

    await assert.rejects(
      api.login({publicCode: 'AV-00001', password: '0427'}),
      (error) => {
        assert.ok(error instanceof AdventureApiError);
        assert.equal(error.status, fixture.status);
        assert.equal(error.code, fixture.code);
        assert.equal(error.message, fixture.message);
        assert.equal(error.retryAfter, fixture.retryAfter ? 900 : null);
        assert.doesNotMatch(error.message, /0427|AV-00001/);
        return true;
      },
    );
  });
}

test('resposta de sucesso sem JSON válido vira erro recuperável', async () => {
  const api = createAdventureApi({
    ...config,
    fetchImpl: async () => new Response('<html>indisponível</html>', {status: 200}),
  });

  await assert.rejects(api.getQuests(), (error) => {
    assert.ok(error instanceof AdventureApiError);
    assert.equal(error.status, 200);
    assert.equal(error.code, 'invalid_response');
    assert.equal(error.message, 'A plataforma retornou uma resposta inválida.');
    return true;
  });
});

test('sessão grava, lê e remove apenas o accessToken no storage fornecido', () => {
  const values = new Map();
  const writes = [];
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      writes.push([key, value]);
      values.set(key, value);
    },
    removeItem: (key) => values.delete(key),
  };

  assert.equal(loadAccessToken(storage), null);
  saveAccessToken(storage, 'token-de-sessao');
  assert.equal(loadAccessToken(storage), 'token-de-sessao');
  assert.deepEqual(writes, [['animeinga.aventureiro.accessToken', 'token-de-sessao']]);
  clearAccessToken(storage);
  assert.equal(loadAccessToken(storage), null);
  assert.equal(values.size, 0);
});


test('tempo limite em consulta não repete a requisição', async (t) => {
  let calls = 0;
  t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort());
  const api = createAdventureApi({...config, fetchImpl: async (_, init) => {
    calls++;
    init.signal.throwIfAborted();
  }});
  await assert.rejects(api.getQuests(), {code: 'timeout'});
  assert.equal(calls, 1);
});
