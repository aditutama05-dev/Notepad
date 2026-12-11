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

## Arsitektur

- `app.js`: entry point dan pengikatan interaksi aplikasi.
- `src/database/`: akses IndexedDB dengan skema kompatibel.
- `src/core/`: perilaku inti lintas layar.
- `styles.css`: stylesheet aplikasi.
- `tests/`: pengujian otomatis.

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
