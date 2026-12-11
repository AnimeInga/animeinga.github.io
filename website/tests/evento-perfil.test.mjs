import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AdventureApiError} from '../src/lib/aventureiro-api.ts';
import {createProfileController} from '../src/lib/evento-perfil.ts';
import {EVENT_FEATURES} from '../src/lib/evento-features.ts';

const enabled = Object.fromEntries(EVENT_FEATURES.map((feature) => [feature, true]));

function harness(overrides = {}, context = {}) {
  const calls = [];
  const recovered = [];
  const expired = [];
  const consentUpdates = [];
  const api = {
    getProfile: async () => ({bio: 'Anime e tecnologia', favoriteThemes: 'Sailor Moon', contactEmail: 'pessoa@example.com', profileCompleted: true}),
    updateProfile: async (...args) => { calls.push(['updateProfile', ...args]); return {ok: true}; },
    updateConsent: async (...args) => { calls.push(['updateConsent', ...args]); return {ok: true, consent: args[1]}; },
    getParticipantRaffle: async () => ({
      prizes: [], winners: [],
      myTickets: [{number: 42, source: 'XP'}],
      myWins: [{id: 1, prizeId: 2, prizeTitle: 'Bottom', ticketNumber: 42, drawnAt: '2026-12-12T18:00:00.000Z'}],
    }),
    ...overrides,
  };
  const controller = createProfileController({
    api,
    getToken: () => 'token',
    getContext: () => ({ageGroup: 'ADULT', contactConsent: false, features: enabled, ...context}),
    onStateChange: () => {},
    onForbidden: (feature) => recovered.push(feature),
    onUnauthorized: () => expired.push(true),
    onConsent: (consent) => consentUpdates.push(consent),
  });
  return {controller, calls, recovered, expired, consentUpdates};
}

test('adulto carrega e atualiza bio, temas e e-mail', async () => {
  const {controller, calls} = harness();
  await controller.loadProfile();
  assert.equal(controller.getState().profile.contactEmail, 'pessoa@example.com');
  const input = {bio: 'Nova bio', favoriteThemes: 'Anime', contactEmail: ''};
  await controller.updateProfile(input);
  assert.deepEqual(calls[0], ['updateProfile', 'token', input]);
  assert.equal(controller.getState().profile.profileCompleted, true);
  assert.equal(controller.getState().notice.code, 'profile_success');
});

test('perfil valida limites e e-mail sem chamar a API', async () => {
  const {controller, calls} = harness();
  await controller.updateProfile({bio: 'x'.repeat(501)});
  await controller.updateProfile({contactEmail: 'invalido'});
  assert.equal(calls.length, 0);
  assert.equal(controller.getState().notice.code, 'invalid_input');
});

for (const ageGroup of ['MINOR', null]) {
  test(`faixa ${ageGroup} não chama perfil nem consentimento`, async () => {
    const {controller, calls} = harness({}, {ageGroup});
    await controller.loadProfile();
    await controller.updateProfile({bio: 'Não permitido'});
    await controller.updateConsent(true);
    assert.equal(calls.length, 0);
    assert.equal(controller.getState().profile, null);
  });
}

test('recursos desligados não são chamados', async () => {
  const {controller, calls} = harness({}, {features: {...enabled, ADULT_PROFILE: false, LEADS: false}});
  await controller.loadProfile();
  await controller.updateConsent(true);
  assert.equal(calls.length, 0);
});

test('consentimento usa o valor retornado e atualiza a shell', async () => {
  const {controller, calls, consentUpdates} = harness({updateConsent: async (...args) => {
    calls.push(['updateConsent', ...args]);
    return {ok: true, consent: false};
  }});
  await controller.updateConsent(true);
  assert.deepEqual(calls[0], ['updateConsent', 'token', true]);
  assert.equal(controller.getState().contactConsent, false);
  assert.deepEqual(consentUpdates, [false]);
});

test('sorteio do participante retorna tickets e prêmios próprios', async () => {
  const {controller} = harness();
  await controller.loadParticipantRaffle();
  assert.equal(controller.getState().raffle.myTickets[0].number, 42);
  assert.equal(controller.getState().raffle.myWins[0].prizeTitle, 'Bottom');
  assert.equal(controller.getState().raffleStatus, 'ready');
});

test('sorteio vazio mantém listas vazias', async () => {
  const {controller} = harness({getParticipantRaffle: async () => ({prizes: [], winners: [], myTickets: [], myWins: []})});
  await controller.loadParticipantRaffle();
  assert.deepEqual(controller.getState().raffle.myTickets, []);
  assert.deepEqual(controller.getState().raffle.myWins, []);
});

for (const fixture of [
  {status: 400, code: 'bad_request', feature: null},
  {status: 401, code: 'invalid_token', feature: null},
  {status: 403, code: 'origin_not_allowed', feature: 'ADULT_PROFILE'},
  {status: 409, code: 'conflict', feature: null},
  {status: 429, code: 'too_many_attempts', feature: null},
]) {
  test(`perfil trata ${fixture.status} sem repetir escrita`, async () => {
    let calls = 0;
    const {controller, expired, recovered} = harness({updateProfile: async () => {
      calls += 1;
      throw new AdventureApiError('Falha controlada.', fixture.status, fixture.code, 60);
    }});
    await controller.updateProfile({bio: 'Teste'});
    assert.equal(calls, 1);
    assert.equal(controller.getState().pendingAction, null);
    assert.equal(controller.getState().notice.code, fixture.code);
    if (fixture.status === 401) assert.equal(expired.length, 1);
    if (fixture.feature) assert.deepEqual(recovered, [fixture.feature]);
    if (fixture.status === 429) assert.match(controller.getState().notice.message, /aguarde/i);
  });
}

test('atualização concorrente de perfil é bloqueada', async () => {
  let resolve;
  let calls = 0;
  const {controller} = harness({updateProfile: async () => {
    calls += 1;
    return new Promise((done) => { resolve = done; });
  }});
  const first = controller.updateProfile({bio: 'Teste'});
  await controller.updateProfile({bio: 'Teste'});
  resolve({ok: true});
  await first;
  assert.equal(calls, 1);
});

test('reset remove perfil, consentimento e tickets ao trocar de conta', async () => {
  const {controller} = harness();
  await controller.loadProfile();
  await controller.loadParticipantRaffle();
  await controller.updateConsent(true);
  controller.reset();
  assert.equal(controller.getState().profileStatus, 'idle');
  assert.equal(controller.getState().raffleStatus, 'idle');
  assert.equal(controller.getState().profile, null);
  assert.equal(controller.getState().raffle, null);
  assert.equal(controller.getState().contactConsent, false);
  assert.equal(controller.getState().pendingAction, null);
});

test('resposta antiga de perfil não reintroduz dados após reset', async () => {
  let resolve;
  const {controller} = harness({updateProfile: async () => new Promise((done) => { resolve = done; })});
  const pending = controller.updateProfile({bio: 'Antigo'});
  controller.reset();
  resolve({ok: true});
  await pending;
  assert.equal(controller.getState().profile, null);
  assert.equal(controller.getState().pendingAction, null);
});
