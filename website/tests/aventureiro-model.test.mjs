import {test} from 'node:test';
import assert from 'node:assert/strict';

import {
  buildPassport,
  filterQuests,
  formatCapacity,
  formatInventoryQuantity,
  formatQuestStatus,
  formatRewardStatus,
  formatQuestSummary,
  formatValidation,
  mergeQuests,
  normalizeCredentials,
  shouldShowQuestEmpty,
} from '../src/lib/aventureiro-model.ts';

function makeQuest(overrides = {}) {
  return {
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
    ...overrides,
  };
}

test('credenciais normalizam código curto e senha numérica válida', () => {
  assert.deepEqual(normalizeCredentials(' av-1 ', '0427'), {
    valid: true,
    credentials: {publicCode: 'AV-00001', password: '0427'},
  });
});

test('código aceita prefixo personalizado e normaliza sua caixa', () => {
  assert.deepEqual(normalizeCredentials(' xy-42 ', '0427', 'xy'), {
    valid: true,
    credentials: {publicCode: 'XY-00042', password: '0427'},
  });
});

test('prefixo inválido usa AV como fallback', () => {
  assert.deepEqual(normalizeCredentials('av-7', '0427', 'X-1'), {
    valid: true,
    credentials: {publicCode: 'AV-00007', password: '0427'},
  });
});

test('prefixo personalizado incorreto mantém o erro no campo do código', () => {
  assert.deepEqual(normalizeCredentials('AV-00001', '0427', 'XY'), {
    valid: false,
    field: 'publicCode',
    message: 'Informe o código no formato XY-00001.',
  });
});

test('senha inválida mantém o erro na senha com prefixo personalizado', () => {
  assert.deepEqual(normalizeCredentials('XY-00001', '123', 'XY'), {
    valid: false,
    field: 'password',
    message: 'A senha deve conter exatamente 4 números.',
  });
});

test('código precisa ter prefixo AV e até cinco dígitos', () => {
  for (const publicCode of ['XX-00001', 'AV-', 'AV-123456', 'AV00001']) {
    assert.deepEqual(normalizeCredentials(publicCode, '0427'), {
      valid: false,
      field: 'publicCode',
      message: 'Informe o código no formato AV-00001.',
    });
  }
});

test('senha precisa ter exatamente quatro números', () => {
  for (const password of ['', '123', '12345', '12345678', '123a', ' 0427']) {
    assert.deepEqual(normalizeCredentials('AV-00001', password), {
      valid: false,
      field: 'password',
      message: 'A senha deve conter exatamente 4 números.',
    });
  }
});

test('passaporte reúne nome, código, nível, XP e progresso até o próximo nível', () => {
  const passport = buildPassport(
    {name: 'Maria', publicCode: 'AV-00001'},
    {
      totalXp: 15,
      currentLevel: {id: 1, name: 'Aprendiz', minXp: 0},
      nextLevel: {id: 2, name: 'Iniciante', minXp: 30},
      rewards: [],
    },
  );

  assert.deepEqual(passport, {
    name: 'Maria',
    publicCode: 'AV-00001',
    totalXp: 15,
    levelName: 'Aprendiz',
    nextLevelName: 'Iniciante',
    nextLevelMinXp: 30,
    progressPercent: 50,
    ageGroup: null,
    contactConsent: false,
    rewards: [],
  });
});

test('progresso fica entre 0 e 100 e nível máximo aparece completo', () => {
  const base = {
    totalXp: 10,
    currentLevel: {id: 2, name: 'Iniciante', minXp: 20},
    nextLevel: {id: 3, name: 'Veterano', minXp: 40},
    rewards: [],
  };
  assert.equal(buildPassport({}, base).progressPercent, 0);
  assert.equal(buildPassport({}, {...base, totalXp: 80}).progressPercent, 100);
  assert.deepEqual(
    buildPassport({}, {...base, totalXp: 80, nextLevel: null}),
    {
      name: 'Aventureiro',
      publicCode: '',
      totalXp: 80,
      levelName: 'Iniciante',
      nextLevelName: null,
      nextLevelMinXp: null,
      progressPercent: 100,
      ageGroup: null,
      contactConsent: false,
      rewards: [],
    },
  );
});

test('recompensas conservam elegibilidade, estoque e retirada informados pela API', () => {
  const rewards = [
    {id: 1, title: 'Bottom', levelName: 'Aprendiz', minXp: 0, eligible: true, alreadyRedeemed: false, remainingToday: 4},
    {id: 2, title: 'Copo', levelName: 'Iniciante', minXp: 30, eligible: true, alreadyRedeemed: false, remainingToday: 0},
    {id: 3, title: 'Adesivo', levelName: 'Aprendiz', minXp: 0, eligible: true, alreadyRedeemed: true, remainingToday: 3},
  ];
  const passport = buildPassport({}, {totalXp: 30, currentLevel: null, nextLevel: null, rewards});
  assert.deepEqual(passport.rewards, rewards);
  assert.deepEqual(buildPassport({}, {totalXp: 0, rewards: []}).rewards, []);
});

test('merge associa conclusões por questId e por quest.id sem duplicar o catálogo', () => {
  const catalog = [makeQuest(), makeQuest({id: 2, code: 'APRENDIZ-02', title: 'Pose de JoJo'})];
  const ownQuests = [
    {questId: 1, completedAt: '2026-12-12T14:00:00.000Z', proofSubmitted: true},
    {quest: {id: 2}, completed: true, validatedAt: '2026-12-12T15:00:00.000Z'},
  ];

  const result = mergeQuests(catalog, ownQuests);
  assert.equal(result.length, 2);
  assert.equal(result[0].completed, true);
  assert.equal(result[0].completedAt, '2026-12-12T14:00:00.000Z');
  assert.equal(result[0].proofSubmitted, true);
  assert.equal(result[1].completed, true);
  assert.equal(result[1].completedAt, '2026-12-12T15:00:00.000Z');
  assert.equal(mergeQuests(catalog, [])[0].completed, false);
});

test('filtros combinam busca sem acentos, pendência, nível e estande', () => {
  const quests = mergeQuests([
    makeQuest(),
    makeQuest({id: 2, code: 'INICIANTE-01', title: 'Mostre um talento', levelId: 2, standName: 'Guilda', xpReward: 10}),
    makeQuest({id: 3, code: 'INICIANTE-02', title: 'Cante no karaokê', levelId: 2, standName: 'Animeke', xpReward: 10}),
  ], [{questId: 2, completed: true}]);

  assert.deepEqual(filterQuests(quests, {query: 'karaoke', status: 'all', level: 'all', stand: 'all'}).map((q) => q.id), [3]);
  assert.deepEqual(filterQuests(quests, {query: '', status: 'pending', level: 2, stand: 'Animeke'}).map((q) => q.id), [3]);
  assert.deepEqual(filterQuests(quests, {query: '', status: 'completed', level: 2, stand: 'all'}).map((q) => q.id), [2]);
  assert.deepEqual(filterQuests(quests, {query: 'inexistente', status: 'all', level: 'all', stand: 'all'}), []);
});

test('vagas e limites têm textos explícitos para todos os formatos', () => {
  assert.equal(formatCapacity(makeQuest()), 'Vagas ilimitadas');
  assert.equal(formatCapacity(makeQuest({capacity: 20, spotsLeft: 1})), '1 de 20 vagas restantes');
  assert.equal(formatCapacity(makeQuest({spotsLeft: 0})), 'Nenhuma vaga restante');
  assert.equal(formatCapacity(makeQuest({completionLimit: 50, limitScope: 'DAY'})), '50 vagas por dia');
  assert.equal(formatCapacity(makeQuest({completionLimit: 2, limitScope: 'EVENT'})), '2 vagas no evento');
  assert.equal(formatCapacity(makeQuest({available: false})), 'Indisponível no momento');
});

test('forma de validação não repete o rótulo quando foto já é a prova', () => {
  assert.equal(formatValidation(makeQuest()), 'Foto');
  assert.equal(formatValidation(makeQuest({proofLabel: 'Publicação'})), 'Foto — Publicação');
  assert.equal(formatValidation(makeQuest({validationMode: 'STAMP', proofLabel: 'Carimbo'})), 'Presencial — Carimbo');
});

test('resumo de quests usa singular e plural corretamente', () => {
  assert.equal(formatQuestSummary(3, 1), '1 concluída · 2 pendentes');
  assert.equal(formatQuestSummary(1, 1), '1 concluída · nenhuma pendente');
  assert.equal(formatQuestSummary(2, 0), 'Nenhuma concluída · 2 pendentes');
});

test('estado vazio só aparece quando uma consulta pronta não tem resultados', () => {
  assert.equal(shouldShowQuestEmpty('ready', 0), true);
  assert.equal(shouldShowQuestEmpty('ready', 2), false);
  assert.equal(shouldShowQuestEmpty('loading', 0), false);
  assert.equal(shouldShowQuestEmpty('error', 0), false);
  assert.equal(shouldShowQuestEmpty('idle', 0), false);
});

test('passaporte conserva faixa etária e consentimento do participante', () => {
  const passport = buildPassport(
    {nickname: 'Maria', publicCode: 'AV-00001', ageGroup: 'ADULT', contactConsent: true},
    {totalXp: 0, currentLevel: null, nextLevel: null, rewards: []},
  );
  assert.equal(passport.name, 'Maria');
  assert.equal(passport.ageGroup, 'ADULT');
  assert.equal(passport.contactConsent, true);
});


test('retirada só é anunciada quando liberada pela API e com estoque', () => {
  const reward = {active: true, eligible: true, canRedeem: true, alreadyRedeemed: false, remainingToday: 1};
  assert.equal(formatRewardStatus(reward), 'Últimas unidades · retirada presencial');
  assert.equal(formatRewardStatus({...reward, remainingToday: 5}), 'Últimas unidades · retirada presencial');
  assert.equal(formatRewardStatus({...reward, remainingToday: 6}), 'Disponível para retirada presencial');
  assert.equal(formatRewardStatus({...reward, canRedeem: false}), 'Retirada indisponível no momento');
  assert.equal(formatRewardStatus({...reward, active: false}), 'Indisponível no momento');
  assert.equal(formatRewardStatus({...reward, eligible: false}), 'Ainda não elegível');
  assert.equal(formatRewardStatus({...reward, remainingToday: 0}), 'Esgotado hoje');
  assert.equal(formatRewardStatus({...reward, alreadyRedeemed: true, remainingToday: 0}), 'Já retirado com a equipe');
});

test('quest concluída mantém o selo mesmo após o encerramento das vagas', () => {
  const quest = makeQuest({spotsLeft: 0});
  assert.equal(formatQuestStatus(quest, true), 'Indisponível');
  assert.equal(formatQuestStatus({...quest, completed: true, available: false}, true), 'Concluída');
  assert.equal(formatQuestStatus(makeQuest(), true), 'Pendente');
});


test('quantidade do inventário diferencia esgotado, singular e plural', () => {
  assert.equal(formatInventoryQuantity(0), 'Esgotado');
  assert.equal(formatInventoryQuantity(1), '1 unidade');
  assert.equal(formatInventoryQuantity(4), '4 unidades');
});
