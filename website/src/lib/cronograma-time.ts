export type ScheduleEventKind = 'range' | 'point' | 'all-day' | 'unscheduled' | 'info';

export interface ScheduleEventTiming {
  start: number | null;
  end: number | null;
  kind: ScheduleEventKind;
}

const EVENT_TIME_ZONE = 'America/Sao_Paulo';
const EVENT_OFFSET = '-03:00';

export function parseScheduleEventTiming(dayDate: string, time: string): ScheduleEventTiming {
  if (time === 'Horário a confirmar') return {kind: 'unscheduled', start: null, end: null};

  const dateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dayDate);
  if (!dateMatch) return {kind: 'info', start: null, end: null};

  const [, day, month, year] = dateMatch;
  const timestamp = (hour: string, minute = '00') => Date.parse(
    `${year}-${month}-${day}T${hour.padStart(2, '0')}:${minute}:00${EVENT_OFFSET}`,
  );

  if (time === 'Durante o dia') {
    return {kind: 'all-day', start: timestamp('10'), end: timestamp('20')};
  }

  const timeMatch = /^(\d{1,2})h(?:(\d{2}))?(?:–(\d{1,2})h(?:(\d{2}))?)?$/.exec(time);
  if (!timeMatch) return {kind: 'info', start: null, end: null};

  const [, startHour, startMinute, endHour, endMinute] = timeMatch;
  return {
    kind: endHour ? 'range' : 'point',
    start: timestamp(startHour, startMinute),
    end: endHour ? timestamp(endHour, endMinute) : null,
  };
}

export function eventDayAt(now: Date): 'sabado' | 'domingo' | null {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: EVENT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  const date = `${value('year')}-${value('month')}-${value('day')}`;

  if (date === '2026-12-12') return 'sabado';
  if (date === '2026-12-13') return 'domingo';
  return null;
}

export function scheduleSelectionAt(
  selectedDay: 'sabado' | 'domingo',
  mode: 'current' | 'full',
  now: Date,
): {selectedDay: 'sabado' | 'domingo'; mode: 'current' | 'full'} {
  const currentDay = eventDayAt(now);
  if (mode === 'current' && currentDay) return {selectedDay: currentDay, mode};
  if (mode === 'current') return {selectedDay, mode: 'full'};
  return {selectedDay, mode};
}

export function timelineFor<T extends ScheduleEventTiming>(events: T[], now: Date): {
  current: T[];
  upcoming: T[];
  unscheduled: T[];
  info: T[];
} {
  const timestamp = now.getTime();
  const futureStarts = [...new Set(
    events
      .map((event) => event.start)
      .filter((start): start is number => start !== null && start > timestamp),
  )].sort((a, b) => a - b);
  const upcomingStarts = new Set(futureStarts.slice(0, 3));

  return {
    current: events.filter((event) =>
      (event.kind === 'range' || event.kind === 'all-day')
      && event.start !== null
      && event.end !== null
      && event.start <= timestamp
      && timestamp < event.end),
    upcoming: events.filter((event) => event.start !== null && upcomingStarts.has(event.start)),
    unscheduled: events.filter((event) => event.kind === 'unscheduled'),
    info: events.filter((event) => event.kind === 'info'),
  };
}
