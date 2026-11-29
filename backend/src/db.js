/* ============================================================
   db.js — SQLite (node:sqlite bawaan Node >= 22) + seed data
   Database: data/lensaqarya.db (dibuat otomatis saat start).
   Seed: data bawaan website saat ini (backend/src/seedData.json,
   diekstrak persis dari js/store.js) + akun admin awal.
   ============================================================ */
"use strict";

const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "..", "data", "lensaqarya.db");
const SEED_PATH = path.join(__dirname, "seedData.json");

let db = null;

function open() {
  if (db) return db;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'album',
      badge TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      size TEXT NOT NULL DEFAULT '',
      pages INTEGER NOT NULL DEFAULT 0,
      photos INTEGER NOT NULL DEFAULT 0,
      specs TEXT NOT NULL DEFAULT '[]',
      price INTEGER NOT NULL DEFAULT 0,
      old_price INTEGER,
      promo_price INTEGER,
      extra_page_price INTEGER NOT NULL DEFAULT 0,
      extra_cost INTEGER NOT NULL DEFAULT 0,
      img TEXT NOT NULL DEFAULT '',
      gallery TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      visible INTEGER NOT NULL DEFAULT 1,
      latest INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 999,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS content (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      customer TEXT NOT NULL DEFAULT '',
      wa TEXT NOT NULL DEFAULT '',
      product TEXT NOT NULL DEFAULT '',
      qty INTEGER NOT NULL DEFAULT 1,
      total INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Baru',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  return db;
}

/* ---------- Mapping baris <-> objek frontend ---------- */
function rowToProduct(r) {
  if (!r) return null;
  let specs = [], gallery = [];
  try { specs = JSON.parse(r.specs || "[]"); } catch (e) { specs = []; }
  try { gallery = JSON.parse(r.gallery || "[]"); } catch (e) { gallery = []; }
  return {
    id: r.id, name: r.name, category: r.category, badge: r.badge || "",
    desc: r.description || "", size: r.size || "",
    pages: r.pages, photos: r.photos,
    specs: Array.isArray(specs) ? specs : [],
    price: r.price,
    oldPrice: r.old_price == null ? null : r.old_price,
    promoPrice: r.promo_price == null ? null : r.promo_price,
    extraPagePrice: r.extra_page_price, extraCost: r.extra_cost,
    img: r.img || "", gallery: Array.isArray(gallery) ? gallery : [],
    active: r.active === 1, visible: r.visible === 1, latest: r.latest === 1,
    order: r.sort_order
  };
}

function getSetting(key, fallback) {
  const r = open().prepare("SELECT value FROM settings WHERE key = ?").get(key);
  if (!r) return fallback;
  try { return JSON.parse(r.value); } catch (e) { return r.value; }
}

function setSetting(key, value) {
  open().prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) " +
    "ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, JSON.stringify(value));
}

function getContent(key, fallback) {
  const r = open().prepare("SELECT value FROM content WHERE key = ?").get(key);
  if (!r) return fallback;
  try { return JSON.parse(r.value); } catch (e) { return r.value; }
}

function setContent(key, value) {
  open().prepare(
    "INSERT INTO content (key, value) VALUES (?, ?) " +
    "ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, JSON.stringify(value));
}

function allSettings() {
  const out = {};
  for (const r of open().prepare("SELECT key, value FROM settings").all()) {
    try { out[r.key] = JSON.parse(r.value); } catch (e) { out[r.key] = r.value; }
  }
  return out;
}

function allContent() {
  const out = {};
  for (const r of open().prepare("SELECT key, value FROM content").all()) {
    try { out[r.key] = JSON.parse(r.value); } catch (e) { out[r.key] = r.value; }
  }
  return out;
}

/* ---------- Seed ---------- */
function seedIfEmpty(adminUser, adminPassHash) {
  const d = open();
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf8"));

  const adminCount = d.prepare("SELECT COUNT(*) AS n FROM admins").get().n;
  if (adminCount === 0) {
    d.prepare("INSERT INTO admins (username, password_hash) VALUES (?, ?)")
      .run(adminUser, adminPassHash);
  }

  const prodCount = d.prepare("SELECT COUNT(*) AS n FROM products").get().n;
  if (prodCount === 0) {
    const ins = d.prepare(
      "INSERT INTO products (id, name, category, badge, description, size, pages, photos, " +
      "specs, price, old_price, promo_price, extra_page_price, extra_cost, img, gallery, " +
      "active, visible, latest, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
    );
    for (const p of seed.products) {
      ins.run(
        p.id, p.name, p.category, p.badge || "", p.desc || "", p.size || "",
        p.pages || 0, p.photos || 0,
        JSON.stringify(Array.isArray(p.specs) ? p.specs : []),
        p.price || 0, p.oldPrice == null ? null : p.oldPrice,
        p.promoPrice == null ? null : p.promoPrice,
        p.extraPagePrice || 0, p.extraCost || 0,
        p.img || "", JSON.stringify(Array.isArray(p.gallery) ? p.gallery : []),
        p.active ? 1 : 0, p.visible ? 1 : 0, p.latest ? 1 : 0, p.order || 999
      );
    }
  }

  if (d.prepare("SELECT COUNT(*) AS n FROM settings").get().n === 0) {
    for (const [k, v] of Object.entries(seed.settings || {})) setSetting(k, v);
  }
  if (d.prepare("SELECT COUNT(*) AS n FROM content").get().n === 0) {
    for (const [k, v] of Object.entries(seed.content || {})) setContent(k, v);
  }
}

function dropAll() {
  const d = open();
  d.exec("DELETE FROM orders; DELETE FROM products; DELETE FROM settings; DELETE FROM content; DELETE FROM admins;");
}

module.exports = {
  open, seedIfEmpty, dropAll,
  rowToProduct, getSetting, setSetting, getContent, setContent,
  allSettings, allContent,
  DB_PATH
};
