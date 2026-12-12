import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdventureApi} from '../src/lib/aventureiro-api.ts';

function harness(responseData = {ok: true}) {
  const calls = [];
  const api = createAdventureApi({
    baseUrl: 'https://eventos.example/api/public/v1/animeinga-2026',
    publicKey: 'evm_pk_teste',
    fetchImpl: async (input, init) => {
      calls.push({url: String(input), init});
      return new Response(JSON.stringify({data: responseData}), {status: 200, headers: {'Content-Type': 'application/json'}});
    },
  });
  return {api, calls};
}

const fixtures = [
  ['getConfig', [], '/config', 'GET', false],
  ['getStands', [], '/stands', 'GET', false, undefined, []],
  ['getRanking', [], '/ranking', 'GET', false, undefined, []],
  ['getTv', [], '/tv', 'GET', false, undefined, {schedule: [], leaderboard: [], raffle: null}],
  ['getPublicRaffle', [], '/raffle', 'GET', false, undefined, {prizes: [], winners: []}],
  ['getContent', ['token'], '/adventurer/content', 'GET', true, undefined, {talks: [], nps: null, features: {talks: true, reviews: true, nps: true}}],
  ['submitReview', ['token', 'talk 1', {contentRating: 5, didacticsRating: 4, comment: 'Muito boa palestra'}], '/adventurer/talks/talk%201/reviews', 'POST', true, {contentRating: 5, didacticsRating: 4, comment: 'Muito boa palestra'}],
  ['submitNps', ['token', {score: 10, comment: 'Evento excelente'}], '/adventurer/nps', 'POST', true, {score: 10, comment: 'Evento excelente'}],
  ['getQuizzes', ['token'], '/adventurer/quizzes', 'GET', true, undefined, []],
  ['answerQuiz', ['token', {questionId: 12, selectedOptionId: 'A'}], '/adventurer/quizzes/answers', 'POST', true, {questionId: 12, selectedOptionId: 'A'}],
  ['updateConsent', ['token', true], '/adventurer/contact-consent', 'PUT', true, {consent: true}],
  ['getParticipantRaffle', ['token'], '/adventurer/raffle', 'GET', true, undefined, {myTickets: [], myWins: []}],
  ['getInventory', ['token'], '/adventurer/inventory', 'GET', true, undefined, {items: [], updatedAt: '2026-12-12T13:35:01.162Z'}],
  ['getProfile', ['token'], '/adventurer/profile', 'GET', true],
  ['updateProfile', ['token', {bio: 'Anime e tecnologia', favoriteThemes: 'Sailor Moon', contactEmail: 'pessoa@example.com'}], '/adventurer/profile', 'PUT', true, {bio: 'Anime e tecnologia', favoriteThemes: 'Sailor Moon', contactEmail: 'pessoa@example.com'}],
];

for (const [method, args, path, httpMethod, privateRoute, body, responseData] of fixtures) {
  test(`${method} usa ${httpMethod} ${path} e envelope data`, async () => {
    const {api, calls} = harness(responseData);
    assert.deepEqual(await api[method](...args), responseData ?? {ok: true});
    assert.equal(calls.length, 1);
    const {url, init} = calls[0];
    const paginated = ['getStands', 'getRanking', 'getTv', 'getPublicRaffle', 'getContent', 'getQuizzes', 'getParticipantRaffle', 'getInventory'].includes(method);
    assert.equal(url, `https://eventos.example/api/public/v1/animeinga-2026${path}${paginated ? '?page=1&pageSize=100' : ''}`);
    assert.equal(init.method, httpMethod);
    assert.equal(init.cache, 'no-store');
    assert.equal(init.headers['x-evm-key'], 'evm_pk_teste');
    assert.equal(init.headers.Authorization, privateRoute ? 'Bearer token' : undefined);
    if (body === undefined) assert.equal(init.body, undefined);
    else {
      assert.equal(init.headers['Content-Type'], 'application/json');
      assert.deepEqual(JSON.parse(init.body), body);
    }
  });
}

test('resposta de quiz usa correct e earnedXp sem exigir correctOptionId', async () => {
  const result = {ok: true, correct: true, earnedXp: 15};
  const api = createAdventureApi({
    baseUrl: 'https://eventos.example',
    publicKey: 'evm_pk_teste',
    fetchImpl: async () => new Response(JSON.stringify({data: result}), {status: 200}),
  });
  assert.deepEqual(await api.answerQuiz('token', {questionId: 1, selectedOptionId: 'B'}), result);
});
