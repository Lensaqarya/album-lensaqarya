/* ============================================================
   interactions.js — Hero slider, carousel produk terbaru,
   slider testimoni, FAQ accordion, pilihan tema, animasi
   reveal & penghitung statistik
   ============================================================ */
(function () {
  "use strict";

  function buildDots(container, count, onSelect) {
    if (!container) return [];
    container.innerHTML = "";
    var dots = [];
    for (var i = 0; i < count; i++) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Ke slide " + (i + 1));
      (function (idx) {
        b.addEventListener("click", function () { onSelect(idx); });
      })(i);
      container.appendChild(b);
      dots.push(b);
    }
    return dots;
  }

  function setDots(dots, active) {
    dots.forEach(function (d, i) { d.classList.toggle("is-active", i === active); });
  }

  /* ---------- Hero slider ---------- */
  var slides = Array.prototype.slice.call(document.querySelectorAll(".hero__slide"));
  var heroDots = buildDots(document.getElementById("heroDots"), slides.length, function (i) { goHero(i); restartHero(); });
  var heroIndex = 0, heroTimer = null;

  function goHero(i) {
    if (!slides.length) return;
    heroIndex = (i + slides.length) % slides.length;
    slides.forEach(function (s, idx) { s.classList.toggle("is-active", idx === heroIndex); });
    setDots(heroDots, heroIndex);
  }
  function restartHero() {
    clearInterval(heroTimer);
    heroTimer = setInterval(function () { goHero(heroIndex + 1); }, 6000);
  }
  var heroPrev = document.getElementById("heroPrev");
  var heroNext = document.getElementById("heroNext");
  if (heroPrev) heroPrev.addEventListener("click", function () { goHero(heroIndex - 1); restartHero(); });
  if (heroNext) heroNext.addEventListener("click", function () { goHero(heroIndex + 1); restartHero(); });
  if (slides.length) { goHero(0); restartHero(); }

  /* ---------- Carousel generik (produk terbaru & testimoni) ---------- */
  function makeCarousel(trackId, dotsId, prevId, nextId, perView) {
    var track = document.getElementById(trackId);
    if (!track) return;
    var index = 0;
    function pages() {
      var total = track.children.length;
      return Math.max(1, total - perView() + 1);
    }
    var dots = buildDots(document.getElementById(dotsId), pages(), function (i) { go(i); });
    function go(i) {
      var max = pages() - 1;
      index = Math.max(0, Math.min(i, max));
      var card = track.children[0];
      var step = card ? card.getBoundingClientRect().width + 24 : 0;
      track.style.transform = "translateX(" + (-index * step) + "px)";
      dots = buildDots(document.getElementById(dotsId), pages(), function (j) { go(j); });
      setDots(dots, index);
    }
    var prev = document.getElementById(prevId);
    var next = document.getElementById(nextId);
    if (prev) prev.addEventListener("click", function () { go(index - 1); });
    if (next) next.addEventListener("click", function () { go(index + 1); });
    window.addEventListener("resize", function () { go(index); });
    go(0);
  }
  function perViewLatest() { return window.innerWidth <= 640 ? 1 : window.innerWidth <= 1024 ? 2 : 3; }
  makeCarousel("latestTrack", "latestDots", "latestPrev", "latestNext", perViewLatest);
  makeCarousel("testiTrack", "testiDots", "testiPrev", "testiNext", function () { return 1; });

  /* ---------- FAQ accordion ---------- */
  document.querySelectorAll(".accordion__item").forEach(function (item) {
    var btn = item.querySelector(".accordion__button");
    var panel = item.querySelector(".accordion__panel");
    if (!btn || !panel) return;
    btn.addEventListener("click", function () {
      var isOpen = item.classList.contains("open");
      document.querySelectorAll(".accordion__item.open").forEach(function (other) {
        other.classList.remove("open");
        other.querySelector(".accordion__panel").style.maxHeight = null;
        other.querySelector(".accordion__button").setAttribute("aria-expanded", "false");
      });
      if (!isOpen) {
        item.classList.add("open");
        panel.style.maxHeight = panel.scrollHeight + "px";
        btn.setAttribute("aria-expanded", "true");
      }
    });
  });

  /* ---------- Pilihan tema ---------- */
  var themeSelected = document.getElementById("themeSelected");
  var themeSelect = document.getElementById("fTema");
  document.querySelectorAll(".theme-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      document.querySelectorAll(".theme-chip").forEach(function (c) { c.classList.remove("is-active"); });
      chip.classList.add("is-active");
      var theme = chip.getAttribute("data-theme");
      if (themeSelected) themeSelected.innerHTML = "Tema terpilih: <strong>" + theme + "</strong> — tema ini akan otomatis terisi di formulir pemesanan.";
      if (themeSelect) themeSelect.value = theme;
    });
  });
  var firstChip = document.querySelector(".theme-chip");
  if (firstChip) firstChip.classList.add("is-active");

  /* ---------- Animasi reveal saat scroll ---------- */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Penghitung statistik ---------- */
  var counters = document.querySelectorAll(".stat__number[data-count]");
  function animateCount(el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    var dur = 1400, start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      el.textContent = Math.floor(target * (1 - Math.pow(1 - p, 3))).toLocaleString("id-ID");
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { animateCount(e.target); cio.unobserve(e.target); }
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { cio.observe(el); });
  } else {
    counters.forEach(animateCount);
  }
})();
