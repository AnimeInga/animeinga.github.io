const eventTimeZone = 'America/Sao_Paulo';
const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: eventTimeZone,
});
const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: eventTimeZone,
});

function eventDate(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function eventTime(date: Date): string {
  const parts = timeFormatter.formatToParts(date);
  const hour = parts.find((part) => part.type === 'hour')?.value;
  const minute = parts.find((part) => part.type === 'minute')?.value;
  return hour && minute ? `${hour}h${minute}` : '';
}

export function formatEventTimeRange(startsAt: string, endsAt?: string | null): string {
  const start = eventDate(startsAt);
  const end = endsAt ? eventDate(endsAt) : null;
  if (!start || !end) return '';

  const startDate = dateFormatter.format(start);
  const endDate = dateFormatter.format(end);
  const startTime = eventTime(start);
  const endTime = eventTime(end);
  if (startDate === endDate) return `${startDate} · ${startTime}–${endTime}`;
  return `${startDate} · ${startTime} – ${endDate} · ${endTime}`;
}

export function formatInventoryTimestamp(value: string): string {
  const date = eventDate(value);
  return date ? `${dateFormatter.format(date)} · ${eventTime(date)}` : '';
}

export function ticketSourceLabel(source: string): string {
  return source === 'CHECKIN' ? 'Credenciamento' : source;
}
