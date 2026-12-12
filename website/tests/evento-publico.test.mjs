import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPublicController, publicStateKey} from '../src/lib/evento-publico.ts';
import {AdventureApiError} from '../src/lib/aventureiro-api.ts';

function harness(overrides = {}) {
  const recovered = [];
  const api = {
    getStands: async () => [{id: 434523, code: 'JUST-DANCE', name: 'Just Dance'}],
    getRanking: async () => [{position: 1, nickname: 'Teste', totalXp: 10, level: 'Aprendiz', completedQuests: 2}],
    getPublicRaffle: async () => ({prizes: [], winners: []}),
    getTv: async () => ({
      event: {slug: 'animeinga-2026', name: 'AnimeIngá 2026', location: 'Maringá PR'},
      schedule: [],
      live: {mode: 'STANDBY', message: null, currentTalk: null, nextTalk: null},
      leaderboard: [],
      raffle: null,
    }),
    ...overrides,
  };
  const controller = createPublicController({api, onStateChange: () => {}, onForbidden: (feature) => recovered.push(feature)});
  return {controller, api, recovered};
}

test('cada recurso público tem estado e dados independentes', async () => {
  const {controller} = harness();
  await controller.loadStands();
  await controller.loadRanking();
  await controller.loadRaffle();
  await controller.loadTv();
  const state = controller.getState();
  assert.equal(state.data.stands[0].name, 'Just Dance');
  assert.equal(state.data.ranking[0].completedQuests, 2);
  assert.deepEqual(state.data.raffle, {prizes: [], winners: []});
  assert.equal(state.data.tv.live.mode, 'STANDBY');
  assert.equal(state.data.tv.raffle, null);
  assert.deepEqual(state.status, {stands: 'ready', ranking: 'ready', raffle: 'ready', tv: 'ready'});
});

test('listas vazias não geram erro', async () => {
  const {controller} = harness({getStands: async () => [], getRanking: async () => []});
  await controller.loadStands();
  await controller.loadRanking();
  assert.deepEqual(controller.getState().data.stands, []);
  assert.deepEqual(controller.getState().data.ranking, []);
  assert.equal(controller.getState().errors.stands, null);
  assert.equal(controller.getState().errors.ranking, null);
});

test('erro de rede fica na área afetada e retry usa a mesma rota', async () => {
  let attempts = 0;
  const {controller} = harness({getStands: async () => {
    attempts += 1;
    if (attempts === 1) throw new AdventureApiError('Sem internet.', 0, 'network_error');
    return [];
  }});
  await controller.loadStands();
  assert.equal(controller.getState().status.stands, 'error');
  assert.equal(controller.getState().errors.stands.code, 'network_error');
  await controller.loadStands();
  assert.equal(controller.getState().status.stands, 'ready');
  assert.equal(attempts, 2);
});

test('403 solicita descoberta da feature afetada', async () => {
  const {controller, recovered} = harness({getRanking: async () => {
    throw new AdventureApiError('Desativado.', 403, 'origin_not_allowed');
  }});
  await controller.loadRanking();
  assert.deepEqual(recovered, ['RANKING']);
  assert.equal(controller.getState().errors.ranking.code, 'origin_not_allowed');
});

test('429 informa espera sem repetir a leitura automaticamente', async () => {
  let calls = 0;
  const {controller} = harness({getTv: async () => {
    calls += 1;
    throw new AdventureApiError('Muitas requisições.', 429, 'too_many_attempts', 60);
  }});
  await controller.loadTv();
  assert.equal(controller.getState().errors.tv.code, 'too_many_attempts');
  assert.match(controller.getState().errors.tv.message, /aguarde/i);
  assert.equal(calls, 1);
});

test('chamada duplicada durante loading é ignorada', async () => {
  let resolve;
  let calls = 0;
  const {controller} = harness({getRanking: async () => {
    calls += 1;
    return new Promise((done) => { resolve = done; });
  }});
  const first = controller.loadRanking();
  await controller.loadRanking();
  resolve([]);
  await first;
  assert.equal(calls, 1);
});

test('área live lê a chave tv do estado público', () => {
  assert.equal(publicStateKey('live'), 'tv');
  assert.equal(publicStateKey('stands'), 'stands');
  assert.equal(publicStateKey('ranking'), 'ranking');
  assert.equal(publicStateKey('raffle'), 'raffle');
});


test('TV respeita Retry-After e libera as outras abas', async (t) => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  let calls = 0;
  const {controller} = harness({getTv: async () => {
    calls++;
    if (calls === 1) throw new AdventureApiError('Aguarde', 429, 'rate_limit', 30);
    return {schedule: [], leaderboard: [], raffle: null};
  }});
  await controller.loadTv();
  now += 15000;
  await controller.loadTv();
  assert.equal(calls, 1);
  await controller.loadRanking();
  assert.equal(controller.getState().status.ranking, 'ready');
  now += 15000;
  await controller.loadTv();
  assert.equal(calls, 2);
  assert.equal(controller.getState().status.tv, 'ready');
});
