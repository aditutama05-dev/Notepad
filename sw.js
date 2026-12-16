const CACHE_NAME = 'notepad-shell-v38';
const APP_SHELL = ['./', './index.html', './app.js', './styles.css', './src/database/indexeddb.js', './src/core/viewport.js', './src/core/preferences.js', './src/features/search/search.js', './src/features/notes/collection.js', './src/features/notes/render.js', './src/features/attachments/attachments.js', './src/features/attachments/render.js', './src/features/trash/trash.js', './src/features/import-export/serialization.js', './src/features/import-export/download.js', './src/features/import-export/importer.js', './src/features/editor/history.js', './src/features/editor/autosave.js', './src/features/editor/stats.js', './src/ui/dialogs.js', './src/features/cloud/google-drive-backup.js', './src/features/cloud/config.js', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('notepad-shell-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Always ask the network for navigations first so deployed app updates
  // are not hidden behind a stale cached index.html.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
