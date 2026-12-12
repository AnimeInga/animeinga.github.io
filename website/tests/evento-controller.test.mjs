import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEventController} from '../src/lib/evento-controller.ts';
import {EVENT_FEATURES} from '../src/lib/evento-features.ts';

const allEnabled = () => Object.fromEntries(EVENT_FEATURES.map((feature) => [feature, true]));
const storage = {getItem: () => null, setItem: () => {}, removeItem: () => {}};

function harness(responses = []) {
  const calls = [];
  const states = [];
  const api = {
    getConfig: async () => {
      calls.push('/config');
      const response = responses.length ? responses.shift() : allEnabled();
      if (response instanceof Error) throw response;
      return response.features ? response : {features: response};
    },
  };
  const controller = createEventController({api, storage, onStateChange: (state) => states.push(state)});
  return {controller, calls, states};
}

test('inicialização consulta somente config e oferece áreas públicas e login', async () => {
  const {controller, calls} = harness();
  await controller.restore();
  assert.deepEqual(calls, ['/config']);
  assert.equal(controller.getState().configStatus, 'ready');
  assert.deepEqual(controller.getState().areas, ['login', 'live', 'stands', 'ranking', 'raffle']);
  assert.equal(controller.getState().activeArea, 'login');
  assert.equal(controller.getState().authenticated, false);
});

test('configuração guarda o prefixo de participante normalizado', async () => {
  const {controller, calls} = harness([{features: allEnabled(), participantPrefix: 'xy'}]);
  await controller.restore();
  assert.equal(controller.getState().participantPrefix, 'XY');
  assert.deepEqual(calls, ['/config']);
});

test('configuração sem prefixo válido mantém AV', async () => {
  const {controller} = harness([{features: allEnabled(), participantPrefix: 'X-1'}]);
  await controller.restore();
  assert.equal(controller.getState().participantPrefix, 'AV');
});

test('adulto autenticado recebe áreas privadas; menor não recebe perfil', async () => {
  const {controller} = harness();
  await controller.restore();
  controller.setSession({authenticated: true, ageGroup: 'ADULT'});
  assert.deepEqual(controller.getState().areas, ['passport', 'quests', 'live', 'stands', 'ranking', 'raffle', 'content', 'quizzes', 'profile']);
  assert.equal(controller.getState().activeArea, 'passport');
  controller.setSession({authenticated: true, ageGroup: 'MINOR'});
  assert.equal(controller.getState().areas.includes('profile'), false);
  controller.setSession({authenticated: true, ageGroup: null});
  assert.equal(controller.getState().areas.includes('profile'), false);
});

test('área indisponível não pode ser ativada', async () => {
  const {controller} = harness();
  await controller.restore();
  controller.activate('profile');
  assert.equal(controller.getState().activeArea, 'login');
  controller.activate('live');
  assert.equal(controller.getState().activeArea, 'live');
});

test('403 consulta config novamente, oculta recurso e escolhe área disponível', async () => {
  const disabled = {...allEnabled(), RANKING: false};
  const {controller, calls} = harness([allEnabled(), disabled]);
  await controller.restore();
  controller.activate('ranking');
  await controller.recover('RANKING');
  assert.equal(calls.length, 2);
  assert.equal(controller.getState().features.RANKING, false);
  assert.equal(controller.getState().areas.includes('ranking'), false);
  assert.equal(controller.getState().activeArea, 'login');
});

test('403 oculta recurso mesmo se uma config desatualizada ainda o ativar', async () => {
  const {controller} = harness([allEnabled(), allEnabled()]);
  await controller.restore();
  controller.activate('ranking');
  await controller.recover('RANKING');
  assert.equal(controller.getState().features.RANKING, false);
  assert.equal(controller.getState().areas.includes('ranking'), false);
});

test('falha de config mostra erro recuperável sem loop e limpa áreas', async () => {
  const {controller, calls} = harness([new Error('offline')]);
  await controller.restore();
  assert.equal(calls.length, 1);
  assert.equal(controller.getState().configStatus, 'error');
  assert.deepEqual(controller.getState().areas, []);
  assert.equal(controller.getState().activeArea, null);
  assert.match(controller.getState().notice.message, /configuração|conectar/i);
});


test('quests depende das flags ACCOUNTS e QUESTS', async () => {
  const {controller} = harness([{...allEnabled(), QUESTS: false}]);
  await controller.restore();
  controller.setSession({authenticated: true, ageGroup: 'ADULT'});
  assert.equal(controller.getState().areas.includes('quests'), false);
  assert.equal(controller.getState().activeArea, 'passport');
});

test('quests aparece somente autenticado quando habilitado', async () => {
  const {controller} = harness();
  await controller.restore();
  assert.equal(controller.getState().areas.includes('quests'), false);
  controller.setSession({authenticated: true, ageGroup: 'ADULT'});
  assert.equal(controller.getState().areas.includes('quests'), true);
  controller.activate('quests');
  assert.equal(controller.getState().activeArea, 'quests');
});
