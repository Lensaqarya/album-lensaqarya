/* ============================================================
   scripts/backup.js — Salin file database ke folder backups/
   dengan stempel waktu. Jalankan manual atau via cron:
     0 2 * * *  cd /path/ke/backend && npm run backup
   File hasil backup JANGAN diunggah ke repo publik.
   ============================================================ */
"use strict";

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const fs = require("fs");
const path = require("path");
const db = require("../src/db");

function main() {
  const d = db.open();
  try { d.exec("PRAGMA wal_checkpoint(TRUNCATE);"); } catch (e) { /* abaikan */ }
  const dir = path.join(__dirname, "..", "backups");
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
  const dest = path.join(dir, "lensaqarya-" + stamp + ".db");
  fs.copyFileSync(db.DB_PATH, dest);
  console.log("Backup tersimpan:", dest);
  console.log("Jadwal yang disarankan: setiap hari pukul 02.00 (cron di atas).");
}

main();
