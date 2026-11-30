/* ============================================================
   store.js — Lapisan data bersama Album LensaQarya
   ------------------------------------------------------------
   DUA MODE (dipilih otomatis dari js/config.js):
   1. MODE API — bila window.ALQ_API_URL terisi dan server
      merespons: data dibaca dari backend (SQLite + REST API),
      perubahan admin tersimpan di server dan terlihat oleh
      SEMUA pengunjung. Login memakai JWT dari server.
   2. MODE LOKAL (DEMO) — bila tidak ada server: data disimpan
      di localStorage browser ini saja. BUKAN database server
      dan BUKAN autentikasi yang aman. Perubahan hanya terlihat
      di browser/perangkat yang sama.
   Bila server tidak terjangkau, store otomatis fallback ke
   mode lokal (data terakhir yang tersimpan di localStorage).
   ------------------------------------------------------------
   CATATAN TEKNIS: pada mode API, data publik dimuat dengan
   XMLHttpRequest SINKRON saat file ini dievaluasi — disengaja,
   supaya products.js / main.js / interactions.js yang dimuat
   sesudahnya langsung merender data server tanpa harus
   ditulis ulang menjadi async (mereka mengikat event ke DOM
   yang dirender sekali saat load). Batas waktu 5 detik; bila
   gagal/timeout, dipakai data lokal. Alternatif async penuh
   membutuhkan restrukturisasi seluruh render — dicatat di
   BACKEND.md sebagai pekerjaan lanjutan bila diperlukan.
   File ini sengaja tanpa dependensi DOM agar logikanya bisa
   diuji di Node. Dipakai index.html (publik) dan admin.html.
   ============================================================ */
(function () {
  "use strict";

  var KEY = "alq_store_v1";
  var SESSION_KEY = "alq_admin_session";
  var TOKEN_KEY = "alq_admin_token";

  /* ---------- Mode API ---------- */
  var API_URL = (typeof window !== "undefined" && window.ALQ_API_URL)
    ? String(window.ALQ_API_URL).replace(/\/+$/, "") : "";

  function isApiMode() { return !!API_URL; }

  /* Token JWT disimpan di localStorage (agar berfungsi lintas origin
     GitHub Pages -> host API) dengan fallback memori bila localStorage
     tidak tersedia (mis. Node saat testing). Server juga menyetel
     cookie httpOnly untuk pemakaian same-origin. */
  function getToken() { return storage.get(TOKEN_KEY); }
  function setToken(t) { storage.set(TOKEN_KEY, t); }
  function clearToken() { storage.remove(TOKEN_KEY); }

  /* Muat data publik dari server secara sinkron (lihat catatan di atas).
     Mengembalikan objek {products, settings, content} atau null bila gagal. */
  var apiInitial = null;
  if (isApiMode() && typeof XMLHttpRequest !== "undefined") {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", API_URL + "/api/public", false);
      xhr.timeout = 5000;
      xhr.send(null);
      if (xhr.status === 200) apiInitial = JSON.parse(xhr.responseText);
    } catch (e) { apiInitial = null; }
  }

  function apiFetch(path, opts) {
    opts = opts || {};
    var headers = opts.headers || {};
    var token = getToken();
    if (token) headers["Authorization"] = "Bearer " + token;
    if (opts.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
    return fetch(API_URL + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: "include"
    });
  }

  /* Tarik state lengkap dari server (admin: semua produk + pesanan).
     Dipakai setelah login dan setelah operasi pesanan. */
  function refresh() {
    if (!isApiMode() || !getToken()) return Promise.resolve(false);
    return apiFetch("/api/admin/state", { method: "GET" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        var d = get();
        if (Array.isArray(data.products)) d.products = data.products;
        if (data.settings) d.settings = Object.assign(defaults().settings, data.settings);
        if (data.content) d.content = Object.assign(defaults().content, data.content);
        if (Array.isArray(data.orders)) d.orders = data.orders;
        if (data.adminUsername) d.admin.username = data.adminUsername;
        saveLocal();
        return true;
      })
      .catch(function () { return false; });
  }

  /* Simpan seluruh state ke server (satu transaksi). */
  function syncToServer() {
    if (!isApiMode() || !getToken()) return Promise.resolve(false);
    var d = get();
    return apiFetch("/api/admin/state", {
      method: "PUT",
      body: { products: d.products, settings: d.settings, content: d.content, orders: d.orders }
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }

  /* ---------- Penyimpanan (localStorage + fallback memori) ---------- */
  var memFallback = {};
  var storage = {
    get: function (k) {
      try {
        if (typeof localStorage !== "undefined") return localStorage.getItem(k);
      } catch (e) { /* abaikan, pakai fallback */ }
      return Object.prototype.hasOwnProperty.call(memFallback, k) ? memFallback[k] : null;
    },
    set: function (k, v) {
      try {
        if (typeof localStorage !== "undefined") { localStorage.setItem(k, v); return; }
      } catch (e) { /* abaikan, pakai fallback */ }
      memFallback[k] = v;
    },
    remove: function (k) {
      try {
        if (typeof localStorage !== "undefined") localStorage.removeItem(k);
      } catch (e) { /* abaikan */ }
      delete memFallback[k];
    }
  };

  /* ---------- Data bawaan (sama dengan website saat ini) ---------- */
  function defaultProducts() {
    return [
      { id: "mini-32", name: "Album Mini 32", category: "album", badge: "Paling Ringkas",
        desc: "Album mungil yang manis dan mudah dibawa. Pas untuk kado istimewa berisi kenangan berdua.",
        size: "15,7 x 11,8 cm", pages: 32, photos: 38,
        specs: ["15,7 x 11,8 cm", "32 halaman", "38 foto"],
        price: 125000, oldPrice: 155000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/mini-32.svg", gallery: [], active: true, visible: true, latest: false, order: 1 },
      { id: "medium-24", name: "Album Medium 24", category: "album", badge: "",
        desc: "Ukuran standar landscape yang elegan, cocok dipajang di ruang tamu atau kamar pribadi.",
        size: "21,5 x 15,7 cm", pages: 24, photos: 49,
        specs: ["21,5 x 15,7 cm", "24 halaman", "49 foto"],
        price: 185000, oldPrice: 230000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/medium-24.svg", gallery: [], active: true, visible: true, latest: false, order: 2 },
      { id: "medium-32", name: "Album Medium 32", category: "album", badge: "Terlaris",
        desc: "Paling banyak dipesan. Lebih banyak halaman, lebih banyak cerita yang bisa disimpan.",
        size: "21,5 x 15,7 cm", pages: 32, photos: 61,
        specs: ["21,5 x 15,7 cm", "32 halaman", "61 foto"],
        price: 250000, oldPrice: 310000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/medium-32.svg", gallery: [], active: true, visible: true, latest: true, order: 3 },
      { id: "square-32", name: "Album Square 32", category: "album", badge: "",
        desc: "Bentuk persegi yang lega untuk kolase foto. Kesan modern dan rapi di setiap halaman.",
        size: "20 x 20 cm", pages: 32, photos: 61,
        specs: ["20 x 20 cm", "32 halaman", "61 foto"],
        price: 275000, oldPrice: 340000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/square-32.svg", gallery: [], active: true, visible: true, latest: true, order: 4 },
      { id: "large-32", name: "Album Large 32", category: "album", badge: "Favorit",
        desc: "Ukuran besar portrait — foto terlihat lebih puas dan detail. Dilengkapi hard box eksklusif.",
        size: "20 x 30 cm", pages: 32, photos: 75,
        specs: ["20 x 30 cm", "32 halaman", "75 foto"],
        price: 350000, oldPrice: 435000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/large-32.svg", gallery: [], active: true, visible: true, latest: true, order: 5 },
      { id: "jumbo-large", name: "Jumbo Large 40", category: "album", badge: "Baru",
        desc: "Large dengan halaman lebih banyak untuk koleksi foto yang panjang dan penuh cerita.",
        size: "20 x 30 cm", pages: 40, photos: 90,
        specs: ["20 x 30 cm", "40 halaman", "±90 foto"],
        price: 300000, oldPrice: 350000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/jumbo-large.svg", gallery: [], active: true, visible: true, latest: true, order: 6 },
      { id: "couple-24", name: "Paket Couple 24", category: "paket", badge: "Untuk Berdua",
        desc: "Dua album Medium 24 dalam satu paket — satu untukmu, satu untuk dia.",
        size: "2 x Medium 24", pages: 48, photos: 98,
        specs: ["2 x Medium 24", "48 halaman", "98 foto"],
        price: 300000, oldPrice: 370000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/couple-24.svg", gallery: [], active: true, visible: true, latest: false, order: 7 },
      { id: "combo-large", name: "Combo Large", category: "paket", badge: "",
        desc: "Dua album Large 32 sekaligus. Cocok untuk wedding dan dokumentasi keluarga besar.",
        size: "2 x Large 32", pages: 64, photos: 150,
        specs: ["2 x Large 32", "64 halaman", "150 foto"],
        price: 700000, oldPrice: 870000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/combo-large.svg", gallery: [], active: true, visible: true, latest: false, order: 8 },
      { id: "quinn-48", name: "Quinn 48", category: "paket", badge: "",
        desc: "Seri Quinn dengan 48 halaman dan desain template khas yang simpel dan artistik.",
        size: "Quinn Series", pages: 48, photos: 80,
        specs: ["Quinn Series", "48 halaman", "±80 foto"],
        price: 250000, oldPrice: 275000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/quinn-48.svg", gallery: [], active: true, visible: true, latest: false, order: 9 },
      { id: "kenalan-quinn", name: "Kenalan Quinn 24", category: "paket", badge: "Mulai Rp99rb",
        desc: "Paket perkenalan seri Quinn — cara paling hemat untuk mencoba kualitas album kami.",
        size: "Quinn Series", pages: 24, photos: 40,
        specs: ["Quinn Series", "24 halaman", "±40 foto"],
        price: 99000, oldPrice: 185000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/kenalan-quinn.svg", gallery: [], active: true, visible: true, latest: false, order: 10 },
      { id: "premium-100", name: "Paket Premium 100", category: "paket", badge: "Premium",
        desc: "100 halaman, 150 foto, cover bisa custom. Album paling lengkap untuk momen seumur hidup.",
        size: "21 x 25 cm", pages: 100, photos: 150,
        specs: ["21 x 25 cm", "100 halaman", "150 foto"],
        price: 995000, oldPrice: 1350000, promoPrice: null,
        extraPagePrice: 5000, extraCost: 0,
        img: "assets/products/premium-100.svg", gallery: [], active: true, visible: true, latest: true, order: 11 },
      { id: "kalender", name: "Kalender Meja & Dinding", category: "lainnya", badge: "Baru",
        desc: "Kalender foto personal — kenanganmu menemani setiap hari di meja atau dinding.",
        size: "Kalender meja & dinding", pages: 12, photos: 12,
        specs: ["Kalender meja", "Kalender dinding", "Foto custom"],
        price: 150000, oldPrice: 185000, promoPrice: null,
        extraPagePrice: 0, extraCost: 0,
        img: "assets/products/kalender.svg", gallery: [], active: true, visible: true, latest: false, order: 12 }
    ];
  }

  function defaults() {
    return {
      version: 1,
      products: defaultProducts(),
      settings: {
        waNumber: "6285768788384",
        waDisplay: "0857-6878-8384",
        waTemplate: "Halo {brand}, saya mau pesan:\nNama: {nama}\nNo. HP: {hp}\nProduk: {produk}\nTema: {tema}\nWarna Cover: {cover}\nJumlah: {jumlah} album\nAlamat: {alamat}\nEmail: {email}\n{total}",
        bankName: "",
        bankAccount: "",
        bankHolder: "",
        dpPercent: 50,
        dpNote: "DP 50% untuk memulai produksi, pelunasan sebelum pengiriman.",
        estimation: "± 1 minggu sejak foto & pembayaran terkonfirmasi",
        shippingCost: 0,
        shippingNote: "Ongkir diinformasikan CS sebelum pembayaran.",
        terms: "1. Harga sudah termasuk desain layout, cetak, dan hardcover.\n2. Foto minimal resolusi 400–500 px, kirim file asli tanpa kompres.\n3. DP 50% untuk memulai produksi, pelunasan sebelum pengiriman.\n4. Estimasi pengerjaan ± 1 minggu sejak foto & pembayaran terkonfirmasi.\n5. Album dikirim dari Palembang ke seluruh Indonesia; ongkir diinformasikan CS."
      },
      content: {
        brand: "Album LensaQarya",
        tagline: "Karena Setiap Momen adalah Amanah.",
        logo: "assets/images/logo-lensaqarya-header.png",
        logoFull: "assets/images/logo-lensaqarya.jpg",
        promoText: "Diskon 20% semua ukuran album — pesan hari ini, kenanganmu jadi buku!",
        heroSlides: [
          { badge: "Cetak Foto HP Jadi Majalah Berkelas", title: "Kenanganmu, Dijadikan Buku yang Indah",
            text: "Foto-foto di HP-mu pantas diabadikan lebih dari sekadar galeri. Kami mencetaknya jadi album foto eksklusif dengan hardcover, kertas matte premium, dan desain tema pilihanmu.",
            points: ["Pengiriman ke seluruh Indonesia", "Desain layout gratis", "Jadi ± 1 minggu"],
            img: "assets/images/hero-1.svg" },
          { badge: "Tema Wedding • Baby • Wisuda • Traveling", title: "Satu Album, Seribu Cerita di Dalamnya",
            text: "Pilih tema yang paling cocok dengan momenmu — dari wedding yang elegan sampai traveling yang penuh warna. Tim desainer kami yang menyusun layout-nya, kamu tinggal menikmati hasilnya.",
            points: ["10+ pilihan tema", "Cover bisa custom", "Kertas matte 150 gram"],
            img: "assets/images/hero-2.svg" },
          { badge: "Mulai dari Rp99.000", title: "Hadiah Paling Berkesan untuk Orang Tersayang",
            text: "Album foto adalah kado yang tidak pernah basi. Ulang tahun, anniversary, kelahiran si kecil — semua momen berharga bisa kamu hadiahkan dalam bentuk buku yang akan disimpan selamanya.",
            points: ["Packing rapi & aman", "Bisa kirim ke seluruh Indonesia", "Pembayaran via transfer bank"],
            img: "assets/images/hero-3.svg" }
        ],
        aboutTitle: "Foto di HP-mu Berhak Jadi Buku yang Berkelas",
        aboutText1: "Album LensaQarya lahir di Palembang, Sumatera Selatan, dari sekelompok anak muda yang punya passion sama: fotografi, desain, dan bisnis digital. Kami percaya foto-foto terbaikmu tidak seharusnya menumpuk di galeri HP — mereka pantas dicetak, dijilid rapi, dan dibuka kembali kapan pun kamu rindu.",
        aboutText2: "Setiap album kami cetak dengan hardcover berlapis material premium dan kertas matte berkualitas 150 gram yang tebal, tidak silau, dan awet. Layout-nya didesain eksklusif oleh tim desainer kami, menyesuaikan tema dan foto yang kamu kirim.",
        stats: { albums: 50000, customers: 12000, products: 12, rating: 98 },
        features: [
          { icon: "💰", title: "Harga Ekonomis", text: "Mulai Rp99.000, kamu sudah bisa punya album eksklusif. Diskon 20% untuk semua ukuran, tanpa syarat ribet." },
          { icon: "📱", title: "Pesan Super Mudah", text: "Tanpa instal aplikasi. Pesan langsung via WhatsApp atau website, kirim foto lewat email atau WhatsApp." },
          { icon: "🎨", title: "Desain Eksklusif", text: "Layout ala majalah dengan 10+ tema pilihan — wedding, baby, traveling, simple elegant, romantic, dan lainnya." },
          { icon: "📖", title: "Bahan Premium", text: "Hardcover tebal berlapis material premium, kertas matte 150 gram yang awet, tidak silau, dan tahan lama." },
          { icon: "🚚", title: "Pengiriman Aman", text: "Packing rapi dengan bubble wrap, dikirim dari Palembang ke seluruh Indonesia. Ongkir diinformasikan CS sebelum pembayaran." },
          { icon: "🎁", title: "Cocok untuk Kado", text: "Ulang tahun, anniversary, wisuda, kelahiran — album foto adalah hadiah personal yang selalu berkesan." }
        ],
        themes: ["Simple Elegant", "Traveller", "Romantic", "Colorful", "Wedding", "Baby & Kids", "Family", "Anniversary"],
        testimonials: [
          { name: "Rani Puspita", product: "Album Large, Wedding", stars: 5, img: "assets/images/avatar-1.svg",
            text: "Album wedding kami hasilnya melebihi ekspektasi. Layout-nya rapi banget, warnanya akurat, dan cover-nya terasa mewah. Pas dibuka bareng keluarga, semua ikut terharu." },
          { name: "Dimas Anggara", product: "Album Medium, Traveling", stars: 5, img: "assets/images/avatar-2.svg",
            text: "Pesan dari HP, kirim foto lewat email, seminggu kemudian album sampai. Kertasnya tebal, tidak silau, dan foto-foto traveling kami jadi kayak majalah beneran." },
          { name: "Anisa Rahma", product: "Paket Premium, Baby", stars: 5, img: "assets/images/avatar-3.svg",
            text: "Aku cetak paket Premium buat dokumentasi anakku setahun pertama. 100 halaman, cover custom, hasilnya cantik banget. Ini album paling berharga di rumah." },
          { name: "Sinta Maharani", product: "Album Quinn, Portofolio", stars: 5, img: "assets/images/avatar-4.svg",
            text: "Buat portofolio makeup, album ini juara. Klien langsung percaya begitu lihat hasil cetaknya. Proses order-nya juga cepat dan CS-nya responsif." }
        ],
        faqs: [
          { q: "Berapa lama proses pembuatan album?", a: "Proses desain dan cetak memakan waktu sekitar 1 minggu sejak foto dan pembayaran terkonfirmasi. Setelah itu album langsung dikirim ke alamatmu." },
          { q: "Bagaimana cara mengirim foto?", a: "Kirim foto via WhatsApp ke CS kami di 0857-6878-8384 dengan format NAMA_JENIS ALBUM_WARNA COVER. Kirim file asli tanpa kompres agar kualitas foto tidak menurun." },
          { q: "Berapa resolusi foto yang disarankan?", a: "Minimal 400–500 pixel agar hasil cetak tidak pecah. Foto yang terang dan tidak blur akan menghasilkan album yang jauh lebih bagus." },
          { q: "Apakah desain layout dikenakan biaya tambahan?", a: "Tidak. Desain layout oleh tim desainer kami sudah termasuk dalam harga album. Kamu tinggal memilih tema, sisanya kami yang kerjakan." },
          { q: "Apakah ada gratis ongkir?", a: "Ongkos kirim menyesuaikan alamat pengiriman. CS kami akan menginformasikan total ongkir sebelum pembayaran. Album dikirim dari Palembang ke seluruh Indonesia." },
          { q: "Bagaimana cara membayar?", a: "Setelah mengisi form pemesanan, CS akan memberikan total belanja beserta 3 digit kode unik. Transfer ke rekening yang tertera, lalu kirim bukti pembayaran via WhatsApp." }
        ],
        footerAbout: "Cetak foto HP jadi album majalah berkelas. Desain eksklusif, bahan premium, pesan mudah dari mana saja.",
        address: "Lorong Manunggal, Palembang, Sumatera Selatan",
        instagram: "@lensaqarya",
        instagramUrl: "https://www.instagram.com/lensaqarya",
        mapsUrl: "https://www.google.com/maps/search/?api=1&query=Aneka+Stiker+Lorong+Manunggal+Palembang",
        bannerImg: "assets/banners/promo.svg",
        catalogNote: "Harga dapat berubah mengikuti promo yang sedang berjalan. Konfirmasi harga akhir selalu dilakukan oleh CS sebelum pembayaran.",
        ctaTitle: "Foto di HP-mu Menunggu Jadi Buku",
        ctaText: "Jangan biarkan kenangan terbaikmu hanya tersimpan di galeri. Cetak hari ini, simpan selamanya."
      },
      orders: [],
      admin: { username: "admin", password: "lensaqarya123" }
    };
  }

  /* ---------- Muat / simpan ---------- */
  function load() {
    // Mode API + server merespons: server adalah sumber kebenaran.
    if (apiInitial) {
      var d0 = defaults();
      if (Array.isArray(apiInitial.products)) d0.products = apiInitial.products;
      if (apiInitial.settings) d0.settings = Object.assign(d0.settings, apiInitial.settings);
      if (apiInitial.content) d0.content = Object.assign(d0.content, apiInitial.content);
      return d0;
    }
    var raw = storage.get(KEY);
    if (!raw) return defaults();
    try {
      var data = JSON.parse(raw);
      if (!data || typeof data !== "object" || !Array.isArray(data.products)) return defaults();
      var d = defaults();
      // Gabung dangkal per bagian agar data lama yang belum punya
      // field baru tetap mendapat nilai bawaan.
      data.settings = Object.assign(d.settings, data.settings || {});
      data.content = Object.assign(d.content, data.content || {});
      data.content.stats = Object.assign(d.content.stats, (data.content && data.content.stats) || {});
      data.admin = Object.assign(d.admin, data.admin || {});
      if (!Array.isArray(data.orders)) data.orders = [];
      data.products.forEach(function (p) {
        p.gallery = Array.isArray(p.gallery) ? p.gallery : [];
        if (typeof p.active !== "boolean") p.active = true;
        if (typeof p.visible !== "boolean") p.visible = true;
        if (typeof p.order !== "number") p.order = 999;
      });
      return data;
    } catch (e) {
      return defaults();
    }
  }

  var cache = null;
  function get() { if (!cache) cache = load(); return cache; }
  function saveLocal() { storage.set(KEY, JSON.stringify(get())); }
  function save() {
    saveLocal();
    // Mode API + sudah login: dorong seluruh state ke server.
    // Kegagalan jaringan tidak memblokir UI; data lokal tetap tersimpan.
    if (isApiMode() && getToken()) {
      syncToServer().then(function (ok) {
        if (!ok && typeof console !== "undefined") console.warn("[LQStore] Sinkronisasi ke server gagal — data tersimpan lokal.");
      });
    }
  }
  function reset() { cache = defaults(); save(); return cache; }
  function replace(data) { cache = data; save(); }

  /* ---------- Produk ---------- */
  function sortedProducts() {
    return get().products.slice().sort(function (a, b) { return (a.order || 999) - (b.order || 999); });
  }
  function visibleProducts() {
    return sortedProducts().filter(function (p) { return p.active && p.visible; });
  }
  function effectivePrice(p) {
    if (p.promoPrice && p.promoPrice > 0 && p.promoPrice < p.price) return p.promoPrice;
    return p.price;
  }
  function findProduct(id) {
    var found = null;
    get().products.forEach(function (p) { if (p.id === id) found = p; });
    return found;
  }
  function nextOrder() {
    var max = 0;
    get().products.forEach(function (p) { if (p.order > max) max = p.order; });
    return max + 1;
  }
  function slugify(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || ("produk-" + Date.now());
  }

  /* ---------- Pesanan ---------- */
  var orderSeq = 0;
  function addOrder(order) {
    // ID harus unik walau beberapa pesanan dicatat dalam
    // milidetik yang sama (Date.now() saja bisa bertabrakan).
    orderSeq += 1;
    var o = Object.assign({
      id: "ORD-" + Date.now().toString(36).toUpperCase() + "-" +
        orderSeq.toString(36).toUpperCase() +
        Math.random().toString(36).slice(2, 6).toUpperCase(),
      date: new Date().toISOString().slice(0, 10),
      status: "Baru", qty: 1, total: 0, notes: "", customer: "", product: "", wa: ""
    }, order || {});
    if (isApiMode() && getToken()) {
      // Mode API: server yang membuat & menyimpan pesanan (endpoint granular),
      // lalu cache disegarkan dari server agar ID-nya konsisten.
      var payload = { date: o.date, customer: o.customer, wa: o.wa, product: o.product,
        qty: o.qty, total: o.total, status: o.status, notes: o.notes };
      apiFetch("/api/admin/orders", { method: "POST", body: payload })
        .then(function (r) { return r.json(); })
        .then(function () { return refresh(); })
        .catch(function () { /* gagal: pesanan tetap di cache lokal di bawah */ });
      get().orders.unshift(o);
      saveLocal();
      return o;
    }
    get().orders.unshift(o);
    save();
    return o;
  }
  function updateOrder(id, patch) {
    var done = false;
    get().orders.forEach(function (o) {
      if (o.id === id) { Object.assign(o, patch); done = true; }
    });
    if (!done) return false;
    if (isApiMode() && getToken()) {
      var body = {};
      if (patch.status !== undefined) body.status = patch.status;
      if (Object.keys(body).length) {
        apiFetch("/api/admin/orders/" + encodeURIComponent(id) + "/status", { method: "PUT", body: body })
          .then(function () { return refresh(); })
          .catch(function () { /* abaikan, cache lokal sudah benar */ });
      } else {
        apiFetch("/api/admin/orders/" + encodeURIComponent(id), { method: "PUT", body: patch })
          .then(function () { return refresh(); })
          .catch(function () { /* abaikan */ });
      }
      saveLocal();
      return true;
    }
    save();
    return true;
  }
  function deleteOrder(id) {
    var before = get().orders.length;
    get().orders = get().orders.filter(function (o) { return o.id !== id; });
    if (get().orders.length === before) return false;
    if (isApiMode() && getToken()) {
      apiFetch("/api/admin/orders/" + encodeURIComponent(id), { method: "DELETE" })
        .then(function () { return refresh(); })
        .catch(function () { /* abaikan */ });
      saveLocal();
      return true;
    }
    save();
    return true;
  }

  /* ---------- Auth ----------
     Mode API: login ke server, token JWT disimpan (bukan password).
     Mengembalikan Promise<boolean> di mode API, boolean di mode lokal.
     Mode lokal: kredensial demo di localStorage (BUKAN keamanan server). */
  function login(username, password) {
    if (isApiMode()) {
      return apiFetch("/api/auth/login", { method: "POST", body: { username: username, password: password } })
        .then(function (r) { if (!r.ok) return false; return r.json(); })
        .then(function (data) {
          if (!data || !data.token) return false;
          setToken(data.token);
          try { storage.set(SESSION_KEY, JSON.stringify({ t: Date.now() })); } catch (e) { /* abaikan */ }
          return refresh().then(function () { return true; });
        })
        .catch(function () { return false; });
    }
    var a = get().admin;
    if (String(username).trim() === a.username && String(password) === a.password) {
      storage.set(SESSION_KEY, JSON.stringify({ t: Date.now() }));
      return true;
    }
    return false;
  }
  function isLoggedIn() {
    if (isApiMode()) return !!getToken();
    return !!storage.get(SESSION_KEY);
  }
  function logout() {
    if (isApiMode()) {
      var t = getToken();
      clearToken();
      storage.remove(SESSION_KEY);
      if (t) apiFetch("/api/auth/logout", { method: "POST" }).catch(function () { /* abaikan */ });
      return;
    }
    storage.remove(SESSION_KEY);
  }

  /* Ganti username/password admin. Mode API memakai endpoint server
     (password lama diverifikasi di server, hash bcrypt baru disimpan).
     Mengembalikan Promise<{ok, error?}> di mode API, {ok, error?} di mode lokal. */
  function changePassword(current, username, newPassword) {
    if (isApiMode()) {
      return apiFetch("/api/admin/change-password", {
        method: "POST",
        body: { current: current, username: username, password: newPassword || "" }
      }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, error: d.error || null }; }); })
        .catch(function () { return { ok: false, error: "Tidak bisa terhubung ke server." }; });
    }
    var a = get().admin;
    if (String(current) !== a.password) return { ok: false, error: "Password saat ini salah." };
    if (!String(username).trim()) return { ok: false, error: "Username tidak boleh kosong." };
    if (newPassword && newPassword.length < 8) return { ok: false, error: "Password baru minimal 8 karakter." };
    a.username = String(username).trim();
    if (newPassword) a.password = newPassword;
    save();
    return { ok: true, error: null };
  }

  /* Verifikasi sesi ke server (dipakai admin.html saat load).
     Mengembalikan Promise<boolean>. */
  function verifySession() {
    if (!isApiMode()) return Promise.resolve(isLoggedIn());
    if (!getToken()) return Promise.resolve(false);
    return apiFetch("/api/auth/me", { method: "GET" })
      .then(function (r) { return r.ok; })
      .catch(function () { return false; });
  }

  /* Upload satu file gambar. Mode API: ke server (multer, maks 2 MB,
     jpg/png/webp/svg) dan mengembalikan URL absolut file.
     Mode lokal: data URL. Mengembalikan Promise<string>. */
  function uploadFile(file) {
    if (!file) return Promise.reject(new Error("Tidak ada file."));
    if (isApiMode() && getToken()) {
      var fd = new FormData();
      fd.append("file", file);
      var token = getToken();
      return fetch(API_URL + "/api/admin/upload", {
        method: "POST",
        headers: token ? { "Authorization": "Bearer " + token } : {},
        body: fd,
        credentials: "include"
      }).then(function (r) {
        if (!r.ok) return r.json().then(function (d) { throw new Error(d.error || "Upload gagal."); });
        return r.json();
      }).then(function (d) { return d.url; });
    }
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error("File tidak bisa dibaca.")); };
      reader.readAsDataURL(file);
    });
  }

  /* Unduh backup database (.db) dari server. Mode lokal: null. */
  function downloadDbBackup() {
    if (!isApiMode() || !getToken()) return Promise.resolve(null);
    var token = getToken();
    return fetch(API_URL + "/api/admin/backup", {
      headers: { "Authorization": "Bearer " + token },
      credentials: "include"
    }).then(function (r) {
      if (!r.ok) throw new Error("Backup gagal (HTTP " + r.status + ").");
      return r.blob();
    });
  }

  /* Backup cloud: picu backup database + upload ke repo GitHub private.
     Mengembalikan Promise<object> status dari server. Mode lokal: null. */
  function cloudBackupNow() {
    if (!isApiMode() || !getToken()) return Promise.resolve(null);
    return apiFetch("/api/admin/backup-now", { method: "POST" });
  }

  /* Status backup cloud terakhir dari server. Mode lokal: null. */
  function cloudBackupStatus() {
    if (!isApiMode() || !getToken()) return Promise.resolve(null);
    return apiFetch("/api/admin/backup-status", { method: "GET" });
  }

  /* ---------- Util ---------- */
  function formatRupiah(n) {
    n = Number(n) || 0;
    return "Rp" + n.toLocaleString("id-ID");
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  var api = {
    KEY: KEY, get: get, save: save, reset: reset, replace: replace,
    defaults: defaults, defaultProducts: defaultProducts,
    sortedProducts: sortedProducts, visibleProducts: visibleProducts,
    effectivePrice: effectivePrice, findProduct: findProduct,
    nextOrder: nextOrder, slugify: slugify,
    addOrder: addOrder, updateOrder: updateOrder, deleteOrder: deleteOrder,
    login: login, isLoggedIn: isLoggedIn, logout: logout,
    changePassword: changePassword, verifySession: verifySession,
    uploadFile: uploadFile, downloadDbBackup: downloadDbBackup,
    cloudBackupNow: cloudBackupNow, cloudBackupStatus: cloudBackupStatus,
    refresh: refresh, isApiMode: isApiMode, apiUrl: API_URL,
    formatRupiah: formatRupiah, esc: esc
  };

  if (typeof window !== "undefined") window.LQStore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
