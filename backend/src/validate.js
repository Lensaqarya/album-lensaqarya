/* ============================================================
   validate.js — Validasi input di SERVER. Jangan pernah percaya
   input frontend: semua data yang masuk lewat API diperiksa
   di sini sebelum menyentuh database.
   ============================================================ */
"use strict";

function isInt(v) { return Number.isInteger(v); }
function isNonNegInt(v) { return Number.isInteger(v) && v >= 0; }
function isStr(v, max) {
  return typeof v === "string" && v.length <= (max || 2000);
}
function isBool(v) { return typeof v === "boolean"; }

const CATEGORIES = ["album", "paket", "lainnya"];
const ORDER_STATUS = ["Baru", "Diproses", "Selesai", "Dibatalkan"];

function validateProduct(p, partial) {
  const errors = [];
  const req = (field) => !partial || p[field] !== undefined;

  if (req("name")) {
    if (!isStr(p.name, 120) || !p.name.trim()) errors.push("name: wajib diisi, maks 120 karakter");
  }
  if (req("category") && !CATEGORIES.includes(p.category)) {
    errors.push("category: harus salah satu dari " + CATEGORIES.join(", "));
  }
  if (req("badge") && !isStr(p.badge, 60)) errors.push("badge: maks 60 karakter");
  if (req("desc") && !isStr(p.desc, 2000)) errors.push("desc: maks 2000 karakter");
  if (req("size") && !isStr(p.size, 80)) errors.push("size: maks 80 karakter");
  if (req("pages") && !isInt(p.pages)) errors.push("pages: harus bilangan bulat");
  else if (req("pages") && (p.pages < 0 || p.pages > 1000)) errors.push("pages: 0–1000");
  if (req("photos") && !isInt(p.photos)) errors.push("photos: harus bilangan bulat");
  else if (req("photos") && (p.photos < 0 || p.photos > 1000)) errors.push("photos: 0–1000");
  if (req("specs") && (!Array.isArray(p.specs) || p.specs.length > 10 || p.specs.some((s) => !isStr(s, 100)))) {
    errors.push("specs: array maks 10 item, masing-masing maks 100 karakter");
  }
  if (req("price") && !isNonNegInt(p.price)) errors.push("price: harus bilangan bulat >= 0 (rupiah)");
  if (p.oldPrice !== undefined && p.oldPrice !== null && !isNonNegInt(p.oldPrice)) {
    errors.push("oldPrice: harus bilangan bulat >= 0 atau null");
  }
  if (p.promoPrice !== undefined && p.promoPrice !== null && !isNonNegInt(p.promoPrice)) {
    errors.push("promoPrice: harus bilangan bulat >= 0 atau null");
  }
  if (p.promoPrice != null && p.price != null && p.promoPrice >= p.price) {
    errors.push("promoPrice: harus lebih kecil dari price agar promo berlaku");
  }
  if (req("extraPagePrice") && !isNonNegInt(p.extraPagePrice)) errors.push("extraPagePrice: harus bilangan bulat >= 0");
  if (req("extraCost") && !isNonNegInt(p.extraCost)) errors.push("extraCost: harus bilangan bulat >= 0");
  if (req("img") && !isStr(p.img, 500)) errors.push("img: maks 500 karakter");
  if (req("gallery") && (!Array.isArray(p.gallery) || p.gallery.length > 20 || p.gallery.some((g) => !isStr(g, 500)))) {
    errors.push("gallery: array maks 20 item, masing-masing maks 500 karakter");
  }
  for (const f of ["active", "visible", "latest"]) {
    if (req(f) && !isBool(p[f])) errors.push(f + ": harus boolean");
  }
  if (req("order") && !isInt(p.order)) errors.push("order: harus bilangan bulat");
  return errors;
}

function validateSettings(s) {
  const errors = [];
  if (s.waNumber !== undefined && !/^[0-9]{8,15}$/.test(String(s.waNumber))) {
    errors.push("waNumber: hanya angka, 8–15 digit (format internasional tanpa +)");
  }
  if (s.waDisplay !== undefined && !isStr(s.waDisplay, 30)) errors.push("waDisplay: maks 30 karakter");
  if (s.waTemplate !== undefined && !isStr(s.waTemplate, 3000)) errors.push("waTemplate: maks 3000 karakter");
  if (s.bankName !== undefined && !isStr(s.bankName, 80)) errors.push("bankName: maks 80 karakter");
  if (s.bankAccount !== undefined && !isStr(s.bankAccount, 50)) errors.push("bankAccount: maks 50 karakter");
  if (s.bankHolder !== undefined && !isStr(s.bankHolder, 100)) errors.push("bankHolder: maks 100 karakter");
  if (s.dpPercent !== undefined && (!isInt(s.dpPercent) || s.dpPercent < 0 || s.dpPercent > 100)) {
    errors.push("dpPercent: bilangan bulat 0–100");
  }
  if (s.dpNote !== undefined && !isStr(s.dpNote, 500)) errors.push("dpNote: maks 500 karakter");
  if (s.estimation !== undefined && !isStr(s.estimation, 200)) errors.push("estimation: maks 200 karakter");
  if (s.shippingCost !== undefined && !isNonNegInt(s.shippingCost)) errors.push("shippingCost: harus bilangan bulat >= 0");
  if (s.shippingNote !== undefined && !isStr(s.shippingNote, 500)) errors.push("shippingNote: maks 500 karakter");
  if (s.terms !== undefined && !isStr(s.terms, 5000)) errors.push("terms: maks 5000 karakter");
  return errors;
}

function validateContent(c) {
  const errors = [];
  if (c.brand !== undefined && (!isStr(c.brand, 80) || !c.brand.trim())) errors.push("brand: wajib diisi, maks 80 karakter");
  if (c.tagline !== undefined && !isStr(c.tagline, 160)) errors.push("tagline: maks 160 karakter");
  if (c.logo !== undefined && !isStr(c.logo, 500)) errors.push("logo: maks 500 karakter");
  if (c.logoFull !== undefined && !isStr(c.logoFull, 500)) errors.push("logoFull: maks 500 karakter");
  if (c.promoText !== undefined && !isStr(c.promoText, 300)) errors.push("promoText: maks 300 karakter");
  if (c.aboutTitle !== undefined && !isStr(c.aboutTitle, 200)) errors.push("aboutTitle: maks 200 karakter");
  if (c.aboutText1 !== undefined && !isStr(c.aboutText1, 3000)) errors.push("aboutText1: maks 3000 karakter");
  if (c.aboutText2 !== undefined && !isStr(c.aboutText2, 3000)) errors.push("aboutText2: maks 3000 karakter");
  if (c.footerAbout !== undefined && !isStr(c.footerAbout, 500)) errors.push("footerAbout: maks 500 karakter");
  if (c.address !== undefined && !isStr(c.address, 300)) errors.push("address: maks 300 karakter");
  if (c.instagram !== undefined && !isStr(c.instagram, 80)) errors.push("instagram: maks 80 karakter");
  if (c.mapsUrl !== undefined && !isStr(c.mapsUrl, 500)) errors.push("mapsUrl: maks 500 karakter");
  if (c.bannerImg !== undefined && !isStr(c.bannerImg, 500)) errors.push("bannerImg: maks 500 karakter");
  if (c.catalogNote !== undefined && !isStr(c.catalogNote, 500)) errors.push("catalogNote: maks 500 karakter");
  if (c.ctaTitle !== undefined && !isStr(c.ctaTitle, 200)) errors.push("ctaTitle: maks 200 karakter");
  if (c.ctaText !== undefined && !isStr(c.ctaText, 500)) errors.push("ctaText: maks 500 karakter");
  if (c.stats !== undefined) {
    const st = c.stats;
    if (typeof st !== "object" || st === null) errors.push("stats: harus objek");
    else for (const k of ["albums", "customers", "products", "rating"]) {
      if (st[k] !== undefined && !isNonNegInt(st[k])) errors.push("stats." + k + ": harus bilangan bulat >= 0");
    }
  }
  for (const key of ["heroSlides", "features", "themes", "testimonials", "faqs"]) {
    if (c[key] !== undefined && !Array.isArray(c[key])) errors.push(key + ": harus array");
    else if (Array.isArray(c[key]) && c[key].length > 30) errors.push(key + ": maks 30 item");
  }
  return errors;
}

function validateOrder(o, partial) {
  const errors = [];
  const req = (field) => !partial || o[field] !== undefined;
  if (req("customer") && (!isStr(o.customer, 100) || !o.customer.trim())) errors.push("customer: wajib diisi, maks 100 karakter");
  if (req("product") && (!isStr(o.product, 120) || !o.product.trim())) errors.push("product: wajib diisi, maks 120 karakter");
  if (req("wa") && !isStr(o.wa, 20)) errors.push("wa: maks 20 karakter");
  if (req("qty") && (!isInt(o.qty) || o.qty < 1 || o.qty > 100)) errors.push("qty: bilangan bulat 1–100");
  if (req("total") && !isNonNegInt(o.total)) errors.push("total: harus bilangan bulat >= 0");
  if (req("status") && !ORDER_STATUS.includes(o.status)) errors.push("status: harus salah satu dari " + ORDER_STATUS.join(", "));
  if (req("date") && !/^\d{4}-\d{2}-\d{2}$/.test(String(o.date || ""))) errors.push("date: format YYYY-MM-DD");
  if (req("notes") && !isStr(o.notes, 1000)) errors.push("notes: maks 1000 karakter");
  return errors;
}

module.exports = { validateProduct, validateSettings, validateContent, validateOrder, ORDER_STATUS, CATEGORIES };
