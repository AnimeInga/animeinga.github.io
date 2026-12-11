import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AdventureApiError} from '../src/lib/aventureiro-api.ts';
import {createContentController} from '../src/lib/evento-conteudo.ts';

const talk = {
  id: 1,
  title: 'Cultura pop no Brasil',
  speakerName: 'Maria',
  speakerRole: 'Pesquisadora',
  startsAt: '2026-12-12T15:00:00.000Z',
  endsAt: '2026-12-12T16:00:00.000Z',
  position: 1,
  myReview: null,
};

function harness(overrides = {}) {
  const calls = [];
  const recovered = [];
  const expired = [];
  const progress = [];
  const api = {
    getContent: async () => ({talks: [talk], nps: null, features: {talks: true, reviews: true, nps: true}}),
    submitReview: async (...args) => { calls.push(args); return {ok: true, earnedXp: 50}; },
    submitNps: async (...args) => { calls.push(args); return {ok: true, earnedXp: 100}; },
    ...overrides,
  };
  const controller = createContentController({
    api,
    getToken: () => 'token',
    onStateChange: () => {},
    onForbidden: (feature) => recovered.push(feature),
    onUnauthorized: () => expired.push(true),
    onProgress: () => progress.push(true),
  });
  return {controller, calls, recovered, expired, progress};
}

test('conteúdo carrega talks, avaliações e NPS no estado', async () => {
  const {controller} = harness();
  await controller.loadContent();
  assert.equal(controller.getState().status, 'ready');
  assert.equal(controller.getState().data.talks[0].title, 'Cultura pop no Brasil');
  assert.equal(controller.getState().data.nps, null);
  assert.equal(controller.getState().data.features.reviews, true);
});

test('avaliação válida atualiza myReview e informa XP retornado', async () => {
  const {controller, calls, progress} = harness();
  await controller.loadContent();
  const input = {contentRating: 5, didacticsRating: 4, comment: 'Conteúdo realmente muito esclarecedor'};
  await controller.submitReview(1, input);
  assert.deepEqual(calls[0], ['token', 1, input]);
  assert.deepEqual(controller.getState().data.talks[0].myReview, input);
  assert.match(controller.getState().notice.message, /50 XP/);
  assert.equal(progress.length, 1);
});

test('comentário de avaliação precisa ter quatro palavras quando preenchido', async () => {
  const {controller, calls} = harness();
  await controller.submitReview(1, {contentRating: 5, didacticsRating: 5, comment: 'Muito boa'});
  assert.equal(calls.length, 0);
  assert.equal(controller.getState().notice.code, 'invalid_input');
});

test('NPS aceita 0–10, conserva comentário e usa earnedXp', async () => {
  const {controller, calls} = harness();
  await controller.loadContent();
  await controller.submitNps({score: 10, comment: 'Quero voltar no próximo ano'});
  assert.deepEqual(calls[0], ['token', {score: 10, comment: 'Quero voltar no próximo ano'}]);
  assert.deepEqual(controller.getState().data.nps, {score: 10, comment: 'Quero voltar no próximo ano'});
  assert.match(controller.getState().notice.message, /100 XP/);
  await controller.submitNps({score: 11});
  assert.equal(calls.length, 1);
});

test('409 informa duplicidade sem repetir a escrita', async () => {
  let calls = 0;
  const {controller} = harness({submitNps: async () => {
    calls += 1;
    throw new AdventureApiError('NPS já respondido.', 409, 'conflict');
  }});
  await controller.submitNps({score: 8});
  assert.equal(controller.getState().notice.code, 'conflict');
  assert.match(controller.getState().notice.message, /já respondido/i);
  assert.equal(calls, 1);
});

test('429 informa espera e bloqueia submissão concorrente', async () => {
  let resolve;
  let calls = 0;
  const {controller} = harness({submitNps: async () => {
    calls += 1;
    if (calls === 1) return new Promise((done) => { resolve = done; });
    return {ok: true, earnedXp: 100};
  }});
  const first = controller.submitNps({score: 9});
  await controller.submitNps({score: 9});
  resolve({ok: true, earnedXp: 100});
  await first;
  assert.equal(calls, 1);

  await controller.submitNps({score: 9});
  assert.equal(calls, 2);
});

test('429 tem mensagem de espera e não agenda nova tentativa', async () => {
  const {controller} = harness({submitNps: async () => {
    throw new AdventureApiError('Muitas escritas.', 429, 'too_many_attempts', 60);
  }});
  await controller.submitNps({score: 9});
  assert.match(controller.getState().notice.message, /aguarde/i);
  assert.equal(controller.getState().pendingAction, null);
});

test('401 expira a sessão e 403 recupera a feature correta', async () => {
  const {controller, expired, recovered} = harness({
    getContent: async () => { throw new AdventureApiError('Expirado.', 401, 'invalid_token'); },
    submitReview: async () => { throw new AdventureApiError('Desativado.', 403, 'origin_not_allowed'); },
  });
  await controller.loadContent();
  await controller.submitReview(1, {contentRating: 5, didacticsRating: 5});
  assert.equal(expired.length, 1);
  assert.deepEqual(recovered, ['TALK_REVIEWS']);
});

test('reset remove talks, avaliações e NPS ao trocar de conta', async () => {
  const {controller} = harness();
  await controller.loadContent();
  await controller.submitNps({score: 10});
  controller.reset();
  assert.equal(controller.getState().status, 'idle');
  assert.deepEqual(controller.getState().data.talks, []);
  assert.equal(controller.getState().data.nps, null);
  assert.equal(controller.getState().pendingAction, null);
  assert.equal(controller.getState().notice, null);
});

test('resposta antiga em trânsito não reintroduz dados após reset', async () => {
  let resolve;
  const {controller} = harness({submitNps: async () => new Promise((done) => { resolve = done; })});
  await controller.loadContent();
  const pending = controller.submitNps({score: 10});
  controller.reset();
  resolve({ok: true, earnedXp: 100});
  await pending;
  assert.equal(controller.getState().data.nps, null);
  assert.equal(controller.getState().pendingAction, null);
});
