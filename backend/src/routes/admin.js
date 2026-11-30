/* ============================================================
   routes/admin.js — Endpoint ADMIN (wajib JWT via requireAuth).
   Semua input divalidasi di server (src/validate.js).
   CATATAN: Pesanan WhatsApp TIDAK otomatis masuk ke sini —
   pesanan dicatat manual oleh admin lewat POST /orders.
   ============================================================ */
"use strict";

const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const db = require("../db");
const auth = require("../auth");
const backup = require("../githubBackup");
const v = require("../validate");

const router = express.Router();
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, "..", "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* ---------- Backup cloud otomatis ----------
   Setiap perubahan admin yang sukses (POST/PUT/DELETE/PATCH) menjadwalkan
   backup ke repo GitHub private (debounce 60 detik, lihat githubBackup.js).
   Endpoint /admin/backup-* dikecualikan agar tidak memicu backup berulang. */
router.use((req, res, next) => {
  const isWrite = ["POST", "PUT", "DELETE", "PATCH"].includes(req.method);
  const isBackupEndpoint = req.path.startsWith("/admin/backup");
  if (isWrite && !isBackupEndpoint) {
    res.on("finish", () => { if (res.statusCode < 400) backup.scheduleBackup(); });
  }
  next();
});

/* ---------- Rate limit login: maks 10 percobaan / 15 menit / IP ---------- */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan login. Coba lagi 15 menit lagi." }
});

/* ================= AUTH ================= */
router.post("/auth/login", loginLimiter, async (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (!username || !password) {
    return res.status(400).json({ error: "Username dan password wajib diisi." });
  }
  const admin = auth.findAdminByUsername(username);
  if (!admin || !(await auth.verifyPassword(password, admin.password_hash))) {
    return res.status(401).json({ error: "Username atau password salah." });
  }
  const token = auth.signToken(admin);
  auth.setAuthCookie(res, token);
  res.json({ token, username: admin.username });
});

router.post("/auth/logout", (req, res) => {
  auth.clearAuthCookie(res);
  res.json({ ok: true });
});

router.get("/auth/me", auth.requireAuth, (req, res) => {
  res.json({ username: req.admin.username });
});

/* Ganti username/password admin (butuh password lama). */
router.post("/admin/change-password", auth.requireAuth, async (req, res) => {
  const current = String(req.body?.current || "");
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (!username) return res.status(400).json({ error: "Username baru wajib diisi." });
  if (password && password.length < 8) {
    return res.status(400).json({ error: "Password baru minimal 8 karakter." });
  }
  const admin = auth.findAdminById(req.admin.id);
  if (!admin || !(await auth.verifyPassword(current, admin.password_hash))) {
    return res.status(401).json({ error: "Password saat ini salah." });
  }
  const d = db.open();
  if (password) {
    const hash = await auth.hashPassword(password);
    d.prepare("UPDATE admins SET username = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?")
      .run(username, hash, req.admin.id);
  } else {
    d.prepare("UPDATE admins SET username = ?, updated_at = datetime('now') WHERE id = ?")
      .run(username, req.admin.id);
  }
  res.json({ ok: true, username });
});

/* ================= PRODUK (ADMIN) ================= */
function productColumns(p) {
  return {
    id: p.id, name: p.name, category: p.category || "album",
    badge: p.badge || "", description: p.desc || "",
    size: p.size || "", pages: p.pages || 0, photos: p.photos || 0,
    specs: JSON.stringify(Array.isArray(p.specs) ? p.specs : []),
    price: p.price, old_price: p.oldPrice == null ? null : p.oldPrice,
    promo_price: p.promoPrice == null ? null : p.promoPrice,
    extra_page_price: p.extraPagePrice || 0, extra_cost: p.extraCost || 0,
    img: p.img || "", gallery: JSON.stringify(Array.isArray(p.gallery) ? p.gallery : []),
    active: p.active ? 1 : 0, visible: p.visible ? 1 : 0,
    latest: p.latest ? 1 : 0, sort_order: p.order == null ? 999 : p.order
  };
}

router.get("/admin/products", auth.requireAuth, (req, res) => {
  const rows = db.open().prepare("SELECT * FROM products ORDER BY sort_order ASC, name ASC").all();
  res.json(rows.map(db.rowToProduct));
});

router.get("/admin/products/:id", auth.requireAuth, (req, res) => {
  const p = db.rowToProduct(db.open().prepare("SELECT * FROM products WHERE id = ?").get(req.params.id));
  if (!p) return res.status(404).json({ error: "Produk tidak ditemukan." });
  res.json(p);
});

router.post("/admin/products", auth.requireAuth, (req, res) => {
  const body = req.body || {};
  const errors = v.validateProduct(body, false);
  if (errors.length) return res.status(400).json({ error: "Validasi gagal.", details: errors });
  const id = String(body.id || "").trim()
    || body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    || ("produk-" + Date.now());
  const d = db.open();
  if (d.prepare("SELECT 1 FROM products WHERE id = ?").get(id)) {
    return res.status(409).json({ error: "Produk dengan id '" + id + "' sudah ada." });
  }
  const c = productColumns({ ...body, id });
  d.prepare(
    "INSERT INTO products (id, name, category, badge, description, size, pages, photos, specs, " +
    "price, old_price, promo_price, extra_page_price, extra_cost, img, gallery, active, visible, latest, sort_order) " +
    "VALUES (@id,@name,@category,@badge,@description,@size,@pages,@photos,@specs,@price,@old_price,@promo_price,@extra_page_price,@extra_cost,@img,@gallery,@active,@visible,@latest,@sort_order)"
  ).run(c);
  res.status(201).json(db.rowToProduct(d.prepare("SELECT * FROM products WHERE id = ?").get(id)));
});

router.put("/admin/products/:id", auth.requireAuth, (req, res) => {
  const d = db.open();
  const existing = d.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Produk tidak ditemukan." });
  const body = req.body || {};
  const errors = v.validateProduct(body, true);
  if (errors.length) return res.status(400).json({ error: "Validasi gagal.", details: errors });
  const merged = { ...db.rowToProduct(existing), ...body, id: req.params.id };
  const c = productColumns(merged);
  d.prepare(
    "UPDATE products SET name=@name, category=@category, badge=@badge, description=@description, " +
    "size=@size, pages=@pages, photos=@photos, specs=@specs, price=@price, old_price=@old_price, " +
    "promo_price=@promo_price, extra_page_price=@extra_page_price, extra_cost=@extra_cost, img=@img, " +
    "gallery=@gallery, active=@active, visible=@visible, latest=@latest, sort_order=@sort_order, " +
    "updated_at=datetime('now') WHERE id=@id"
  ).run(c);
  res.json(db.rowToProduct(d.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id)));
});

router.delete("/admin/products/:id", auth.requireAuth, (req, res) => {
  const d = db.open();
  const r = d.prepare("DELETE FROM products WHERE id = ?").run(req.params.id);
  if (r.changes === 0) return res.status(404).json({ error: "Produk tidak ditemukan." });
  res.json({ ok: true });
});

/* ================= UPLOAD ================= */
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safe = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8) + ext;
    cb(null, safe);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const okTypes = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (okTypes.includes(file.mimetype) && [".jpg", ".jpeg", ".png", ".webp", ".svg"].includes(ext)) cb(null, true);
    else cb(new Error("Hanya file gambar jpg/png/webp/svg yang diizinkan."));
  }
});

router.post("/admin/upload", auth.requireAuth, (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || "Upload gagal." });
    if (!req.file) return res.status(400).json({ error: "Tidak ada file yang diunggah." });
    const url = req.protocol + "://" + req.get("host") + "/uploads/" + req.file.filename;
    res.status(201).json({ url, file: req.file.filename, size: req.file.size });
  });
});

/* ================= SETTINGS & CONTENT ================= */
router.get("/admin/settings", auth.requireAuth, (req, res) => res.json(db.allSettings()));
router.put("/admin/settings", auth.requireAuth, (req, res) => {
  const body = req.body || {};
  const errors = v.validateSettings(body);
  if (errors.length) return res.status(400).json({ error: "Validasi gagal.", details: errors });
  for (const [k, val] of Object.entries(body)) db.setSetting(k, val);
  res.json(db.allSettings());
});

router.get("/admin/content", auth.requireAuth, (req, res) => res.json(db.allContent()));
router.put("/admin/content", auth.requireAuth, (req, res) => {
  const body = req.body || {};
  const errors = v.validateContent(body);
  if (errors.length) return res.status(400).json({ error: "Validasi gagal.", details: errors });
  for (const [k, val] of Object.entries(body)) db.setContent(k, val);
  res.json(db.allContent());
});

/* ================= STATE (baca lengkap untuk dashboard) ================= */
router.get("/admin/state", auth.requireAuth, (req, res) => {
  const d = db.open();
  const rows = d.prepare("SELECT * FROM products ORDER BY sort_order ASC, name ASC").all();
  const orders = d.prepare("SELECT * FROM orders ORDER BY date DESC, created_at DESC").all();
  res.json({
    products: rows.map(db.rowToProduct),
    settings: db.allSettings(),
    content: db.allContent(),
    orders: orders.map(rowToOrder),
    adminUsername: req.admin.username
  });
});

/* ================= STATE (sinkronisasi massal dari dashboard) =================
   Dipakai store.js: setelah admin mengubah data di dashboard, seluruh state
   (produk + pengaturan + konten + pesanan) dikirim sekaligus dan disimpan
   dalam satu transaksi. Endpoint granular di atas tetap tersedia. */
router.put("/admin/state", auth.requireAuth, (req, res) => {
  const body = req.body || {};
  const errors = [];
  if (!Array.isArray(body.products)) errors.push("products: harus array");
  else body.products.forEach((p, i) => {
    v.validateProduct(p, false).forEach((e) => errors.push("products[" + i + "]: " + e));
  });
  if (body.settings) errors.push(...v.validateSettings(body.settings));
  if (body.content) errors.push(...v.validateContent(body.content));
  if (body.orders) {
    if (!Array.isArray(body.orders)) errors.push("orders: harus array");
    else body.orders.forEach((o, i) => {
      v.validateOrder(o, false).forEach((e) => errors.push("orders[" + i + "]: " + e));
    });
  }
  if (errors.length) return res.status(400).json({ error: "Validasi gagal.", details: errors });

  const d = db.open();
  // node:sqlite tidak punya helper .transaction() (itu API better-sqlite3),
  // jadi transaksi ditulis eksplisit dengan BEGIN/COMMIT/ROLLBACK.
  try {
    d.exec("BEGIN");
    d.exec("DELETE FROM products;");
    const ins = d.prepare(
      "INSERT INTO products (id, name, category, badge, description, size, pages, photos, specs, " +
      "price, old_price, promo_price, extra_page_price, extra_cost, img, gallery, active, visible, latest, sort_order) " +
      "VALUES (@id,@name,@category,@badge,@description,@size,@pages,@photos,@specs,@price,@old_price,@promo_price,@extra_page_price,@extra_cost,@img,@gallery,@active,@visible,@latest,@sort_order)"
    );
    for (const p of body.products) ins.run(productColumns(p));
    for (const [k, val] of Object.entries(body.settings || {})) db.setSetting(k, val);
    for (const [k, val] of Object.entries(body.content || {})) db.setContent(k, val);
    if (Array.isArray(body.orders)) {
      d.exec("DELETE FROM orders;");
      const io = d.prepare(
        "INSERT INTO orders (id, date, customer, wa, product, qty, total, status, notes) VALUES (?,?,?,?,?,?,?,?,?)"
      );
      for (const o of body.orders) {
        io.run(o.id, o.date, o.customer || "", o.wa || "", o.product || "", o.qty || 1, o.total || 0, o.status || "Baru", o.notes || "");
      }
    }
    d.exec("COMMIT");
  } catch (e) {
    try { d.exec("ROLLBACK"); } catch (ignored) { /* abaikan */ }
    throw e;
  }
  res.json({ ok: true });
});

/* ================= PESANAN (catat manual — WA tidak otomatis masuk) ================= */
function rowToOrder(r) {
  if (!r) return null;
  return { id: r.id, date: r.date, customer: r.customer, wa: r.wa, product: r.product, qty: r.qty, total: r.total, status: r.status, notes: r.notes || "" };
}

router.get("/admin/orders", auth.requireAuth, (req, res) => {
  const d = db.open();
  let sql = "SELECT * FROM orders";
  const params = [];
  if (req.query.status) { sql += " WHERE status = ?"; params.push(req.query.status); }
  sql += " ORDER BY date DESC, created_at DESC";
  res.json(d.prepare(sql).all(...params).map(rowToOrder));
});

router.post("/admin/orders", auth.requireAuth, (req, res) => {
  const body = req.body || {};
  const errors = v.validateOrder(body, false);
  if (errors.length) return res.status(400).json({ error: "Validasi gagal.", details: errors });
  const id = "ORD-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  const d = db.open();
  d.prepare("INSERT INTO orders (id, date, customer, wa, product, qty, total, status, notes) VALUES (?,?,?,?,?,?,?,?,?)")
    .run(id, body.date || new Date().toISOString().slice(0, 10), body.customer, body.wa || "",
      body.product, body.qty, body.total, body.status || "Baru", body.notes || "");
  res.status(201).json(rowToOrder(d.prepare("SELECT * FROM orders WHERE id = ?").get(id)));
});

router.put("/admin/orders/:id/status", auth.requireAuth, (req, res) => {
  const status = String(req.body?.status || "");
  if (!v.ORDER_STATUS.includes(status)) {
    return res.status(400).json({ error: "status harus salah satu dari " + v.ORDER_STATUS.join(", ") });
  }
  const d = db.open();
  const r = d.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, req.params.id);
  if (r.changes === 0) return res.status(404).json({ error: "Pesanan tidak ditemukan." });
  res.json(rowToOrder(d.prepare("SELECT * FROM orders WHERE id = ?").get(req.params.id)));
});

router.put("/admin/orders/:id", auth.requireAuth, (req, res) => {
  const body = req.body || {};
  const errors = v.validateOrder(body, true);
  if (errors.length) return res.status(400).json({ error: "Validasi gagal.", details: errors });
  const d = db.open();
  const existing = d.prepare("SELECT * FROM orders WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Pesanan tidak ditemukan." });
  const m = { ...rowToOrder(existing), ...body };
  d.prepare("UPDATE orders SET date=?, customer=?, wa=?, product=?, qty=?, total=?, status=?, notes=? WHERE id=?")
    .run(m.date, m.customer, m.wa || "", m.product, m.qty, m.total, m.status, m.notes || "", req.params.id);
  res.json(rowToOrder(d.prepare("SELECT * FROM orders WHERE id = ?").get(req.params.id)));
});

router.delete("/admin/orders/:id", auth.requireAuth, (req, res) => {
  const r = db.open().prepare("DELETE FROM orders WHERE id = ?").run(req.params.id);
  if (r.changes === 0) return res.status(404).json({ error: "Pesanan tidak ditemukan." });
  res.json({ ok: true });
});

/* ================= LAPORAN ================= */
function reportSummary(month) {
  const d = db.open();
  const m = month && /^\d{4}-\d{2}$/.test(month) ? month : new Date().toISOString().slice(0, 7);
  const today = new Date().toISOString().slice(0, 10);
  const sum = (where, params) => {
    const r = d.prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(qty),0) AS qty, COALESCE(SUM(total),0) AS total " +
      "FROM orders WHERE status != 'Dibatalkan' " + where
    ).get(...params);
    return { orders: r.n, albums: r.qty, omzet: r.total };
  };
  const byStatus = {};
  for (const r of d.prepare("SELECT status, COUNT(*) AS n FROM orders GROUP BY status").all()) {
    byStatus[r.status] = r.n;
  }
  const top = d.prepare(
    "SELECT product, COUNT(*) AS orders, COALESCE(SUM(qty),0) AS qty, COALESCE(SUM(total),0) AS total " +
    "FROM orders WHERE status != 'Dibatalkan' GROUP BY product ORDER BY qty DESC, total DESC LIMIT 10"
  ).all();
  return {
    month: m,
    today: { date: today, ...sum("AND date = ?", [today]) },
    monthSummary: sum("AND substr(date,1,7) = ?", [m]),
    allTime: sum("", []),
    byStatus,
    topProducts: top
  };
}

router.get("/admin/reports/summary", auth.requireAuth, (req, res) => {
  res.json(reportSummary(req.query.month));
});

router.get("/admin/reports/export.csv", auth.requireAuth, (req, res) => {
  const d = db.open();
  const rows = d.prepare("SELECT * FROM orders ORDER BY date DESC, created_at DESC").all();
  const escCsv = (s) => '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"';
  const lines = ["id,tanggal,pelanggan,wa,produk,qty,total,status,catatan"];
  for (const o of rows) {
    lines.push([o.id, o.date, o.customer, o.wa, o.product, o.qty, o.total, o.status, o.notes].map(escCsv).join(","));
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="laporan-pesanan-' + new Date().toISOString().slice(0, 10) + '.csv"');
  res.send("\uFEFF" + lines.join("\r\n"));
});

/* ================= BACKUP ================= */
router.get("/admin/backup", auth.requireAuth, (req, res) => {
  const d = db.open();
  try { d.exec("PRAGMA wal_checkpoint(TRUNCATE);"); } catch (e) { /* abaikan */ }
  const file = db.DB_PATH;
  if (!fs.existsSync(file)) return res.status(500).json({ error: "File database tidak ditemukan." });
  res.download(file, "lensaqarya-backup-" + new Date().toISOString().slice(0, 10) + ".db");
});

/* Backup cloud manual: salin DB + upload ke repo GitHub private sekarang. */
router.post("/admin/backup-now", auth.requireAuth, async (req, res) => {
  try {
    const result = await backup.runBackup("manual dari dashboard");
    if (!result.ok) {
      if (!result.configured) return res.status(503).json({ error: "Backup cloud belum dikonfigurasi di server." });
      return res.status(502).json({ error: "Backup cloud gagal: " + (result.error || "tidak diketahui") });
    }
    res.json({ ok: true, updatedAt: result.updatedAt, files: result.files });
  } catch (e) {
    if (!backup.isConfigured()) return res.status(503).json({ error: "Backup cloud belum dikonfigurasi di server." });
    res.status(502).json({ error: "Backup cloud gagal: " + e.message });
  }
});

/* Status backup cloud terakhir (dari status lokal / backup-meta.json di GitHub). */
router.get("/admin/backup-status", auth.requireAuth, async (req, res) => {
  try {
    res.json(await backup.getStatus());
  } catch (e) {
    res.status(502).json({ error: "Tidak bisa memeriksa status backup: " + e.message });
  }
});

module.exports = router;
