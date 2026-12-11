export function normalizeGuideSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function matchesGuideQuery(query: string, values: string[]): boolean {
  const normalizedQuery = normalizeGuideSearch(query);
  if (!normalizedQuery) return true;

  const searchableText = normalizeGuideSearch(values.join(' '));
  return normalizedQuery.split(' ').every((token) => searchableText.includes(token));
}
