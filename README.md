# Notepad

Notepad adalah aplikasi catatan offline-first berbasis website dan PWA. Catatan serta lampiran disimpan secara lokal di browser.

## Akses

Website: https://aditutama05-dev.github.io/Notepad/

## Fitur

- Membuat, mengedit, mencari, mengurutkan, menyematkan, dan menyimpan catatan otomatis.
- Keranjang Sampah dengan pemulihan dan penghapusan permanen.
- Import Catatan dari TXT, Markdown, HTML, CSV, RTF, dan JSON. PDF/DOC/DOCX disimpan sebagai lampiran.
- Lampiran gambar, audio, video, PDF, dokumen, dan file lain.
- Ekspor TXT, Markdown, HTML, dan JSON.
- Undo/redo, statistik penulisan, mode fokus, pengaturan teks, serta PWA offline.

## Penyimpanan

Aplikasi mempertahankan database IndexedDB `notepad-alpha`, object store `notes`, dan versi skema `2`. Pembaruan kode tidak menginisialisasi ulang atau mengganti database pengguna. Catatan website tersimpan di profil browser yang digunakan dan tidak otomatis tersinkron antarperangkat.

Jangan hapus data situs/browser jika ingin mempertahankan catatan lokal.


## Cadangan cloud otomatis

Notepad menyediakan integrasi Google Drive menggunakan folder data aplikasi privat (`appDataFolder`) dan satu file cadangan yang diperbarui berdasarkan file ID. Catatan dan Blob lampiran disertakan; cadangan divalidasi dengan SHA-256 sebelum pemulihan. Perubahan lokal masuk antrean debounce setelah transaksi IndexedDB berhasil. Jika data lokal kosong, aplikasi mencoba menemukan dan memulihkan cadangan setelah otorisasi Google tersedia. Konflik antarperangkat menghentikan upload otomatis sampai pengguna memilih sumber yang akan dipertahankan.

### Konfigurasi Google OAuth (wajib satu kali oleh pemilik aplikasi)

1. Buat/pilih project di Google Cloud Console dan aktifkan **Google Drive API**.
2. Konfigurasikan OAuth consent screen dan tambahkan akun pengguna sebagai test user bila aplikasi masih berstatus Testing.
3. Buat OAuth Client ID tipe **Web application**.
4. Tambahkan Authorized JavaScript origins:
   - `https://aditutama05-dev.github.io`
   - `http://localhost:8000` (pengembangan lokal)
5. Salin Client ID publik (akhiran `.apps.googleusercontent.com`) ke `GOOGLE_OAUTH_CLIENT_ID` dalam `src/features/cloud/config.js`, lalu commit/deploy. Jangan pernah memasukkan client secret ke repository.
6. Buka menu **Cadangan Cloud** dan hubungkan akun Google. Berikan izin akses data aplikasi Google Drive.

OAuth memakai scope `drive.appdata`, bukan akses seluruh file Drive. Access token hanya disimpan di memori halaman dan tidak ditulis ke IndexedDB/localStorage. Karena itu, setelah browser dimulai ulang atau token kedaluwarsa, aplikasi mungkin meminta pengguna menghubungkan Google kembali. Setelah data situs dihapus, Client ID tetap tersedia hanya jika sudah diisi permanen pada file konfigurasi di atas; otorisasi Google tetap dapat meminta interaksi pengguna. Pemulihan tanpa login/otorisasi ulang tidak dapat dijamin oleh browser.

Pengunggahan menggunakan sesi resumable Google Drive agar arsip lampiran besar tidak dibatasi pada satu permintaan multipart. Kuota penyimpanan mengikuti kuota Google Drive akun pengguna. Lampiran besar dapat membuat file cadangan besar dan gagal bila kuota habis. Jangan hapus data situs sebelum status cadangan menunjukkan berhasil.

## Arsitektur

- `app.js`: entry point dan pengikatan interaksi aplikasi.
- `src/core/`: perilaku inti lintas layar.
- `src/database/`: koneksi, transaksi, dan kompatibilitas IndexedDB.
- `src/features/notes/`: pemilihan, penyaringan, dan pengurutan catatan.
- `src/features/search/`: normalisasi dan pencocokan pencarian.
- `src/features/editor/`: autosave berurutan, pemulihan kegagalan simpan, dan riwayat undo/redo.
- `src/features/trash/`: pemulihan catatan terhapus.
- `src/features/attachments/`: pembentukan data, pembaruan aman, rendering media, dan pengelolaan URL Blob.
- `src/features/import-export/`: orkestrasi impor, parsing format catatan, pengunduhan, dan serialisasi ekspor.
- `src/ui/`: dialog konfirmasi dan input.
- `styles.css`: stylesheet aplikasi.
- `tests/`: pengujian modul, database, kompatibilitas, dan browser mobile/desktop.

Proyek ini hanya membangun website/PWA. Konfigurasi Capacitor, proyek Android, workflow APK, dan proses signing telah dikeluarkan dari repositori.

## Pengembangan lokal

Jalankan server HTTP statis:

```bash
python -m http.server 8000
```

Buka `http://localhost:8000`.

## PWA dan deployment

Service Worker mempertahankan shell offline dan memperbarui cache aplikasi ketika versi baru tersedia. GitHub Actions memvalidasi kode dan menjalankan pengujian sebelum GitHub Pages dideploy.

## Lisensi

MIT. Lihat `LICENSE`.
