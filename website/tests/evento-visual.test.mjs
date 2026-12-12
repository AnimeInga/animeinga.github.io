import {test} from 'node:test';
import assert from 'node:assert/strict';

import {splitRanking, standInitials} from '../src/lib/evento-visual.ts';

test('iniciais usam as duas primeiras letras significativas do nome', () => {
  assert.equal(standInitials('Central da Guilda'), 'CG');
  assert.equal(standInitials('Palco'), 'PA');
});

test('iniciais removem acentos e usam maiúsculas', () => {
  assert.equal(standInitials('animeingá tech'), 'AT');
});

test('nome vazio retorna marcador de ausência', () => {
  assert.equal(standInitials(''), '??');
});

test('ranking fora de ordem é ordenado por posição numérica', () => {
  const entries = [
    {position: 3, name: 'Terceiro'},
    {position: 1, name: 'Primeiro'},
    {position: 2, name: 'Segundo'},
  ];

  const {podium, remaining} = splitRanking(entries);

  assert.deepEqual(podium, [
    {position: 1, name: 'Primeiro'},
    {position: 2, name: 'Segundo'},
    {position: 3, name: 'Terceiro'},
  ]);
  assert.deepEqual(remaining, []);
});

test('pódio separa os três primeiros e o restante fica fora dele', () => {
  const entries = [1, 2, 3, 4, 5].map((position) => ({position, name: `E${position}`}));

  const {podium, remaining} = splitRanking(entries);

  assert.deepEqual(
    podium.map((entry) => entry.position),
    [1, 2, 3],
  );
  assert.deepEqual(
    remaining.map((entry) => entry.position),
    [4, 5],
  );
});

test('ranking com duas entradas preenche apenas o pódio', () => {
  const entries = [
    {position: 2, name: 'Segundo'},
    {position: 1, name: 'Primeiro'},
  ];

  const {podium, remaining} = splitRanking(entries);

  assert.deepEqual(podium.map((entry) => entry.position), [1, 2]);
  assert.deepEqual(remaining, []);
});

test('ranking vazio retorna pódio e restante vazios', () => {
  assert.deepEqual(splitRanking([]), {podium: [], remaining: []});
});

test('entrada não é mutada pela ordenação', () => {
  const entries = [
    {position: 3, name: 'Terceiro'},
    {position: 1, name: 'Primeiro'},
    {position: 2, name: 'Segundo'},
  ];
  const original = [...entries];

  splitRanking(entries);

  assert.deepEqual(entries, original);
});
