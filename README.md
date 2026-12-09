# Notepad

Notepad adalah aplikasi catatan offline-first untuk website dan Android. Catatan serta lampiran disimpan secara lokal di perangkat.

## Akses aplikasi

- Website: https://aditutama05-dev.github.io/Notepad/
- APK Android: https://github.com/aditutama05-dev/Notepad/releases
- Kode sumber: repository ini.

## Fitur

- Membuat, mengedit, mencari, mengurutkan, menyematkan, dan menyimpan catatan otomatis.
- Mengelola folder: membuat, membuka, mengganti nama, mengubah ikon/warna, dan menghapus folder tanpa menghapus catatannya.
- Keranjang Sampah dengan pemulihan dan penghapusan permanen.
- Memilih beberapa catatan dengan tekan lama untuk menghapus atau mengunduh.
- Cadangan lengkap seluruh catatan, termasuk catatan di Keranjang Sampah, lampiran, dan metadata folder.
- Memulihkan cadangan JSON Notepad atau mengimpor file TXT, Markdown, HTML, PDF, DOCX, dan file lainnya.
- Lampiran gambar, audio, video, PDF, dokumen, dan file lain. Pratinjau dan pemutaran mengikuti dukungan browser/perangkat.
- Ekspor catatan ke TXT, Markdown, HTML, atau JSON. Ekspor JSON menyertakan data lampiran.
- Undo/redo, statistik penulisan, mode fokus, pengaturan ukuran teks, dan PWA dengan shell offline.
- APK Android menggunakan Capacitor.

## Cadangkan dan pulihkan data

1. Buka menu tiga titik di beranda.
2. Pilih **Cadangkan Semua Data** untuk mengunduh file `notepad-backup.json`.
3. Simpan file cadangan di lokasi aman.
4. Untuk memulihkan, buka menu lalu pilih **Impor / Pulihkan Cadangan** dan pilih file JSON cadangan Notepad.
5. Saat diminta, pilih apakah catatan dengan ID yang sama akan diperbarui atau data akan digabung sebagai salinan baru.

Cadangan memuat catatan aktif dan yang berada di Keranjang Sampah, lampiran, serta metadata folder. Jangan menghapus data aplikasi/browser sebelum memastikan cadangan berhasil dibuat dan dapat dibaca.

## Penyimpanan dan privasi

Catatan dan lampiran disimpan di IndexedDB pada profil browser atau sandbox aplikasi Android. Isi catatan tidak diunggah ke server dan tidak disinkronkan otomatis antarperangkat.

Penyimpanan website dan APK terpisah. Catatan dari website tidak otomatis muncul di APK, begitu pula sebaliknya. Menghapus data situs, menghapus data aplikasi, atau menghapus instalasi APK dapat membuat data lokal tidak tersedia. Buat dan simpan cadangan terlebih dahulu sebelum melakukan tindakan tersebut.

Fitur Privacy, Private Space, dan Vault tidak disertakan.

## Instalasi Android

1. Buka halaman GitHub Releases.
2. Unduh APK yang tersedia.
3. Buka file APK di perangkat Android dan ikuti konfirmasi instalasi.
4. Jika Android meminta izin instalasi dari sumber tersebut, aktifkan izin untuk aplikasi yang digunakan membuka APK.

Status APK dan ketersediaan rilis mengikuti halaman Releases. Proses Android signing belum menjadi bagian dari tahap finalisasi ini.

## Pengujian

GitHub Actions memvalidasi struktur HTML, referensi elemen, sintaks JavaScript, manifest, file PWA, serta pengujian browser pada ukuran layar ponsel dan desktop. Pengujian otomatis tidak menggantikan uji fisik pada berbagai perangkat dan versi Android.

## Menjalankan secara lokal

Jalankan server HTTP statis dari direktori repository:

```bash
python -m http.server 8000
```

Buka `http://localhost:8000`. Service worker dan beberapa API browser memerlukan HTTPS atau localhost.

## Deployment website

Workflow GitHub Actions memvalidasi dan menerbitkan website ke GitHub Pages setelah perubahan pada branch `main`. Sumber deployment harus diatur ke **GitHub Actions** pada pengaturan Pages repository.

## Lisensi

MIT. Lihat file [LICENSE](LICENSE).
