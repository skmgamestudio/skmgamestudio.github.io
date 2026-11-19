/* Shared by every page: the reading line under the bar, the light over the lattice, the gold light in the logo,
   and the Crownwise icon carried from page to page. */
(function () {
  'use strict';
  var mm = function (q) { return window.matchMedia ? matchMedia(q).matches : false; };
  var still = mm('(prefers-reduced-motion: reduce)'), fine = mm('(hover: hover) and (pointer: fine)');

  // the reading line, where the browser can't draw it from the scroll position itself
  var p = document.querySelector('.progress');
  if (p && !(window.CSS && CSS.supports && CSS.supports('animation-timeline', 'scroll()'))) {
    var q = 0, f = function () { q = 0; var h = document.documentElement, m = h.scrollHeight - innerHeight; p.style.transform = 'scaleX(' + (m > 0 ? Math.min(1, scrollY / m) : 0) + ')'; };
    addEventListener('scroll', function () { if (!q) q = requestAnimationFrame(f); }, { passive: true });
    addEventListener('resize', f); f();
  }

  // a light that follows the pointer over the night's lattice
  if (fine && !still) [].forEach.call(document.querySelectorAll('.spot'), function (spot) {
    var host = spot.parentElement, raf = 0, x = 0, y = 0;
    host.addEventListener('pointermove', function (e) {
      var r = host.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; spot.style.setProperty('--mx', x + 'px'); spot.style.setProperty('--my', y + 'px'); spot.classList.add('on'); });
    });
    host.addEventListener('pointerleave', function () { spot.classList.remove('on'); });
  });

  // gold light runs through the logo in the bar when the pointer comes to it
  var shine = function (s) { if (!s || still) return; s.classList.remove('go'); void s.getBoundingClientRect(); s.classList.add('go'); };
  [].forEach.call(document.querySelectorAll('.bar .home'), function (a) {
    var s = a.querySelector('.shim');
    a.addEventListener('pointerenter', function () { shine(s); });
    a.addEventListener('focus', function () { shine(s); });
  });
  window.CWSite = { shine: shine };

  // the Crownwise icon travels to the next page when it's on the screen as you leave
  var icon = function () { return document.querySelector('[data-vt="cw-icon"]'); };
  var seen = function (e) { var r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };
  var name = function (i, on) { i.style.viewTransitionName = on ? 'cw-icon' : ''; };
  addEventListener('pageswap', function (e) { var i = icon(); if (i) name(i, e.viewTransition && seen(i)); });
  addEventListener('pagereveal', function (e) {
    var i = icon();
    if (!i) return;
    name(i, e.viewTransition && seen(i));
    if (e.viewTransition) e.viewTransition.finished.then(function () { name(i, false); }, function () { name(i, false); });
  });
})();
