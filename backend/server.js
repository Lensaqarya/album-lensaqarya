/* ============================================================
   server.js — Backend API Album LensaQarya
   Jalankan:  npm install  lalu  npm start
   API:       http://localhost:3000/api/...
   Upload:    http://localhost:3000/uploads/...
   ============================================================ */
"use strict";

require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");
const fs = require("fs");

const db = require("./src/db");
const auth = require("./src/auth");
const backup = require("./src/githubBackup");
const publicRoutes = require("./src/routes/public");
const adminRoutes = require("./src/routes/admin");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, "uploads");

/* ---------- Keamanan dasar ---------- */
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());

const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    // Tanpa Origin (curl, Postman, server-ke-server) diizinkan.
    if (!origin) return cb(null, true);
    if (allowedOrigins.length === 0) return cb(null, true); // mode dev
    if (allowedOrigins.includes(origin)) return cb(null, true);
    return cb(new Error("Origin tidak diizinkan: " + origin));
  },
  credentials: true
}));

/* ---------- Database: pulihkan dari backup cloud bila perlu, lalu seed ---------- */
async function start() {
  try {
    const r = await backup.restoreIfNeeded();
    if (r.restored) console.log("[backup] " + r.reason);
  } catch (e) {
    console.error("[backup] Restore gagal, lanjut dengan database baru:", e.message);
  }
  db.open();
  const seedHash = require("bcryptjs").hashSync(process.env.ADMIN_PASS || "lensaqarya123", 10);
  db.seedIfEmpty(process.env.ADMIN_USER || "admin", seedHash);

  /* ---------- Backup cloud berkala tiap 6 jam selama container hidup ---------- */
  if (backup.isConfigured()) {
    const t = setInterval(() => { backup.runBackup("berkala 6 jam").catch(() => {}); }, backup.BACKUP_INTERVAL_MS);
    if (t.unref) t.unref();
  } else {
    console.log("[backup] Backup cloud tidak aktif — isi GITHUB_BACKUP_TOKEN dan GITHUB_BACKUP_REPO untuk mengaktifkannya.");
  }

  app.listen(PORT, () => {
    console.log("Album LensaQarya backend jalan di http://localhost:" + PORT);
    console.log("API publik : GET  /api/products  /api/settings  /api/content  /api/public");
    console.log("API admin  : POST /api/auth/login  (lalu endpoint /api/admin/* dengan JWT)");
  });
}
start();

/* ---------- File upload statis ---------- */
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d" }));

/* ---------- Routes ---------- */
app.use("/api", publicRoutes);
app.use("/api", adminRoutes);

app.get("/", (req, res) => {
  res.json({ ok: true, service: "lensaqarya-backend", docs: "Lihat backend/README.md untuk daftar endpoint." });
});

/* ---------- 404 & error handler ---------- */
app.use((req, res) => res.status(404).json({ error: "Endpoint tidak ditemukan: " + req.method + " " + req.path }));
app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith("Origin tidak diizinkan")) {
    return res.status(403).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Terjadi kesalahan di server." });
});

module.exports = app;
