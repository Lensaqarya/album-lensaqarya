# Backend — Album LensaQarya

Backend API (Node.js + Express + SQLite) untuk website Album LensaQarya.
Menggantikan mode demo localStorage: data produk, harga, konten, dan pesanan
tersimpan di database server dan tersinkron untuk semua pengunjung.

## Persyaratan

- Node.js 22 atau lebih baru (memakai `node:sqlite` bawaan Node — tanpa
  dependensi native, jadi `npm install` tidak butuh compiler).
- npm.

## Cara menjalankan (lokal)

```bash
cd backend
cp .env.example .env
# WAJIB: isi JWT_SECRET di .env dengan string acak >= 32 karakter.
# Contoh: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm install
npm run seed     # buat database + isi data awal (12 produk, pengaturan, konten, admin)
npm start        # server jalan di http://localhost:3000
```

Akun admin awal: `admin` / `lensaqarya123` (dari `.env`).
**Wajib diganti setelah login pertama** (menu Pengaturan Admin di dashboard).

Cek server hidup:

```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/products | head -c 400
```

## Menghubungkan frontend

Di `js/config.js` isi alamat backend:

```js
window.ALQ_API_URL = "http://localhost:3000";          // saat pengembangan
window.ALQ_API_URL = "https://album-lensaqarya.onrender.com"; // saat produksi
```

Kosongkan (`""`) untuk kembali ke mode lokal (localStorage).
Bila server tidak terjangkau, frontend otomatis fallback ke data lokal.

## Struktur

```
backend/
├── server.js            # Entry point Express (helmet, CORS, rate limit, routes)
├── src/
│   ├── db.js            # SQLite + schema + seed + mapping baris<->objek
│   ├── seedData.json    # Data awal (diekstrak persis dari js/store.js)
│   ├── auth.js          # JWT (cookie httpOnly + Bearer), bcryptjs
│   ├── validate.js      # Validasi semua input di server
│   └── routes/
│       ├── public.js    # Endpoint publik (tanpa login)
│       └── admin.js     # Endpoint admin (wajib JWT) + auth + laporan + backup
├── scripts/
│   ├── seed.js          # node scripts/seed.js [--force]
│   └── backup.js        # npm run backup (salin .db ke backups/)
├── data/                # lensaqarya.db (dibuat otomatis, JANGAN di-commit)
├── uploads/             # Foto hasil upload (maks 2 MB, jpg/png/webp/svg)
├── .env.example
└── .gitignore
```

## Endpoint

### Publik (tanpa login)

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/health` | Cek server hidup |
| GET | `/api/products` | Katalog publik (aktif & tampil saja) |
| GET | `/api/products/:id` | Detail satu produk publik |
| GET | `/api/settings` | Pengaturan publik (WA, DP, ongkir, syarat) |
| GET | `/api/content` | Konten publik (brand, hero, testimoni, FAQ) |
| GET | `/api/public` | Gabungan ketiganya (untuk pemuatan awal frontend) |

### Auth

| Method | Endpoint | Keterangan |
|---|---|---|
| POST | `/api/auth/login` | `{username, password}` → `{token, username}` + cookie httpOnly. Rate limit 10 percobaan/15 menit/IP. |
| POST | `/api/auth/logout` | Hapus cookie |
| GET | `/api/auth/me` | Cek sesi (butuh JWT) |
| POST | `/api/admin/change-password` | Butuh password lama; password baru min. 8 karakter |

### Admin (wajib JWT — cookie `alq_token` atau header `Authorization: Bearer <token>`)

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/admin/state` | Seluruh state (semua produk + pengaturan + konten + pesanan) |
| PUT | `/api/admin/state` | Simpan seluruh state sekaligus (dipakai dashboard) |
| GET/POST | `/api/admin/products` | Daftar semua produk / tambah produk |
| GET/PUT/DELETE | `/api/admin/products/:id` | Detail / ubah / hapus produk |
| POST | `/api/admin/upload` | Upload foto (`multipart/form-data`, field `file`, maks 2 MB) → `{url}` |
| GET/PUT | `/api/admin/settings` | Pengaturan WA & pemesanan |
| GET/PUT | `/api/admin/content` | Konten website |
| GET/POST | `/api/admin/orders` | Daftar / catat pesanan manual |
| PUT | `/api/admin/orders/:id/status` | Ubah status pesanan |
| PUT/DELETE | `/api/admin/orders/:id` | Ubah / hapus pesanan |
| GET | `/api/admin/reports/summary?month=YYYY-MM` | Laporan harian, bulanan, omzet, produk terlaris |
| GET | `/api/admin/reports/export.csv` | Unduh laporan pesanan (CSV) |
| GET | `/api/admin/backup` | Unduh file database (.db) |
| POST | `/api/admin/backup-now` | Backup cloud manual (DB + upload → repo GitHub private) |
| GET | `/api/admin/backup-status` | Status backup cloud terakhir |

## Keamanan

- Password admin di-hash bcryptjs (cost 10), tidak pernah disimpan plaintext.
- Login mengembalikan JWT (kedaluwarsa 8 jam) + cookie httpOnly.
- Semua endpoint admin dijaga middleware `requireAuth`.
- Rate limit login: 10 percobaan / 15 menit / IP.
- Semua input divalidasi di server (`src/validate.js`): harga >= 0,
  promo < harga, kategori terbatas, status pesanan terbatas, dsb.
- Helmet (header keamanan), CORS dibatasi ke origin di `CORS_ORIGINS`,
  body JSON dibatasi 1 MB, upload dibatasi 2 MB & tipe gambar saja.
- `.env`, `data/*.db`, dan `uploads/` masuk `.gitignore` — jangan di-commit.

## Backup & restore

```bash
npm run backup   # salin data/lensaqarya.db ke backups/ dengan stempel waktu
```

Jadwal yang disarankan (cron, setiap hari 02.00):

```
0 2 * * * cd /path/ke/backend && npm run backup
```

Restore: hentikan server, ganti `data/lensaqarya.db` dengan file backup,
jalankan server lagi. Backup juga bisa diunduh dari dashboard
(Pengaturan Admin → Backup Database (.db)).

### Backup cloud otomatis (GitHub, `src/githubBackup.js`)

SnapDeploy tidak punya penyimpanan permanen — database & upload di `/tmp`
hilang saat container restart/redeploy. Backend menyalin otomatis database
(`db/lensaqarya.db`), semua file upload (`uploads/…`), dan `backup-meta.json`
ke repo GitHub **private** `Lensaqarya/album-lensaqarya-backup`:

- **Pemicu:** 60 detik setelah perubahan admin terakhir (debounce),
  berkala tiap 6 jam selama container hidup, dan tombol
  **☁️ Backup Cloud Sekarang** di dashboard (Pengaturan Admin).
- **Restore otomatis:** saat server start, bila file database lokal hilang
  atau kosong, backup terakhir dari GitHub diunduh dan dipulihkan dulu
  sebelum seed. Gagal restore tidak menghentikan server.
- **Konfigurasi:** tiga env var `GITHUB_BACKUP_TOKEN`, `GITHUB_BACKUP_REPO`,
  `GITHUB_BACKUP_BRANCH` (lihat `.env.example`). Token = fine-grained PAT,
  Repository access hanya repo backup, permission Contents: Read and write.
  Tanpa ketiganya, backup cloud nonaktif (server jalan normal).
- Status terakhir: dashboard (Pengaturan Admin → Backup Cloud Otomatis),
  endpoint `GET /api/admin/backup-status`, atau file `backup-meta.json`
  di repo backup.

## Catatan penting

- **GitHub Pages TIDAK bisa menjalankan backend ini.** Backend harus
  di-host terpisah (lihat `BACKEND.md` di root proyek untuk deploy gratis).
- **Pesanan WhatsApp tidak otomatis masuk.** Pesanan tetap dicatat manual
  oleh admin di dashboard — backend hanya menyimpan yang dicatat.
- Foto upload tersimpan di `backend/uploads/` dan disajikan di `/uploads/...`.
  Bila deploy memakai disk yang tidak persisten (misal Render free),
  upload bisa hilang saat redeploy — pertimbangkan object storage
  (Cloudinary/S3) untuk produksi jangka panjang.
