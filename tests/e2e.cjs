const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.json':'application/json', '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const target = path.resolve(root, '.' + pathname);
  if (!target.startsWith(root)) { res.writeHead(403).end(); return; }
  const file = pathname.endsWith('/') ? path.join(target, 'index.html') : target;
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
      const context = await browser.newContext({ viewport, serviceWorkers: 'block', acceptDownloads: true });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
      await page.locator('#addButton').click();
      await page.locator('#titleInput').fill('E2E Catatan');
      await page.locator('#bodyInput').fill('Baris pertama.\nBaris kedua untuk menguji penyimpanan.');
      await page.locator('#bodyInput').press('Control+z');
      if ((await page.locator('#bodyInput').inputValue()).includes('Baris kedua')) throw new Error('Undo tidak mengembalikan isi sebelumnya.');
      await page.locator('#bodyInput').press('Control+y');
      if (!(await page.locator('#bodyInput').inputValue()).includes('Baris kedua')) throw new Error('Redo tidak memulihkan isi.');
      if (!(await page.locator('#liveStats').textContent()).includes('kata')) throw new Error('Statistik tulisan langsung tidak tampil.');
      await page.locator('#editorMenuButton').click();
      await page.locator('#settingsAction').click();
      await page.locator('#fontSizeSetting').evaluate(el => { el.value = '22'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      await page.locator('#featureClose').click();
      await page.waitForFunction(() => document.querySelector('#saveStatus').textContent === 'Tersimpan');
      await page.locator('#mediaFile').setInputFiles({ name: 'lampiran.txt', mimeType: 'text/plain', buffer: Buffer.from('Lampiran uji') });
      await page.locator('.attachment').waitFor();
      await page.locator('#backButton').click();
      await page.waitForFunction(() => !document.querySelector('#listView').hidden);
      if (!(await page.locator('.note-card').filter({ hasText: 'E2E Catatan' }).count())) throw new Error('Catatan tidak muncul setelah disimpan.');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('.note-card').filter({ hasText: 'E2E Catatan' }).click();
      await page.waitForFunction(() => !document.querySelector('#editorView').hidden && document.querySelector('#titleInput').value === 'E2E Catatan');
      if (await page.locator('#titleInput').inputValue() !== 'E2E Catatan') throw new Error('Judul tidak bertahan setelah reload.');
      if (!(await page.locator('#bodyInput').inputValue()).includes('Baris kedua')) throw new Error('Isi multiline tidak bertahan setelah reload.');
      if (await page.locator('#bodyInput').evaluate(el => getComputedStyle(el).fontSize) !== '22px') throw new Error('Preferensi ukuran teks tidak bertahan setelah reload.');
      await page.locator('#bodyInput').fill('Versi terbaru untuk menguji riwayat.');
      await page.waitForFunction(() => document.querySelector('#saveStatus').textContent === 'Tersimpan');
      await page.locator('#editorMenuButton').click();
      await page.locator('#historyAction').click();
      await page.locator('[data-revision]').first().click();
      await page.locator('#dialogConfirm').click();
      await page.waitForFunction(() => document.querySelector('#bodyInput').value.includes('Baris kedua'));
      await page.locator('#editorMenuButton').click();
      await page.locator('#focusAction').click();
      if (!(await page.locator('#exitFocusButton').isVisible())) throw new Error('Kontrol keluar Focus Mode tidak tampil.');
      await page.locator('#exitFocusButton').click();
      if (await page.locator('body').evaluate(el => el.classList.contains('focus-mode'))) throw new Error('Focus Mode tidak dapat ditutup.');
      if (!(await page.locator('.attachment').count())) throw new Error('Lampiran tidak bertahan setelah reload.');
      await page.locator('#mediaFile').setInputFiles({ name: 'lampiran-kedua.txt', mimeType: 'text/plain', buffer: Buffer.from('Lampiran kedua') });
      await page.locator('.attachment').filter({ hasText: 'lampiran-kedua.txt' }).waitFor();
      await page.getByRole('button', { name: 'Pilih banyak' }).click();
      await page.locator('.attachment input[type="checkbox"]').first().check();
      await page.getByRole('button', { name: 'Hapus terpilih' }).click();
      await page.locator('.attachment').filter({ hasText: 'lampiran-kedua.txt' }).waitFor();
      if (await page.locator('.attachment').count() !== 1) throw new Error('Penghapusan lampiran terpilih gagal.');
      await page.locator('#editorMenuButton').click();
      await page.locator('#deleteButton').click();
      await page.locator('#dialogConfirm').click();
      await page.waitForFunction(() => !document.querySelector('#editorView').hidden === false);
      await page.locator('#menuButton').click();
      await page.locator('#showTrashAction').click();
      await page.locator('.note-card').filter({ hasText: 'E2E Catatan' }).click();
      await page.waitForFunction(() => !document.querySelector('#editorView').hidden);
      await page.locator('#editorMenuButton').click();
      await page.locator('#restoreAction').click();
      await page.waitForFunction(() => !document.querySelector('#listView').hidden);
      await page.locator('.note-card').filter({ hasText: 'E2E Catatan' }).waitFor();
      if (!(await page.locator('.note-card').filter({ hasText: 'E2E Catatan' }).count())) throw new Error('Pemulihan dari Tempat Sampah gagal.');
      if (viewport.width === 390) {
        await page.locator('#menuButton').click();
        await page.locator('#vaultAction').click();
        await page.locator('.dialog-input').fill('123456');
        await page.locator('#dialogConfirm').click();
        await page.waitForFunction(() => document.querySelector('#featureTitle').textContent === 'Vault Siap');
        const recoveryKey = (await page.locator('#featureBody p').nth(1).textContent()).trim();
        if (!recoveryKey) throw new Error('Recovery key Vault tidak dibuat.');
        await page.locator('#featureClose').click();
        await page.locator('#menuButton').click();
        await page.locator('#vaultAction').click();
        await page.locator('.dialog-input').fill('123456');
        await page.locator('#dialogConfirm').click();
        await page.locator('.dialog-input').fill(recoveryKey);
        await page.locator('#dialogConfirm').click();
        await page.locator('[data-vault-new]').click();
        await page.locator('.dialog-input').fill('Private E2E Note');
        await page.locator('#dialogConfirm').click();
        await page.getByText('Private E2E Note').waitFor();
        const encryptedRecord = await page.evaluate(() => new Promise((resolve, reject) => {
          const request = indexedDB.open('notepad-alpha', 2);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const tx = request.result.transaction('vault', 'readonly');
            const get = tx.objectStore('vault').get('private');
            get.onsuccess = () => resolve(get.result);
            get.onerror = () => reject(get.error);
          };
        }));
        if (!encryptedRecord || JSON.stringify(encryptedRecord).includes('Private E2E Note')) throw new Error('Konten Vault tidak terenkripsi saat disimpan.');
        await page.locator('#vaultLock').click();
        await page.locator('.note-card').filter({ hasText: 'E2E Catatan' }).click();
        await page.waitForFunction(() => !document.querySelector('#editorView').hidden);
        await page.locator('#editorMenuButton').click();
        await page.locator('#moveVaultAction').click();
        await page.locator('.dialog-input').fill('123456');
        await page.locator('#dialogConfirm').click();
        await page.locator('.dialog-input').fill(recoveryKey);
        await page.locator('#dialogConfirm').click();
        await page.waitForFunction(() => document.querySelector('#editorView').hidden);
        const normalNotes = await page.evaluate(() => new Promise((resolve, reject) => {
          const request = indexedDB.open('notepad-alpha', 2);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const tx = request.result.transaction('notes', 'readonly');
            const get = tx.objectStore('notes').getAll();
            get.onsuccess = () => resolve(get.result);
            get.onerror = () => reject(get.error);
          };
        }));
        if (normalNotes.some(note => note.title === 'E2E Catatan')) throw new Error('Catatan tidak dihapus dari penyimpanan biasa setelah dipindahkan ke Vault.');
        await page.locator('#menuButton').click();
        await page.locator('#vaultAction').click();
        await page.getByText('E2E Catatan').waitFor();
        const movedVaultRecord = await page.evaluate(() => new Promise((resolve, reject) => {
          const request = indexedDB.open('notepad-alpha', 2);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const tx = request.result.transaction('vault', 'readonly');
            const get = tx.objectStore('vault').get('private');
            get.onsuccess = () => resolve(get.result);
            get.onerror = () => reject(get.error);
          };
        }));
        if (JSON.stringify(movedVaultRecord).includes('E2E Catatan') || JSON.stringify(movedVaultRecord).includes('Lampiran kedua')) throw new Error('Isi catatan atau lampiran bocor sebagai teks biasa di Vault.');
        await page.locator('#vaultLock').click();
        await page.locator('#addButton').click();
        await page.locator('#titleInput').fill('E2E Select A');
        await page.locator('#backButton').click();
        await page.locator('.note-card').filter({ hasText: 'E2E Select A' }).waitFor();
        await page.locator('#addButton').click();
        await page.locator('#titleInput').fill('E2E Select B');
        await page.locator('#backButton').click();
        await page.locator('.note-card').filter({ hasText: 'E2E Select B' }).waitFor();
        await page.locator('#menuButton').click();
        await page.locator('#deleteAllAction').click();
        await page.locator('.note-card').filter({ hasText: 'E2E Select A' }).click();
        await page.locator('.note-card').filter({ hasText: 'E2E Select B' }).click();
        if (await page.locator('#selectedCount').textContent() !== '2 dipilih') throw new Error('Pemilihan beberapa catatan tidak menghitung pilihan.');
        await page.locator('#confirmDelete').click();
        await page.locator('#dialogConfirm').click();
        await page.waitForFunction(() => document.querySelector('#deleteBar').hidden);
        await page.locator('#menuButton').click();
        await page.locator('#showTrashAction').click();
        await page.locator('.note-card').filter({ hasText: 'E2E Select A' }).waitFor();
        await page.locator('.note-card').filter({ hasText: 'E2E Select B' }).waitFor();
        await page.locator('#menuButton').click();
        await page.locator('#showAllAction').click();
        await page.locator('#menuButton').click();
        const backupPromise = page.waitForEvent('download');
        await page.locator('#backupAction').click();
        const backup = await backupPromise;
        const backupData = fs.readFileSync(await backup.path());
        const restoreContext = await browser.newContext({ viewport, serviceWorkers: 'block' });
        const restorePage = await restoreContext.newPage();
        await restorePage.goto('http://127.0.0.1:4173/');
        await restorePage.locator('#menuButton').click();
        await restorePage.locator('#importAction').click();
        await restorePage.locator('#importFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: backupData });
        await restorePage.locator('#dialogConfirm').click();
        await restorePage.waitForFunction(() => document.querySelector('#dialogMessage').textContent.includes('Vault terenkripsi'));
        await restorePage.locator('#dialogConfirm').click();
        await restorePage.locator('#menuButton').click();
        await restorePage.locator('#vaultAction').click();
        await restorePage.locator('.dialog-input').fill('123456');
        await restorePage.locator('#dialogConfirm').click();
        await restorePage.locator('.dialog-input').fill(recoveryKey);
        await restorePage.locator('#dialogConfirm').click();
        await restorePage.getByText('E2E Catatan').waitFor();
        await restoreContext.close();
      }
      if (pageErrors.length) throw new Error('Browser errors: ' + pageErrors.join(' | '));
      await context.close();
      console.log('PASS viewport ' + viewport.width + 'x' + viewport.height);
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
