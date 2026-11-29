/* ============================================================
   routes/public.js — Endpoint PUBLIK (tanpa login).
   Hanya data yang memang boleh dilihat pengunjung.
   ============================================================ */
"use strict";

const express = require("express");
const db = require("../db");

const router = express.Router();

function publicProducts() {
  const rows = db.open()
    .prepare("SELECT * FROM products WHERE active = 1 AND visible = 1 ORDER BY sort_order ASC, name ASC")
    .all();
  return rows.map(db.rowToProduct);
}

router.get("/health", (req, res) => {
  res.json({ ok: true, service: "lensaqarya-backend", time: new Date().toISOString() });
});

/* Katalog publik: hanya produk aktif & tampil, terurut. */
router.get("/products", (req, res) => {
  res.json(publicProducts());
});

router.get("/products/:id", (req, res) => {
  const row = db.open().prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  const p = db.rowToProduct(row);
  if (!p || !p.active || !p.visible) {
    return res.status(404).json({ error: "Produk tidak ditemukan." });
  }
  res.json(p);
});

/* Pengaturan publik (nomor WA, template, DP, ongkir, syarat). */
router.get("/settings", (req, res) => {
  res.json(db.allSettings());
});

/* Konten publik (brand, tagline, hero, testimoni, FAQ, footer). */
router.get("/content", (req, res) => {
  res.json(db.allContent());
});

/* Gabungan untuk pemuatan awal frontend (satu request saja). */
router.get("/public", (req, res) => {
  res.json({
    products: publicProducts(),
    settings: db.allSettings(),
    content: db.allContent()
  });
});

module.exports = router;
