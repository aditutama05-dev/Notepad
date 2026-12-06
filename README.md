# Notepad

**Buka aplikasi:** https://aditutama05-dev.github.io/Notepad/

Notepad adalah aplikasi catatan lokal berbasis web dengan antarmuka gelap dan dukungan instalasi PWA. Catatan disimpan di perangkat melalui IndexedDB; isi catatan tidak dikirim ke server oleh aplikasi.

## Fitur

- Membuat, mengedit, mencari, mengurutkan, dan menyimpan catatan otomatis.
- Catatan yang disematkan ditandai dengan ikon pin pada kartu; fitur Favorit dihapus agar tidak menduplikasi fungsi pin.
- Folder: buat, buka, ubah nama, hapus, atur warna dan ikon, serta pindahkan catatan. Menghapus folder tidak menghapus catatannya.
- Tempat Sampah dengan keterangan yang jelas dan tombol Pulihkan serta Hapus Permanen langsung pada setiap kartu. Tidak ada tombol hapus semua di bagian bawah.
- Pilih beberapa catatan melalui tekan lama (800 ms) atau menu Hapus. Pilihan dari menu beranda juga mendukung unduh beberapa catatan sekaligus atau memindahkannya ke Ruang Privasi.
- Undo/Redo dan statistik tulisan. Menu editor menyediakan Unduh Catatan, Pindahkan ke Privasi, dan Hapus. Unduh dan pindah dari editor langsung berlaku pada catatan yang sedang dibuka.
- Lampiran gambar, audio, video, PDF, dokumen, dan file lain. Pilihan media terpisah, ambil foto dari kamera, rekam audio jika MediaRecorder tersedia, ganti/urutkan/hapus/unduh lampiran, pilih beberapa lampiran sekaligus, serta kontrol pemutaran audio/video.
- **Unduh Catatan** mengekspor catatan yang sedang dibuka atau beberapa catatan terpilih dari beranda sebagai TXT, Markdown, HTML, atau JSON. JSON menyertakan lampiran; format teks berisi judul dan isi tulisan.
- Impor file teks, Markdown, HTML, JSON, PDF, DOCX, serta file lain. PDF/DOCX dan format yang tidak dikonversi menjadi teks disimpan sebagai lampiran asli.
- Ruang Privasi (sebelumnya disebut Vault) dengan enkripsi AES-GCM, kunci berbasis PBKDF2, PIN tepat 4 angka, Recovery Key, pergantian PIN, dan penguncian otomatis setelah 5 menit tanpa aktivitas atau ketika tab/aplikasi ditinggalkan. PIN membuka ruang Privasi; Recovery Key diminta sebelum perubahan pertama pada sesi untuk menjaga salinan pemulihan tetap terenkripsi dan sinkron. Jika PIN lupa, Recovery Key dapat mengatur PIN baru. Isi Privasi dienkripsi sebelum disimpan ke IndexedDB.
- PWA installable dengan shell offline dasar.

## Penyimpanan, privasi, dan pemulihan

Catatan biasa dan lampiran tersimpan pada profil browser dan origin situs ini. Data tidak otomatis tersinkron ke perangkat lain. Menghapus data situs/browser, mengganti browser, atau mengganti perangkat dapat membuat data lokal tidak tersedia. Unduh cadangan lengkap secara berkala dan simpan di lokasi aman.

Ruang Privasi menggunakan Web Crypto API (AES-GCM dan PBKDF2). PIN terdiri dari 4 angka; jika PIN lupa, Recovery Key dapat digunakan untuk mengatur PIN baru. Recovery Key ditampilkan ketika Privasi dibuat dan harus disimpan di luar perangkat. Arsip bukan fitur keamanan: catatan Arsip tidak dienkripsi dan tidak memerlukan PIN. Jika PIN dan Recovery Key sama-sama hilang, data Privasi tidak dapat dipulihkan. Perlindungan Vault bergantung pada keamanan perangkat dan browser yang digunakan.

Jangan mengandalkan penyimpanan browser sebagai satu-satunya salinan data penting. Ketersediaan kamera, perekaman, pratinjau dokumen, dan pemutaran media bergantung pada dukungan browser dan izin perangkat.

## Pengujian

Workflow GitHub Actions menjalankan pemeriksaan struktur dan sintaks serta pengujian browser Playwright pada viewport ponsel dan desktop. Pengujian mencakup menu beranda/editor, unduh catatan terpilih, pembuatan catatan, tekan lama 800 ms untuk memilih catatan, pemindahan ke Tempat Sampah, pemulihan, penghapusan permanen, pemilih lampiran langsung tanpa popup tambahan, penyimpanan otomatis saat editor ditinggalkan, persistensi setelah muat ulang, dan shell offline PWA.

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
