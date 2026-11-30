# Deploy ke GitHub Pages — Album LensaQarya

Panduan upload website Album LensaQarya (frontend + admin demo) ke GitHub Pages.
Estimasi: sekitar 10–15 menit.

## Yang dibutuhkan

- Akun GitHub (gratis, di https://github.com).
- Folder proyek `website-photobook/` yang sudah diekstrak dari ZIP.
- Browser (Chrome/Edge/Firefox).

## Langkah 1 — Buat repository baru

1. Buka https://github.com/new (login dulu).
2. **Repository name:** isi `album-lensaqarya` (atau nama lain, misalnya `website-photobook`).
3. Pilih **Public** (GitHub Pages gratis untuk repo publik; repo privat juga bisa, tapi butuh akun Pro untuk Pages privat).
4. Jangan centang "Add a README file" — README sudah ada di proyek.
5. Klik **Create repository**.

## Langkah 2 — Upload isi folder proyek

Ada dua cara, pilih salah satu.

### Cara A — Upload lewat browser (paling mudah, tanpa git)

1. Di halaman repository yang baru dibuat, klik **"uploading an existing file"**.
2. Buka folder `website-photobook/` di komputer, pilih SEMUA isi di dalamnya
   (`index.html`, `admin.html`, `README.md`, `DEPLOY.md`, `.gitignore`,
   folder `css/`, `js/`, `assets/`) — lalu seret (drag) ke halaman upload GitHub.
   Jangan mengunggah folder `website-photobook/` itu sendiri; yang diunggah
   adalah isinya, supaya `index.html` berada di root repository.
3. Tunggu sampai semua file terunggah, isi **Commit message** misalnya
   `Upload website Album LensaQarya`, lalu klik **Commit changes**.

### Cara B — Lewat git (terminal)

```bash
cd website-photobook
git init
git add .
git commit -m "Upload website Album LensaQarya"
git branch -M main
git remote add origin https://github.com/NAMA-USER/album-lensaqarya.git
git push -u origin main
```

Ganti `NAMA-USER` dengan username GitHub Bro Nazar.

## Langkah 3 — Aktifkan GitHub Pages

1. Di repository, klik tab **Settings**.
2. Di menu kiri, klik **Pages**.
3. Pada **Build and deployment → Source**, pilih **Deploy from a branch**.
4. Pada **Branch**, pilih `main` dan folder `/ (root)`, lalu klik **Save**.
5. Tunggu 1–3 menit. GitHub akan menampilkan alamat website, misalnya:

   `https://NAMA-USER.github.io/album-lensaqarya/`

6. Buka alamat itu di browser. Website Album LensaQarya sudah online.

## Langkah 4 — Cek halaman admin

1. Buka `https://NAMA-USER.github.io/album-lensaqarya/login.html`
   (atau klik tautan kecil "Admin" di footer website).
2. Login demo: username `admin`, password `lensaqarya123`.
3. **Segera ganti password** di menu Pengaturan Admin setelah masuk pertama kali.

## Catatan penting soal admin (baca dulu)

- Dashboard admin di proyek ini adalah **mode demo lokal**: data disimpan di
  `localStorage` browser masing-masing, bukan di server.
- Artinya: perubahan harga/produk yang dilakukan lewat admin **hanya terlihat
  di browser/perangkat yang sama**, tidak terlihat oleh pengunjung lain.
  Pengunjung lain tetap melihat harga bawaan dari file proyek.
- Login admin juga bukan autentikasi server yang aman. Jangan dipakai untuk
  data sensitif. Untuk produksi yang benar-benar tersinkron dan aman,
  dibutuhkan backend (lihat rencana 6 langkah di `README.md`).
- Supaya perubahan harga/produk terlihat oleh semua pengunjung, ubah datanya
  di `js/store.js` (bagian data bawaan) atau di `js/products.js`, lalu
  upload ulang file tersebut ke repository (commit baru). GitHub Pages
  memperbarui website dalam 1–3 menit setelah push.

## Update website setelah ada perubahan

1. Edit file di folder proyek lokal.
2. Upload ulang file yang berubah lewat halaman repository
   (klik file → ikon pensil → Commit changes), atau `git add/commit/push`.
3. Tunggu 1–3 menit, lalu refresh halaman website (Ctrl+Shift+R untuk
   membersihkan cache).

## Domain sendiri (opsional)

Kalau nanti punya domain sendiri (misalnya `albumlensaqarya.com`):

1. Di Settings → Pages → **Custom domain**, isi domainnya, klik Save.
2. Di pengelola domain (tempat beli domain), buat record CNAME yang
   mengarah ke `NAMA-USER.github.io`.
3. Tunggu propagasi DNS (bisa sampai 24 jam), lalu centang **Enforce HTTPS**.

## Kalau website tidak muncul / 404

- Pastikan `index.html` ada di root repository, bukan di dalam subfolder.
- Pastikan branch yang dipilih di Settings → Pages adalah `main` dan folder `/ (root)`.
- Tunggu 2–3 menit setelah commit pertama, lalu refresh dengan Ctrl+Shift+R.
- Cek tab **Actions** di repository: bila ada tanda merah, build Pages gagal —
  biasanya karena nama file/branch salah.
