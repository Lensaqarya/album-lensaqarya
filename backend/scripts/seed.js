/* ============================================================
   scripts/seed.js — Buat/isi database dari awal.
   Pakai:  node scripts/seed.js            (isi bila kosong)
           node scripts/seed.js --force    (hapus semua & isi ulang)
   Akun admin awal dari .env (ADMIN_USER/ADMIN_PASS).
   Password di-hash bcryptjs — tidak pernah disimpan plaintext.
   ============================================================ */
"use strict";

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const bcrypt = require("bcryptjs");
const db = require("../src/db");

async function main() {
  const force = process.argv.includes("--force");
  db.open();
  if (force) {
    db.dropAll();
    console.log("Semua tabel dikosongkan (--force).");
  }
  const hash = await bcrypt.hash(process.env.ADMIN_PASS || "lensaqarya123", 10);
  db.seedIfEmpty(process.env.ADMIN_USER || "admin", hash);
  const d = db.open();
  console.log("Seed selesai.");
  console.log("  produk   :", d.prepare("SELECT COUNT(*) AS n FROM products").get().n);
  console.log("  settings :", d.prepare("SELECT COUNT(*) AS n FROM settings").get().n);
  console.log("  content  :", d.prepare("SELECT COUNT(*) AS n FROM content").get().n);
  console.log("  admin    :", d.prepare("SELECT username FROM admins").all().map((a) => a.username).join(", "));
  console.log("  database :", db.DB_PATH);
  console.log("INGAT: ganti password admin setelah login pertama (menu Pengaturan Admin).");
}

main().catch((e) => { console.error(e); process.exit(1); });
