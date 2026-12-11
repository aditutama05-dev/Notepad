export function normalizeSearchQuery(value, locale = 'id') {
  return String(value ?? '').trim().toLocaleLowerCase(locale);
}

export function noteMatchesQuery(note, query, locale = 'id') {
  const normalized = normalizeSearchQuery(query, locale);
  if (!normalized) return true;
  return normalizeSearchQuery(String(note?.title ?? '') + ' ' + String(note?.body ?? ''), locale).includes(normalized);
}
