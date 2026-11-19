/* The Crownwise Privacy Policy: the contents follow your reading, the section icons draw themselves, the In short
   pictures come to life, the board solves itself again when tapped and leans towards the pointer on a computer. */
(function () {
  'use strict';
  var root = document.documentElement, anim = root.classList.contains('anim');
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var secs = [].slice.call(document.querySelectorAll('article section[id]'));
  var lists = [].slice.call(document.querySelectorAll('.toc'));
  function mark(id) {
    lists.forEach(function (t) {
      var as = t.querySelectorAll('a'), m = t.querySelector('.marker'), hit = null;
      for (var i = 0; i < as.length; i++) { var on = as[i].getAttribute('href') === '#' + id; as[i].setAttribute('aria-current', on ? 'true' : 'false'); if (on) hit = as[i]; }
      if (m && hit && hit.offsetParent) { m.style.setProperty('--y', (hit.offsetTop + hit.offsetHeight / 2 - 8.5) + 'px'); m.classList.add('on'); }
    });
  }
  // the section being read: the last one whose heading has passed a line a third of the way down the screen
  var last = null, tick = 0;
  function spy() {
    tick = 0;
    var line = innerHeight * 0.34, id = secs[0] && secs[0].id;
    for (var i = 0; i < secs.length; i++) { if (secs[i].getBoundingClientRect().top <= line) id = secs[i].id; else break; }
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && secs.length) id = secs[secs.length - 1].id;
    if (id !== last) { last = id; mark(id); }
  }
  addEventListener('scroll', function () { if (!tick) tick = requestAnimationFrame(spy); }, { passive: true });
  addEventListener('resize', function () { last = null; spy(); });
  addEventListener('load', function () { last = null; spy(); });
  spy();

  // the contents under the bar's button, on phones
  var btn = document.querySelector('.toc-btn'), panel = document.getElementById('toc-panel'), scrim = document.querySelector('.scrim');
  function open(keys) {
    panel.hidden = false; scrim.hidden = false;
    if (last) mark(last);
    requestAnimationFrame(function () { panel.classList.add('open'); });
    btn.setAttribute('aria-expanded', 'true');
    var cur = panel.querySelector('a[aria-current="true"]') || panel.querySelector('a');
    if (keys && cur) cur.focus({ preventScroll: true });
  }
  function close(back) {
    panel.classList.remove('open'); btn.setAttribute('aria-expanded', 'false');
    setTimeout(function () { panel.hidden = true; scrim.hidden = true; }, 280);
    if (back) btn.focus();
  }
  if (btn) {
    btn.addEventListener('click', function (e) { btn.getAttribute('aria-expanded') === 'true' ? close(e.detail === 0) : open(e.detail === 0); });
    scrim.addEventListener('click', function () { close(false); });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) close(false); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') close(true); });
  }

  // copy the email address
  var cp = document.querySelector('.copy'), live = document.getElementById('copied');
  if (cp) cp.addEventListener('click', function () {
    var t = cp.getAttribute('data-copy'), l = cp.querySelector('.lbl'), l0 = cp._l0 || (cp._l0 = l.textContent);
    function ok() {
      cp.classList.add('done'); l.textContent = 'Copied'; live.textContent = 'Email address copied';
      clearTimeout(cp._t); cp._t = setTimeout(function () { cp.classList.remove('done'); l.textContent = l0; live.textContent = ''; }, 1800);
    }
    function old() {
      var i = document.createElement('textarea'); i.value = t; i.setAttribute('readonly', ''); i.style.position = 'fixed'; i.style.opacity = '0';
      document.body.appendChild(i); i.select();
      try { document.execCommand('copy'); ok(); } catch (e) {}
      document.body.removeChild(i);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, old); else old();
  });

  // each section's icon draws itself the first time its heading comes into view; the In short pictures come to life
  var once = function (els, cls, opts, then) {
    if (!els.length) return;
    if (!anim || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add(cls); if (then) then(e, true); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (!e.isIntersecting) return; e.target.classList.add(cls); io.unobserve(e.target); if (then) then(e.target, false); });
    }, opts);
    els.forEach(function (e) { io.observe(e); });
  };
  once([].slice.call(document.querySelectorAll('article h2 .ico')), 'drawn', { rootMargin: '0px 0px -40px 0px', threshold: 0.5 });
  once([].slice.call(document.querySelectorAll('.glance li')), 'in', { rootMargin: '0px 0px -40px 0px', threshold: 0 }, function (li, still) {
    // the three things that leave the phone set off for Google one after another, and keep going
    var toks = [].slice.call(li.querySelectorAll('.tok'));
    if (!toks.length || still || !anim) return;
    toks.forEach(function (t, k) {
      setTimeout(function () {
        t.removeAttribute('transform');
        [].forEach.call(t.querySelectorAll('animateMotion,animate'), function (a) { try { a.beginElement(); } catch (e) {} });
      }, 700 + k * 1200);
    });
  });

  // the board plays again when tapped
  var stage = document.querySelector('.stage');
  if (stage && anim) stage.addEventListener('click', function () {
    var b = stage.querySelector('.board'), g = stage.querySelector('.glow');
    [b, g].forEach(function (n) { var c = n.cloneNode(true); n.parentNode.replaceChild(c, n); });
  });
  // and leans a little towards the pointer, like the phones on the home page
  if (stage && anim && fine) {
    var hero = stage.closest('.hero'), tilt = stage.querySelector('.tilt'), tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    var step = function () {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      tilt.style.setProperty('--ry', cx.toFixed(3) + 'deg'); tilt.style.setProperty('--rx', cy.toFixed(3) + 'deg');
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.01 ? requestAnimationFrame(step) : 0;
    };
    var go = function () { if (!raf) raf = requestAnimationFrame(step); };
    hero.addEventListener('pointermove', function (e) {
      var b = stage.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (e.clientX - (b.left + b.width / 2)) / (b.width * 1.2))) * 9;
      ty = -Math.max(-1, Math.min(1, (e.clientY - (b.top + b.height / 2)) / (b.height * 1.2))) * 7;
      go();
    });
    hero.addEventListener('pointerleave', function () { tx = ty = 0; go(); });
  }
})();
