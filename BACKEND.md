# BACKEND.md — Arsitektur & Deploy Backend Album LensaQarya

## Arsitektur

```
Pengunjung (GitHub Pages)                Admin (GitHub Pages / lokal)
  index.html                               admin.html
  js/config.js  -> ALQ_API_URL             js/config.js -> ALQ_API_URL
  js/store.js ────────────┐                js/store.js ────────────┐
  js/products.js          │                js/admin.js             │
  js/main.js              ▼                                        ▼
                 ┌────────────────┐                      ┌────────────────┐
                 │ Backend (Node) │                      │ Backend (Node) │
                 │ Express        │◄─── JWT ─────────────│ Express        │
                 │ SQLite         │                      │ SQLite         │
                 └────────────────┘                      └────────────────┘
              Render / Railway / VPS               (server yang sama)
```

- **Frontend** tetap statis di GitHub Pages. `js/store.js` adalah satu-satunya
  lapisan data: bila `window.ALQ_API_URL` terisi dan server merespons, data
  dibaca dari API; bila tidak, fallback ke localStorage seperti sebelumnya.
- **Backend** (folder `backend/`): Node.js + Express + SQLite (`node:sqlite`
  bawaan Node 22+, tanpa dependensi native). Satu file database
  `data/lensaqarya.db`.
- **Auth**: login → JWT (8 jam) + cookie httpOnly `alq_token`. Frontend
  mengirim token sebagai header `Authorization: Bearer <token>` (agar
  berfungsi lintas origin GitHub Pages → host backend). Password di-hash
  bcryptjs, tidak pernah plaintext.
- **Sinkronisasi dashboard**: setelah admin mengubah data, `store.js`
  mengirim seluruh state lewat `PUT /api/admin/state` (satu transaksi).
  Endpoint granular (CRUD produk, pesanan, laporan, upload) tetap tersedia
  dan dipakai untuk auth, upload, pesanan, dan laporan.

## Deploy gratis — Render (langkah demi langkah)

Render free tier cukup untuk backend ini (catatan: free instance tidur
bila 15 menit tidak ada request — request pertama setelah tidur lambat
±30–60 detik; frontend tetap menampilkan data lokal selama menunggu).

1. **Push proyek ke GitHub** (termasuk folder `backend/`, TANPA `node_modules/`,
   `.env`, dan `*.db` — ketiganya sudah di `.gitignore`).
2. Buka https://dashboard.render.com → **New +** → **Web Service**.
3. Pilih repository proyek → **Connect**.
4. Isi form:
   - **Name:** `album-lensaqarya-api`
   - **Region:** Singapore (paling dekat)
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
5. **Environment Variables** (tab Environment → Add):
   - `JWT_SECRET` = string acak minimal 32 karakter.
     Buat dengan: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `CORS_ORIGINS` = `https://NAMA-USER.github.io`
     (ganti NAMA-USER; ini domain GitHub Pages kamu)
   - `ADMIN_USER` = `admin`
   - `ADMIN_PASS` = password awal (misal `lensaqarya123`) — ganti setelah login pertama.
   - `NODE_ENV` = `production`
6. Klik **Create Web Service**. Tunggu build selesai (±2 menit).
   Database dibuat otomatis saat start pertama (seed 12 produk + konten).
7. Salin URL service, misal `https://album-lensaqarya-api.onrender.com`.
8. **Hubungkan frontend:** di `js/config.js` isi:
   ```js
   window.ALQ_API_URL = "https://album-lensaqarya-api.onrender.com";
   ```
   Commit & push ke GitHub. GitHub Pages memperbarui dalam 1–3 menit.
9. **Uji:** buka website → produk tampil dari server. Buka `/admin.html` →
   login `admin` / password awal → ubah harga produk → buka website di
   browser lain/perangkat lain → harga baru terlihat (tersinkron).
10. **Segera ganti password** di dashboard (Pengaturan Admin).

### Alternatif host gratis

- **Railway** (https://railway.app): New Project → Deploy from GitHub →
  pilih repo, set Root Directory `backend`, tambah variabel env seperti di
  atas. Railway free memberi volume persisten (database & upload aman).
- **Fly.io** (https://fly.io): `fly launch` di folder `backend/`,
  tambah volume untuk `data/` dan `uploads/` agar tidak hilang saat redeploy.
- **VPS** (paling stabil): install Node 22+, `npm install`, jalankan dengan
  `pm2` atau `systemd`, pasang Nginx sebagai reverse proxy + HTTPS
  (Let's Encrypt). Database & upload tersimpan di disk VPS.

### Catatan disk persisten

Render free **tidak punya disk persisten**: file `data/lensaqarya.db` dan
`uploads/` bisa hilang saat service di-restart/redeploy. Untuk produksi
serius, pakai salah satu:

- Railway/Fly.io dengan volume persisten, atau VPS, atau
- Ganti SQLite dengan database ter-host (misal Turso/Postgres gratis) dan
  object storage untuk upload (Cloudinary/S3). Struktur `src/db.js`
  dipisah supaya migrasi ini minim perubahan di route.

## Cara ganti password admin

1. Login ke dashboard admin.
2. Menu **Pengaturan Admin** → isi **Password Saat Ini**, **Username Baru**,
   **Password Baru** (min. 8 karakter) + ulangi → **Simpan Akun Admin**.
3. Password baru langsung di-hash bcrypt di server.

Bila password terlupa dan tidak bisa login sama sekali: jalankan di server
`ADMIN_PASS=password-baru npm run seed -- --force`? **Hati-hati: `--force`
menghapus SEMUA data (produk, pesanan, konten) dan mengisi ulang dari data
awal.** Cara aman: buat script kecil yang hanya meng-update hash admin,
atau hubungi pengembang. (Tidak ada fitur "lupa password" by design —
reset password tanpa email berisiko disalahgunakan.)

## Backup & restore

- Manual: `npm run backup` di folder backend (salin `.db` ke `backups/`).
- Dari dashboard: Pengaturan Admin → **Backup Database (.db)**.
- Otomatis harian: cron `0 2 * * * cd /path/ke/backend && npm run backup`.
- **Backup cloud otomatis (SnapDeploy):** database + upload disalin ke repo
  GitHub private `Lensaqarya/album-lensaqarya-backup` — 60 detik setelah
  perubahan admin, berkala tiap 6 jam, atau tombol ☁️ Backup Cloud Sekarang
  di dashboard. Saat server start, backup terakhir dipulihkan otomatis bila
  database lokal hilang/kosong. Konfigurasi: env var `GITHUB_BACKUP_TOKEN`,
  `GITHUB_BACKUP_REPO`, `GITHUB_BACKUP_BRANCH` (lihat `backend/.env.example`).
- Restore: hentikan server → ganti `data/lensaqarya.db` dengan file backup →
  jalankan server lagi. Simpan salinan backup di luar server (Google Drive).

## Daftar endpoint

Lihat `backend/README.md` (tabel lengkap: publik, auth, admin, laporan, backup).

## Batasan yang diketahui (jujur)

1. **Data publik dimuat sinkron (sync XHR, 5 detik)** saat `store.js`
   dievaluasi — disengaja agar `products.js`/`main.js`/`interactions.js`
   yang sudah ada tidak perlu ditulis ulang menjadi async. Bila API lambat,
   halaman menunggu sampai 5 detik lalu fallback ke data lokal. Perbaikan
   lanjutan: restrukturisasi render menjadi async penuh.
2. **Pesanan WhatsApp tidak otomatis masuk.** Backend hanya menyimpan
   pesanan yang dicatat manual di dashboard. Integrasi otomatis butuh
   WhatsApp Business API (berbayar) — di luar cakupan proyek ini.
3. **Upload di disk lokal.** Di host tanpa disk persisten, file upload bisa
   hilang saat redeploy (lihat catatan di atas).
4. **Satu admin.** Belum ada peran multi-admin/role. Bila butuh, tambah
   kolom `role` di tabel `admins` dan middleware otorisasi per endpoint.
5. **JWT di localStorage (frontend).** Token disimpan di localStorage agar
   berfungsi lintas origin (GitHub Pages → host API). Server juga menyetel
   cookie httpOnly untuk pemakaian same-origin. Risiko XSS diminimalkan
   dengan tidak pernah menampilkan input pengguna tanpa escape (sudah
   dilakukan di `products.js`/`main.js`).
