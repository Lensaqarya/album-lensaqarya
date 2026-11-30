/* ============================================================
   admin.js — Dashboard Admin Album LensaQarya
   ------------------------------------------------------------
   Halaman ini HANYA dashboard (admin.html). Login ada di halaman
   terpisah login.html (js/login.js); halaman ini mengarahkan ke
   sana bila belum login. Data lewat js/store.js: mode server
   (API backend) bila js/config.js berisi ALQ_API_URL, kalau
   tidak mode demo lokal (localStorage). Pesanan WhatsApp TIDAK
   otomatis masuk — admin mencatatnya manual di menu Pesanan.
   ============================================================ */
(function () {
  "use strict";

  var S = window.LQStore;
  if (!S) { document.body.innerHTML = "<p style='padding:40px'>Gagal memuat js/store.js. Periksa koneksi file.</p>"; return; }

  /* ---------- Helper ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) { return S.esc(s); }
  function rupiah(n) { return S.formatRupiah(n); }
  function num(v) { var n = parseInt(String(v).replace(/[^\d-]/g, ""), 10); return isNaN(n) ? 0 : n; }

  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || "application/octet-stream" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function readFileAsDataURL(file, cb) {
    if (!file) return;
    if (file.size > 800 * 1024) {
      if (!window.confirm("File ini " + Math.round(file.size / 1024) + " KB (di atas 800 KB). localStorage browser terbatas (~5 MB) — lanjutkan?")) return;
    }
    var reader = new FileReader();
    reader.onload = function () { cb(reader.result); };
    reader.onerror = function () { toast("Gagal membaca file."); };
    reader.readAsDataURL(file);
  }
  /* Upload file: mode API -> server (maks 2 MB, jpg/png/webp/svg),
     mode lokal -> data URL (batas 800 KB di atas). */
  function uploadFile(file, cb) {
    if (!file) return;
    if (S.isApiMode && S.isApiMode()) {
      if (file.size > 2 * 1024 * 1024) { toast("File maksimal 2 MB."); return; }
      S.uploadFile(file).then(cb, function (err) { toast(err.message || "Upload gagal."); });
      return;
    }
    readFileAsDataURL(file, cb);
  }

  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function fmtDate(iso) {
    if (!iso) return "-";
    var d = new Date(iso + "T00:00:00");
    return isNaN(d) ? iso : d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  }

  var STATUS = ["Baru", "Diproses", "Selesai", "Dibatalkan"];
  function statusBadge(st) {
    var cls = st === "Selesai" ? "badge--green" : st === "Diproses" ? "badge--amber" : st === "Dibatalkan" ? "badge--red" : "badge";
    return '<span class="badge ' + cls + '">' + esc(st) + "</span>";
  }

  /* ---------- Sesi (login ada di login.html) ---------- */
  var adminApp = $("#adminApp");

  function showApp() {
    adminApp.hidden = false;
    var user = S.get().admin.username;
    $("#adminUserLabel").textContent = user;
    // Logo sidebar mengikuti logo dari konten
    var logo = S.get().content.logo;
    $$(".sidebar__brand img").forEach(function (img) { img.src = logo; });
    renderAll();
  }
  function goLogin() { window.location.replace("login.html"); }

  $("#logoutBtn").addEventListener("click", function () {
    S.logout(); goLogin();
  });

  /* ---------- Navigasi sidebar ---------- */
  var sidebar = $("#sidebar"), sidebarToggle = $("#sidebarToggle");
  sidebarToggle.addEventListener("click", function () {
    var open = sidebar.classList.toggle("is-open");
    sidebarToggle.setAttribute("aria-expanded", String(open));
  });
  $$(".sidebar__link").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $$(".sidebar__link").forEach(function (b) { b.classList.remove("is-active"); });
      btn.classList.add("is-active");
      var sec = btn.getAttribute("data-section");
      $$(".panel").forEach(function (p) { p.hidden = p.id !== "section-" + sec; });
      sidebar.classList.remove("is-open");
      window.scrollTo({ top: 0 });
    });
  });

  /* ---------- Dashboard ---------- */
  function orderSummary(orders) {
    var s = { total: orders.length, baru: 0, diproses: 0, selesai: 0, batal: 0, nilai: 0, album: 0 };
    orders.forEach(function (o) {
      if (o.status === "Baru") s.baru++;
      else if (o.status === "Diproses") s.diproses++;
      else if (o.status === "Selesai") s.selesai++;
      else if (o.status === "Dibatalkan") s.batal++;
      if (o.status !== "Dibatalkan") { s.nilai += Number(o.total) || 0; s.album += Number(o.qty) || 0; }
    });
    return s;
  }

  function renderDashboard() {
    var data = S.get();
    var sum = orderSummary(data.orders);
    var activeProducts = data.products.filter(function (p) { return p.active; }).length;
    $("#dashStats").innerHTML =
      statCard(sum.total, "Total Pesanan", "") +
      statCard(sum.baru, "Pesanan Baru", "stat-card--amber") +
      statCard(sum.diproses, "Sedang Diproses", "stat-card--navy") +
      statCard(sum.selesai, "Pesanan Selesai", "stat-card--green") +
      statCard(rupiah(sum.nilai), "Total Nilai Pesanan", "") +
      statCard(activeProducts + " / " + data.products.length, "Produk Aktif", "");
    var recent = data.orders.slice(0, 5);
    $("#dashRecent").innerHTML = recent.length
      ? '<div class="table-wrap"><table class="table"><thead><tr><th>Tanggal</th><th>Pelanggan</th><th>Produk</th><th>Total</th><th>Status</th></tr></thead><tbody>' +
        recent.map(function (o) {
          return "<tr><td>" + fmtDate(o.date) + "</td><td>" + esc(o.customer) + "</td><td>" + esc(o.product) +
            "</td><td>" + rupiah(o.total) + "</td><td>" + statusBadge(o.status) + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : '<p class="empty">Belum ada pesanan yang dicatat. Pesanan dari WhatsApp dicatat manual di menu Pesanan.</p>';
    $("#dashProducts").innerHTML = data.products.slice(0, 6).map(function (p) {
      return '<p style="margin:6px 0">• <strong>' + esc(p.name) + "</strong> — " + rupiah(S.effectivePrice(p)) +
        (p.active ? "" : ' <span class="badge badge--gray">Nonaktif</span>') + "</p>";
    }).join("") + (data.products.length > 6 ? "<p>…dan " + (data.products.length - 6) + " produk lainnya.</p>" : "");
  }
  function statCard(value, label, cls) {
    return '<div class="stat-card ' + (cls || "") + '"><strong>' + value + "</strong><span>" + label + "</span></div>";
  }

  /* ---------- Produk & Harga ---------- */
  var editingId = null;
  var productForm = $("#productForm");

  function productFormHTML(p) {
    p = p || {};
    function v(k, d) { return p[k] != null ? p[k] : (d == null ? "" : d); }
    return '' +
      '<div class="field"><span>Nama Produk *</span><input name="name" required value="' + esc(v("name")) + '" placeholder="cth: Album Large 32"></div>' +
      '<div class="field"><span>Kategori</span><select name="category">' +
        ["album", "paket", "lainnya"].map(function (c) {
          return '<option value="' + c + '"' + (v("category", "album") === c ? " selected" : "") + ">" +
            (c === "album" ? "Album Foto" : c === "paket" ? "Paket Couple & Premium" : "Kalender & Lainnya") + "</option>";
        }).join("") + "</select></div>" +
      '<div class="field"><span>Ukuran</span><input name="size" value="' + esc(v("size")) + '" placeholder="cth: 20 x 30 cm"></div>' +
      '<div class="field"><span>Jumlah Halaman</span><input name="pages" type="number" min="0" value="' + esc(v("pages", "")) + '"></div>' +
      '<div class="field"><span>Jumlah Foto (kira-kira)</span><input name="photos" type="number" min="0" value="' + esc(v("photos", "")) + '"></div>' +
      '<div class="field"><span>Label / Badge</span><input name="badge" value="' + esc(v("badge")) + '" placeholder="cth: Terlaris (boleh kosong)"></div>' +
      '<div class="field"><span>Harga Normal (Rp) *</span><input name="price" type="number" min="0" required value="' + esc(v("price", "")) + '"></div>' +
      '<div class="field"><span>Harga Coret (Rp)</span><input name="oldPrice" type="number" min="0" value="' + esc(v("oldPrice", "")) + '"><small>Harga sebelum diskon yang dicoret di kartu produk.</small></div>' +
      '<div class="field"><span>Harga Promo (Rp)</span><input name="promoPrice" type="number" min="0" value="' + esc(v("promoPrice", "")) + '"><small>Isi bila ada promo. Berlaku hanya bila lebih kecil dari harga normal.</small></div>' +
      '<div class="field"><span>Harga Tambah Halaman (Rp)</span><input name="extraPagePrice" type="number" min="0" value="' + esc(v("extraPagePrice", 0)) + '"></div>' +
      '<div class="field"><span>Biaya Tambahan (Rp)</span><input name="extraCost" type="number" min="0" value="' + esc(v("extraCost", 0)) + '"><small>cth: biaya cover custom / hard box.</small></div>' +
      '<div class="field"><span>URL Foto Sampul</span><input name="img" value="' + esc(v("img", "")) + '" placeholder="assets/products/….svg"><small>Atau unggah lewat menu Katalog Album.</small></div>' +
      '<div class="field field--full"><span>Deskripsi</span><textarea name="desc">' + esc(v("desc")) + "</textarea></div>" +
      '<div class="check-row field--full">' +
        '<label><input type="checkbox" name="active"' + (v("active", true) ? " checked" : "") + '> Produk aktif (bisa dipesan)</label>' +
        '<label><input type="checkbox" name="visible"' + (v("visible", true) ? " checked" : "") + '> Tampil di katalog</label>' +
        '<label><input type="checkbox" name="latest"' + (v("latest") ? " checked" : "") + '> Tampilkan di Produk Terbaru</label>' +
      "</div>" +
      '<div class="btn-row field--full">' +
        '<button type="submit" class="btn btn--primary">' + (editingId ? "Simpan Perubahan" : "Tambah Produk") + "</button>" +
        (editingId ? '<button type="button" class="btn btn--ghost" id="cancelEditBtn">Batal</button>' : "") +
      "</div>";
  }

  function renderProductForm() {
    var p = editingId ? S.findProduct(editingId) : null;
    $("#productFormTitle").textContent = editingId ? "Ubah Produk — " + (p ? p.name : "") : "Tambah Produk Baru";
    productForm.innerHTML = productFormHTML(p);
    var cancel = $("#cancelEditBtn");
    if (cancel) cancel.addEventListener("click", function () { editingId = null; renderProductForm(); });
  }

  productForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = new FormData(productForm);
    var name = String(f.get("name") || "").trim();
    var price = num(f.get("price"));
    if (!name) { toast("Nama produk wajib diisi."); return; }
    if (price <= 0) { toast("Harga harus lebih dari Rp0."); return; }
    var data = S.get();
    var patch = {
      name: name, category: String(f.get("category") || "album"),
      size: String(f.get("size") || "").trim(), pages: num(f.get("pages")),
      photos: num(f.get("photos")), badge: String(f.get("badge") || "").trim(),
      price: price, oldPrice: num(f.get("oldPrice")) || null,
      promoPrice: num(f.get("promoPrice")) || null,
      extraPagePrice: num(f.get("extraPagePrice")), extraCost: num(f.get("extraCost")),
      img: String(f.get("img") || "").trim() || "assets/products/mini-32.svg",
      desc: String(f.get("desc") || "").trim(),
      active: !!f.get("active"), visible: !!f.get("visible"), latest: !!f.get("latest")
    };
    if (editingId) {
      var target = S.findProduct(editingId);
      if (target) { Object.assign(target, patch); toast("Produk “" + name + "” diperbarui."); }
      editingId = null;
    } else {
      patch.id = S.slugify(name);
      if (S.findProduct(patch.id)) patch.id = patch.id + "-" + Date.now().toString(36);
      patch.gallery = [];
      patch.order = S.nextOrder();
      patch.specs = [patch.size, patch.pages ? patch.pages + " halaman" : "", patch.photos ? patch.photos + " foto" : ""].filter(Boolean);
      data.products.push(patch);
      toast("Produk “" + name + "” ditambahkan.");
    }
    // Perbarui specs dari ukuran/halaman/foto agar kartu konsisten
    var saved = S.findProduct(editingId || patch.id) || data.products[data.products.length - 1];
    if (saved) {
      saved.specs = [saved.size, saved.pages ? saved.pages + " halaman" : "", saved.photos ? saved.photos + " foto" : ""].filter(Boolean);
    }
    S.save();
    renderProductForm(); renderProducts(); renderDashboard();
  });

  function renderProducts() {
    var tbody = $("#productTable tbody");
    tbody.innerHTML = S.sortedProducts().map(function (p) {
      return "<tr><td><strong>" + esc(p.name) + "</strong><br><small>" + esc(p.size || "") + " • " + (p.pages || "-") + " hlm</small></td>" +
        "<td>" + esc(p.category) + "</td>" +
        "<td>" + rupiah(p.price) + "</td>" +
        "<td>" + (p.promoPrice ? rupiah(p.promoPrice) : "—") + "</td>" +
        "<td>" + (p.active ? '<span class="badge badge--green">Aktif</span>' : '<span class="badge badge--gray">Nonaktif</span>') +
        (p.visible ? "" : ' <span class="badge badge--gray">Disembunyikan</span>') + "</td>" +
        "<td>#" + (p.order || "-") + "</td>" +
        '<td><div class="btn-row" style="margin:0">' +
        '<button type="button" class="btn btn--sm btn--outline" data-paction="edit" data-id="' + esc(p.id) + '">Ubah</button>' +
        '<button type="button" class="btn btn--sm btn--ghost" data-paction="up" data-id="' + esc(p.id) + '">↑</button>' +
        '<button type="button" class="btn btn--sm btn--ghost" data-paction="down" data-id="' + esc(p.id) + '">↓</button>' +
        '<button type="button" class="btn btn--sm ' + (p.active ? "btn--ghost" : "btn--primary") + '" data-paction="toggle" data-id="' + esc(p.id) + '">' + (p.active ? "Nonaktifkan" : "Aktifkan") + "</button>" +
        '<button type="button" class="btn btn--sm btn--danger" data-paction="del" data-id="' + esc(p.id) + '">Hapus</button>' +
        "</div></td></tr>";
    }).join("");
  }

  $("#productTable").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-paction]");
    if (!btn) return;
    var id = btn.getAttribute("data-id"), action = btn.getAttribute("data-paction");
    var p = S.findProduct(id);
    if (!p) return;
    var data = S.get();
    if (action === "edit") {
      editingId = id; renderProductForm();
      $("#productForm").scrollIntoView({ behavior: "smooth" });
    } else if (action === "toggle") {
      p.active = !p.active; S.save(); renderProducts(); renderDashboard();
      toast(p.name + (p.active ? " diaktifkan." : " dinonaktifkan."));
    } else if (action === "del") {
      if (!window.confirm("Hapus produk “" + p.name + "”? Tindakan ini tidak bisa dibatalkan.")) return;
      data.products = data.products.filter(function (x) { return x.id !== id; });
      S.save(); renderProducts(); renderDashboard(); renderCatalog();
      toast("Produk “" + p.name + "” dihapus.");
    } else if (action === "up" || action === "down") {
      var list = S.sortedProducts();
      var i = list.findIndex(function (x) { return x.id === id; });
      var j = action === "up" ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= list.length) return;
      var tmp = list[i].order; list[i].order = list[j].order; list[j].order = tmp;
      S.save(); renderProducts(); renderCatalog();
    }
  });

  /* ---------- Katalog Album ---------- */
  function renderCatalog() {
    var wrap = $("#catalogList");
    wrap.innerHTML = S.sortedProducts().map(function (p) {
      var gallery = (p.gallery || []).map(function (g, gi) {
        return '<figure><img src="' + esc(g) + '" alt="Galeri ' + esc(p.name) + " " + (gi + 1) + '">' +
          '<button type="button" data-gdel="' + esc(p.id) + '" data-gi="' + gi + '" aria-label="Hapus foto galeri">×</button></figure>';
      }).join("");
      return '<article class="catalog-item" data-pid="' + esc(p.id) + '">' +
        '<div class="catalog-item__cover">' +
          '<img src="' + esc(p.img) + '" alt="Sampul ' + esc(p.name) + '">' +
          '<label class="btn btn--sm btn--outline" for="cover-' + esc(p.id) + '">Ganti Sampul</label>' +
          '<input type="file" id="cover-' + esc(p.id) + '" accept="image/*" data-cover="' + esc(p.id) + '" hidden>' +
        "</div>" +
        '<div>' +
          '<div class="catalog-item__head"><h3>' + esc(p.name) + "</h3>" +
          '<span>' + (p.active ? '<span class="badge badge--green">Aktif</span>' : '<span class="badge badge--gray">Nonaktif</span>') +
          (p.visible ? "" : ' <span class="badge badge--gray">Disembunyikan</span>') + "</span></div>" +
          '<div class="field"><span>Deskripsi</span><textarea data-cdesc="' + esc(p.id) + '">' + esc(p.desc) + "</textarea></div>" +
          '<div class="form-grid">' +
            '<div class="field"><span>Kategori</span><select data-ccat="' + esc(p.id) + '">' +
              ["album", "paket", "lainnya"].map(function (c) {
                return '<option value="' + c + '"' + (p.category === c ? " selected" : "") + ">" +
                  (c === "album" ? "Album Foto" : c === "paket" ? "Paket Couple & Premium" : "Kalender & Lainnya") + "</option>";
              }).join("") + "</select></div>" +
            '<div class="field"><span>Urutan tampil</span><input type="number" min="1" value="' + (p.order || 1) + '" data-corder="' + esc(p.id) + '"></div>' +
          "</div>" +
          '<div class="check-row"><label><input type="checkbox" data-cvisible="' + esc(p.id) + '"' + (p.visible ? " checked" : "") + '> Tampil di katalog</label>' +
          '<label><input type="checkbox" data-clatest="' + esc(p.id) + '"' + (p.latest ? " checked" : "") + '> Produk Terbaru</label></div>' +
          '<div><strong>Galeri Foto</strong><div class="gallery">' + gallery +
            '<label class="btn btn--sm btn--ghost" for="gal-' + esc(p.id) + '">+ Tambah Foto</label>' +
            '<input type="file" id="gal-' + esc(p.id) + '" accept="image/*" multiple data-gallery="' + esc(p.id) + '" hidden>' +
          "</div></div>" +
          '<div class="mini-actions"><button type="button" class="btn btn--sm btn--primary" data-csave="' + esc(p.id) + '">Simpan Perubahan</button></div>' +
        "</div></article>";
    }).join("");
  }

  $("#catalogList").addEventListener("change", function (e) {
    var t = e.target;
    if (t.matches("[data-cover]")) {
      var pid = t.getAttribute("data-cover");
      uploadFile(t.files[0], function (url) {
        var p = S.findProduct(pid);
        if (p) { p.img = url; S.save(); renderCatalog(); renderProducts(); toast("Foto sampul “" + p.name + "” diganti."); }
      });
    }
    if (t.matches("[data-gallery]")) {
      var gpid = t.getAttribute("data-gallery");
      var files = Array.prototype.slice.call(t.files);
      var p2 = S.findProduct(gpid);
      if (!p2 || !files.length) return;
      var pending = files.length;
      files.forEach(function (f) {
        uploadFile(f, function (url) {
          p2.gallery.push(url);
          if (--pending === 0) { S.save(); renderCatalog(); toast(files.length + " foto ditambahkan ke galeri “" + p2.name + "”."); }
        });
      });
    }
  });

  $("#catalogList").addEventListener("click", function (e) {
    var del = e.target.closest("[data-gdel]");
    if (del) {
      var p = S.findProduct(del.getAttribute("data-gdel"));
      if (p) { p.gallery.splice(Number(del.getAttribute("data-gi")), 1); S.save(); renderCatalog(); toast("Foto galeri dihapus."); }
      return;
    }
    var saveBtn = e.target.closest("[data-csave]");
    if (!saveBtn) return;
    var id = saveBtn.getAttribute("data-csave");
    var prod = S.findProduct(id);
    if (!prod) return;
    var item = saveBtn.closest(".catalog-item");
    prod.desc = $("[data-cdesc]", item).value.trim();
    prod.category = $("[data-ccat]", item).value;
    prod.order = num($("[data-corder]", item).value) || prod.order;
    prod.visible = $("[data-cvisible]", item).checked;
    prod.latest = $("[data-clatest]", item).checked;
    prod.specs = [prod.size, prod.pages ? prod.pages + " halaman" : "", prod.photos ? prod.photos + " foto" : ""].filter(Boolean);
    S.save(); renderCatalog(); renderProducts(); renderDashboard();
    toast("Katalog “" + prod.name + "” disimpan.");
  });

  /* ---------- Pesanan ---------- */
  var orderForm = $("#orderForm");

  function renderOrderForm() {
    var products = S.sortedProducts().filter(function (p) { return p.active; });
    orderForm.innerHTML =
      '<div class="field"><span>Tanggal</span><input name="date" type="date" value="' + todayISO() + '" required></div>' +
      '<div class="field"><span>Nama Pelanggan *</span><input name="customer" required placeholder="cth: Rani Puspita"></div>' +
      '<div class="field"><span>Produk</span><select name="product">' +
        products.map(function (p) { return '<option value="' + esc(p.name) + '" data-price="' + S.effectivePrice(p) + '">' + esc(p.name) + " — " + rupiah(S.effectivePrice(p)) + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="field"><span>Jumlah Album</span><input name="qty" type="number" min="1" value="1"></div>' +
      '<div class="field"><span>Total (Rp) *</span><input name="total" type="number" min="0" required placeholder="Terisi otomatis dari harga produk"><small>Klik “Hitung dari harga” bila kosong.</small></div>' +
      '<div class="field"><span>Status</span><select name="status">' + STATUS.map(function (s) { return "<option>" + s + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><span>No. WhatsApp Pelanggan</span><input name="wa" placeholder="08xxxxxxxxxx"></div>' +
      '<div class="field field--full"><span>Catatan</span><textarea name="notes" placeholder="cth: tema Wedding, cover maroon, DP sudah masuk"></textarea></div>' +
      '<div class="btn-row field--full"><button type="button" class="btn btn--ghost" id="calcTotalBtn">Hitung dari Harga</button>' +
      '<button type="submit" class="btn btn--primary">Simpan Pesanan</button></div>';
    var sel = $("[name=product]", orderForm), qty = $("[name=qty]", orderForm), total = $("[name=total]", orderForm);
    function calc() {
      var opt = sel.options[sel.selectedIndex];
      var price = opt ? Number(opt.getAttribute("data-price")) || 0 : 0;
      total.value = price * (num(qty.value) || 1);
    }
    sel.addEventListener("change", calc);
    qty.addEventListener("input", calc);
    $("#calcTotalBtn").addEventListener("click", calc);
    calc();
  }

  orderForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = new FormData(orderForm);
    var customer = String(f.get("customer") || "").trim();
    var total = num(f.get("total"));
    if (!customer) { toast("Nama pelanggan wajib diisi."); return; }
    if (total <= 0) { toast("Total pesanan harus lebih dari Rp0."); return; }
    S.addOrder({
      date: String(f.get("date") || todayISO()), customer: customer,
      product: String(f.get("product") || ""), qty: Math.max(1, num(f.get("qty")) || 1),
      total: total, status: String(f.get("status") || "Baru"),
      wa: String(f.get("wa") || "").trim(), notes: String(f.get("notes") || "").trim()
    });
    toast("Pesanan “" + customer + "” dicatat.");
    renderOrderForm(); renderOrders(); renderDashboard(); renderReports();
  });

  function renderOrders() {
    var data = S.get();
    var sum = orderSummary(data.orders);
    $("#orderStats").innerHTML =
      statCard(sum.total, "Total Pesanan", "") +
      statCard(sum.baru, "Baru", "stat-card--amber") +
      statCard(sum.diproses, "Diproses", "stat-card--navy") +
      statCard(sum.selesai, "Selesai", "stat-card--green") +
      statCard(rupiah(sum.nilai), "Total Nilai", "");
    var tbody = $("#orderTable tbody");
    $("#orderEmpty").hidden = data.orders.length !== 0;
    tbody.innerHTML = data.orders.map(function (o) {
      return "<tr><td>" + fmtDate(o.date) + "<br><small>" + esc(o.id) + "</small></td>" +
        "<td><strong>" + esc(o.customer) + "</strong>" + (o.wa ? "<br><small>" + esc(o.wa) + "</small>" : "") +
        (o.notes ? "<br><small>“" + esc(o.notes) + "”</small>" : "") + "</td>" +
        "<td>" + esc(o.product) + "</td><td>" + (o.qty || 1) + "</td>" +
        "<td>" + rupiah(o.total) + "</td>" +
        '<td><select data-ostatus="' + esc(o.id) + '">' + STATUS.map(function (s) {
          return '<option' + (o.status === s ? " selected" : "") + ">" + s + "</option>";
        }).join("") + "</select></td>" +
        '<td><button type="button" class="btn btn--sm btn--danger" data-odel="' + esc(o.id) + '">Hapus</button></td></tr>';
    }).join("");
  }

  $("#orderTable").addEventListener("change", function (e) {
    var sel = e.target.closest("[data-ostatus]");
    if (!sel) return;
    S.updateOrder(sel.getAttribute("data-ostatus"), { status: sel.value });
    renderOrders(); renderDashboard(); renderReports();
    toast("Status pesanan diubah menjadi “" + sel.value + "”.");
  });
  $("#orderTable").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-odel]");
    if (!btn) return;
    if (!window.confirm("Hapus pesanan ini dari riwayat?")) return;
    S.deleteOrder(btn.getAttribute("data-odel"));
    renderOrders(); renderDashboard(); renderReports();
    toast("Pesanan dihapus.");
  });

  /* ---------- Laporan ---------- */
  function filteredOrders() {
    var period = $("#reportPeriod").value;
    var month = $("#reportMonth").value;
    var orders = S.get().orders;
    var now = new Date();
    if (period === "today") {
      var t = todayISO();
      return orders.filter(function (o) { return o.date === t; });
    }
    if (period === "month") {
      var ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
      return orders.filter(function (o) { return (o.date || "").slice(0, 7) === ym; });
    }
    if (period === "custom" && month) {
      return orders.filter(function (o) { return (o.date || "").slice(0, 7) === month; });
    }
    return orders;
  }

  function renderReports() {
    var orders = filteredOrders();
    var sum = orderSummary(orders);
    var avg = sum.total ? Math.round(sum.nilai / Math.max(1, sum.total - sum.batal)) : 0;
    $("#reportStats").innerHTML =
      statCard(rupiah(sum.nilai), "Total Omzet (tanpa batal)", "stat-card--green") +
      statCard(sum.album, "Album Terjual", "") +
      statCard(sum.total, "Jumlah Pesanan", "") +
      statCard(sum.selesai, "Pesanan Selesai", "stat-card--navy") +
      statCard(rupiah(avg), "Rata-rata per Pesanan", "");
    // Produk paling banyak dipesan
    var byProduct = {};
    orders.forEach(function (o) {
      if (o.status === "Dibatalkan") return;
      byProduct[o.product] = byProduct[o.product] || { qty: 0, total: 0, count: 0 };
      byProduct[o.product].qty += Number(o.qty) || 0;
      byProduct[o.product].total += Number(o.total) || 0;
      byProduct[o.product].count++;
    });
    var top = Object.keys(byProduct).map(function (k) {
      return { name: k, qty: byProduct[k].qty, total: byProduct[k].total, count: byProduct[k].count };
    }).sort(function (a, b) { return b.qty - a.qty; }).slice(0, 5);
    $("#reportTop").innerHTML = top.length
      ? '<div class="table-wrap"><table class="table"><thead><tr><th>Produk</th><th>Album</th><th>Pesanan</th><th>Omzet</th></tr></thead><tbody>' +
        top.map(function (t, i) {
          return "<tr><td><strong>" + (i + 1) + ". " + esc(t.name) + "</strong></td><td>" + t.qty + "</td><td>" + t.count + "</td><td>" + rupiah(t.total) + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : '<p class="empty">Belum ada pesanan pada periode ini.</p>';
    // Rincian per hari
    var byDay = {};
    orders.forEach(function (o) {
      if (o.status === "Dibatalkan") return;
      byDay[o.date] = byDay[o.date] || { qty: 0, total: 0, count: 0 };
      byDay[o.date].qty += Number(o.qty) || 0;
      byDay[o.date].total += Number(o.total) || 0;
      byDay[o.date].count++;
    });
    var days = Object.keys(byDay).sort().reverse().slice(0, 10);
    $("#reportDaily").innerHTML = days.length
      ? '<div class="table-wrap"><table class="table"><thead><tr><th>Tanggal</th><th>Pesanan</th><th>Album</th><th>Omzet</th></tr></thead><tbody>' +
        days.map(function (d) {
          return "<tr><td>" + fmtDate(d) + "</td><td>" + byDay[d].count + "</td><td>" + byDay[d].qty + "</td><td>" + rupiah(byDay[d].total) + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : '<p class="empty">Belum ada penjualan pada periode ini.</p>';
  }

  $("#reportPeriod").addEventListener("change", function () {
    $("#reportMonthWrap").hidden = $("#reportPeriod").value !== "custom";
    renderReports();
  });
  $("#reportMonth").addEventListener("change", renderReports);

  function exportCSV() {
    var orders = filteredOrders();
    var head = ["Tanggal", "ID", "Pelanggan", "Produk", "Jumlah", "Total (Rp)", "Status", "WA", "Catatan"];
    function q(v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }
    var lines = [head.map(q).join(";")];
    orders.forEach(function (o) {
      lines.push([o.date, o.id, o.customer, o.product, o.qty, o.total, o.status, o.wa || "", o.notes || ""].map(q).join(";"));
    });
    var sum = orderSummary(orders);
    lines.push("");
    lines.push(q("Total pesanan") + ";" + q(sum.total));
    lines.push(q("Album terjual") + ";" + q(sum.album));
    lines.push(q("Total omzet (tanpa batal)") + ";" + q(sum.nilai));
    download("laporan-lensaqarya-" + todayISO() + ".csv", "﻿" + lines.join("\n"), "text/csv;charset=utf-8");
    toast("Laporan CSV diunduh (" + orders.length + " pesanan).");
  }
  $("#exportCsvBtn").addEventListener("click", exportCSV);
  $("#exportJsonBtn").addEventListener("click", function () {
    download("laporan-lensaqarya-" + todayISO() + ".json",
      JSON.stringify(filteredOrders(), null, 2), "application/json");
    toast("Laporan JSON diunduh.");
  });

  /* ---------- Pengaturan WhatsApp & Pemesanan ---------- */
  var waForm = $("#waForm");
  function renderWA() {
    var s = S.get().settings;
    waForm.innerHTML =
      '<div class="field"><span>Nomor WhatsApp (format internasional, tanpa +)</span><input name="waNumber" value="' + esc(s.waNumber) + '" placeholder="6285768788384"><small>Nomor ini dipakai semua tombol WhatsApp dan form pemesanan.</small></div>' +
      '<div class="field"><span>Nomor Tampil (format lokal)</span><input name="waDisplay" value="' + esc(s.waDisplay) + '" placeholder="0857-6878-8384"></div>' +
      '<div class="field field--full"><span>Format Pesan Pemesanan Otomatis</span><textarea name="waTemplate" rows="6">' + esc(s.waTemplate) + "</textarea><small>Placeholder yang bisa dipakai: {brand} {nama} {hp} {produk} {tema} {cover} {jumlah} {alamat} {email} {total}.</small></div>" +
      '<div class="field"><span>Bank</span><input name="bankName" value="' + esc(s.bankName) + '" placeholder="cth: BCA"></div>' +
      '<div class="field"><span>Nomor Rekening</span><input name="bankAccount" value="' + esc(s.bankAccount) + '" placeholder="cth: 1234567890"></div>' +
      '<div class="field"><span>Atas Nama Rekening</span><input name="bankHolder" value="' + esc(s.bankHolder) + '"></div>' +
      '<div class="field"><span>DP (%)</span><input name="dpPercent" type="number" min="0" max="100" value="' + esc(s.dpPercent) + '"></div>' +
      '<div class="field field--full"><span>Ketentuan DP</span><textarea name="dpNote">' + esc(s.dpNote) + "</textarea></div>" +
      '<div class="field"><span>Estimasi Pengerjaan</span><input name="estimation" value="' + esc(s.estimation) + '"></div>' +
      '<div class="field"><span>Biaya Pengiriman (Rp, 0 = diinformasikan CS)</span><input name="shippingCost" type="number" min="0" value="' + esc(s.shippingCost) + '"></div>' +
      '<div class="field field--full"><span>Catatan Pengiriman</span><textarea name="shippingNote">' + esc(s.shippingNote) + "</textarea></div>" +
      '<div class="field field--full"><span>Syarat &amp; Ketentuan Pemesanan</span><textarea name="terms" rows="6">' + esc(s.terms) + "</textarea></div>" +
      '<div class="btn-row field--full"><button type="submit" class="btn btn--primary">Simpan Pengaturan</button></div>';
  }
  waForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = new FormData(waForm);
    var s = S.get().settings;
    var num = String(f.get("waNumber") || "").replace(/[^\d]/g, "");
    if (!/^62\d{8,14}$/.test(num)) { toast("Nomor WhatsApp tidak valid — pakai format 62xxxxxxxxxxx."); return; }
    s.waNumber = num;
    s.waDisplay = String(f.get("waDisplay") || "").trim();
    s.waTemplate = String(f.get("waTemplate") || "");
    s.bankName = String(f.get("bankName") || "").trim();
    s.bankAccount = String(f.get("bankAccount") || "").trim();
    s.bankHolder = String(f.get("bankHolder") || "").trim();
    s.dpPercent = Math.max(0, Math.min(100, num(f.get("dpPercent"))));
    s.dpNote = String(f.get("dpNote") || "").trim();
    s.estimation = String(f.get("estimation") || "").trim();
    s.shippingCost = num(f.get("shippingCost"));
    s.shippingNote = String(f.get("shippingNote") || "").trim();
    s.terms = String(f.get("terms") || "");
    S.save();
    toast("Pengaturan WhatsApp & pemesanan disimpan — form website sudah memakai data baru.");
  });

  /* ---------- Konten Website ---------- */
  var contentForm = $("#contentForm");

  function listEditorHTML(kind, items, fields) {
    return items.map(function (it, i) {
      return '<div class="card" style="box-shadow:none;border:1px solid var(--color-border)" data-list="' + kind + '" data-idx="' + i + '">' +
        fields.map(function (fd) {
          var val = it[fd.key] == null ? "" : it[fd.key];
          if (fd.type === "textarea") {
            return '<div class="field"><span>' + fd.label + '</span><textarea data-f="' + fd.key + '">' + esc(val) + "</textarea></div>";
          }
          return '<div class="field"><span>' + fd.label + '</span><input type="' + (fd.type || "text") + '" data-f="' + fd.key + '" value="' + esc(val) + '"></div>';
        }).join("") +
        '<button type="button" class="btn btn--sm btn--danger" data-listdel="' + kind + '" data-idx="' + i + '">Hapus</button></div>';
    }).join("");
  }

  function renderContent() {
    var c = S.get().content;
    contentForm.innerHTML =
      '<div class="field"><span>Nama Brand</span><input name="brand" value="' + esc(c.brand) + '"></div>' +
      '<div class="field"><span>Tagline / Slogan</span><input name="tagline" value="' + esc(c.tagline) + '"></div>' +
      '<div class="field field--full"><span>Teks Top Bar Promo</span><input name="promoText" value="' + esc(c.promoText) + '"></div>' +
      '<div class="field"><span>Logo Header (unggah baru)</span><input type="file" id="logoUpload" accept="image/*"><small>Logo saat ini: ' + esc(c.logo) + '</small></div>' +
      '<div class="field"><span>Banner Promo (unggah baru)</span><input type="file" id="bannerUpload" accept="image/*"><small>Banner saat ini: ' + esc(c.bannerImg) + '</small></div>' +
      '<div class="field field--full"><span>Judul Tentang Kami</span><input name="aboutTitle" value="' + esc(c.aboutTitle) + '"></div>' +
      '<div class="field field--full"><span>Paragraf Tentang (1)</span><textarea name="aboutText1">' + esc(c.aboutText1) + "</textarea></div>" +
      '<div class="field field--full"><span>Paragraf Tentang (2)</span><textarea name="aboutText2">' + esc(c.aboutText2) + "</textarea></div>" +
      '<div class="form-grid field--full" style="grid-template-columns:repeat(4,1fr)">' +
        '<div class="field"><span>Album Tercetak</span><input name="statAlbums" type="number" min="0" value="' + esc(c.stats.albums) + '"></div>' +
        '<div class="field"><span>Pelanggan Puas</span><input name="statCustomers" type="number" min="0" value="' + esc(c.stats.customers) + '"></div>' +
        '<div class="field"><span>Pilihan Produk</span><input name="statProducts" type="number" min="0" value="' + esc(c.stats.products) + '"></div>' +
        '<div class="field"><span>Ulasan Positif (%)</span><input name="statRating" type="number" min="0" max="100" value="' + esc(c.stats.rating) + '"></div>' +
      "</div>" +
      '<div class="field field--full"><span>Tema Album (satu per baris)</span><textarea name="themes" rows="4">' + esc((c.themes || []).join("\n")) + "</textarea></div>" +
      '<div class="field field--full"><span>Judul CTA Penutup</span><input name="ctaTitle" value="' + esc(c.ctaTitle) + '"></div>' +
      '<div class="field field--full"><span>Teks CTA Penutup</span><textarea name="ctaText">' + esc(c.ctaText) + "</textarea></div>" +
      '<div class="field field--full"><span>Catatan di bawah katalog</span><textarea name="catalogNote">' + esc(c.catalogNote) + "</textarea></div>" +
      '<div class="field field--full"><span>Teks Tentang di Footer</span><textarea name="footerAbout">' + esc(c.footerAbout) + "</textarea></div>" +
      '<div class="field"><span>Alamat Usaha</span><input name="address" value="' + esc(c.address) + '"></div>' +
      '<div class="field"><span>Instagram (nama tampil)</span><input name="instagram" value="' + esc(c.instagram) + '"></div>' +
      '<div class="field field--full"><span>URL Instagram</span><input name="instagramUrl" value="' + esc(c.instagramUrl) + '"></div>' +
      '<div class="field field--full"><span>URL Google Maps</span><input name="mapsUrl" value="' + esc(c.mapsUrl) + '"></div>' +
      '<h2 class="field--full" style="margin-top:8px">Slide Hero (3 slide)</h2>' +
      (c.heroSlides || []).map(function (h, i) {
        return '<div class="card" style="box-shadow:none;border:1px solid var(--color-border)" data-hero="' + i + '">' +
          '<div class="field"><span>Slide ' + (i + 1) + ' — Badge</span><input data-f="badge" value="' + esc(h.badge) + '"></div>' +
          '<div class="field"><span>Slide ' + (i + 1) + ' — Judul</span><input data-f="title" value="' + esc(h.title) + '"></div>' +
          '<div class="field field--full"><span>Slide ' + (i + 1) + ' — Teks</span><textarea data-f="text">' + esc(h.text) + "</textarea></div>" +
          '<div class="field field--full"><span>Slide ' + (i + 1) + ' — Poin (pisahkan dengan ; )</span><input data-f="points" value="' + esc((h.points || []).join("; ")) + '"></div>' +
        "</div>";
      }).join("") +
      '<h2 class="field--full" style="margin-top:8px">Keunggulan (6 kartu)</h2>' +
      '<div id="featuresEditor" class="field--full">' +
      listEditorHTML("features", c.features, [
        { key: "icon", label: "Ikon (emoji)" }, { key: "title", label: "Judul" }, { key: "text", label: "Teks", type: "textarea" }
      ]) + "</div>" +
      '<div class="btn-row field--full"><button type="button" class="btn btn--ghost" data-listadd="features">+ Tambah Keunggulan</button></div>' +
      '<h2 class="field--full" style="margin-top:8px">Testimoni Pelanggan</h2>' +
      '<div id="testiEditor" class="field--full">' +
      listEditorHTML("testimonials", c.testimonials, [
        { key: "name", label: "Nama" }, { key: "product", label: "Produk" },
        { key: "stars", label: "Bintang (1–5)", type: "number" }, { key: "text", label: "Isi testimoni", type: "textarea" }
      ]) + "</div>" +
      '<div class="btn-row field--full"><button type="button" class="btn btn--ghost" data-listadd="testimonials">+ Tambah Testimoni</button></div>' +
      '<h2 class="field--full" style="margin-top:8px">FAQ</h2>' +
      '<div id="faqEditor" class="field--full">' +
      listEditorHTML("faqs", c.faqs, [
        { key: "q", label: "Pertanyaan" }, { key: "a", label: "Jawaban", type: "textarea" }
      ]) + "</div>" +
      '<div class="btn-row field--full"><button type="button" class="btn btn--ghost" data-listadd="faqs">+ Tambah FAQ</button></div>' +
      '<div class="btn-row field--full" style="margin-top:16px"><button type="submit" class="btn btn--primary">Simpan Semua Konten</button></div>';

    var logoUp = $("#logoUpload");
    if (logoUp) logoUp.addEventListener("change", function () {
      uploadFile(logoUp.files[0], function (url) {
        var cc = S.get().content; cc.logo = url; cc.logoFull = url; S.save();
        $$(".sidebar__brand img").forEach(function (img) { img.src = url; });
        toast("Logo diperbarui. Klik “Simpan Semua Konten” bila ada perubahan lain.");
      });
    });
    var bannerUp = $("#bannerUpload");
    if (bannerUp) bannerUp.addEventListener("change", function () {
      uploadFile(bannerUp.files[0], function (url) {
        S.get().content.bannerImg = url; S.save();
        toast("Banner promo diperbarui.");
      });
    });
  }

  contentForm.addEventListener("click", function (e) {
    var del = e.target.closest("[data-listdel]");
    if (del) {
      var kind = del.getAttribute("data-listdel");
      var idx = Number(del.getAttribute("data-idx"));
      var list = S.get().content[kind];
      if (list && list.length > 1) { list.splice(idx, 1); S.save(); renderContent(); toast("Item dihapus."); }
      else toast("Minimal harus ada 1 item.");
      return;
    }
    var add = e.target.closest("[data-listadd]");
    if (add) {
      var k = add.getAttribute("data-listadd");
      var blank = k === "features" ? { icon: "✨", title: "", text: "" }
        : k === "testimonials" ? { name: "", product: "", stars: 5, text: "", img: "assets/images/avatar-1.svg" }
        : { q: "", a: "" };
      S.get().content[k].push(blank);
      S.save(); renderContent();
    }
  });

  contentForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = new FormData(contentForm);
    var c = S.get().content;
    c.brand = String(f.get("brand") || "").trim() || c.brand;
    c.tagline = String(f.get("tagline") || "").trim();
    c.promoText = String(f.get("promoText") || "").trim();
    c.aboutTitle = String(f.get("aboutTitle") || "").trim();
    c.aboutText1 = String(f.get("aboutText1") || "").trim();
    c.aboutText2 = String(f.get("aboutText2") || "").trim();
    c.stats.albums = num(f.get("statAlbums"));
    c.stats.customers = num(f.get("statCustomers"));
    c.stats.products = num(f.get("statProducts"));
    c.stats.rating = Math.max(0, Math.min(100, num(f.get("statRating"))));
    c.themes = String(f.get("themes") || "").split("\n").map(function (t) { return t.trim(); }).filter(Boolean);
    c.ctaTitle = String(f.get("ctaTitle") || "").trim();
    c.ctaText = String(f.get("ctaText") || "").trim();
    c.catalogNote = String(f.get("catalogNote") || "").trim();
    c.footerAbout = String(f.get("footerAbout") || "").trim();
    c.address = String(f.get("address") || "").trim();
    c.instagram = String(f.get("instagram") || "").trim();
    c.instagramUrl = String(f.get("instagramUrl") || "").trim();
    c.mapsUrl = String(f.get("mapsUrl") || "").trim();
    // Hero slides
    $$("[data-hero]", contentForm).forEach(function (box, i) {
      var h = c.heroSlides[i];
      if (!h) return;
      h.badge = $("[data-f=badge]", box).value.trim();
      h.title = $("[data-f=title]", box).value.trim();
      h.text = $("[data-f=text]", box).value.trim();
      h.points = $("[data-f=points]", box).value.split(";").map(function (x) { return x.trim(); }).filter(Boolean);
    });
    // List editor (features / testimonials / faqs)
    ["features", "testimonials", "faqs"].forEach(function (kind) {
      var boxes = $$('[data-list="' + kind + '"]', contentForm);
      c[kind] = boxes.map(function (box, i) {
        var old = S.get().content[kind][i] || {};
        var item = Object.assign({}, old);
        $$("[data-f]", box).forEach(function (input) {
          var k = input.getAttribute("data-f");
          item[k] = k === "stars" ? Math.max(1, Math.min(5, num(input.value) || 5)) : input.value.trim();
        });
        return item;
      });
    });
    S.save();
    toast("Konten website disimpan — buka website untuk melihat perubahannya.");
  });

  /* ---------- Pengaturan Admin ---------- */
  var adminForm = $("#adminForm");
  function renderSettings() {
    adminForm.innerHTML =
      '<div class="field field--full"><span>Password Saat Ini *</span><input name="current" type="password" required autocomplete="current-password"></div>' +
      '<div class="field"><span>Username Baru</span><input name="username" value="' + esc(S.get().admin.username) + '" required></div>' +
      '<div class="field"><span>Password Baru (kosongkan bila tidak diubah)</span><input name="password" type="password" autocomplete="new-password" placeholder="Minimal 8 karakter"></div>' +
      '<div class="field field--full"><span>Ulangi Password Baru</span><input name="password2" type="password" autocomplete="new-password"></div>' +
      '<div class="btn-row field--full"><button type="submit" class="btn btn--primary">Simpan Akun Admin</button></div>';
    var raw = null;
    try { raw = localStorage.getItem(S.KEY); } catch (err) { raw = null; }
    $("#storageSize").textContent = raw ? (raw.length / 1024).toFixed(1) + " KB dari kuota localStorage (~5 MB)" : "0 KB";
  }
  adminForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = new FormData(adminForm);
    var user = String(f.get("username") || "").trim();
    var pass = String(f.get("password") || "");
    var pass2 = String(f.get("password2") || "");
    var current = String(f.get("current") || "");
    if (!user) { toast("Username tidak boleh kosong."); return; }
    if (pass && pass.length < 8) { toast("Password baru minimal 8 karakter."); return; }
    if (pass !== pass2) { toast("Password baru dan ulangannya tidak sama."); return; }
    // S.changePassword mengembalikan Promise di mode API, objek di mode lokal.
    var r = S.changePassword(current, user, pass);
    function done(res) {
      if (!res || !res.ok) { toast((res && res.error) || "Gagal memperbarui akun admin."); return; }
      $("#adminUserLabel").textContent = user;
      adminForm.reset();
      renderSettings();
      toast("Akun admin diperbarui. Catat kredensial baru — tidak ada fitur lupa password.");
    }
    if (r && typeof r.then === "function") r.then(done);
    else done(r);
  });

  $("#backupBtn").addEventListener("click", function () {
    download("backup-lensaqarya-" + todayISO() + ".json", JSON.stringify(S.get(), null, 2), "application/json");
    toast("Backup JSON diunduh.");
  });
  var dbBackupBtn = $("#dbBackupBtn");
  if (dbBackupBtn) dbBackupBtn.addEventListener("click", function () {
    if (!S.isApiMode || !S.isApiMode()) { toast("Backup database hanya tersedia bila backend (mode API) aktif."); return; }
    S.downloadDbBackup().then(function (blob) {
      if (!blob) { toast("Backup database tidak tersedia."); return; }
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "lensaqarya-backup-" + todayISO() + ".db";
      document.body.appendChild(a); a.click(); a.remove();
      toast("Backup database (.db) diunduh.");
    }, function () { toast("Backup database gagal. Pastikan kamu masih login."); });
  });
  /* ---------- Backup cloud otomatis ---------- */
  function fmtBackupTime(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    return isNaN(d) ? iso : d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  function refreshCloudBackupStatus() {
    var el = $("#cloudBackupStatus");
    if (!el) return;
    if (!S.isApiMode || !S.isApiMode() || !S.cloudBackupStatus) { el.textContent = "Tidak aktif di mode demo (butuh backend)."; return; }
    S.cloudBackupStatus().then(function (st) {
      if (!st || !st.configured) { el.textContent = "Belum dikonfigurasi di server."; return; }
      if (st.ok) el.textContent = "OK — " + fmtBackupTime(st.updatedAt) + " (" + (st.files ? st.files.length : 0) + " file)";
      else el.textContent = "Terakhir berhasil " + fmtBackupTime(st.updatedAt) + " — backup terakhir gagal: " + (st.error || "tidak diketahui");
    }, function () { el.textContent = "Tidak bisa memeriksa status."; });
  }
  var cloudBackupBtn = $("#cloudBackupBtn");
  if (cloudBackupBtn) cloudBackupBtn.addEventListener("click", function () {
    if (!S.isApiMode || !S.isApiMode() || !S.cloudBackupNow) { toast("Backup cloud hanya tersedia bila backend (mode API) aktif."); return; }
    toast("Membackup ke cloud…");
    S.cloudBackupNow().then(function (r) {
      if (r && r.ok) { toast("Backup cloud berhasil (" + (r.files ? r.files.length : 0) + " file)."); }
      else { toast((r && r.error) || "Backup cloud gagal."); }
      refreshCloudBackupStatus();
    }, function (err) { toast((err && err.message) || "Backup cloud gagal."); refreshCloudBackupStatus(); });
  });
  refreshCloudBackupStatus();
  $("#importFile").addEventListener("change", function (e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.products) || !data.settings || !data.content) {
          toast("File backup tidak valid.");
          return;
        }
        if (!window.confirm("Pulihkan backup ini? Semua data saat ini akan diganti.")) return;
        S.replace(data);
        renderAll();
        toast("Backup berhasil dipulihkan.");
      } catch (err) { toast("File backup tidak bisa dibaca (bukan JSON yang valid)."); }
    };
    reader.readAsText(file);
    e.target.value = "";
  });
  $("#resetBtn").addEventListener("click", function () {
    if (!window.confirm("Reset SEMUA data ke bawaan? Produk, harga, konten, pesanan, dan akun admin kembali ke kondisi awal.")) return;
    S.reset();
    editingId = null;
    renderAll();
    toast("Semua data direset ke bawaan.");
  });

  /* ---------- Render semua & init ---------- */
  function renderAll() {
    renderDashboard();
    renderProductForm(); renderProducts();
    renderCatalog();
    renderOrderForm(); renderOrders();
    renderReports();
    renderWA();
    renderContent();
    renderSettings();
  }

  // Mode API: banner demo diganti info server; sesi diverifikasi ke server.
  if (S.isApiMode && S.isApiMode()) {
    var banner = document.querySelector(".demo-banner");
    if (banner) {
      banner.innerHTML = "<strong>Mode server — tersinkron (API: " + S.esc(S.apiUrl || "") + ").</strong> " +
        "Data tersimpan di database server dan terlihat oleh semua pengunjung. " +
        "Pesanan dari WhatsApp <u>tidak otomatis masuk</u> — catat manual di menu Pesanan. " +
        "Login memakai JWT; password tersimpan sebagai hash bcrypt di server.";
    }
    S.verifySession().then(function (ok) { if (ok) showApp(); else goLogin(); });
  } else if (S.isLoggedIn()) showApp();
  else goLogin();
})();
