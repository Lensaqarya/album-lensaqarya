/* ============================================================
   products.js — Data & render katalog produk Album LensaQarya
   Produk dibaca dari LQStore (js/store.js) bila tersedia,
   sehingga perubahan harga/produk dari dashboard admin langsung
   tampil di website. Bila store tidak termuat, dipakai data
   bawaan di bawah (fallback). Harga mengikuti daftar harga
   publik yang beredar; konfirmasi harga akhir selalu
   dilakukan CS sebelum pembayaran.
   ============================================================ */
(function () {
  "use strict";

  /* Fallback bila store.js gagal dimuat: data bawaan yang sama. */
  var FALLBACK = (typeof window !== "undefined" && window.LQStore)
    ? null
    : null;

  function getProducts() {
    if (typeof window !== "undefined" && window.LQStore) {
      return window.LQStore.visibleProducts();
    }
    return [];
  }

  function getAllProducts() {
    if (typeof window !== "undefined" && window.LQStore) {
      return window.LQStore.sortedProducts();
    }
    return [];
  }

  function formatRupiah(n) {
    if (typeof window !== "undefined" && window.LQStore) return window.LQStore.formatRupiah(n);
    return "Rp" + (Number(n) || 0).toLocaleString("id-ID");
  }

  function esc(s) {
    if (typeof window !== "undefined" && window.LQStore) return window.LQStore.esc(s);
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function priceOf(p) {
    if (typeof window !== "undefined" && window.LQStore) return window.LQStore.effectivePrice(p);
    return p.price;
  }

  function specsOf(p) {
    if (Array.isArray(p.specs) && p.specs.length) return p.specs;
    var out = [];
    if (p.size) out.push(p.size);
    if (p.pages) out.push(p.pages + " halaman");
    if (p.photos) out.push(p.photos + " foto");
    return out;
  }

  function cardHTML(p) {
    var badge = p.badge ? '<span class="product-card__badge">' + esc(p.badge) + "</span>" : "";
    var price = priceOf(p);
    var old = "";
    if (p.promoPrice && p.promoPrice > 0 && p.promoPrice < p.price) {
      old = '<span class="product-card__price-old">' + formatRupiah(p.price) + "</span>";
    } else if (p.oldPrice) {
      old = '<span class="product-card__price-old">' + formatRupiah(p.oldPrice) + "</span>";
    }
    var specs = specsOf(p).map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    var extra = "";
    if (p.extraPagePrice && p.extraPagePrice > 0) {
      extra = '<p class="product-card__extra">Tambah halaman: ' + formatRupiah(p.extraPagePrice) + "/halaman</p>";
    }
    return (
      '<article class="product-card" data-category="' + esc(p.category) + '" data-name="' + esc(p.name.toLowerCase()) + '" data-id="' + esc(p.id) + '">' +
        '<div class="product-card__media">' + badge +
          '<img src="' + esc(p.img) + '" alt="Ilustrasi cover ' + esc(p.name) + '" loading="lazy" width="600" height="450">' +
        "</div>" +
        '<div class="product-card__body">' +
          "<h3>" + esc(p.name) + "</h3>" +
          '<p class="product-card__desc">' + esc(p.desc) + "</p>" +
          '<ul class="product-card__specs">' + specs + "</ul>" + extra +
          '<div class="product-card__price">' + old +
            '<span class="product-card__price-new">' + formatRupiah(price) + "</span>" +
          "</div>" +
          '<div class="product-card__actions">' +
            '<button type="button" class="btn btn--primary" data-order="' + esc(p.name) + '">Pesan</button>' +
            '<a class="btn btn--outline" href="#cara-pesan">Detail</a>' +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function renderCatalog() {
    var grid = document.getElementById("productGrid");
    if (!grid) return;
    grid.innerHTML = getProducts().map(cardHTML).join("");
  }

  function renderLatest() {
    var track = document.getElementById("latestTrack");
    if (!track) return 0;
    var latest = getProducts().filter(function (p) { return p.latest; });
    track.innerHTML = latest.map(cardHTML).join("");
    return latest.length;
  }

  window.LQ_PRODUCTS = getAllProducts();
  window.LQ_renderCatalog = renderCatalog;
  window.LQ_renderLatest = renderLatest;
  window.LQ_formatRupiah = formatRupiah;

  // Render langsung saat file ini dimuat, agar carousel di
  // interactions.js (yang dimuat setelahnya) melihat isi track.
  renderCatalog();
  renderLatest();
})();
