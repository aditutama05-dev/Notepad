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
