export function restoreTrashedNote(note, now = Date.now()) {
  if (!note || typeof note !== 'object' || !note.id) throw new TypeError('A stored note is required');
  return { ...note, trashed: false, trashedAt: null, updatedAt: now };
}
