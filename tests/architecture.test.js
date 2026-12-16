import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('database module preserves the established user database and schema', async () => {
  const source = await read('src/database/indexeddb.js');
  assert.match(source, /DB_NAME\s*=\s*'notepad-alpha'/);
  assert.match(source, /STORE\s*=\s*'notes'/);
  assert.match(source, /indexedDB\.open\(DB_NAME,\s*2\)/);
  assert.match(source, /keyPath:\s*'id'/);
  for (const operation of ['allNotes', 'getNote', 'putNote', 'deleteNote', 'putNotesBatch', 'deleteNotesBatch', 'replaceNotesBatch']) {
    assert.match(source, new RegExp(operation + ':'));
  }
});

test('website entry point uses local ES modules and keeps PWA resources', async () => {
  const html = await read('index.html');
  assert.match(html, /type="module" src="\.\/app\.js"/);
  assert.match(html, /\.\/styles\.css/);
  assert.match(html, /\.\/manifest\.webmanifest/);
  assert.match(html, /role="dialog" aria-modal="true" aria-labelledby="featureTitle"/);
  const importPicker = html.match(/<input id="importFile"[^>]+>/)?.[0] || '';
  assert.ok(importPicker.includes('.json') && importPicker.includes('.rtf') && importPicker.includes('.csv'));
  assert.match(importPicker, /\.pdf/);
  assert.match(importPicker, /\.docx?/);
  const serviceWorker = await read('sw.js');
  const shellMatch = serviceWorker.match(/const APP_SHELL = \[(.*?)\];/s);
  assert.ok(shellMatch, 'PWA app shell list must exist');
  const shellAssets = [...shellMatch[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
  for (const asset of shellAssets) {
    const path = asset === './' ? 'index.html' : asset.replace(/^\.\//, '');
    await read(path);
  }
  assert.match(serviceWorker, /notepad-shell-v38/);
  for (const asset of ['styles.css', 'src\/database\/indexeddb.js', 'src\/core\/viewport.js', 'src\/core\/preferences.js']) assert.ok(serviceWorker.includes(asset), 'offline shell must precache ' + asset);
  const app = await read('app.js');
  assert.match(app, /\.\/src\/database\/indexeddb\.js/);
  assert.match(app, /\.\/src\/core\/viewport\.js/);
  assert.match(app, /\.\/src\/core\/preferences\.js/);
  await read('src/ui/dialogs.js');
  const attachmentRenderer = await read('src/features/attachments/render.js');
  assert.doesNotMatch(attachmentRenderer, /document\\.write/);
  assert.match(attachmentRenderer, /noopener,noreferrer/);
  assert.match(attachmentRenderer, /renderAttachments\.dispose/);
  assert.match(app, /renderAttachments\.dispose\(\)/);
  assert.match(app, /createDialogController/);
  assert.match(app, /createNoteListRenderer/);
  const noteRenderer = await read('src/features/notes/render.js');
  assert.match(noteRenderer, /renderSequence/);
  assert.match(noteRenderer, /event.key !== 'Enter' && event.key !== ' '/);
  assert.match(app, /createAutosaveController/);
  assert.match(app, /createGoogleDriveBackup/);
  assert.match(app, /cloudBackup\\.resume\\(\\)/);
  assert.match(app, /createNoteDownloader/);
  assert.match(app, /alreadyControlled/);
  assert.match(app, /controllerchange/);
  assert.match(app, /Pembaruan ditunda karena catatan belum berhasil disimpan/);
  assert.match(app, /let editorOpenSequence=0/);
  assert.match(app, /requestSequence!==editorOpenSequence/);
  assert.match(app, /editorOpenSequence\+\+/);
  assert.match(app, /createNoteImporter/);
  assert.match(app, /formatWritingStats/);
  assert.doesNotMatch(app, /saveQueue|saveTimer/);
  assert.doesNotMatch(app, /async function renderList\(/);
  for (const modulePath of ['src/core/preferences.js', 'src/features/search/search.js', 'src/features/notes/collection.js', 'src/features/notes/render.js', 'src/features/attachments/attachments.js', 'src/features/attachments/render.js', 'src/features/trash/trash.js', 'src/features/import-export/serialization.js', 'src/features/import-export/download.js', 'src/features/import-export/importer.js', 'src/features/editor/history.js', 'src/features/editor/autosave.js', 'src/features/editor/stats.js']) await read(modulePath);
  assert.match(app, /databaseReady=true/);
  assert.match(app, /editorHistory\.reset\(titleInput\.value,bodyInput\.value\)/);
  assert.match(app, /await syncEditorHeader\(\)/);
  assert.match(app, /Penyimpanan lokal gagal dibuka/);
  assert.match(app, /await databaseReadyPromise/);
  for (const declaration of ['const $ = id => document.getElementById(id)', 'const selectedIds = new Set()', 'const listView = $(\'listView\')']) assert.ok(app.includes(declaration), 'bootstrap declaration missing: ' + declaration);
  assert.doesNotMatch(app, /if\(!db\)/);
});


test('Google Drive backup is isolated in appDataFolder and validates restores', async () => {
  const cloud = await read('src/features/cloud/google-drive-backup.js');
  const config = await read('src/features/cloud/config.js');
  const database = await read('src/database/indexeddb.js');
  assert.ok(cloud.includes('drive.appdata'));
  assert.ok(cloud.includes('spaces=appDataFolder'));
  assert.ok(cloud.includes("method: fileId ? 'PATCH' : 'POST'"));
  assert.ok(cloud.includes('uploadType=resumable'));
  assert.ok(cloud.includes('validateBackup'));
  assert.ok(cloud.includes('SHA-256'));
  assert.ok(cloud.includes('local-data-exists'));
  assert.ok(cloud.includes('Cadangan berisi catatan; upload kosong diblokir'));
  assert.ok(database.includes('notepad:database-change'));
  assert.ok(config.includes('GOOGLE_OAUTH_CLIENT_ID'));
  assert.ok(cloud.includes('restoreCloudOverLocal'));
  assert.ok(cloud.includes('useLocalAsCloud'));
  assert.ok(cloud.includes('suppressChanges || conflicted'));
  assert.doesNotMatch(cloud, /localStorage/i);
});

test('security policy describes the browser-only product without obsolete Android signing requirements', async () => {
  const policy = await read('SECURITY.md');
  assert.match(policy, /browser.*IndexedDB/i);
  assert.doesNotMatch(policy, /Android|APK|keystore|SIGNING-SETUP/i);
});

test('Android packaging and signing files are not part of the website', async () => {
  const packageJson = JSON.parse(await read('package.json'));
  assert.equal(packageJson.type, 'module');
  assert.equal(packageJson.dependencies, undefined);
  assert.deepEqual(Object.keys(packageJson.devDependencies || {}), ['fake-indexeddb']);
  for (const path of ['capacitor.config.json', 'SIGNING-SETUP.md', 'android-release.yml', 'scripts/android-back.js']) {
    await assert.rejects(read(path));
  }
});
