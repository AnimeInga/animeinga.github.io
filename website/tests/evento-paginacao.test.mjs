import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdventureApi} from '../src/lib/aventureiro-api.ts';

const baseUrl = 'https://eventos.example/api/public/v1/animeinga-2026';

function json(data) {
  return new Response(JSON.stringify({data}), {status: 200, headers: {'Content-Type': 'application/json'}});
}

function page(items, pageNumber, total, pageSize = 2) {
  const totalPages = Math.ceil(total / pageSize);
  return {
    items,
    pagination: {
      page: pageNumber,
      pageSize,
      total,
      totalPages,
      hasPreviousPage: pageNumber > 1,
      hasNextPage: pageNumber < totalPages,
    },
  };
}

function harness(handler) {
  const calls = [];
  const api = createAdventureApi({
    baseUrl,
    publicKey: 'evm_pk_teste',
    fetchImpl: async (input, init) => {
      const url = new URL(input);
      calls.push(Object.assign(url, {headers: new Headers(init.headers)}));
      return json(handler(url));
    },
  });
  return {api, calls};
}

const items = (count, prefix = 'Q') => Array.from({length: count}, (_, index) => ({id: `${prefix}${index + 1}`}));

test('coleções paginadas reúnem todas as páginas sem mutar a resposta legada', async () => {
  const {api, calls} = harness((url) => {
    assert.equal(url.pathname, '/api/public/v1/animeinga-2026/quests');
    return Number(url.searchParams.get('page')) === 1 ? page(items(2), 1, 3) : page([{id: 'Q3'}], 2, 3);
  });

  assert.deepEqual(await api.getQuests(), [{id: 'Q1'}, {id: 'Q2'}, {id: 'Q3'}]);
  assert.deepEqual(calls.map((url) => `${url.pathname}${url.search}`), [
    '/api/public/v1/animeinga-2026/quests?page=1&pageSize=100',
    '/api/public/v1/animeinga-2026/quests?page=2&pageSize=100',
  ]);

  const legacy = harness(() => items(2));
  assert.deepEqual(await legacy.api.getQuests(), [{id: 'Q1'}, {id: 'Q2'}]);
});

test('progresso reúne recompensas paginadas e conserva os demais campos', async () => {
  const {api} = harness((url) => {
    const pageNumber = Number(url.searchParams.get('page'));
    return {
      totalXp: 45,
      currentLevel: null,
      nextLevel: null,
      rewards: pageNumber === 1 ? page(items(2, 'R'), 1, 3) : page([{id: 'R3'}], 2, 3),
    };
  });
  const progress = await api.getProgress('token');
  assert.equal(progress.totalXp, 45);
  assert.deepEqual(progress.rewards.map((reward) => reward.id), ['R1', 'R2', 'R3']);
});

test('conteúdo transforma talks paginadas em lista', async () => {
  const {api} = harness(() => ({
    talks: page([{id: 1, title: 'Palestra'}], 1, 1),
    nps: null,
    features: {talks: true, reviews: true, nps: true},
  }));
  const content = await api.getContent('token');
  assert.equal(content.talks[0].title, 'Palestra');
  assert.equal(content.nps, null);
});

test('sorteio do participante normaliza tickets e prêmios independentemente', async () => {
  const {api, calls} = harness((url) => {
    const pageNumber = Number(url.searchParams.get('page'));
    return {
      myTickets: pageNumber === 1 ? page([{number: 1, source: 'XP'}], 1, 3) : page([{number: 2, source: 'CHECKIN'}], 2, 3),
      myWins: pageNumber === 1 ? page([{id: 1, prizeTitle: 'Copo'}], 1, 3) : page([{id: 2, prizeTitle: 'Bottom'}], 2, 3),
    };
  });
  const raffle = await api.getParticipantRaffle('token');
  assert.equal(raffle.myTickets.length, 2);
  assert.equal(raffle.myWins.length, 2);
  assert.equal(calls.length, 3);
});

test('TV normaliza agenda, ranking e coleções internas do sorteio', async () => {
  const {api} = harness(() => ({
    event: {slug: 'animeinga-2026', name: 'AnimeIngá', location: null},
    schedule: page([{id: 1, title: 'Jojo'}], 1, 1),
    live: {mode: 'LIVE', message: null, currentTalk: null, nextTalk: null},
    leaderboard: page([{position: 1, nickname: 'Maria'}], 1, 1),
    raffle: {
      prizes: page([{id: 1, title: 'Copo'}], 1, 1),
      winners: page([{id: 1, nickname: 'Maria'}], 1, 1),
    },
  }));
  const tv = await api.getTv();
  assert.equal(tv.schedule[0].title, 'Jojo');
  assert.equal(tv.leaderboard[0].nickname, 'Maria');
  assert.equal(tv.raffle.prizes[0].title, 'Copo');
  assert.equal(tv.raffle.winners[0].nickname, 'Maria');
});

test('sorteio público transforma prêmios e ganhadores paginados em listas', async () => {
  const {api} = harness(() => ({
    prizes: page([{id: 1, title: 'Copo'}], 1, 1),
    winners: page([{id: 1, nickname: 'Maria'}], 1, 1),
  }));
  const raffle = await api.getPublicRaffle();
  assert.equal(raffle.prizes.length, 1);
  assert.equal(raffle.winners.length, 1);
});

test('envelope de coleção inválido vira erro compreensível', async () => {
  const {api} = harness(() => ({unexpected: []}));
  await assert.rejects(api.getQuests(), {code: 'invalid_response'});
});


test('inventário conserva updatedAt e normaliza itens paginados', async () => {
  const {api, calls} = harness((url) => {
    assert.equal(url.pathname, '/api/public/v1/animeinga-2026/adventurer/inventory');
    return {
      updatedAt: '2026-12-12T13:35:01.162Z',
      items: page([{id: 1, rankPosition: 1, name: 'Anel', currentQuantity: 1, position: 13}], 1, 1),
    };
  });
  const inventory = await api.getInventory('token-privado');
  assert.equal(inventory.updatedAt, '2026-12-12T13:35:01.162Z');
  assert.equal(inventory.items[0].name, 'Anel');
  assert.equal(calls[0].headers.get('Authorization'), 'Bearer token-privado');
});

test('inventário aceita array legado', async () => {
  const {api} = harness(() => ({updatedAt: '2026-12-12T13:35:01.162Z', items: [{id: 1, name: 'Anel'}]}));
  const inventory = await api.getInventory('token-privado');
  assert.equal(inventory.items.length, 1);
});
