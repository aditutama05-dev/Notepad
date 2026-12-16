const DB_NAME = 'notepad-alpha';
const STORE = 'notes';

function notifyDatabaseChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('notepad:database-change'));
}

export function createDatabase({ onQuotaExceeded = () => {} } = {}) {
  let connection = null;
  let opening = null;
  const open = () => {
    if (connection) return Promise.resolve(connection);
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('IndexedDB is unavailable'));
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const database = request.result;
      const store = database.objectStoreNames.contains(STORE)
        ? request.transaction.objectStore(STORE)
        : database.createObjectStore(STORE, { keyPath: 'id' });
      if (!store.indexNames.contains('updatedAt')) {
        store.createIndex('updatedAt', 'updatedAt');
      }
    };
    request.onsuccess = () => {
      const opened = request.result;
      connection = opened;
      opened.onversionchange = () => {
        opened.close();
        if (connection === opened) connection = null;
      };
      resolve(opened);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Database upgrade is blocked by another open tab'));
    }).finally(() => { opening = null; });
    return opening;
  };
  const run = (mode, action) => new Promise((resolve, reject) => {
    if (!connection) return reject(new Error('Database is not open'));
    let result;
    let settled = false;
    const tx = connection.transaction(STORE, mode);
    let request;
    try {
      request = action(tx.objectStore(STORE));
    } catch (error) {
      if (error?.name === 'QuotaExceededError') onQuotaExceeded();
      try { tx.abort(); } catch {}
      reject(error);
      return;
    }
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => {
      if (request.error?.name === 'QuotaExceededError') onQuotaExceeded();
    };
    tx.oncomplete = () => { settled = true; if (mode === 'readwrite') notifyDatabaseChange(); resolve(result); };
    tx.onerror = () => { if (!settled) reject(tx.error || request.error); };
    tx.onabort = () => { if (!settled) reject(tx.error || request.error || new Error('Database transaction aborted')); };
  });
  return {
    open,
    allNotes: () => run('readonly', store => store.getAll()),
    getNote: id => run('readonly', store => store.get(id)),
    putNote: note => run('readwrite', store => store.put(note)),
    deleteNote: id => run('readwrite', store => store.delete(id)),
    close: () => { if (connection) connection.close(); connection = null; },
    putNotesBatch: items => new Promise((resolve, reject) => {
      if (!connection) return reject(new Error('Database is not open'));
      const tx = connection.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      try { for (const item of items) store.put(item); }
      catch (error) { if (error?.name === 'QuotaExceededError') onQuotaExceeded(); tx.abort(); reject(error); return; }
      tx.oncomplete = () => { notifyDatabaseChange(); resolve(true); };
      tx.onerror = () => { if (tx.error?.name === 'QuotaExceededError') onQuotaExceeded(); reject(tx.error); };
      tx.onabort = () => reject(tx.error || new Error('Database transaction aborted'));
    }),
    replaceNotesBatch: items => new Promise((resolve, reject) => {
      if (!connection) return reject(new Error('Database is not open'));
      const tx = connection.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      try { store.clear(); for (const item of items) store.put(item); }
      catch (error) { if (error?.name === 'QuotaExceededError') onQuotaExceeded(); try { tx.abort(); } catch {} reject(error); return; }
      tx.oncomplete = () => { notifyDatabaseChange(); resolve(true); };
      tx.onerror = () => { if (tx.error?.name === 'QuotaExceededError') onQuotaExceeded(); reject(tx.error || new Error('Database replacement failed')); };
      tx.onabort = () => reject(tx.error || new Error('Database replacement aborted'));
    }),
    deleteNotesBatch: ids => new Promise((resolve, reject) => {
      if (!connection) return reject(new Error('Database is not open'));
      const tx = connection.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      try { for (const id of ids) store.delete(id); }
      catch (error) { try { tx.abort(); } catch {} reject(error); return; }
      tx.oncomplete = () => { notifyDatabaseChange(); resolve(true); };
      tx.onerror = () => reject(tx.error || new Error('Database transaction failed'));
      tx.onabort = () => reject(tx.error || new Error('Database transaction aborted'));
    })
  };
}
