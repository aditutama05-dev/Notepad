import test from 'node:test';
import assert from 'node:assert/strict';
import { selectVisibleNotes } from '../src/features/notes/collection.js';
import { noteMatchesQuery } from '../src/features/search/search.js';
import { createAttachmentRecord, updateNoteAttachments } from '../src/features/attachments/attachments.js';
import { restoreTrashedNote } from '../src/features/trash/trash.js';
import { parseImportFile, serializeNote } from '../src/features/import-export/serialization.js';
import { createNoteDownloader } from '../src/features/import-export/download.js';
import { createNoteImporter } from '../src/features/import-export/importer.js';
import { createDatabase } from '../src/database/indexeddb.js';
import { createPreferenceStore } from '../src/core/preferences.js';
import 'fake-indexeddb/auto';
import { createEditorHistory } from '../src/features/editor/history.js';
import { createAutosaveController } from '../src/features/editor/autosave.js';
import { calculateWritingStats, formatWritingStats } from '../src/features/editor/stats.js';

const file = (name, text) => ({ name, size: Buffer.byteLength(text), text: async () => text });

test('preference storage tolerates unavailable and throwing browser storage', () => {
  const unavailable = createPreferenceStore(() => { throw new DOMException('Blocked', 'SecurityError'); });
  assert.equal(unavailable.get('font-size'), null);
  assert.equal(unavailable.set('font-size', 18), false);
  const values = new Map();
  const available = createPreferenceStore(() => ({
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value)
  }));
  assert.equal(available.set('font-size', 18), true);
  assert.equal(available.get('font-size'), '18');
});

test('search and collection filter preserve pinned-first and date sorting', () => {
  const notes = [
    { id: 'a', title: 'Alpha', body: 'first', updatedAt: 10 },
    { id: 'b', title: 'Pinned', body: 'second', updatedAt: 1, pinned: true },
    { id: 'c', title: 'Trash', body: 'other', updatedAt: 20, trashed: true }
  ];
  assert.equal(noteMatchesQuery(notes[0], 'ALPHA'), true);
  assert.deepEqual(selectVisibleNotes(notes, { query: 'first' }).map(n => n.id), ['a']);
  assert.deepEqual(selectVisibleNotes(notes, {}).map(n => n.id), ['b', 'a']);
  assert.deepEqual(selectVisibleNotes(notes, { trash: true }).map(n => n.id), ['c']);
});

test('attachment updates preserve the latest editor text and all note metadata', () => {
  const blob = new Blob(['file'], { type: 'text/plain' });
  Object.defineProperty(blob, 'name', { value: 'note.txt' });
  const attachment = createAttachmentRecord(blob, () => 'att-1', 9);
  const original = { id: 'note-1', title: 'Old title', body: 'Old body', pinned: true, archived: false, createdAt: 1, customLegacyField: 'preserve' };
  const updated = updateNoteAttachments(original, [attachment], { title: 'Live title', body: 'Latest unsaved text' }, 20);
  assert.equal(updated.title, 'Live title');
  assert.equal(updated.body, 'Latest unsaved text');
  assert.equal(updated.pinned, true);
  assert.equal(updated.customLegacyField, 'preserve');
  assert.equal(updated.createdAt, 1);
  assert.equal(updated.updatedAt, 20);
  assert.equal(updated.attachments[0].blob, blob);
});

test('attachment records preserve original Blob and metadata', () => {
  const blob = new Blob(['file']);
  const record = createAttachmentRecord({ name: 'a.txt', type: 'text/plain', size: 4 }, () => 'id-1', 123);
  assert.deepEqual({ id: record.id, name: record.name, type: record.type, addedAt: record.addedAt },
    { id: 'id-1', name: 'a.txt', type: 'text/plain', addedAt: 123 });
  assert.equal(createAttachmentRecord({ name: blob, type: '' }, () => 'id-2', 1).type, 'application/octet-stream');
});

test('trash restore retains all original note fields and clears trash state', () => {
  const original = { id: 'n1', title: 'Old', body: 'Text', pinned: true, trashed: true, trashedAt: 10, updatedAt: 5 };
  assert.deepEqual(restoreTrashedNote(original, 99), { ...original, trashed: false, trashedAt: null, updatedAt: 99 });
  assert.equal(original.trashed, true);
});

test('imports text, Markdown, HTML and RTF into new note records', async () => {
  assert.deepEqual((await parseImportFile(file('note.txt', 'Plain text'), { makeId: () => 'txt', now: 7 }))[0],
    { id: 'txt', title: 'note', body: 'Plain text', createdAt: 7, updatedAt: 7 });
  assert.deepEqual((await parseImportFile(file('note.md', '# Heading\n\nBody'), { makeId: () => 'md', now: 8 }))[0],
    { id: 'md', title: 'Heading', body: 'Body', createdAt: 8, updatedAt: 8 });
  assert.match((await parseImportFile(file('note.html', '<title>Page</title><p>Hello</p>'), { makeId: () => 'html' }))[0].body, /Hello/);
  assert.match((await parseImportFile(file('note.rtf', '{\\rtf1 Hello\\par world}'), { makeId: () => 'rtf' }))[0].body, /Hello/);
});

test('JSON import creates fresh IDs, preserves attachments and rejects old backup archives', async () => {
  const payload = JSON.stringify({ notes: [{ title: 'Saved', body: 'Body', createdAt: 2, updatedAt: 3 }] });
  const result = await parseImportFile(file('notes.json', payload), { makeId: () => 'new-id', now: 9 });
  assert.deepEqual(result, [{ id: 'new-id', title: 'Saved', body: 'Body', createdAt: 2, updatedAt: 3 }]);
  await assert.rejects(parseImportFile(file('backup.json', JSON.stringify({ format: 'notepad-complete-backup' }))), /not note imports/);
});

test('JSON attachment data URLs round-trip without fetch or external network access', async () => {
  const note = { id: 'attachment-note', title: 'With file', body: '', attachments: [
    { id: 'file-1', name: 'sample.txt', type: 'text/plain', blob: new Blob(['local data'], { type: 'text/plain' }), addedAt: 1 }
  ] };
  const exported = await serializeNote(note, 'json');
  const imported = await parseImportFile(file('with-attachment.json', exported.data), { makeId: () => 'restored-id', now: 2 });
  assert.equal(imported[0].attachments[0].blob.type, 'text/plain');
  assert.equal(await imported[0].attachments[0].blob.text(), 'local data');
});

test('IndexedDB version upgrade preserves legacy notes and adds a missing index safely', async () => {
  const legacyRequest = indexedDB.open('notepad-alpha', 1);
  legacyRequest.onupgradeneeded = () => legacyRequest.result.createObjectStore('notes', { keyPath: 'id' });
  const legacyDatabase = await new Promise((resolve, reject) => {
    legacyRequest.onsuccess = () => resolve(legacyRequest.result);
    legacyRequest.onerror = () => reject(legacyRequest.error);
  });
  const legacyNote = { id: 'v1-note', title: 'Legacy', body: 'Keep this', folder: 'Old folder', pinned: true };
  const write = legacyDatabase.transaction('notes', 'readwrite');
  write.objectStore('notes').put(legacyNote);
  await new Promise((resolve, reject) => {
    write.oncomplete = resolve;
    write.onerror = () => reject(write.error);
    write.onabort = () => reject(write.error);
  });
  legacyDatabase.close();

  const database = createDatabase();
  try {
    const upgraded = await database.open();
    assert.deepEqual(await database.getNote('v1-note'), legacyNote);
    assert.equal(upgraded.transaction('notes', 'readonly').objectStore('notes').indexNames.contains('updatedAt'), true);
  } finally {
    database.close();
  }
});

test('IndexedDB open is shared across concurrent callers and can reopen after close', async () => {
  const database = createDatabase();
  const [first, second] = await Promise.all([database.open(), database.open()]);
  assert.equal(first, second);
  database.close();
  const reopened = await database.open();
  assert.notEqual(reopened, first);
  database.close();
});

test('IndexedDB reports synchronous quota failures for individual and batch writes', async () => {
  let quotaErrors = 0;
  const database = createDatabase({ onQuotaExceeded: () => quotaErrors++ });
  await database.open();
  const originalPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function () {
    throw new DOMException('Storage quota exceeded', 'QuotaExceededError');
  };
  try {
    await assert.rejects(database.putNote({ id: 'quota-note' }), { name: 'QuotaExceededError' });
    await assert.rejects(database.putNotesBatch([{ id: 'quota-batch' }]), { name: 'QuotaExceededError' });
    assert.equal(quotaErrors, 2);
  } finally {
    IDBObjectStore.prototype.put = originalPut;
    database.close();
  }
});

test('IndexedDB reads, writes, batches, deletes and preserves legacy note fields', async () => {
  const database = createDatabase();
  try {
    await database.open();
    const legacy = {
      id: 'legacy-note', title: 'Existing', body: 'Keep me', folder: 'Old folder',
      pinned: true, createdAt: 1, updatedAt: 2,
      attachments: [{ id: 'legacy-attachment', name: 'file.bin', blob: new Blob(['keep']) }]
    };
    await database.putNote(legacy);
    const read = await database.getNote('legacy-note');
    assert.equal(read.folder, 'Old folder');
    assert.equal(read.attachments[0].name, 'file.bin');
    assert.equal(await read.attachments[0].blob.text(), 'keep');
    await database.putNotesBatch([{ id: 'batch-note', title: 'Batch', body: '', createdAt: 3, updatedAt: 3 }]);
    assert.deepEqual((await database.allNotes()).map(note => note.id).sort(), ['batch-note', 'legacy-note', 'v1-note']);
    await database.deleteNotesBatch(['batch-note']);
    assert.equal(await database.getNote('batch-note'), undefined);
  } finally {
    database.close();
  }
});

test('note importer stores text notes and PDF/Office documents as attachments', async () => {
  const stored = [];
  const messages = [];
  let sequence = 0;
  const importer = createNoteImporter({
    parseImportFile,
    putNotesBatch: async notes => stored.push(...notes),
    showToast: message => messages.push(message),
    makeId: () => 'import-' + (++sequence),
    now: () => 123
  });
  const pdf = { name: 'scan.pdf', size: 12, type: 'application/pdf' };
  const word = { name: 'letter.docx', size: 8, type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  const count = await importer.importFiles([file('plain.txt', 'Plain note'), pdf, word]);
  assert.equal(count, 3);
  assert.equal(stored.length, 3);
  assert.equal(stored[0].body, 'Plain note');
  assert.equal(stored[1].attachments[0].blob, pdf);
  assert.equal(stored[2].attachments[0].blob, word);
  assert.equal(messages.at(-1), '3 catatan berhasil diimpor');

  const tooLarge = await importer.importFiles([{ name: 'huge.txt', size: 120 * 1024 * 1024 + 1, text: async () => 'x' }]);
  assert.equal(tooLarge, 0);
  assert.equal(stored.length, 3);
  assert.match(messages.at(-1), /Impor gagal/);
});

test('note downloader creates safe filenames, downloads supported formats and revokes object URLs', async () => {
  const downloads = [];
  const revoked = [];
  const messages = [];
  const anchors = [];
  const documentRef = {
    body: { append: anchor => anchors.push(anchor) },
    createElement: () => ({
      click() { downloads.push({ href: this.href, filename: this.download }); },
      remove() { this.removed = true; }
    })
  };
  const urlApi = {
    createObjectURL: blob => 'blob:test-' + downloads.length,
    revokeObjectURL: url => revoked.push(url)
  };
  const notes = new Map([
    ['one', { id: 'one', title: 'A/B: unsafe?', body: 'one' }],
    ['two', { id: 'two', title: 'Second', body: 'two' }]
  ]);
  const downloader = createNoteDownloader({
    getNote: async id => notes.get(id),
    serializeNote: async note => ({ data: note.body, mime: 'text/plain', extension: 'txt' }),
    askText: async () => 'TXT',
    showToast: message => messages.push(message),
    documentRef,
    urlApi,
    pause: async () => {},
    schedule: callback => callback()
  });
  assert.equal(await downloader.downloadNotes(['one', 'missing', 'two']), true);
  assert.deepEqual(downloads.map(item => item.filename), ['A_B_ unsafe_.txt', 'Second.txt']);
  assert.equal(anchors.length, 2);
  assert.ok(anchors.every(anchor => anchor.removed));
  assert.deepEqual(revoked, ['blob:test-0', 'blob:test-1']);
  assert.deepEqual(messages, ['2 catatan diunduh']);

  const unsupported = createNoteDownloader({
    getNote: async () => notes.get('one'),
    serializeNote: async () => { throw new Error('must not serialize'); },
    askText: async () => 'PDF',
    showToast: message => messages.push(message),
    documentRef, urlApi
  });
  assert.equal(await unsupported.downloadNotes(['one']), false);
  assert.equal(messages.at(-1), 'Format tidak tersedia');
});

test('export supports plain text, Markdown, escaped HTML and JSON', async () => {
  const note = { id: 'n', title: '<Title>', body: '<script>alert(1)</script>' };
  assert.equal((await serializeNote(note, 'txt')).data, '<Title>\n\n<script>alert(1)</script>');
  assert.match((await serializeNote(note, 'html')).data, /&lt;script&gt;/);
  assert.match((await serializeNote(note, 'md')).data, /^# <Title>/);
  assert.equal(JSON.parse((await serializeNote(note, 'json')).data).id, 'n');
});

test('autosave serializes writes, preserves note metadata and records prior content', async () => {
  let currentId = 'auto-1';
  let values = { title: 'Updated title', body: 'Updated body' };
  let note = { id: currentId, title: 'Old title', body: 'Old body', pinned: true, createdAt: 1, updatedAt: 2 };
  const statuses = [];
  const controller = createAutosaveController({
    getCurrentId: () => currentId,
    getValues: () => values,
    getNote: async () => ({ ...note }),
    putNote: async next => { note = next; },
    onStatus: status => statuses.push(status)
  });
  assert.equal(await controller.flush(), true);
  assert.equal(note.title, 'Updated title');
  assert.equal(note.body, 'Updated body');
  assert.equal(note.pinned, true);
  assert.equal(note.history[0].title, 'Old title');
  assert.equal(note.history[0].body, 'Old body');
  assert.equal(statuses.at(-1), 'Tersimpan');
});

test('autosave debounce persists the latest editor values and reports failures', async () => {
  let values = { title: 'First', body: 'one' };
  let note = { id: 'auto-2', title: '', body: '' };
  const controller = createAutosaveController({
    getCurrentId: () => 'auto-2',
    getValues: () => values,
    getNote: async () => ({ ...note }),
    putNote: async next => { note = next; },
    delay: 5
  });
  controller.schedule();
  values = { title: 'Latest', body: 'latest text' };
  controller.schedule();
  await new Promise(resolve => setTimeout(resolve, 15));
  await controller.whenIdle();
  assert.equal(note.title, 'Latest');
  assert.equal(note.body, 'latest text');

  const failed = createAutosaveController({
    getCurrentId: () => 'auto-2',
    getValues: () => values,
    getNote: async () => ({ ...note }),
    putNote: async () => { throw new Error('storage unavailable'); }
  });
  values = { title: 'Cannot save', body: 'failure' };
  assert.equal(await failed.flush(), false);
});

test('autosave keeps a debounced edit attached to its original note after navigation', async () => {
  let currentId = 'note-a';
  const values = { title: 'Edited A', body: 'Text belonging to A' };
  const notes = new Map([
    ['note-a', { id: 'note-a', title: '', body: '' }],
    ['note-b', { id: 'note-b', title: 'B stays intact', body: 'B body' }]
  ]);
  const controller = createAutosaveController({
    getCurrentId: () => currentId,
    getValues: () => values,
    getNote: async id => ({ ...notes.get(id) }),
    putNote: async note => notes.set(note.id, note),
    delay: 15
  });
  controller.schedule();
  currentId = 'note-b';
  await new Promise(resolve => setTimeout(resolve, 25));
  await controller.whenIdle();
  assert.equal(notes.get('note-a').title, 'Edited A');
  assert.equal(notes.get('note-a').body, 'Text belonging to A');
  assert.equal(notes.get('note-b').title, 'B stays intact');
  assert.equal(notes.get('note-b').body, 'B body');
});

test('writing statistics count words, characters and non-empty paragraphs', () => {
  assert.deepEqual(calculateWritingStats('Satu dua\n\nTiga'), {
    words: 3, characters: 14, paragraphs: 2
  });
  assert.deepEqual(calculateWritingStats('  \n '), {
    words: 0, characters: 4, paragraphs: 0
  });
  assert.equal(formatWritingStats('Satu dua'), '2 kata · 8 karakter · 1 paragraf');
});

test('editor history supports undo, redo, reset and bounded history', () => {
  const history = createEditorHistory(2);
  history.reset('Title', 'one');
  history.capture('Title', 'two');
  history.capture('Title', 'three');
  history.capture('Title', 'four');
  assert.equal(history.getState().undoCount, 2);
  assert.deepEqual(JSON.parse(history.undo('Title', 'four')), ['Title', 'three']);
  assert.deepEqual(JSON.parse(history.redo('Title', 'three')), ['Title', 'four']);
  history.reset('New', 'start');
  assert.deepEqual(history.getState(), { undoCount: 0, redoCount: 0 });
  assert.equal(history.undo('New', 'start'), null);
});
