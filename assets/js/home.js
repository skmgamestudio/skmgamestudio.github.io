/* The home page: the SKM STUDIO intro, the countdown to launch, the phones and the chapters of the game. */
(function () {
  'use strict';
  var r = document.documentElement, anim = r.classList.contains('anim');
  var mm = function (q) { return window.matchMedia ? matchMedia(q).matches : false; };
  var fine = mm('(hover: hover) and (pointer: fine)');

  // ---- the intro from the app, then gold light runs through the logo
  var si = document.querySelector('.si');
  if (si) {
    if (anim) {
      requestAnimationFrame(function () { si.classList.add('go'); });
      setTimeout(function () { if (window.CWSite) CWSite.shine(si.querySelector('.shim')); }, 2750);
    } else si.classList.add('still');
  }
  var hero = document.querySelector('.studio');

  // ---- gold dust drifting up through the light over the studio, very faintly
  (function () {
    var dust = hero && hero.querySelector('.dust');
    if (dust && anim && dust.getContext) {
      var cx = dust.getContext('2d'), P = [], W = 0, H = 0, dpr = 1, on = true, raf = 0, last = 0, born = performance.now();
      var size = function () {
        var b = hero.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
        W = b.width; H = b.height; dust.width = Math.round(W * dpr); dust.height = Math.round(H * dpr);
        var want = Math.round(Math.min(70, W * H / 16000));
        while (P.length < want) P.push(mote(true));
        P.length = want;
      };
      var mote = function (any) {
        return { x: Math.random() * (W || 1000), y: any ? Math.random() * (H || 600) : (H || 600) + 6, r: 0.5 + Math.random() * 1.5, v: 5 + Math.random() * 12,
          s: Math.random() * 6.28, sw: 6 + Math.random() * 14, tw: 0.6 + Math.random() * 1.6, a: 0.18 + Math.random() * 0.5, gold: Math.random() < 0.7 };
      };
      var draw = function (now) {
        raf = 0;
        if (!on || document.hidden) return;
        var dt = Math.min(0.05, (now - (last || now)) / 1000), age = (now - born) / 1000; last = now;
        var fade = Math.max(0, Math.min(1, (age - 1.4) / 2.2));
        cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
        for (var i = 0; i < P.length; i++) {
          var m = P[i];
          m.y -= m.v * dt; m.s += dt * 0.6;
          if (m.y < -6) P[i] = m = mote(false);
          var x = m.x + Math.sin(m.s) * m.sw, al = m.a * fade * (0.55 + 0.45 * Math.sin(now / 1000 * m.tw + m.s * 3));
          cx.globalAlpha = Math.max(0, al) * Math.min(1, (H - m.y) / 80) * Math.min(1, m.y / 60);
          cx.fillStyle = m.gold ? '#F2C25E' : '#FFF1C9';
          cx.beginPath(); cx.arc(x, m.y, m.r, 0, 6.283); cx.fill();
        }
        raf = requestAnimationFrame(draw);
      };
      size(); addEventListener('resize', size);
      var go = function () { if (!raf && on && !document.hidden) { last = 0; raf = requestAnimationFrame(draw); } };
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { on = es[0].isIntersecting; go(); }).observe(hero);
      document.addEventListener('visibilitychange', go);
      go();
    }
  })();
  if (hero && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { r.classList.toggle('past', !es[0].isIntersecting); }, { rootMargin: '-60px 0px 0px 0px' }).observe(hero);
  else r.classList.add('past');

  // ---- the countdown to Friday 1 January 2027, midnight on the visitor's own clock; then the game is out
  var launch = document.getElementById('launch');
  if (launch) {
    var T = new Date(2027, 0, 1, 0, 0, 0).getTime();
    var units = { d: 86400, h: 3600, m: 60, s: 1 }, words = { d: ['day', 'days'], h: ['hour', 'hours'], m: ['minute', 'minutes'], s: ['second', 'seconds'] };
    var setNum = function (box, str) {
      while (box.children.length < str.length) { var d = document.createElement('span'); d.className = 'dg'; box.insertBefore(d, box.firstChild); }
      while (box.children.length > str.length) box.removeChild(box.firstChild);
      [].forEach.call(box.children, function (dg, k) {
        var ch = str[k], cur = dg.getAttribute('data-v');
        if (cur === ch) return;
        dg.setAttribute('data-v', ch);
        if (cur === null || !anim || document.hidden) { dg.innerHTML = '<i>' + ch + '</i>'; return; }
        [].forEach.call(dg.querySelectorAll('i'), function (o) { if (o.className === 'out') o.remove(); else { o.className = 'out'; setTimeout(function () { o.remove(); }, 520); } });
        var ni = document.createElement('i'); ni.className = 'in'; ni.textContent = ch; dg.appendChild(ni);
      });
    };
    var dailyNo = function (now) { var d = new Date(now.getFullYear(), now.getMonth(), now.getDate()); return Math.round((d - new Date(2027, 0, 1)) / 864e5) + 1; };
    var tick = function () {
      var now = Date.now(), left = Math.ceil((T - now) / 1000);
      if (left <= 0) {
        launch.classList.add('live');
        launch.querySelector('.lh b').textContent = 'Out now on Google Play';
        launch.querySelector('.lh span').textContent = 'for Android phones';
        var no = launch.querySelector('.today');
        if (no) no.textContent = 'Today’s Daily is No. ' + dailyNo(new Date()) + '.';
        return;
      }
      var rest = left;
      ['d', 'h', 'm', 's'].forEach(function (u) {
        var v = Math.floor(rest / units[u]); rest -= v * units[u];
        var box = launch.querySelector('[data-u="' + u + '"]');
        setNum(box, u === 'd' ? String(v) : String(v).padStart(2, '0'));
        box.parentNode.querySelector('.l').textContent = words[u][v === 1 ? 0 : 1];
      });
      setTimeout(tick, 1000 - (now % 1000) + 8);
    };
    tick();
  }

  // ---- the phones: they settle in when they come into view, then turn to the pointer
  var phones = document.querySelector('.phones');
  if (phones) {
    var settle = function () { phones.classList.add('in'); setTimeout(function () { phones.classList.add('ready'); }, 1300); };
    if (anim && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { settle(); io.disconnect(); } }, { threshold: 0.2 });
      io.observe(phones);
    } else phones.classList.add('in', 'ready');
    if (anim && fine) {
      var area = phones.closest('section') || phones, tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      var step = function () {
        cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
        phones.style.setProperty('--ry', cx.toFixed(3) + 'deg');
        phones.style.setProperty('--rx', cy.toFixed(3) + 'deg');
        phones.style.setProperty('--gx', (cx * 2.2).toFixed(2));
        raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.01 ? requestAnimationFrame(step) : 0;
      };
      var go = function () { if (!raf) raf = requestAnimationFrame(step); };
      area.addEventListener('pointermove', function (e) {
        var b = phones.getBoundingClientRect();
        tx = Math.max(-1, Math.min(1, (e.clientX - (b.left + b.width / 2)) / (b.width * 0.9))) * 14;
        ty = -Math.max(-1, Math.min(1, (e.clientY - (b.top + b.height / 2)) / (b.height * 0.9))) * 9;
        go();
      });
      area.addEventListener('pointerleave', function () { tx = ty = 0; go(); });
    }
  }

  // ---- the chapters: on a computer the phone shows the chapter being read; on a phone they're swiped through
  var story = document.querySelector('.story');
  if (story) {
    var chs = [].slice.call(story.querySelectorAll('.ch')), stage = story.querySelector('.stage');
    var shots = stage ? [].slice.call(stage.querySelectorAll('.shot')) : [];
    var dotSets = [].slice.call(story.querySelectorAll('.dots'));
    var list = story.querySelector('.chapters'), cur = -1;
    var wide = function () { return mm('(min-width: 960px)'); };
    var setOn = function (i) {
      if (i === cur || i < 0) return;
      cur = i;
      chs.forEach(function (c, k) { c.classList.toggle('on', k === i); });
      shots.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      if (stage) stage.style.setProperty('--tint', chs[i].style.getPropertyValue('--tint'));
      dotSets.forEach(function (ds) { [].forEach.call(ds.children, function (b, k) { b.setAttribute('aria-current', String(k === i)); }); });
    };
    setOn(0);
    if ('IntersectionObserver' in window) {
      var seen = new IntersectionObserver(function (es) {
        if (!wide()) return;
        es.forEach(function (e) { if (e.isIntersecting) setOn(chs.indexOf(e.target)); });
      }, { rootMargin: '-48% 0px -48% 0px' });
      chs.forEach(function (c) { seen.observe(c); });
    }
    var q = 0;
    list.addEventListener('scroll', function () {
      if (wide() || q) return;
      q = requestAnimationFrame(function () {
        q = 0;
        var step = chs.length > 1 ? chs[1].offsetLeft - chs[0].offsetLeft : 1;
        var i = Math.round(list.scrollLeft / step);
        if (list.scrollLeft + list.clientWidth >= list.scrollWidth - 4) i = chs.length - 1;
        setOn(Math.max(0, Math.min(chs.length - 1, i)));
      });
    }, { passive: true });
    dotSets.forEach(function (ds) {
      [].forEach.call(ds.children, function (b, k) {
        b.addEventListener('click', function () {
          if (wide()) chs[k].scrollIntoView({ block: 'center', behavior: mm('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth' });
          else list.scrollTo({ left: chs[k].offsetLeft - chs[0].offsetLeft, behavior: mm('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth' });
        });
      });
    });
  }
})();
