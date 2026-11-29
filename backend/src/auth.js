/* ============================================================
   auth.js — JWT untuk admin.
   Login mengembalikan token DAN menyetel cookie httpOnly
   (alq_token). Middleware menerima keduanya: cookie diutamakan,
   lalu header Authorization: Bearer <token>.
   Password TIDAK PERNAH disimpan sebagai teks biasa — hanya
   hash bcryptjs di tabel admins.
   ============================================================ */
"use strict";

const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const db = require("./db");

const JWT_SECRET = process.env.JWT_SECRET || "";
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.warn("[PERINGATAN] JWT_SECRET belum diset atau terlalu pendek — set di file .env (minimal 32 karakter).");
}

const TOKEN_TTL = "8h";
const COOKIE_NAME = "alq_token";

function signToken(admin) {
  return jwt.sign(
    { sub: admin.id, username: admin.username },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/"
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

function readToken(req) {
  if (req.cookies && req.cookies[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  const h = req.headers.authorization || "";
  if (h.startsWith("Bearer ")) return h.slice(7);
  return null;
}

function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: "Belum login (token tidak ditemukan)." });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.admin = { id: payload.sub, username: payload.username };
    next();
  } catch (e) {
    return res.status(401).json({ error: "Sesi tidak valid atau kedaluwarsa. Silakan login lagi." });
  }
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

function findAdminByUsername(username) {
  return db.open().prepare("SELECT * FROM admins WHERE username = ?").get(username);
}

function findAdminById(id) {
  return db.open().prepare("SELECT * FROM admins WHERE id = ?").get(id);
}

module.exports = {
  signToken, setAuthCookie, clearAuthCookie, requireAuth,
  verifyPassword, hashPassword, findAdminByUsername, findAdminById,
  COOKIE_NAME
};
