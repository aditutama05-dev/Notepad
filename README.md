# Notepad

**Buka aplikasi:** https://aditutama05-dev.github.io/Notepad/

Notepad adalah aplikasi catatan lokal berbasis web dengan antarmuka gelap dan dukungan instalasi PWA. Catatan disimpan di perangkat melalui IndexedDB; isi catatan tidak dikirim ke server oleh aplikasi.

## Fitur

- Membuat, mengedit, mencari, mengurutkan, dan menyimpan catatan otomatis.
- Tampilan favorit dan catatan yang disematkan.
- Folder: buat dan kelola dari alur pengelolaan folder; buka, ubah nama, hapus, atur warna dan ikon, serta pindahkan catatan. Aksi pengelolaan folder tidak memenuhi menu titik tiga utama. Menghapus folder tidak menghapus catatannya.
- Arsip untuk catatan nonaktif (tanpa PIN/enkripsi), terpisah dari ruang Privasi untuk catatan rahasia.
- Tempat Sampah dengan pemulihan dan penghapusan permanen; tindakan permanen hanya tersedia dari Tempat Sampah.
- Mode pilih banyak catatan untuk penghapusan.
- Duplikasi catatan, riwayat hingga 30 versi, Undo/Redo, Focus Mode, statistik tulisan, pengaturan ukuran dan jarak baris.
- Dikte bahasa Indonesia jika Web Speech API tersedia di browser.
- Lampiran gambar, audio, video, PDF, dokumen, dan file lain. Pilihan media terpisah, ambil foto dari kamera, rekam audio jika MediaRecorder tersedia, ganti/urutkan/hapus/unduh lampiran, pilih beberapa lampiran sekaligus, serta kontrol pemutaran audio/video.
- **Unduh Catatan** mengekspor satu catatan yang sedang dibuka sebagai TXT, Markdown, HTML, atau JSON. JSON satu catatan juga menyertakan lampiran catatan tersebut; format teks hanya berisi judul dan isi tulisan.
- **Cadangkan Semua Data** membuat satu file JSON pemulihan untuk seluruh catatan (termasuk Arsip dan Tempat Sampah), lampiran, folder, serta data Privasi yang tetap terenkripsi. Gunakan **Impor Catatan** untuk memulihkan file cadangan ini di browser/perangkat lain. Impor menyediakan pilihan mengganti catatan dengan ID sama atau menggabungkannya sebagai salinan baru; folder digabung agar folder lokal yang sudah ada tidak terhapus.
- Impor file teks, Markdown, HTML, JSON, PDF, DOCX, serta file lain. PDF/DOCX dan format yang tidak dikonversi menjadi teks disimpan sebagai lampiran asli.
- Ruang Privasi (sebelumnya disebut Vault) dengan enkripsi AES-GCM, kunci berbasis PBKDF2, PIN tepat 4 angka, Recovery Key, pergantian PIN, dan penguncian otomatis setelah 5 menit tanpa aktivitas atau ketika tab/aplikasi ditinggalkan. PIN membuka ruang Privasi; Recovery Key diminta sebelum perubahan pertama pada sesi untuk menjaga salinan pemulihan tetap terenkripsi dan sinkron. Jika PIN lupa, Recovery Key dapat mengatur PIN baru. Isi Privasi dienkripsi sebelum disimpan ke IndexedDB.
- PWA installable dengan shell offline dasar.

## Penyimpanan, privasi, dan pemulihan

Catatan biasa dan lampiran tersimpan pada profil browser dan origin situs ini. Data tidak otomatis tersinkron ke perangkat lain. Menghapus data situs/browser, mengganti browser, atau mengganti perangkat dapat membuat data lokal tidak tersedia. Unduh cadangan lengkap secara berkala dan simpan di lokasi aman.

Ruang Privasi menggunakan Web Crypto API (AES-GCM dan PBKDF2). PIN terdiri dari 4 angka; jika PIN lupa, Recovery Key dapat digunakan untuk mengatur PIN baru. Recovery Key ditampilkan ketika Privasi dibuat dan harus disimpan di luar perangkat. Arsip bukan fitur keamanan: catatan Arsip tidak dienkripsi dan tidak memerlukan PIN. Jika PIN dan Recovery Key sama-sama hilang, data Privasi tidak dapat dipulihkan. Perlindungan Vault bergantung pada keamanan perangkat dan browser yang digunakan.

Jangan mengandalkan penyimpanan browser sebagai satu-satunya salinan data penting. Ketersediaan kamera, perekaman, pratinjau dokumen, dikte, dan pemutaran media bergantung pada dukungan browser dan izin perangkat.

## Pengujian

Workflow GitHub Actions menjalankan pemeriksaan struktur dan sintaks serta pengujian browser Playwright pada viewport ponsel dan desktop. Pengujian mencakup CRUD dan penyimpanan setelah reload, Undo/Redo, riwayat versi, Focus Mode, preferensi editor, lampiran, penghapusan multi-pilih, pemulihan Tempat Sampah, folder, enkripsi dan pemindahan Privasi, pemulihan cadangan Privasi, serta shell offline PWA.

## Menjalankan secara lokal

Jalankan server statis dari direktori repository, misalnya:

```bash
python -m http.server 8000
```

Kemudian buka `http://localhost:8000`. Fitur PWA dan Web Crypto tertentu membutuhkan secure context (HTTPS atau localhost).

## Deploy GitHub Pages

Workflow `.github/workflows/pages.yml` memvalidasi sintaks JavaScript tertanam dan men-deploy situs ke GitHub Pages ketika ada push ke branch `main`. Atur **Settings → Pages → Build and deployment → Source** ke **GitHub Actions**.

## Lisensi

MIT. Lihat [LICENSE](LICENSE).
