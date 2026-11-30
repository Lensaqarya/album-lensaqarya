/* ============================================================
   login.js — Halaman login admin Album LensaQarya (login.html).
   Berhasil login -> pindah ke admin.html (dashboard).
   Sudah login -> langsung pindah ke admin.html.
   Gagal login -> tampilkan pesan error, tetap di halaman ini.
   ============================================================ */
(function () {
  "use strict";

  var S = window.LQStore;
  if (!S) { document.body.innerHTML = "<p style='padding:40px'>Gagal memuat js/store.js. Periksa koneksi file.</p>"; return; }

  function $(sel) { return document.querySelector(sel); }

  var loginForm = $("#loginForm");
  var loginError = $("#loginError");
  var loginNotice = $("#loginNotice");

  /* Mode lokal (tanpa backend): tampilkan peringatan demo. */
  if (!S.isApiMode || !S.isApiMode()) {
    loginNotice.innerHTML =
      "<strong>⚠️ Login demo (penyimpanan lokal).</strong> " +
      "Halaman ini memakai autentikasi sederhana di browser saja, bukan " +
      "autentikasi server yang aman. Jangan dipakai untuk data sensitif. " +
      "Perubahan hanya tersimpan di browser ini.";
  }

  /* Sudah login -> langsung ke dashboard. */
  function goDashboard() { window.location.replace("admin.html"); }
  if (S.isApiMode && S.isApiMode()) {
    S.verifySession().then(function (ok) { if (ok) goDashboard(); });
  } else if (S.isLoggedIn()) {
    goDashboard();
  }

  loginForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var u = $("#loginUser").value;
    var p = $("#loginPass").value;
    /* S.login mengembalikan Promise<boolean> di mode API, boolean di mode lokal. */
    var r = S.login(u, p);
    function done(ok) {
      if (ok) { loginError.hidden = true; goDashboard(); }
      else { loginError.hidden = false; $("#loginPass").select(); }
    }
    if (r && typeof r.then === "function") r.then(done);
    else done(r);
  });
})();
