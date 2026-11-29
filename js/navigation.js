/* ============================================================
   navigation.js — Hamburger mobile, dropdown, header sticky,
   dan penanda link aktif
   ============================================================ */
(function () {
  "use strict";

  var header = document.getElementById("header");
  var hamburger = document.getElementById("hamburger");
  var nav = document.getElementById("nav");

  // Header berbayang saat halaman di-scroll
  function onScroll() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Hamburger mobile
  if (hamburger && nav) {
    hamburger.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      hamburger.classList.toggle("is-open", open);
      hamburger.setAttribute("aria-expanded", String(open));
      hamburger.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
    });
    // Tutup menu setelah memilih link
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        nav.classList.remove("is-open");
        hamburger.classList.remove("is-open");
        hamburger.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Dropdown katalog (klik untuk buka/tutup; hover ditangani CSS)
  document.querySelectorAll(".nav__dropdown-toggle").forEach(function (toggle) {
    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      var item = toggle.closest(".nav__item--dropdown");
      var isOpen = item.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });
  });
  document.addEventListener("click", function () {
    document.querySelectorAll(".nav__item--dropdown.open").forEach(function (item) {
      item.classList.remove("open");
      var t = item.querySelector(".nav__dropdown-toggle");
      if (t) t.setAttribute("aria-expanded", "false");
    });
  });

  // Penanda link aktif berdasarkan section yang terlihat
  var links = document.querySelectorAll(".nav__link[href^='#']");
  var sections = [];
  links.forEach(function (link) {
    var target = document.querySelector(link.getAttribute("href"));
    if (target && target.id !== "beranda") sections.push({ link: link, el: target });
  });
  function setActive() {
    var current = null;
    var y = window.scrollY + 140;
    sections.forEach(function (s) {
      if (s.el.offsetTop <= y) current = s.link;
    });
    links.forEach(function (l) { l.classList.remove("is-active"); });
    if (current) current.classList.add("is-active");
    else {
      var home = document.querySelector('.nav__link[href="#beranda"]');
      if (home) home.classList.add("is-active");
    }
  }
  window.addEventListener("scroll", setActive, { passive: true });
  setActive();
})();
