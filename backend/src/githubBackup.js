/* ============================================================
   githubBackup.js — Backup otomatis database + file upload ke
   repo GitHub PRIVATE (Lensaqarya/album-lensaqarya-backup).

   Kenapa: container SnapDeploy gratis tidak punya disk persisten —
   file database (data/lensaqarya.db) dan uploads/ hilang saat
   container restart/redeploy. Backup ini menyalin keduanya ke
   repo GitHub private setiap kali ada perubahan admin, berkala
   tiap 6 jam, dan bisa dipicu manual dari dashboard. Saat
   container baru start tanpa database lokal, backup terakhir
   diunduh dan dipulihkan otomatis (restoreIfNeeded).

   Env yang dibutuhkan (diisi di dashboard SnapDeploy):
     GITHUB_BACKUP_TOKEN  — Personal Access Token (fine-grained),
                            Contents: Read and write, hanya untuk
                            repo backup. JANGAN pernah ditulis di
                            kode, log, atau dibagikan.
     GITHUB_BACKUP_REPO   — mis. "Lensaqarya/album-lensaqarya-backup"
     GITHUB_BACKUP_BRANCH — default "main"

   Isi repo backup:
     db/lensaqarya.db     — salinan database (setelah WAL checkpoint)
     uploads/<nama file>  — salinan tiap file upload
     backup-meta.json     — waktu backup terakhir + daftar file
   ============================================================ */
"use strict";

const fs = require("fs");
const path = require("path");
const db = require("./db");

const DB_PATH = db.DB_PATH;
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, "..", "uploads");
const TOKEN = process.env.GITHUB_BACKUP_TOKEN || "";
const REPO = process.env.GITHUB_BACKUP_REPO || "Lensaqarya/album-lensaqarya-backup";
const BRANCH = process.env.GITHUB_BACKUP_BRANCH || "main";
const API = "https://api.github.com";
const STATUS_FILE = path.join(path.dirname(DB_PATH), "backup-status.json");

const BACKUP_DEBOUNCE_MS = 60 * 1000;   // backup 60 detik setelah perubahan terakhir
const BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // backup berkala tiap 6 jam

function isConfigured() {
  return Boolean(TOKEN && REPO && REPO.indexOf("/") > 0);
}

function encPath(p) {
  return p.split("/").map(encodeURIComponent).join("/");
}

/* ---------- GitHub Contents API (tanpa dependensi tambahan) ---------- */
async function gh(method, urlPath, body) {
  const res = await fetch(API + urlPath, {
    method,
    headers: {
      Authorization: "Bearer " + TOKEN,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "lensaqarya-backup",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000)
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* bukan JSON */ }
  if (!res.ok) {
    const msg = (json && json.message) || ("HTTP " + res.status);
    throw new Error("GitHub API " + method + " " + urlPath + " gagal (HTTP " + res.status + "): " + msg);
  }
  return json;
}

async function getSha(repoPath) {
  try {
    const r = await gh("GET", "/repos/" + REPO + "/contents/" + encPath(repoPath) + "?ref=" + encodeURIComponent(BRANCH));
    return r && r.sha ? r.sha : null;
  } catch (e) {
    if (/404|Not Found/.test(e.message)) return null; // file belum ada — akan dibuat baru
    throw e;
  }
}

async function putFile(repoPath, buffer, message) {
  const sha = await getSha(repoPath);
  const body = { message, content: buffer.toString("base64"), branch: BRANCH };
  if (sha) body.sha = sha;
  await gh("PUT", "/repos/" + REPO + "/contents/" + encPath(repoPath), body);
}

async function getFile(repoPath) {
  try {
    const r = await gh("GET", "/repos/" + REPO + "/contents/" + encPath(repoPath) + "?ref=" + encodeURIComponent(BRANCH));
    if (!r || !r.content) return null;
    return Buffer.from(String(r.content).replace(/\n/g, ""), "base64");
  } catch (e) {
    if (/404|Not Found/.test(e.message)) return null;
    throw e;
  }
}

async function listDir(repoPath) {
  try {
    const r = await gh("GET", "/repos/" + REPO + "/contents/" + encPath(repoPath) + "?ref=" + encodeURIComponent(BRANCH));
    return Array.isArray(r) ? r.filter((x) => x.type === "file").map((x) => x.name) : [];
  } catch (e) {
    if (/404|Not Found/.test(e.message)) return [];
    throw e;
  }
}

/* ---------- Status backup terakhir (disimpan lokal, bukan di database) ---------- */
let lastStatus = null;
function writeStatus(s) {
  lastStatus = s;
  try { fs.writeFileSync(STATUS_FILE, JSON.stringify(s, null, 2)); } catch (e) { /* abaikan */ }
}
function readStatus() {
  if (lastStatus) return lastStatus;
  try { lastStatus = JSON.parse(fs.readFileSync(STATUS_FILE, "utf8")); } catch (e) { lastStatus = null; }
  return lastStatus;
}

/* ---------- Backup ---------- */
let backupRunning = false;
let backupTimer = null;

async function runBackup(reason) {
  if (!isConfigured()) {
    return { ok: false, configured: false, error: "Backup cloud belum dikonfigurasi (isi GITHUB_BACKUP_TOKEN dan GITHUB_BACKUP_REPO)." };
  }
  if (backupRunning) return { ok: false, configured: true, error: "Backup sedang berjalan." };
  backupRunning = true;
  try {
    // Checkpoint WAL dulu supaya file .db berisi seluruh data terbaru.
    try { db.open().exec("PRAGMA wal_checkpoint(TRUNCATE);"); } catch (e) { /* abaikan */ }
    if (!fs.existsSync(DB_PATH)) throw new Error("File database tidak ditemukan: " + DB_PATH);
    const stamp = new Date().toISOString();
    const files = [];

    const dbBuf = fs.readFileSync(DB_PATH);
    await putFile("db/lensaqarya.db", dbBuf, "Backup database " + stamp + " (" + reason + ")");
    files.push("db/lensaqarya.db");

    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    for (const name of fs.readdirSync(UPLOAD_DIR)) {
      const full = path.join(UPLOAD_DIR, name);
      if (!fs.statSync(full).isFile()) continue;
      await putFile("uploads/" + name, fs.readFileSync(full), "Backup upload " + name + " " + stamp);
      files.push("uploads/" + name);
    }

    const meta = { updatedAt: stamp, reason, files };
    await putFile("backup-meta.json", Buffer.from(JSON.stringify(meta, null, 2)), "Backup meta " + stamp);

    const status = { ok: true, configured: true, updatedAt: stamp, reason, files, error: null };
    writeStatus(status);
    console.log("[backup] OK " + stamp + " — " + files.length + " file ke " + REPO);
    return status;
  } catch (e) {
    const prev = readStatus();
    const status = {
      ok: false, configured: true,
      updatedAt: prev && prev.updatedAt ? prev.updatedAt : null,
      files: [], error: e.message
    };
    writeStatus(status);
    console.error("[backup] GAGAL:", e.message);
    return status;
  } finally {
    backupRunning = false;
  }
}

/* Dijadwalkan setelah perubahan admin — debounce 60 detik. */
function scheduleBackup() {
  if (!isConfigured()) return;
  if (backupTimer) clearTimeout(backupTimer);
  backupTimer = setTimeout(() => { runBackup("otomatis setelah perubahan").catch(() => {}); }, BACKUP_DEBOUNCE_MS);
  if (backupTimer.unref) backupTimer.unref();
}

/* ---------- Restore (saat container baru start tanpa database) ---------- */
async function restoreIfNeeded() {
  if (!isConfigured()) return { restored: false, reason: "backup cloud tidak dikonfigurasi" };
  if (fs.existsSync(DB_PATH) && fs.statSync(DB_PATH).size > 0) {
    return { restored: false, reason: "database lokal sudah ada" };
  }
  const dbBuf = await getFile("db/lensaqarya.db");
  if (!dbBuf) return { restored: false, reason: "tidak ada backup di GitHub" };
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, dbBuf);
  for (const suffix of ["-wal", "-shm"]) {
    try { fs.unlinkSync(DB_PATH + suffix); } catch (e) { /* abaikan */ }
  }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  for (const name of await listDir("uploads")) {
    const buf = await getFile("uploads/" + name);
    if (buf) fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  }
  console.log("[backup] Database dipulihkan dari GitHub (" + REPO + ").");
  return { restored: true, reason: "dipulihkan dari GitHub" };
}

/* ---------- Status untuk dashboard ---------- */
async function getStatus() {
  const local = readStatus();
  if (local) return { configured: isConfigured(), ...local };
  if (!isConfigured()) {
    return { configured: false, ok: false, updatedAt: null, files: [], error: "Backup cloud belum dikonfigurasi." };
  }
  try {
    const metaBuf = await getFile("backup-meta.json");
    if (!metaBuf) return { configured: true, ok: false, updatedAt: null, files: [], error: "Belum ada backup di GitHub." };
    const meta = JSON.parse(metaBuf.toString("utf8"));
    return {
      configured: true, ok: true,
      updatedAt: meta.updatedAt || null, reason: meta.reason || "",
      files: meta.files || [], error: null
    };
  } catch (e) {
    return { configured: true, ok: false, updatedAt: null, files: [], error: e.message };
  }
}

module.exports = {
  isConfigured, runBackup, scheduleBackup, restoreIfNeeded, getStatus,
  BACKUP_INTERVAL_MS
};
