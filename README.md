# Album LensaQarya — Website Cetak Album Foto

Website jasa cetak album foto **Album LensaQarya** — Palembang, Sumatera
Selatan. Dibangun berdasarkan struktur situs referensi jasa cetak album,
dengan tipografi yang lebih elegan dan modern (Plus Jakarta Sans untuk
heading/tombol, Inter untuk body).

> **Identitas usaha**
> - **Brand:** Album LensaQarya — *"Karena Setiap Momen adalah Amanah."*
> - **Alamat:** Lorong Manunggal, Palembang, Sumatera Selatan
> - **WhatsApp / Telepon:** 0857-6878-8384
>   ([wa.me/6285768788384](https://wa.me/6285768788384))
> - **Instagram:** [@lensaqarya](https://www.instagram.com/lensaqarya)
> - **Lokasi di Google Maps:**
>   [Aneka Stiker, Lorong Manunggal, Palembang](https://www.google.com/maps/search/?api=1&query=Aneka+Stiker+Lorong+Manunggal+Palembang)
>
> Logo asli LensaQarya dipakai di header, footer, dan favicon:
> `assets/images/logo-lensaqarya.jpg` (file asli), dengan versi potong
> transparan `assets/images/logo-lensaqarya-header.png` untuk tampilan
> header/footer dan `assets/icons/favicon.ico` untuk favicon.
>
> **Catatan:** situs referensi tidak dapat diakses langsung saat riset
> (fetch halaman utama gagal), sehingga struktur dan data produk disusun
> dari dokumentasi publik tentang jasa cetak album (artikel ulasan, daftar
> harga, dan product knowledge). Semua teks ditulis ulang dengan kata-kata
> sendiri. Semua gambar adalah **ilustrasi SVG orisinal** (placeholder)
> yang dibuat untuk proyek ini, bukan foto produk asli. Ganti file di
> `assets/` dengan foto asli bila sudah tersedia.

## Struktur Proyek

```
website-photobook/
├── index.html
├── login.html           # halaman login admin (terpisah dari dashboard)
├── css/
│   ├── style.css        # gaya utama (variabel warna & tipografi)
│   ├── responsive.css   # breakpoint 1024 / 860 / 640 / 420 / 360px
│   ├── animation.css    # animasi ringan + reveal on scroll
│   └── admin.css        # gaya dashboard admin
├── js/
│   ├── config.js        # ALQ_API_URL — alamat backend (kosong = mode lokal)
│   ├── store.js         # lapisan data bersama (mode API + fallback localStorage)
│   ├── main.js          # init, filter katalog, form pemesanan
│   ├── navigation.js    # hamburger, dropdown, header sticky
│   ├── products.js      # data & render produk (dari store)
│   ├── interactions.js  # hero slider, carousel, FAQ, tema, counter
│   └── admin.js         # logika dashboard admin
├── assets/
│   ├── images/          # logo, hero, tentang, avatar testimoni
│   ├── products/        # cover album tiap produk (SVG ilustrasi)
│   ├── icons/           # favicon
│   └── banners/         # banner promo
├── backend/             # Backend API (Node.js + Express + SQLite)
│   ├── server.js        # entry point
│   ├── src/             # db, auth (JWT+bcrypt), validasi, routes
│   ├── scripts/         # seed.js, backup.js
│   ├── data/            # lensaqarya.db (dibuat otomatis, jangan di-commit)
│   ├── uploads/         # foto hasil upload
│   └── README.md        # cara install, endpoint, keamanan, backup
├── BACKEND.md           # arsitektur + cara deploy gratis (Render/Railway/Fly.io)
├── DEPLOY.md            # cara deploy frontend ke GitHub Pages
├── README.md
└── .gitignore
```

## Section yang Dibangun

1. Top bar promo + header/navigasi (dengan dropdown Katalog)
2. Hero slider (3 slide, auto-play + panah + dot)
3. Tentang / profil perusahaan (Palembang)
4. Statistik (album tercetak, pelanggan, produk, ulasan)
5. Produk terbaru (carousel, 5 produk)
6. Katalog lengkap (12 produk, filter kategori + pencarian)
7. Keunggulan layanan (6 kartu)
8. Pilihan tema album (8 tema, tersambung ke form)
9. Testimoni pelanggan (slider, 4 testimoni)
10. Cara pesan (5 langkah + info penting)
11. FAQ (accordion, 6 pertanyaan)
12. Formulir pemesanan (validasi frontend, estimasi harga, kirim via WhatsApp ke 0857-6878-8384)
13. CTA penutup + footer (alamat Lorong Manunggal, Palembang) + tombol WhatsApp mengambang

## Cara Menjalankan (Lokal)

```bash
cd website-photobook
python3 -m http.server 8000
# buka http://localhost:8000 di browser
```

Atau cukup buka file `index.html` langsung di browser (double-click).
Semua path memakai relative path, jadi aman dipindah-pindah folder.

## Admin Dashboard

Buka `admin.html` di browser (atau klik tautan kecil **Admin** di footer
website). Login bawaan:

- **Username:** `admin`
- **Password:** `lensaqarya123`

Ubah kredensial ini segera di menu **Pengaturan Admin** setelah masuk.

Menu yang tersedia: **Dashboard** (ringkasan pesanan & nilai),
**Produk & Harga** (tambah/ubah/hapus produk, harga, promo, aktif/nonaktif),
**Katalog Album** (unggah foto sampul & galeri, deskripsi, kategori, urutan,
tampil/sembunyi), **Pesanan** (catat pesanan manual, ubah status),
**Laporan** (harian/bulanan, album terjual, omzet, produk terlaris, ekspor
CSV/JSON), **Pengaturan WhatsApp** (nomor WA, format pesan, rekening, DP,
estimasi, ongkir, syarat & ketentuan), **Konten Website** (logo, brand,
tagline, banner, hero, testimoni, FAQ, footer), dan **Pengaturan Admin**
(ubah akun, backup JSON, backup database .db, reset data).

Perubahan admin langsung tampil di website pelanggan karena `index.html`
membaca produk, harga, pengaturan, dan konten dari lapisan data bersama
(`js/store.js`).

## Backend (Mode Server — Tersinkron)

Backend sudah dibangun di folder `backend/` (Node.js + Express + SQLite).
Bila backend aktif, dashboard admin tersinkron untuk semua pengunjung dan
login memakai autentikasi server yang aman. Detail lengkap: `BACKEND.md`
dan `backend/README.md`.

```bash
cd backend
cp .env.example .env   # isi JWT_SECRET (>= 32 karakter acak)
npm install
npm run seed           # buat database + 12 produk + admin awal
npm start              # http://localhost:3000
```

Lalu hubungkan frontend di `js/config.js`:

```js
window.ALQ_API_URL = "http://localhost:3000"; // lokal
// atau URL deploy, misal: "https://album-lensaqarya-api.onrender.com"
```

- **Auth:** password di-hash bcrypt, login mengembalikan JWT (8 jam) +
  cookie httpOnly; semua endpoint `/api/admin/*` dijaga middleware;
  rate limit login 10 percobaan/15 menit; semua input divalidasi di server.
- **API:** produk publik & admin (CRUD), upload foto (maks 2 MB,
  jpg/png/webp/svg), pengaturan, konten, pesanan manual, laporan
  (harian/bulanan, omzet, produk terlaris, ekspor CSV), backup database.
- **Tanpa backend** (`ALQ_API_URL` kosong atau server tidak terjangkau),
  website otomatis memakai **mode demo lokal** (localStorage) seperti
  sebelumnya — lihat batasan di bawah.

> ⚠️ **BATASAN MODE DEMO LOKAL (bila backend tidak aktif)**
>
> - Data disimpan di **localStorage browser** perangkat ini saja — bukan
>   database server. Perubahan **tidak sinkron** ke pengunjung lain dan
>   hilang bila localStorage dihapus.
> - Login admin **bukan autentikasi server yang aman**: username/password
>   tersimpan di localStorage dan gerbang login hanya di sisi klien.
>   Jangan dipakai untuk data sensitif dan jangan jadikan satu-satunya
>   salinan data — unduh backup JSON berkala dari menu Pengaturan Admin.
> - Foto yang diunggah disimpan sebagai data URL di localStorage (kuota
>   ±5 MB) — gunakan file di bawah 800 KB.
>
> **Pemesanan website tetap diarahkan ke WhatsApp dan tidak otomatis
> tersimpan di dashboard** (baik mode server maupun mode lokal). Pesanan
> yang masuk lewat WhatsApp harus dicatat manual di menu Pesanan. Laporan
> dihitung dari pesanan yang dicatat manual; bila belum ada pesanan,
> laporan menampilkan nol. Integrasi otomatis butuh WhatsApp Business API
> (berbayar) — di luar cakupan proyek ini.
>
> **GitHub Pages TIDAK bisa menjalankan backend.** Backend harus di-host
> terpisah — cara deploy gratis (Render/Railway/Fly.io) ada di `BACKEND.md`.

## Deploy ke GitHub Pages

```bash
git init
git add .
git commit -m "Website Album LensaQarya"
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

Lalu di GitHub: **Settings → Pages → Deploy from a branch → main → /(root) → Save**.
Website akan tersedia di `https://<username>.github.io/<repo>/`.

## Yang Belum Terhubung (Perlu Backend / Layanan Luar)

- **Form pemesanan** hanya menyiapkan ringkasan pesanan di browser dan
  meneruskannya ke WhatsApp CS via tautan `wa.me/6285768788384`. Tidak ada
  data yang dikirim ke server dan tidak ada pembayaran yang diproses di sini.
- **Pembayaran / payment gateway**, dan pelacakan status pesanan otomatis
  belum diimplementasikan — perlu layanan terpisah.
- **Harga** mengikuti daftar harga yang beredar; CS mengonfirmasi
  harga akhir sebelum pembayaran (tertulis juga di halaman).

## Teknologi

HTML5, CSS3, JavaScript Vanilla, Google Fonts (Plus Jakarta Sans + Inter),
Flexbox/Grid, tanpa framework berat. Responsif: 1920 / 1366 / 768 / 390 /
360 px, tanpa horizontal overflow.
