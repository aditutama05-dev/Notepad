import { createAttachmentRecord } from '../attachments/attachments.js';

const MAX_IMPORT_FILE_BYTES = 120 * 1024 * 1024;
const ATTACHMENT_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);

export function createNoteImporter({
  parseImportFile,
  putNotesBatch,
  showToast,
  makeId = () => crypto.randomUUID(),
  now = () => Date.now()
}) {
  async function importFiles(files) {
    const imported = [];
    try {
      for (const file of files || []) {
        if (!file) continue;
        if (file.size > MAX_IMPORT_FILE_BYTES) throw new Error('Import file is too large');
        const extension = String(file.name || '').split('.').pop().toLowerCase();
        const timestamp = now();
        if (ATTACHMENT_EXTENSIONS.has(extension)) {
          imported.push({
            id: makeId(),
            title: file.name || 'Dokumen',
            body: '',
            createdAt: timestamp,
            updatedAt: timestamp,
            attachments: [createAttachmentRecord(file, makeId, timestamp)]
          });
        } else {
          imported.push(...await parseImportFile(file, { makeId, now: timestamp }));
        }
      }
      if (!imported.length) throw new Error('No notes found');
      await putNotesBatch(imported);
      showToast(imported.length + ' catatan berhasil diimpor');
      return imported.length;
    } catch (error) {
      console.error('Import failed', error);
      showToast('Impor gagal: format file tidak didukung atau isinya tidak valid');
      return 0;
    }
  }

  return { importFiles };
}
