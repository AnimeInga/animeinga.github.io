import {test} from 'node:test';
import assert from 'node:assert/strict';

import {createAdventureApi} from '../src/lib/aventureiro-api.ts';
import {createAdventureController} from '../src/lib/aventureiro-controller.ts';

const quest = {
  id: 1,
  code: 'APRENDIZ-01',
  title: 'Fusão de Dragon Ball Z',
  instructions: 'Convide outra pessoa para reproduzir a pose.',
  xpReward: 5,
  levelId: 1,
  rankPosition: 1,
  proofLabel: 'Foto',
  completionLimit: null,
  limitScope: 'UNLIMITED',
  limitNotes: null,
  validationMode: 'PHOTO',
  surprise: false,
  standName: 'Geral',
  startsAt: null,
  endsAt: null,
  available: true,
  capacity: null,
  spotsLeft: null,
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}});
}

function createStorage(initialToken = null) {
  const values = new Map();
  if (initialToken) values.set('animeinga.aventureiro.accessToken', initialToken);
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    hasToken: () => values.has('animeinga.aventureiro.accessToken'),
  };
}

function createHarness({initialToken = null, fetchImpl, participantPrefix = 'AV'} = {}) {
  const storage = createStorage(initialToken);
  const api = createAdventureApi({baseUrl: 'https://eventos.example', publicKey: 'evm_pk_teste', fetchImpl});
  const states = [];
  const controller = createAdventureController({api, storage, getParticipantPrefix: () => participantPrefix, onStateChange: (state) => states.push(state)});
  return {controller, storage, states};
}

function privateSuccess(path, authorization) {
  if (authorization !== 'Bearer token-valido') return json({error: {code: 'invalid_token', message: 'Token inválido.'}}, 401);
  if (path === '/adventurer') return json({data: {name: 'Maria', publicCode: 'AV-00001'}});
  if (path === '/adventurer/quests') return json({data: [{questId: 1, completedAt: '2026-12-12T14:00:00.000Z'}]});
  if (path === '/adventurer/progress') return json({data: {
    totalXp: 5,
    currentLevel: {id: 1, name: 'Aprendiz', minXp: 0},
    nextLevel: {id: 2, name: 'Iniciante', minXp: 30},
    rewards: [],
  }});
  return json({error: {code: 'not_found', message: 'Não encontrado.'}}, 404);
}

test('restauração sem token não chama a API nem expõe quests', async () => {
  const paths = [];
  const {controller} = createHarness({fetchImpl: async (input) => {
    paths.push(new URL(input).pathname);
    return json({data: [quest]});
  }});

  await controller.restore();
  await controller.refresh();
  assert.deepEqual(paths, []);
  assert.equal(controller.getState().authenticated, false);
  assert.equal(controller.getState().status, 'ready');
  assert.deepEqual(controller.getState().quests, []);
});

test('restauração válida consulta as três rotas privadas e monta o passaporte', async () => {
  const calls = [];
  const {controller} = createHarness({initialToken: 'token-valido', fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    calls.push({path, authorization: init.headers.Authorization});
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});

  await controller.restore();
  assert.deepEqual(calls.map(({path}) => path).sort(), ['/adventurer', '/adventurer/inventory', '/adventurer/progress', '/adventurer/quests', '/quests']);
  assert.equal(controller.getState().authenticated, true);
  assert.equal(controller.getState().passport.name, 'Maria');
  assert.equal(controller.getState().quests[0].completed, true);
});

test('login válido salva o token somente na sessão e atualiza as quests', async () => {
  const {controller, storage} = createHarness({fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    if (path === '/auth/login') {
      assert.deepEqual(JSON.parse(init.body), {publicCode: 'AV-00001', password: '0427'});
      return json({data: {accessToken: 'token-valido', tokenType: 'Bearer', expiresIn: 28800}});
    }
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});

  await controller.login('av-1', '0427');
  assert.equal(storage.hasToken(), true);
  assert.equal(controller.getState().authenticated, true);
  assert.equal(controller.getState().passport.totalXp, 5);
  assert.equal(controller.getState().notice.type, 'success');
});

test('login usa o prefixo recebido da configuração', async () => {
  const {controller} = createHarness({participantPrefix: 'xy', fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    if (path === '/auth/login') {
      assert.deepEqual(JSON.parse(init.body), {publicCode: 'XY-00042', password: '0427'});
      return json({data: {accessToken: 'token-valido', tokenType: 'Bearer', expiresIn: 28800}});
    }
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});

  await controller.login('xy-42', '0427');
  assert.equal(controller.getState().authenticated, true);
});

test('login com prefixo personalizado incorreto não chega à API', async () => {
  let calls = 0;
  const {controller} = createHarness({participantPrefix: 'XY', fetchImpl: async () => {
    calls += 1;
    return json({data: []});
  }});
  const result = await controller.login('AV-00001', '0427');
  assert.equal(result.field, 'publicCode');
  assert.equal(calls, 0);
});

test('credenciais malformadas não chegam à API', async () => {
  let calls = 0;
  const {controller} = createHarness({fetchImpl: async () => { calls += 1; return json({data: []}); }});
  const result = await controller.login('XX-1', '123');
  assert.equal(result.field, 'publicCode');
  assert.equal(calls, 0);
});

test('catálogo vazio após login é um estado pronto sem erro', async () => {
  const {controller} = createHarness({initialToken: 'token-valido', fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    return path === '/quests' ? json({data: []}) : privateSuccess(path, init.headers.Authorization);
  }});
  await controller.restore();
  assert.equal(controller.getState().authenticated, true);
  assert.equal(controller.getState().status, 'ready');
  assert.deepEqual(controller.getState().quests, []);
  assert.equal(controller.getState().notice, null);
});

test('401 em rota privada limpa a sessão e explica o novo login', async () => {
  const {controller, storage} = createHarness({initialToken: 'token-expirado', fetchImpl: async (input) => {
    const path = new URL(input).pathname;
    if (path === '/quests') return json({data: [quest]});
    return json({error: {code: 'invalid_token', message: 'Token expirado.'}}, 401);
  }});

  await controller.restore();
  assert.equal(storage.hasToken(), false);
  assert.equal(controller.getState().authenticated, false);
  assert.equal(controller.getState().notice.code, 'invalid_token');
  assert.match(controller.getState().notice.message, /sessão expirou/i);
  assert.deepEqual(controller.getState().quests, []);
});

test('429 no login informa bloqueio temporário sem salvar token', async () => {
  const {controller, storage} = createHarness({fetchImpl: async () => json(
    {error: {code: 'too_many_attempts', message: 'Muitas tentativas.'}},
    429,
  )});
  await controller.login('AV-00001', '0427');
  assert.equal(storage.hasToken(), false);
  assert.equal(controller.getState().notice.code, 'too_many_attempts');
  assert.match(controller.getState().notice.message, /aguarde/i);
});

test('logout limpa a sessão local mesmo quando a revogação falha', async () => {
  let failLogout = false;
  const {controller, storage} = createHarness({fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    if (path === '/auth/login') return json({data: {accessToken: 'token-valido', tokenType: 'Bearer', expiresIn: 28800}});
    if (path === '/auth/logout') throw new TypeError('offline');
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});

  await controller.login('AV-00001', '0427');
  failLogout = true;
  await controller.logout();
  assert.equal(failLogout, true);
  assert.equal(storage.hasToken(), false);
  assert.equal(controller.getState().authenticated, false);
  assert.equal(controller.getState().passport, null);
  assert.deepEqual(controller.getState().quests, []);
  assert.equal(controller.getState().notice.code, 'logout_unconfirmed');
});

test('login repetido durante uma solicitação não duplica a chamada', async () => {
  let resolveLogin;
  let loginCalls = 0;
  const {controller} = createHarness({fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    if (path === '/auth/login') {
      loginCalls += 1;
      return new Promise((resolve) => { resolveLogin = resolve; });
    }
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});

  const first = controller.login('AV-00001', '0427');
  const second = controller.login('AV-00001', '0427');
  resolveLogin(json({data: {accessToken: 'token-valido', tokenType: 'Bearer', expiresIn: 28800}}));
  await Promise.all([first, second]);
  assert.equal(loginCalls, 1);
});

test('401 de outro módulo expira a sessão sem chamar a API e preserva o contexto mínimo', async () => {
  let calls = 0;
  const {controller, storage} = createHarness({initialToken: 'token-expirado', fetchImpl: async () => {
    calls += 1;
    return json({data: []});
  }});
  await controller.restore();
  calls = 0;
  controller.expireSession();
  assert.equal(storage.hasToken(), false);
  assert.equal(controller.getState().authenticated, false);
  assert.equal(controller.getState().notice.code, 'invalid_token');
  assert.deepEqual(controller.getSessionContext(), {authenticated: false, ageGroup: null, contactConsent: false});
});

test('consentimento retornado atualiza o contexto da sessão sem novo login', async () => {
  const {controller} = createHarness({initialToken: 'token-valido', fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    if (path === '/adventurer') return json({data: {name: 'Maria', ageGroup: 'ADULT', contactConsent: false}});
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});
  await controller.restore();
  controller.setContactConsent(true);
  assert.deepEqual(controller.getSessionContext(), {authenticated: true, ageGroup: 'ADULT', contactConsent: true});
});


test('catálogo privado completo poupa a chamada pública em cada atualização', async () => {
  const calls = [];
  const {controller} = createHarness({initialToken: 'token-valido', fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    calls.push(path);
    if (path === '/adventurer/quests') return json({data: [{...quest, completed: true}]});
    return privateSuccess(path, init.headers.Authorization);
  }});
  await controller.restore();
  await controller.refresh();
  assert.equal(calls.length, 8);
  assert.ok(!calls.includes('/quests'));
  assert.equal(controller.getState().quests[0].title, quest.title);
  assert.equal(controller.getState().quests[0].completed, true);
});

test('resposta atrasada não restaura uma sessão expirada', async () => {
  const {controller} = createHarness({initialToken: 'token-valido', fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});
  const pending = controller.restore();
  controller.expireSession();
  await pending;
  assert.equal(controller.getState().authenticated, false);
  assert.equal(controller.getState().passport, null);
  assert.equal(controller.getState().inventory.status, 'idle');
});


test('inventário carrega com o passaporte sem exigir nova sessão', async () => {
  const {controller} = createHarness({initialToken: 'token-valido', fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    if (path === '/adventurer/inventory') {
      assert.equal(init.headers.Authorization, 'Bearer token-valido');
      return json({data: {
        updatedAt: '2026-12-12T13:35:01.162Z',
        items: {items: [{id: 1, rankPosition: 1, name: 'Anel', currentQuantity: 1, position: 13}], pagination: {page: 1, pageSize: 100, total: 1, totalPages: 1, hasPreviousPage: false, hasNextPage: false}},
      }});
    }
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});
  await controller.restore();
  assert.equal(controller.getState().authenticated, true);
  assert.equal(controller.getState().inventory.status, 'ready');
  assert.equal(controller.getState().inventory.items[0].name, 'Anel');
  assert.equal(controller.getState().inventory.updatedAt, '2026-12-12T13:35:01.162Z');
  await controller.logout();
  assert.equal(controller.getState().inventory.status, 'idle');
  assert.deepEqual(controller.getState().inventory.items, []);
});

test('falha isolada do inventário não impede o login', async () => {
  const {controller} = createHarness({initialToken: 'token-valido', fetchImpl: async (input, init) => {
    const path = new URL(input).pathname;
    if (path === '/adventurer/inventory') return json({error: {code: 'network_error', message: 'Sem estoque.'}}, 500);
    return path === '/quests' ? json({data: [quest]}) : privateSuccess(path, init.headers.Authorization);
  }});
  await controller.restore();
  assert.equal(controller.getState().authenticated, true);
  assert.equal(controller.getState().inventory.status, 'error');
  assert.equal(controller.getState().passport.publicCode, 'AV-00001');
});
