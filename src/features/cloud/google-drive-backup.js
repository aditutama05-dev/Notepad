const BACKUP_NAME = 'Notepad-Auto-Backup-v1.json';
const BACKUP_FORMAT = 'notepad-cloud-backup';
const BACKUP_VERSION = 1;
const TOKEN_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const GIS_URL = 'https://accounts.google.com/gsi/client';

let gisPromise;
function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisPromise) gisPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-google-identity]');
    const script = existing || document.createElement('script');
    script.src = GIS_URL;
    script.async = true;
    script.defer = true;
    script.dataset.googleIdentity = 'true';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Google Identity Services gagal dimuat'));
    if (!existing) document.head.append(script);
  });
  return gisPromise;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Lampiran gagal dibaca'));
    reader.readAsDataURL(blob);
  });
}

async function encodeNotes(notes) {
  return Promise.all(notes.map(async note => ({
    ...note,
    attachments: await Promise.all((note.attachments || []).map(async attachment => ({
      ...attachment,
      blobData: attachment.blob instanceof Blob ? await blobToDataUrl(attachment.blob) : null,
      blob: undefined
    })))
  })));
}

function dataUrlToBlob(value, type) {
  if (typeof value !== 'string' || !value.startsWith('data:')) throw new Error('Data lampiran cadangan tidak valid');
  const comma = value.indexOf(',');
  if (comma < 0) throw new Error('Data lampiran cadangan rusak');
  const header = value.slice(0, comma);
  const raw = atob(value.slice(comma + 1));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Blob([bytes], { type: type || header.match(/^data:([^;]+)/)?.[1] || 'application/octet-stream' });
}

async function validateBackup(payload) {
  if (!payload || payload.format !== BACKUP_FORMAT || payload.version !== BACKUP_VERSION || !Array.isArray(payload.notes)) {
    throw new Error('Format cadangan tidak didukung atau rusak');
  }
  const ids = new Set();
  for (const note of payload.notes) {
    if (!note || typeof note.id !== 'string' || ids.has(note.id)) throw new Error('Daftar catatan cadangan tidak valid');
    ids.add(note.id);
    if (note.attachments != null && !Array.isArray(note.attachments)) throw new Error('Lampiran cadangan tidak valid');
    for (const attachment of note.attachments || []) {
      if (attachment.blobData != null) dataUrlToBlob(attachment.blobData, attachment.type);
    }
  }
  if (typeof payload.sha256 !== 'string') throw new Error('Checksum cadangan tidak tersedia');
  const expected = payload.sha256;
  const unsigned = { ...payload };
  delete unsigned.sha256;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(unsigned)));
  const actual = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  if (actual !== expected) throw new Error('Checksum cadangan tidak cocok');
  return payload;
}

async function decodeNotes(notes) {
  return notes.map(note => {
    const restored = { ...note };
    restored.attachments = (note.attachments || []).map(attachment => {
      const item = { ...attachment };
      delete item.blobData;
      if (attachment.blobData) item.blob = dataUrlToBlob(attachment.blobData, attachment.type);
      return item;
    });
    return restored;
  });
}

export function createGoogleDriveBackup({ database, getClientId, onStatus = () => {}, onRestore = () => {} }) {
  let accessToken = null;
  let tokenClient = null;
  let pendingToken = null;
  let fileId = null;
  let queue = Promise.resolve();
  let debounceTimer = null;
  let suppressChanges = false;
  let lastRemoteModified = null;
  let connected = false;
  let conflicted = false;

  const status = (state, message = '') => onStatus({ state, message });
  const clientId = () => String(getClientId() || '').trim();
  const lastBackupLabel = () => lastRemoteModified ? new Date(lastRemoteModified).toLocaleString('id-ID') : 'belum ada';

  async function getToken(interactive = false) {
    if (!clientId()) throw new Error('Google OAuth Client ID belum dikonfigurasi');
    await loadGoogleIdentity();
    if (!tokenClient) tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId(), scope: TOKEN_SCOPE, include_granted_scopes: true,
      callback: response => {
        if (response.error) pendingToken?.reject(new Error(response.error));
        else { accessToken = response.access_token; pendingToken?.resolve(accessToken); }
        pendingToken = null;
      },
      error_callback: error => { pendingToken?.reject(new Error(error.message || 'Autentikasi Google gagal')); pendingToken = null; }
    });
    if (accessToken && !interactive) return accessToken;
    return new Promise((resolve, reject) => {
      pendingToken = { resolve, reject };
      try { tokenClient.requestAccessToken({ prompt: interactive ? 'select_account' : '' }); }
      catch (error) { pendingToken = null; reject(error); }
    });
  }

  async function authorizedFetch(url, options = {}) {
    let token = accessToken || await getToken(false);
    const send = currentToken => fetch(url, {
      ...options, headers: { ...(options.headers || {}), Authorization: 'Bearer ' + currentToken }
    });
    let response = await send(token);
    if (response.status === 401) {
      accessToken = null;
      token = await getToken(false);
      response = await send(token);
    }
    return response;
  }

  async function api(path, options = {}) {
    const response = await authorizedFetch('https://www.googleapis.com/drive/v3/' + path, options);
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const error = new Error('Google Drive: ' + response.status + ' ' + detail.slice(0, 240));
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  }

  async function findBackup() {
    const query = encodeURIComponent("name='" + BACKUP_NAME + "' and trashed=false");
    const result = await api('files?spaces=appDataFolder&q=' + query + '&fields=files(id,name,modifiedTime)&pageSize=10');
    if (result.files?.length > 1) {
      const sorted = result.files.sort((a, b) => new Date(b.modifiedTime) - new Date(a.modifiedTime));
      fileId = sorted[0].id;
      lastRemoteModified = sorted[0].modifiedTime || null;
    } else {
      fileId = result.files?.[0]?.id || null;
      lastRemoteModified = result.files?.[0]?.modifiedTime || null;
    }
    return fileId;
  }

  async function downloadBackup() {
    if (!fileId) await findBackup();
    if (!fileId) return null;
    const response = await authorizedFetch('https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media');
    if (!response.ok) throw new Error('Cadangan Google Drive tidak dapat diunduh (' + response.status + ')');
    const payload = await validateBackup(await response.json());
    return payload;
  }

  async function uploadBackup(notes) {
    const encoded = await encodeNotes(notes);
    const payload = {
      format: BACKUP_FORMAT, version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(), noteCount: encoded.length, notes: encoded
    };
    const body = JSON.stringify(payload);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
    payload.sha256 = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const content = JSON.stringify(payload);
    if (!fileId) await findBackup();
    const metadata = { name: BACKUP_NAME, mimeType: 'application/json', ...(fileId ? {} : { parents: ['appDataFolder'] }) };
    const endpoint = fileId
      ? 'https://www.googleapis.com/upload/drive/v3/files/' + fileId + '?uploadType=resumable'
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable';
    const initResponse = await authorizedFetch(endpoint, {
      method: fileId ? 'PATCH' : 'POST',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'application/json',
        'X-Upload-Content-Length': String(new TextEncoder().encode(content).length)
      },
      body: JSON.stringify(metadata)
    });
    if (!initResponse.ok) {
      const detail = await initResponse.text().catch(() => '');
      throw new Error('Sesi upload Google Drive gagal (' + initResponse.status + '): ' + detail.slice(0, 180));
    }
    const uploadUrl = initResponse.headers.get('Location');
    if (!uploadUrl) throw new Error('Google Drive tidak memberikan URL sesi upload');
    const response = await authorizedFetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: content
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const error = new Error('Pencadangan gagal (' + response.status + '): ' + detail.slice(0, 180));
      error.status = response.status;
      throw error;
    }
    const result = await response.json();
    fileId = result.id || fileId;
    lastRemoteModified = result.modifiedTime || new Date().toISOString();
    return result;
  }

  function revisionsMatch(local, remote) {
    if (local.length !== remote.length) return false;
    const remoteById = new Map(remote.map(note => [note.id, note]));
    return local.every(note => {
      const cloud = remoteById.get(note.id);
      return cloud && Number(cloud.updatedAt || cloud.createdAt || 0) === Number(note.updatedAt || note.createdAt || 0);
    });
  }

  async function restoreIfEmpty() {
    const local = await database.allNotes();
    if (local.length) return { restored: false, reason: 'local-data-exists' };
    const backup = await downloadBackup();
    if (!backup || !backup.notes.length) return { restored: false, reason: 'no-backup' };
    const notes = await decodeNotes(backup.notes);
    suppressChanges = true;
    try { await database.putNotesBatch(notes); }
    finally { suppressChanges = false; }
    onRestore(notes.length);
    return { restored: true, count: notes.length };
  }

  async function backupNow({ force = false } = {}) {
    if (!connected || !accessToken) throw new Error('Google Drive belum terhubung');
    if (conflicted && !force) throw new Error('Konflik data harus diselesaikan sebelum pencadangan dilanjutkan');
    const notes = await database.allNotes();
    if (!notes.length) {
      const existing = await downloadBackup();
      if (existing?.notes?.length) throw new Error('Cadangan berisi catatan; upload kosong diblokir demi keamanan data');
    }
    status('uploading', 'Mencadangkan perubahan…');
    await uploadBackup(notes);
    status('synced', 'Cadangan diperbarui · ' + new Date().toLocaleString('id-ID'));
  }


  async function useLocalAsCloud() {
    if (!connected || !accessToken) throw new Error('Google Drive belum terhubung');
    status('uploading', 'Mengganti cadangan cloud dengan data perangkat ini…');
    await backupNow({ force: true });
    conflicted = false;
    status('synced', 'Cadangan cloud diperbarui dari perangkat ini');
  }

  async function restoreCloudOverLocal() {
    if (!connected || !accessToken) throw new Error('Google Drive belum terhubung');
    const backup = await downloadBackup();
    if (!backup) throw new Error('Cadangan cloud tidak ditemukan');
    const notes = await decodeNotes(backup.notes);
    suppressChanges = true;
    try { await database.replaceNotesBatch(notes); }
    finally { suppressChanges = false; }
    conflicted = false;
    onRestore(notes.length);
    status('restored', notes.length + ' catatan dipulihkan dari cloud');
  }

  function scheduleBackup() {
    if (!connected || suppressChanges || conflicted) return;
    clearTimeout(debounceTimer);
    status('pending', 'Ada perubahan yang menunggu pencadangan');
    debounceTimer = setTimeout(() => {
      queue = queue.then(backupNow).catch(error => {
        status('error', error.message || 'Pencadangan gagal');
      });
    }, 1800);
  }

  async function connect() {
    status('connecting', 'Menghubungkan Google Drive…');
    await getToken(true);
    connected = true;
    await findBackup();
    const local = await database.allNotes();
    if (!local.length) {
      const result = await restoreIfEmpty();
      if (result.restored) status('restored', result.count + ' catatan berhasil dipulihkan');
      else status('ready', 'Google Drive terhubung. Belum ada cadangan.');
    } else if (fileId) {
      const backup = await downloadBackup();
      if (backup?.notes?.length) {
        if (!revisionsMatch(local, backup.notes)) {
          conflicted = true;
          status('conflict', 'Data lokal dan cloud berbeda. Pilih sumber data yang akan dipertahankan.');
        } else {
          conflicted = false;
          status('ready', 'Google Drive terhubung · cadangan terakhir: ' + lastBackupLabel());
        }
      } else if (backup) {
        conflicted = false;
        await backupNow();
      } else status('ready', 'Google Drive terhubung.');
    } else {
      await backupNow();
    }
    window.addEventListener('online', scheduleBackup);
    connected = true;
    return true;
  }

  async function resume() {
    if (!clientId()) { status('setup', 'Google OAuth Client ID belum dikonfigurasi'); return false; }
    try {
      await getToken(false);
      connected = true;
      await findBackup();
      const local = await database.allNotes();
      if (!local.length) {
        const result = await restoreIfEmpty();
        if (result.restored) status('restored', result.count + ' catatan berhasil dipulihkan');
        else status('ready', 'Tidak ada cadangan cloud ditemukan');
      } else if (fileId) {
        const backup = await downloadBackup();
        if (backup?.notes?.length) {
          if (!revisionsMatch(local, backup.notes)) {
            conflicted = true;
            status('conflict', 'Data lokal dan cloud berbeda. Pilih sumber data yang akan dipertahankan.');
            return false;
          }
        } else if (local.length) await backupNow();
        conflicted = false;
        status('ready', 'Google Drive terhubung · cadangan terakhir: ' + lastBackupLabel());
      } else await backupNow();
      window.addEventListener('online', scheduleBackup);
      return true;
    } catch (error) {
      connected = false;
      status('reauth', 'Hubungkan kembali Google Drive untuk melanjutkan sinkronisasi');
      return false;
    }
  }

  const onDatabaseChange = () => scheduleBackup();
  window.addEventListener('notepad:database-change', onDatabaseChange);
  return {
    connect, resume, backupNow, restoreIfEmpty, useLocalAsCloud, restoreCloudOverLocal,
    disconnect() { accessToken = null; connected = false; status('disconnected', 'Google Drive tidak terhubung'); },
    destroy() { clearTimeout(debounceTimer); window.removeEventListener('notepad:database-change', onDatabaseChange); window.removeEventListener('online', scheduleBackup); },
    get connected() { return connected; }
  };
}
