const IGNORABLE_WORDS = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);

export function standInitials(name: string): string {
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const words = normalized.split(/\s+/).filter(Boolean);
  const significant = words.filter((word) => !IGNORABLE_WORDS.has(word.toLowerCase()));

  if (significant.length === 0) return '??';

  if (significant.length === 1) {
    const letters = significant[0].match(/[A-Za-z]/g);
    return letters && letters.length >= 2 ? (letters[0] + letters[1]).toUpperCase() : '??';
  }

  const initials = significant
    .map((word) => word.match(/[A-Za-z]/)?.[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return initials.length === 2 ? initials : '??';
}

export function splitRanking<T extends {position: number}>(
  entries: readonly T[],
): {podium: T[]; remaining: T[]} {
  const sorted = [...entries].sort((a, b) => a.position - b.position);
  return {
    podium: sorted.slice(0, 3),
    remaining: sorted.slice(3),
  };
}
