/* ============================================================
   main.js — Inisialisasi: terapkan konten dari store,
   render produk, filter & pencarian katalog, tombol pesan,
   dan validasi form pemesanan.
   CATATAN: form ini frontend-only. Tidak ada backend,
   payment gateway, atau pengiriman data ke server.
   Pesanan diteruskan ke WhatsApp CS via tautan wa.me.
   Semua harga/konten/nomor WA dibaca dari LQStore
   (js/store.js) sehingga perubahan di dashboard admin
   langsung tampil di sini (browser yang sama).
   ============================================================ */
(function () {
  "use strict";

  var S = (typeof window !== "undefined" && window.LQStore) ? window.LQStore : null;
  var store = S ? S.get() : null;
  var settings = store ? store.settings : {};
  var content = store ? store.content : {};
  var WA_NUMBER = settings.waNumber || "6285768788384";

  function esc(s) { return S ? S.esc(s) : String(s == null ? "" : s); }
  function rupiah(n) { return S ? S.formatRupiah(n) : "Rp" + (Number(n) || 0).toLocaleString("id-ID"); }

  /* ---------- Terapkan konten dari store ke halaman ---------- */
  function applyContent() {
    if (!store) return;
    var c = content;

    document.title = c.brand + " — Cetak Foto HP Jadi Album Majalah Berkelas | " + c.tagline;

    var promo = document.querySelector(".topbar__text");
    if (promo && c.promoText) promo.textContent = c.promoText;

    // Logo (header & footer) + favicon
    document.querySelectorAll(".brand__logo").forEach(function (img) {
      img.src = c.logo || img.src;
      img.alt = c.brand + " — " + c.tagline;
    });
    var fav = document.querySelector('link[rel="icon"][type="image/png"]');
    if (fav && c.logo) fav.href = c.logo;

    // Hero slides
    var slides = document.querySelectorAll(".hero__slide");
    (c.heroSlides || []).forEach(function (h, i) {
      var slide = slides[i];
      if (!slide) return;
      var badge = slide.querySelector(".hero__badge");
      var h1 = slide.querySelector("h1");
      var p = slide.querySelector(".hero__content > p");
      var img = slide.querySelector(".hero__media img");
      var points = slide.querySelectorAll(".hero__points li");
      if (badge) badge.textContent = h.badge;
      if (h1) h1.textContent = h.title;
      if (p) p.textContent = h.text;
      if (img && h.img) img.src = h.img;
      (h.points || []).forEach(function (pt, j) { if (points[j]) points[j].textContent = "✓ " + pt; });
    });

    // Tentang
    var aboutTitle = document.getElementById("tentang-title");
    if (aboutTitle) aboutTitle.textContent = c.aboutTitle;
    var aboutPs = document.querySelectorAll(".about__content > p");
    if (aboutPs[0]) aboutPs[0].textContent = c.aboutText1;
    var slogan = document.querySelector(".about__slogan em");
    if (slogan) slogan.textContent = "“" + c.tagline + "”";
    if (aboutPs[2]) aboutPs[2].textContent = c.aboutText2;

    // Statistik (sebelum interactions.js menganimasikan counter)
    var st = c.stats || {};
    var statNums = document.querySelectorAll(".stat__number[data-count]");
    var statValues = [st.albums, st.customers, st.products, st.rating];
    statNums.forEach(function (el, i) {
      if (statValues[i] != null) el.setAttribute("data-count", String(statValues[i]));
    });

    // Keunggulan
    var featGrid = document.querySelector(".features__grid");
    if (featGrid && Array.isArray(c.features)) {
      featGrid.innerHTML = c.features.map(function (f) {
        return '<article class="feature-card reveal is-visible">' +
          '<div class="feature-card__icon" aria-hidden="true">' + esc(f.icon) + "</div>" +
          "<h3>" + esc(f.title) + "</h3><p>" + esc(f.text) + "</p></article>";
      }).join("");
    }

    // Tema
    var themesGrid = document.getElementById("themesGrid");
    if (themesGrid && Array.isArray(c.themes)) {
      themesGrid.innerHTML = c.themes.map(function (t) {
        return '<button class="theme-chip reveal is-visible" type="button" data-theme="' + esc(t) + '">' + esc(t) + "</button>";
      }).join("");
    }
    var themeSelect = document.getElementById("fTema");
    if (themeSelect && Array.isArray(c.themes)) {
      themeSelect.innerHTML = c.themes.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("");
    }

    // Testimoni (dirender sebelum interactions.js mengikat slider)
    var testiTrack = document.getElementById("testiTrack");
    if (testiTrack && Array.isArray(c.testimonials)) {
      testiTrack.innerHTML = c.testimonials.map(function (t) {
        var stars = "★".repeat(Math.max(1, Math.min(5, t.stars || 5)));
        return '<figure class="testi-card"><blockquote>“' + esc(t.text) + "”</blockquote>" +
          '<figcaption><img src="' + esc(t.img || "assets/images/avatar-1.svg") + '" alt="" width="64" height="64">' +
          "<span><strong>" + esc(t.name) + "</strong> — " + esc(t.product) + "</span>" +
          '<span class="testi-card__stars" aria-label="' + (t.stars || 5) + ' dari 5 bintang">' + stars + "</span></figcaption></figure>";
      }).join("");
    }

    // FAQ (dirender sebelum interactions.js mengikat accordion)
    var faqAcc = document.getElementById("faqAccordion");
    if (faqAcc && Array.isArray(c.faqs)) {
      faqAcc.innerHTML = c.faqs.map(function (f) {
        return '<div class="accordion__item reveal is-visible">' +
          '<h3><button class="accordion__button" type="button" aria-expanded="false">' + esc(f.q) + "</button></h3>" +
          '<div class="accordion__panel"><p>' + esc(f.a) + "</p></div></div>";
      }).join("");
    }

    // Banner promo di section cara pesan
    var banner = document.querySelector(".steps__banner");
    if (banner && c.bannerImg) banner.src = c.bannerImg;

    // Catatan katalog & CTA
    var note = document.querySelector(".catalog__note");
    if (note && c.catalogNote) note.textContent = c.catalogNote;
    var ctaH = document.querySelector(".cta__inner h2");
    if (ctaH && c.ctaTitle) ctaH.textContent = c.ctaTitle;
    var ctaP = document.querySelector(".cta__inner p");
    if (ctaP && c.ctaText) ctaP.textContent = c.ctaText;

    // Footer
    var footAbout = document.querySelector(".footer__col p");
    if (footAbout && c.footerAbout) footAbout.textContent = c.footerAbout;
    var footSlogan = document.querySelectorAll(".footer__col p")[1];
    if (footSlogan) footSlogan.innerHTML = "<em>“" + esc(c.tagline) + "”</em>";
    var addr = document.querySelector(".footer__col address");
    if (addr) {
      addr.innerHTML = esc(c.address).replace(/\n/g, "<br>") + "<br>WA: " + esc(settings.waDisplay || "") + "<br>" +
        '<a href="' + esc(c.mapsUrl) + '" target="_blank" rel="noopener">Lihat di Google Maps</a>';
    }
    var orderAddr = document.querySelector(".order__contact li");
    if (orderAddr) {
      orderAddr.innerHTML = "<strong>Alamat:</strong> " + esc(c.address) +
        ' — <a href="' + esc(c.mapsUrl) + '" target="_blank" rel="noopener">Lihat di Google Maps (Aneka Stiker)</a>';
    }

    // Semua tautan WhatsApp mengikuti nomor dari pengaturan
    document.querySelectorAll('a[href*="wa.me/"]').forEach(function (a) {
      a.href = a.href.replace(/wa\.me\/\d+/, "wa.me/" + WA_NUMBER);
    });
    // Nomor WA tampil di form kontak
    document.querySelectorAll(".order__contact a[href*='wa.me']").forEach(function (a) {
      a.textContent = settings.waDisplay || a.textContent;
    });
  }

  applyContent();

  /* ---------- Render katalog & produk terbaru ---------- */
  if (window.LQ_renderCatalog) window.LQ_renderCatalog();
  var latestCount = 0;
  if (window.LQ_renderLatest) latestCount = window.LQ_renderLatest();

  /* ---------- Filter & pencarian katalog ---------- */
  var grid = document.getElementById("productGrid");
  var emptyMsg = document.getElementById("catalogEmpty");
  var searchInput = document.getElementById("catalogSearch");
  var activeFilter = "semua";

  function applyCatalog() {
    if (!grid) return;
    var q = searchInput ? searchInput.value.trim().toLowerCase() : "";
    var visible = 0;
    grid.querySelectorAll(".product-card").forEach(function (card) {
      var matchFilter = activeFilter === "semua" || card.getAttribute("data-category") === activeFilter;
      var matchSearch = !q || card.getAttribute("data-name").indexOf(q) !== -1;
      var show = matchFilter && matchSearch;
      card.style.display = show ? "" : "none";
      if (show) visible++;
    });
    if (emptyMsg) emptyMsg.hidden = visible !== 0;
  }

  document.querySelectorAll(".filter-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".filter-btn").forEach(function (b) { b.classList.remove("is-active"); });
      btn.classList.add("is-active");
      activeFilter = btn.getAttribute("data-filter");
      applyCatalog();
    });
  });
  if (searchInput) searchInput.addEventListener("input", applyCatalog);

  // Link dropdown "Katalog" bisa langsung mengaktifkan filter tertentu
  document.querySelectorAll("[data-filter-link]").forEach(function (link) {
    link.addEventListener("click", function () {
      var f = link.getAttribute("data-filter-link");
      document.querySelectorAll(".filter-btn").forEach(function (b) {
        b.classList.toggle("is-active", b.getAttribute("data-filter") === f);
      });
      activeFilter = f;
      applyCatalog();
    });
  });

  /* ---------- Isi pilihan produk di form ---------- */
  var formProducts = S ? S.visibleProducts() : (window.LQ_PRODUCTS || []);
  var productSelect = document.getElementById("fProduk");
  if (productSelect && formProducts.length) {
    formProducts.forEach(function (p) {
      var opt = document.createElement("option");
      var price = S ? S.effectivePrice(p) : p.price;
      opt.value = p.name;
      opt.textContent = p.name + " — " + rupiah(price);
      opt.setAttribute("data-price", String(price));
      productSelect.appendChild(opt);
    });
  }

  /* ---------- Tombol "Pesan" di kartu produk ---------- */
  var summary = document.getElementById("orderSummary");
  function updateSummary() {
    if (!summary || !productSelect) return;
    var opt = productSelect.options[productSelect.selectedIndex];
    var qtyInput = document.getElementById("fJumlah");
    var qty = qtyInput ? parseInt(qtyInput.value, 10) || 1 : 1;
    if (!opt || !opt.value) {
      summary.textContent = "Pilih produk untuk melihat estimasi harga.";
      return;
    }
    var price = parseInt(opt.getAttribute("data-price"), 10) || 0;
    var total = price * qty;
    var ship = settings.shippingCost ? " + ongkir " + rupiah(settings.shippingCost) : " (sebelum ongkir & kode unik)";
    summary.textContent = "Estimasi: " + opt.value + " x " + qty + " = " + rupiah(total) + ship + ".";
    if (settings.dpPercent) {
      summary.textContent += " DP " + settings.dpPercent + "%: " + rupiah(Math.round(total * settings.dpPercent / 100)) + ".";
    }
  }
  if (productSelect) productSelect.addEventListener("change", updateSummary);
  var qtyInput = document.getElementById("fJumlah");
  if (qtyInput) qtyInput.addEventListener("input", updateSummary);

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-order]");
    if (!btn) return;
    var name = btn.getAttribute("data-order");
    if (productSelect) {
      for (var i = 0; i < productSelect.options.length; i++) {
        if (productSelect.options[i].value === name) { productSelect.selectedIndex = i; break; }
      }
    }
    updateSummary();
    var form = document.getElementById("pemesanan");
    if (form) form.scrollIntoView({ behavior: "smooth" });
    if (productSelect) productSelect.focus({ preventScroll: true });
  });

  /* ---------- Validasi form & kirim ke WhatsApp ---------- */
  var form = document.getElementById("orderForm");
  var success = document.getElementById("orderSuccess");

  function setError(input, errId, invalid) {
    var err = document.getElementById(errId);
    if (input) input.classList.toggle("is-invalid", invalid);
    if (err) err.hidden = !invalid;
    return !invalid;
  }

  function fillTemplate(tpl, data) {
    return tpl.replace(/\{(\w+)\}/g, function (m, k) {
      return data[k] != null ? data[k] : m;
    });
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var nama = document.getElementById("fNama");
      var hp = document.getElementById("fHp");
      var produk = document.getElementById("fProduk");
      var jumlah = document.getElementById("fJumlah");
      var alamat = document.getElementById("fAlamat");
      var email = document.getElementById("fEmail");
      var tema = document.getElementById("fTema");
      var cover = document.getElementById("fCover");

      var ok = true;
      ok = setError(nama, "errNama", nama.value.trim().length < 3) && ok;
      ok = setError(hp, "errHp", !/^[0-9+ ]{9,16}$/.test(hp.value.trim())) && ok;
      ok = setError(produk, "errProduk", !produk.value) && ok;
      ok = setError(jumlah, "errJumlah", !(parseInt(jumlah.value, 10) >= 1 && parseInt(jumlah.value, 10) <= 20)) && ok;
      ok = setError(alamat, "errAlamat", alamat.value.trim().length < 10) && ok;
      ok = setError(email, "errEmail", email.value.trim() !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) && ok;

      if (!ok) {
        var firstInvalid = form.querySelector(".is-invalid");
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      var msg = fillTemplate(settings.waTemplate ||
        "Halo {brand}, saya mau pesan:\nNama: {nama}\nNo. HP: {hp}\nProduk: {produk}\nTema: {tema}\nWarna Cover: {cover}\nJumlah: {jumlah} album\nAlamat: {alamat}\nEmail: {email}\n{total}", {
        brand: content.brand || "Album LensaQarya",
        nama: nama.value.trim(), hp: hp.value.trim(), produk: produk.value,
        tema: tema ? tema.value : "-", cover: cover ? cover.value : "-",
        jumlah: jumlah.value, alamat: alamat.value.trim(),
        email: email.value.trim() || "-", total: summary ? summary.textContent : ""
      });
      var url = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(msg);
      if (success) success.hidden = false;
      window.open(url, "_blank", "noopener");
    });
  }

  // Log ringan untuk debugging (bukan pelacakan pengguna)
  if (window.console) {
    console.log("Album LensaQarya siap. Produk:", formProducts.length,
      "| Produk terbaru:", latestCount);
  }
})();
