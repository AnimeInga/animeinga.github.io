import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  eventDayAt,
  parseScheduleEventTiming,
  scheduleSelectionAt,
  timelineFor,
} from '../src/lib/cronograma-time.ts';

const at = (iso) => new Date(iso);

test('interpreta intervalos e horários únicos no fuso do evento', () => {
  assert.deepEqual(parseScheduleEventTiming('12/12/2026', '14h00–15h00'), {
    kind: 'range',
    start: Date.parse('2026-12-12T14:00:00-03:00'),
    end: Date.parse('2026-12-12T15:00:00-03:00'),
  });
  assert.deepEqual(parseScheduleEventTiming('12/12/2026', '13h00'), {
    kind: 'point',
    start: Date.parse('2026-12-12T13:00:00-03:00'),
    end: null,
  });
  assert.deepEqual(parseScheduleEventTiming('12/12/2026', '14h'), {
    kind: 'point',
    start: Date.parse('2026-12-12T14:00:00-03:00'),
    end: null,
  });
});

test('classifica período do dia e informações sem horário fechado', () => {
  assert.deepEqual(parseScheduleEventTiming('12/12/2026', 'Durante o dia'), {
    kind: 'all-day',
    start: Date.parse('2026-12-12T10:00:00-03:00'),
    end: Date.parse('2026-12-12T20:00:00-03:00'),
  });
  assert.deepEqual(parseScheduleEventTiming('12/12/2026', 'Horário a confirmar'), {
    kind: 'unscheduled',
    start: null,
    end: null,
  });
  assert.deepEqual(parseScheduleEventTiming('12/12/2026', 'Da abertura até 30 minutos antes da próxima sessão'), {
    kind: 'info',
    start: null,
    end: null,
  });
});

test('seleciona o dia pelo fuso de Maringá mesmo com dispositivo em UTC', () => {
  assert.equal(eventDayAt(at('2026-12-12T16:00:00Z')), 'sabado');
  assert.equal(eventDayAt(at('2026-12-13T02:59:59Z')), 'sabado');
  assert.equal(eventDayAt(at('2026-12-13T03:00:00Z')), 'domingo');
  assert.equal(eventDayAt(at('2026-12-11T15:00:00Z')), null);
  assert.equal(eventDayAt(at('2026-12-14T15:00:00Z')), null);
});

test('modo resumido acompanha a virada do dia e grade completa preserva a escolha', () => {
  assert.deepEqual(scheduleSelectionAt('sabado', 'current', at('2026-12-13T18:30:00Z')), {
    selectedDay: 'domingo',
    mode: 'current',
  });
  assert.deepEqual(scheduleSelectionAt('sabado', 'full', at('2026-12-13T18:30:00Z')), {
    selectedDay: 'sabado',
    mode: 'full',
  });
  assert.deepEqual(scheduleSelectionAt('sabado', 'current', at('2026-12-14T15:00:00Z')), {
    selectedDay: 'sabado',
    mode: 'full',
  });
});

test('timeline conserva atuais e próximos três horários com simultâneos', () => {
  const events = [
    {id: 'atual', ...parseScheduleEventTiming('12/12/2026', '13h00–14h00')},
    {id: 'dia', ...parseScheduleEventTiming('12/12/2026', 'Durante o dia')},
    {id: 'ponto-passado', ...parseScheduleEventTiming('12/12/2026', '13h00')},
    {id: '14h', ...parseScheduleEventTiming('12/12/2026', '14h00–15h00')},
    {id: '14h30-a', ...parseScheduleEventTiming('12/12/2026', '14h30')},
    {id: '14h30-b', ...parseScheduleEventTiming('12/12/2026', '14h30–15h00')},
    {id: '15h', ...parseScheduleEventTiming('12/12/2026', '15h00–16h00')},
    {id: '16h', ...parseScheduleEventTiming('12/12/2026', '16h00–17h00')},
    {id: 'confirmar', ...parseScheduleEventTiming('12/12/2026', 'Horário a confirmar')},
    {id: 'pulseiras', ...parseScheduleEventTiming('12/12/2026', 'Da abertura até 30 minutos antes da próxima sessão')},
  ];

  const timeline = timelineFor(events, at('2026-12-12T16:30:00Z'));
  assert.deepEqual(timeline.current.map((event) => event.id), ['atual', 'dia']);
  assert.deepEqual(timeline.upcoming.map((event) => event.id), ['14h', '14h30-a', '14h30-b', '15h']);
  assert.deepEqual(timeline.unscheduled.map((event) => event.id), ['confirmar']);
  assert.deepEqual(timeline.info.map((event) => event.id), ['pulseiras']);
});

test('fim do intervalo é exclusivo e não volta para próximos', () => {
  const events = [
    {id: 'terminou', ...parseScheduleEventTiming('12/12/2026', '14h00–15h00')},
  ];
  const timeline = timelineFor(events, at('2026-12-12T18:00:00Z'));
  assert.deepEqual(timeline.current, []);
  assert.deepEqual(timeline.upcoming, []);
});
