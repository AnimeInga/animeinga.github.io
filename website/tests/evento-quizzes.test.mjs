import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AdventureApiError} from '../src/lib/aventureiro-api.ts';
import {createQuizController} from '../src/lib/evento-quizzes.ts';

const quiz = {
  id: 1,
  title: 'Quiz da Guilda',
  standId: 10,
  standName: 'Guilda',
  unlockMode: 'PUBLIC',
  answerXp: 5,
  correctXp: 10,
  unlocked: true,
  questions: [{
    id: 99,
    position: 1,
    questionText: 'Qual é a cor da Guilda?',
    options: [
      {id: 'A', text: 'Vermelho'},
      {id: 'B', text: 'Verde'},
      {id: 'C', text: 'Azul'},
      {id: 'D', text: 'Amarelo'},
    ],
    selectedOptionId: null,
    correct: null,
  }],
};

function harness(overrides = {}) {
  const calls = [];
  const recovered = [];
  const expired = [];
  const progress = [];
  const api = {
    getQuizzes: async () => [quiz],
    answerQuiz: async (...args) => { calls.push(args); return {ok: true, correct: true, earnedXp: 15}; },
    ...overrides,
  };
  const controller = createQuizController({
    api,
    getToken: () => 'token',
    onStateChange: () => {},
    onForbidden: (feature) => recovered.push(feature),
    onUnauthorized: () => expired.push(true),
    onProgress: () => progress.push(true),
  });
  return {controller, calls, recovered, expired, progress};
}

test('quizzes carregam PUBLIC e LEAD_VISIT sem exigir gabarito', async () => {
  const {controller} = harness({getQuizzes: async () => [quiz, {...quiz, id: 2, unlockMode: 'LEAD_VISIT', unlocked: false}]});
  await controller.loadQuizzes();
  assert.equal(controller.getState().data[0].unlockMode, 'PUBLIC');
  assert.equal(controller.getState().data[1].unlockMode, 'LEAD_VISIT');
  assert.equal(controller.getState().data[0].questions[0].options.length, 4);
  assert.equal(controller.getState().data[0].questions[0].correct, null);
});

test('resposta usa correct e earnedXp e atualiza a pergunta', async () => {
  const {controller, calls, progress} = harness();
  await controller.loadQuizzes();
  await controller.answer(99, 'A');
  assert.deepEqual(calls[0], ['token', {questionId: 99, selectedOptionId: 'A'}]);
  const question = controller.getState().data[0].questions[0];
  assert.equal(question.selectedOptionId, 'A');
  assert.equal(question.correct, true);
  assert.match(controller.getState().notice.message, /correta/i);
  assert.match(controller.getState().notice.message, /15 XP/);
  assert.equal(progress.length, 1);
});

test('quiz bloqueado ou pergunta já respondida não faz POST', async () => {
  const {controller, calls} = harness({getQuizzes: async () => [
    {...quiz, unlocked: false},
    {...quiz, questions: [{...quiz.questions[0], id: 100, selectedOptionId: 'B'}]},
  ]});
  await controller.loadQuizzes();
  await controller.answer(99, 'A');
  assert.equal(calls.length, 0);
  assert.equal(controller.getState().notice.code, 'quiz_locked');
  await controller.answer(100, 'A');
  assert.equal(calls.length, 0);
  assert.equal(controller.getState().notice.code, 'already_answered');
});

test('submissão concorrente é bloqueada', async () => {
  let resolve;
  let calls = 0;
  const {controller} = harness({answerQuiz: async () => {
    calls += 1;
    return new Promise((done) => { resolve = done; });
  }});
  await controller.loadQuizzes();
  const first = controller.answer(99, 'A');
  await controller.answer(99, 'A');
  resolve({ok: true, correct: false, earnedXp: 5});
  await first;
  assert.equal(calls, 1);
  assert.match(controller.getState().notice.message, /incorreta/i);
});

for (const fixture of [
  {status: 401, code: 'invalid_token'},
  {status: 403, code: 'origin_not_allowed'},
  {status: 409, code: 'conflict'},
  {status: 429, code: 'too_many_attempts'},
]) {
  test(`resposta ${fixture.status} é tratada sem nova tentativa`, async () => {
    let calls = 0;
    const {controller, expired, recovered} = harness({answerQuiz: async () => {
      calls += 1;
      throw new AdventureApiError('Falha controlada.', fixture.status, fixture.code, 60);
    }});
    await controller.loadQuizzes();
    await controller.answer(99, 'A');
    assert.equal(calls, 1);
    assert.equal(controller.getState().pendingQuestionId, null);
    assert.equal(controller.getState().notice.code, fixture.code);
    if (fixture.status === 401) assert.equal(expired.length, 1);
    if (fixture.status === 403) assert.deepEqual(recovered, ['QUIZZES']);
    if (fixture.status === 429) assert.match(controller.getState().notice.message, /aguarde/i);
  });
}

test('reset remove respostas e quizzes ao trocar de conta', async () => {
  const {controller} = harness();
  await controller.loadQuizzes();
  await controller.answer(99, 'A');
  controller.reset();
  assert.equal(controller.getState().status, 'idle');
  assert.deepEqual(controller.getState().data, []);
  assert.equal(controller.getState().pendingQuestionId, null);
  assert.equal(controller.getState().notice, null);
});

test('resposta de quiz antiga não reintroduz dados após reset', async () => {
  let resolve;
  const {controller} = harness({answerQuiz: async () => new Promise((done) => { resolve = done; })});
  await controller.loadQuizzes();
  const pending = controller.answer(99, 'A');
  controller.reset();
  resolve({ok: true, correct: true, earnedXp: 15});
  await pending;
  assert.deepEqual(controller.getState().data, []);
  assert.equal(controller.getState().pendingQuestionId, null);
});
