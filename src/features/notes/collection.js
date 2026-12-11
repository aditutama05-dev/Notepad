import { noteMatchesQuery } from '../search/search.js';

export function selectVisibleNotes(notes, { trash = false, query = '', sortNewest = true } = {}) {
  return (Array.isArray(notes) ? notes : [])
    .filter(note => trash ? !!note.trashed : !note.trashed)
    .filter(note => noteMatchesQuery(note, query))
    .slice()
    .sort((a, b) =>
      (Number(!!b.pinned) - Number(!!a.pinned)) ||
      (sortNewest ? Number(b.updatedAt || 0) - Number(a.updatedAt || 0) : Number(a.updatedAt || 0) - Number(b.updatedAt || 0))
    );
}
