import {test} from 'node:test';
import assert from 'node:assert/strict';

import {formatEventTimeRange, formatInventoryTimestamp, ticketSourceLabel} from '../src/lib/evento-format.ts';

test('intervalo no mesmo dia mostra data, início e fim no fuso do evento', () => {
  assert.equal(
    formatEventTimeRange('2026-12-12T17:00:00.000Z', '2026-12-12T18:00:00.000Z'),
    '12/12 · 14h00–15h00',
  );
});

test('intervalo entre dias repete a data no horário final', () => {
  assert.equal(
    formatEventTimeRange('2026-12-13T02:00:00.000Z', '2026-12-13T04:30:00.000Z'),
    '12/12 · 23h00 – 13/12 · 01h30',
  );
});

test('datas ausentes ou inválidas não produzem texto quebrado', () => {
  assert.equal(formatEventTimeRange('', '2026-12-12T18:00:00.000Z'), '');
  assert.equal(formatEventTimeRange('2026-12-12T17:00:00.000Z'), '');
  assert.equal(formatEventTimeRange('data inválida', '2026-12-12T18:00:00.000Z'), '');
  assert.equal(formatEventTimeRange('2026-12-12T17:00:00.000Z', 'data inválida'), '');
});

test('origem do ticket usa rótulo compreensível', () => {
  assert.equal(ticketSourceLabel('CHECKIN'), 'Credenciamento');
  assert.equal(ticketSourceLabel('XP'), 'XP');
});


test('inventário usa timestamp no fuso do evento e ignora data inválida', () => {
  assert.equal(formatInventoryTimestamp('2026-12-12T13:35:01.162Z'), '12/12 · 10h35');
  assert.equal(formatInventoryTimestamp('data inválida'), '');
  assert.equal(formatInventoryTimestamp(''), '');
});
