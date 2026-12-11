export function createAttachmentRecord(file, makeId = () => crypto.randomUUID(), now = Date.now()) {
  if (!file || typeof file !== 'object') throw new TypeError('A file is required');
  return {
    id: makeId(),
    name: String(file.name || 'Lampiran'),
    type: String(file.type || 'application/octet-stream'),
    blob: file,
    addedAt: now
  };
}

export function updateNoteAttachments(note, attachments, editorValues, now = Date.now()) {
  if (!note || typeof note !== 'object' || !note.id) throw new TypeError('A stored note is required');
  return {
    ...note,
    ...(editorValues ? { title: String(editorValues.title ?? ''), body: String(editorValues.body ?? '') } : {}),
    attachments,
    updatedAt: now
  };
}
