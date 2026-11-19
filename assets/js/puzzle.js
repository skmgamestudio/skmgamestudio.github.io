/* Play a puzzle: three real Crownwise puzzles, made by the game's own generator, played by the game's own rules:
   a tap marks ✕, a second tap places a crown, a third clears it; a crown marks ✕ on every square it rules out;
   crowns that break a rule turn red; the board turns gold when it's solved. Nothing is stored or sent anywhere. */
(function () {
  'use strict';
  var root = document.querySelector('.pz');
  if (!root) return;
  var DATA = JSON.parse(document.getElementById('pz-data').textContent);
  var SVGNS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var calm = function () { return reduce.matches; };
  var PAL_NAME = ['purple', 'orange', 'blue', 'green', 'yellow', 'pink', 'tan', 'teal', 'grey', 'red'];
  var TIER = { easy: 'Easy', medium: 'Medium' };
  var WAVE_MS = 22;
  var $ = function (s) { return root.querySelector(s); };
  var board = $('.pz-board'), stage = $('.pz-stage'), statusEl = $('.pz-status'), live = $('.pz-live');
  var timeEl = $('.pz-time'), targetEl = $('.pz-target'), done = $('.pz-done');
  var undoB = $('[data-act="undo"]'), clearB = $('[data-act="clear"]'), soundB = $('[data-act="sound"]');
  var sizeBs = [].slice.call(root.querySelectorAll('.sizes button'));
  var conf = $('.pz-confetti');

  // ---- the game's sounds, loaded only when Sound is turned on
  var sfx = null, soundOn = false, lastTick = 0;
  function play(name, p) { if (soundOn && sfx) sfx.play(name, p); }
  function feel(kind, p) {
    if (kind === 'tick') { var now = performance.now(); if (now - lastTick < 40) return; lastTick = now; }
    play(kind, p);
  }
  soundB.addEventListener('click', function () {
    soundOn = !soundOn;
    soundB.classList.toggle('on', soundOn);
    soundB.querySelector('.lbl').textContent = soundOn ? 'Sound on' : 'Sound off';
    if (!soundOn) { if (sfx) sfx.setEnabled(false); return; }
    var go = function () { sfx.setEnabled(true); sfx.unlock(); sfx.play('toggle', { on: true }); };
    if (sfx) { go(); return; }
    var s = document.createElement('script');
    s.src = root.getAttribute('data-sfx');
    s.onload = function () { if (window.makeSfx) { sfx = window.makeSfx(); if (soundOn) go(); } };
    document.head.appendChild(s);
  });

  // ---- puzzles
  function build(p) {
    var n = p.n, N = n * n, reg = p.reg, units = [], r, c, i, j;
    for (r = 0; r < n; r++) { var u = []; for (c = 0; c < n; c++) u.push(r * n + c); units.push(u); }
    for (c = 0; c < n; c++) { var v = []; for (r = 0; r < n; r++) v.push(r * n + c); units.push(v); }
    for (i = 0; i < n; i++) units.push([]);
    for (i = 0; i < N; i++) units[2 * n + reg[i]].push(i);
    var cellUnits = [], peers = [], peerMask = [];
    for (i = 0; i < N; i++) {
      r = (i / n) | 0; c = i % n;
      cellUnits.push([r, n + c, 2 * n + reg[i]]);
      var m = new Uint8Array(N), list = [];
      for (j = 0; j < N; j++) {
        if (j === i) continue;
        var r2 = (j / n) | 0, c2 = j % n;
        if (r2 === r || c2 === c || reg[j] === reg[i] || (Math.abs(r2 - r) <= 1 && Math.abs(c2 - c) <= 1)) { m[j] = 1; list.push(j); }
      }
      peers.push(list); peerMask.push(m);
    }
    return { p: p, n: n, N: N, reg: reg, colors: p.colors, units: units, cellUnits: cellUnits, peers: peers, peerMask: peerMask,
      marks: new Uint8Array(N), undo: [], time: 0, since: 0, solved: false, vis: [], L: null, D: null, cursor: -1 };
  }
  var games = DATA.map(build), G = null;

  // ---- time: from the first mark until the last crown, only while the page is in view
  var tickT = 0;
  function fmt(sec) { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
  var fmtDur = function (s) { return s < 60 ? s + ' sec' : Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' sec' : ''); };
  function secs(g) { return g.time + (g.since ? (performance.now() - g.since) / 1000 : 0); }
  var inView = true;
  function startClock() { if (!G.since && !G.solved && !document.hidden && inView) G.since = performance.now(); runClock(); }
  function stopClock(g) { if (g.since) { g.time += (performance.now() - g.since) / 1000; g.since = 0; } }
  function runClock() {
    clearInterval(tickT);
    renderClock();
    if (G.since) tickT = setInterval(renderClock, 250);
  }
  function renderClock() { timeEl.textContent = fmt(secs(G)); }
  function rest() {
    if (!G) return;
    if (document.hidden || !inView) stopClock(G);
    else if (!G.since && G.marks.some(function (v) { return v; }) && !G.solved) G.since = performance.now();
    runClock();
  }
  document.addEventListener('visibilitychange', rest);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { inView = es[0].intersectionRatio > 0.25; rest(); }, { threshold: [0, 0.25, 0.5] }).observe(board);

  // ---- drawing
  function el(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  var seq = 0;
  function draw(intro) {
    var n = G.n, W = n * 100, pad = 5, i, r, c;
    board.setAttribute('viewBox', (-pad) + ' ' + (-pad) + ' ' + (W + 2 * pad) + ' ' + (W + 2 * pad));
    board.textContent = '';
    board.classList.toggle('intro', !!intro);
    if (intro) board.style.setProperty('--wd', Math.round((2 * n - 1) * WAVE_MS * 0.55) + 'ms');
    var cid = 'pzc' + (++seq);
    var defs = el('defs', null, board);
    el('rect', { x: 0, y: 0, width: W, height: W, rx: 12 }, el('clipPath', { id: cid }, defs));
    var hat = el('pattern', { id: 'hatch' + seq, width: 16, height: 16, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('rect', { class: 'hatch-bg', width: 16, height: 16 }, hat);
    el('path', { class: 'hatch-line', d: 'M0 0v16' }, hat);
    var clip = { 'clip-path': 'url(#' + cid + ')' };
    var gFill = el('g', clip, board);
    for (i = 0; i < n * n; i++) {
      r = (i / n) | 0; c = i % n;
      var cell = el('rect', { x: c * 100, y: r * 100, width: 100.5, height: 100.5, class: 'f' + G.colors[G.reg[i]] + (intro ? ' cell-in' : '') }, gFill);
      if (intro) cell.style.animationDelay = (r + c) * WAVE_MS + 'ms';
    }
    var L = { cid: cid, defs: defs, hatch: 'hatch' + seq };
    L.clash = el('g', clip, board);
    L.glow = el('g', clip, board);
    var thin = '', thick = '';
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
      i = r * n + c;
      if (c < n - 1) { var s1 = 'M' + (c + 1) * 100 + ' ' + r * 100 + 'V' + (r + 1) * 100; if (G.reg[i] === G.reg[i + 1]) thin += s1; else thick += s1; }
      if (r < n - 1) { var s2 = 'M' + c * 100 + ' ' + (r + 1) * 100 + 'H' + (c + 1) * 100; if (G.reg[i] === G.reg[i + n]) thin += s2; else thick += s2; }
    }
    if (thin) el('path', { d: thin, class: 'gridline' }, board);
    if (thick) el('path', { d: thick, class: 'wall' }, board);
    el('rect', { x: 0, y: 0, width: W, height: W, rx: 12, class: 'frame' }, board);
    L.marks = el('g', { class: 'marks' }, board);
    L.cells = [];
    for (i = 0; i < n * n; i++) L.cells.push(el('g', { transform: 'translate(' + (i % n) * 100 + ' ' + ((i / n) | 0) * 100 + ')', 'data-i': i }, L.marks));
    L.fx = el('g', { 'pointer-events': 'none' }, board);
    L.cursor = el('rect', { class: 'cursor', width: 88, height: 88, rx: 10, x: 6, y: 6, visibility: 'hidden' }, board);
    G.L = L;
    G.vis = new Array(n * n).fill(null);
  }

  // ---- what the marks mean
  function derive() {
    var crowns = [], i, a, b, t;
    for (i = 0; i < G.N; i++) if (G.marks[i] === 2) crowns.push(i);
    var auto = new Uint8Array(G.N);
    crowns.forEach(function (c) { G.peers[c].forEach(function (j) { auto[j] = 1; }); });
    var clashCrown = new Uint8Array(G.N), clashCells = new Uint8Array(G.N), clash = false;
    for (a = 0; a < crowns.length; a++) for (b = a + 1; b < crowns.length; b++) {
      var x = crowns[a], y = crowns[b];
      if (!G.peerMask[x][y]) continue;
      clash = true; clashCrown[x] = clashCrown[y] = 1;
      var cx = G.cellUnits[x], cy = G.cellUnits[y], shared = false;
      for (t = 0; t < 3; t++) if (cx[t] === cy[t]) { shared = true; G.units[cx[t]].forEach(function (k) { clashCells[k] = 1; }); }
      if (!shared) clashCells[x] = clashCells[y] = 1;
    }
    return { crowns: crowns, auto: auto, clash: clash, clashCrown: clashCrown, clashCells: clashCells };
  }
  var cheb = function (a, b) { return Math.max(Math.abs(((a / G.n) | 0) - ((b / G.n) | 0)), Math.abs((a % G.n) - (b % G.n))); };
  function renderMarks(D, fx) {
    fx = fx || {};
    var moving = !fx.still && !calm(), i;
    for (i = 0; i < G.N; i++) {
      var v = '', m = G.marks[i];
      if (m === 2) v = G.solved ? 'cw' : D.clashCrown[i] ? 'cc' : 'c';
      else if (m === 1) v = 'x';
      else if (D.auto[i]) v = 'xa';
      var prev = G.vis[i];
      if (prev === v) continue;
      G.vis[i] = v;
      var g = G.L.cells[i];
      g.textContent = '';
      if (!v) continue;
      var lv = moving && prev !== null;
      if (v === 'c' || v === 'cc' || v === 'cw') {
        var u = el('use', { href: '#crown', x: 16, y: 16, width: 68, height: 68, class: 'mk-crown' + (v === 'cc' ? ' bad' : '') }, g);
        if (v === 'cw') {
          if (fx.sweep && lv) { u.classList.add('pre-gold'); u.setAttribute('data-row', String((i / G.n) | 0)); }
          else u.classList.add('gold');
        } else if (lv && prev !== 'c' && prev !== 'cc') u.classList.add('pop');
      } else if (v === 'x') {
        var gx = el('g', { class: 'mk-x' + (lv ? ' draw' : '') }, g);
        el('path', { d: 'M35 35 65 65', pathLength: 100 }, gx);
        el('path', { d: 'M65 35 35 65', pathLength: 100 }, gx);
      } else {
        var px = el('path', { d: 'M35 35 65 65M65 35 35 65', class: 'mk-x auto' }, g);
        if (lv && fx.origin != null) { px.classList.add('xin'); px.style.animationDelay = cheb(fx.origin, i) * 34 + 'ms'; }
      }
    }
    var lay = G.L.clash;
    lay.textContent = '';
    if (D.clash && !G.solved) for (i = 0; i < G.N; i++) if (D.clashCells[i]) {
      el('rect', { x: (i % G.n) * 100, y: ((i / G.n) | 0) * 100, width: 100, height: 100, fill: 'url(#' + G.L.hatch + ')' }, lay);
    }
  }
  function updateStatus(D) {
    if (G.solved) { statusEl.innerHTML = '<b>' + G.n + ' of ' + G.n + '</b> crowns · solved'; return; }
    statusEl.innerHTML = '<b>' + D.crowns.length + ' of ' + G.n + '</b> crowns' + (D.clash ? ' · <span class="bad">rule clash</span>' : '');
  }
  function commit(opts) {
    opts = opts || {};
    var D = (G.D = derive());
    renderMarks(D, opts);
    updateStatus(D);
    undoB.disabled = !G.undo.length || G.solved;
    clearB.disabled = G.solved || !G.marks.some(function (v) { return v; });
    if (!G.solved && D.crowns.length === G.n && !D.clash) win();
  }
  function say(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); }

  // ---- input: tap, drag to mark several squares, keys
  function pushUndo() { G.undo.push(G.marks.slice()); if (G.undo.length > 400) G.undo.shift(); }
  function cellAt(e) {
    var rect = board.getBoundingClientRect(), n = G.n, scale = rect.width / (n * 100 + 10);
    var x = (e.clientX - rect.left) / scale - 5, y = (e.clientY - rect.top) / scale - 5;
    var c = Math.floor(x / 100), r = Math.floor(y / 100);
    return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c;
  }
  var drag = null;
  board.addEventListener('pointerdown', function (e) {
    if (!G || G.solved) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var i = cellAt(e);
    if (i < 0) return;
    e.preventDefault();
    try { board.setPointerCapture(e.pointerId); } catch (x) {}
    drag = { id: e.pointerId, start: i, last: i, moved: false, mode: null };
    if (G.cursor >= 0) { G.cursor = -1; renderCursor(); }
    press(i);
  });
  function press(i) {
    if (calm()) return;
    var n = G.n, r = el('rect', { x: (i % n) * 100, y: ((i / n) | 0) * 100, width: 100.5, height: 100.5, class: 'press' }, G.L.glow);
    setTimeout(function () { r.remove(); }, 320);
  }
  board.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id || G.solved) return;
    var i = cellAt(e);
    if (i < 0 || i === drag.last) return;
    var changed = 0;
    if (!drag.moved) {
      drag.moved = true;
      drag.mode = G.marks[drag.start] === 2 ? null : G.marks[drag.start] === 1 ? 'unx' : 'x';
      drag.auto = G.D.auto; drag.count = 0;
      if (drag.mode) { pushUndo(); changed += paint(drag.start); }
    }
    if (drag.mode) lineCells(drag.last, i).forEach(function (j) { changed += paint(j); });
    drag.last = i;
    if (drag.mode) {
      startClock(); commit();
      if (changed) { drag.count += changed; feel(drag.mode === 'x' ? 'tick' : 'remove', { k: drag.count }); }
    }
  });
  function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    if (!d.moved && !cancel && !G.solved) tap(d.start);
  }
  board.addEventListener('pointerup', function (e) { endDrag(e, false); });
  board.addEventListener('pointercancel', function (e) { endDrag(e, true); });
  board.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  function paint(i) {
    var a = G.marks[i];
    if (drag.mode === 'x') { if (a === 0 && !drag.auto[i]) G.marks[i] = 1; }
    else if (a === 1) G.marks[i] = 0;
    return a !== G.marks[i] ? 1 : 0;
  }
  function lineCells(a, b) {
    var n = G.n, r0 = (a / n) | 0, c0 = a % n, r1 = (b / n) | 0, c1 = b % n, steps = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0)), out = [];
    for (var s = 1; s <= steps; s++) {
      var i = Math.round(r0 + ((r1 - r0) * s) / steps) * n + Math.round(c0 + ((c1 - c0) * s) / steps);
      if (out[out.length - 1] !== i) out.push(i);
    }
    return out;
  }
  function tap(i) {
    var eff = G.marks[i] || (G.D.auto[i] ? 1 : 0);
    pushUndo();
    G.marks[i] = eff === 0 ? 1 : eff === 1 ? 2 : 0;
    var placed = G.marks[i] === 2;
    startClock();
    commit({ origin: placed ? i : null });
    if (placed) crownFeedback(i);
    else feel(G.marks[i] === 1 ? 'x' : 'remove');
    if (!G.solved) say(placed ? (G.D.clashCrown[i] ? 'Crown placed. Rule clash.' : 'Crown placed. ' + G.D.crowns.length + ' of ' + G.n + ' crowns.') : G.marks[i] === 1 ? 'Marked ✕.' : 'Cleared.');
  }
  function crownFeedback(i) {
    var D = G.D;
    if (D.clashCrown[i] && !G.solved) {
      feel('clash');
      if (!calm()) for (var j = 0; j < G.N; j++) if (D.clashCrown[j]) {
        var u = G.L.cells[j].querySelector('use');
        if (!u) continue;
        if (j !== i) { u.classList.remove('shake'); void u.getBoundingClientRect(); }
        u.classList.add('shake');
      }
      return;
    }
    play('crown', { step: D.crowns.length });
    spark(i);
    if (!G.solved) claim(i);
  }
  function claim(i) {
    if (calm()) return;
    var n = G.n, cells = {}, made = [], far = 0;
    G.units[(i / n) | 0].concat(G.units[n + (i % n)], G.units[2 * n + G.reg[i]]).forEach(function (j) { cells[j] = 1; });
    Object.keys(cells).forEach(function (k) {
      var j = +k, d = cheb(i, j);
      far = Math.max(far, d);
      var r = el('rect', { x: (j % n) * 100, y: ((j / n) | 0) * 100, width: 100.5, height: 100.5, class: 'shine' }, G.L.glow);
      r.style.animationDelay = d * 34 + 'ms';
      made.push(r);
    });
    setTimeout(function () { made.forEach(function (r) { r.remove(); }); }, far * 34 + 520);
  }
  var STAR = 'M0-13 2.9-2.9 13 0 2.9 2.9 0 13-2.9 2.9-13 0-2.9-2.9Z';
  function spark(i, small) {
    if (calm()) return;
    var n = G.n, g = el('g', { transform: 'translate(' + ((i % n) * 100 + 50) + ' ' + (((i / n) | 0) * 100 + 50) + ')' }, G.L.fx);
    el('circle', { r: 36, class: 'fx-ring' }, g);
    var k = small ? 4 : 6, turn = Math.random() * 60;
    for (var a = 0; a < k; a++) {
      var sp = el('path', { d: STAR, class: 'fx-spark' }, el('g', { transform: 'rotate(' + (turn + (a * 360) / k) + ')' }, g));
      sp.style.animationDelay = (a % 2) * 35 + 'ms';
    }
    setTimeout(function () { g.remove(); }, 640);
  }
  undoB.addEventListener('click', function () {
    if (!G.undo.length || G.solved) return;
    G.marks = G.undo.pop();
    commit({ still: true }); feel('undo'); say('Undone.');
  });
  clearB.addEventListener('click', function () {
    if (G.solved || !G.marks.some(function (v) { return v; })) return;
    pushUndo();
    G.marks = new Uint8Array(G.N);
    commit({ still: true }); feel('clear'); say('Board cleared. Undo brings it back.');
  });
  function renderCursor() {
    var cur = G.L.cursor;
    if (G.cursor < 0) { cur.setAttribute('visibility', 'hidden'); return; }
    cur.setAttribute('x', (G.cursor % G.n) * 100 + 6); cur.setAttribute('y', ((G.cursor / G.n) | 0) * 100 + 6);
    cur.setAttribute('visibility', 'visible');
  }
  board.addEventListener('keydown', function (e) {
    var n = G.n;
    if (G.cursor < 0) G.cursor = 0;
    var r = (G.cursor / n) | 0, c = G.cursor % n, handled = true;
    switch (e.key) {
      case 'ArrowUp': r = Math.max(0, r - 1); break;
      case 'ArrowDown': r = Math.min(n - 1, r + 1); break;
      case 'ArrowLeft': c = Math.max(0, c - 1); break;
      case 'ArrowRight': c = Math.min(n - 1, c + 1); break;
      case ' ': case 'Enter': if (!G.solved) tap(G.cursor); break;
      case 'Backspace': case 'Delete': if (!G.solved && G.marks[G.cursor]) { pushUndo(); G.marks[G.cursor] = 0; commit(); } break;
      default: handled = false;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undoB.click(); return; }
    if (!handled) return;
    e.preventDefault();
    G.cursor = r * n + c;
    renderCursor();
    if (e.key.indexOf('Arrow') === 0) {
      var m = G.marks[G.cursor], a = G.D.auto[G.cursor];
      say('Row ' + (r + 1) + ', column ' + (c + 1) + ', ' + PAL_NAME[G.colors[G.reg[G.cursor]]] + ': ' + (m === 2 ? 'crown' : m === 1 || a ? '✕' : 'open'));
    }
  });
  board.addEventListener('blur', function () { if (G.cursor >= 0) { G.cursor = -1; renderCursor(); } });

  // ---- the win: crowns turn gold row by row, a band of light, then gold confetti, as in the game
  function win() {
    G.solved = true;
    stopClock(G); runClock();
    var D = derive(); G.D = D;
    renderMarks(D, { sweep: true });
    updateStatus(D);
    undoB.disabled = clearB.disabled = true;
    root.classList.add('won');
    sizeBs[games.indexOf(G)].classList.add('won');
    var g0 = G, n = G.n, rows = [];
    [].forEach.call(G.L.marks.querySelectorAll('use.pre-gold'), function (u) { var r = +u.getAttribute('data-row'); (rows[r] = rows[r] || []).push(u); });
    var goldRow = function (r) {
      (rows[r] || []).forEach(function (u) {
        if (!u.classList.contains('pre-gold')) return;
        u.classList.remove('pre-gold'); u.classList.add('gold');
        if (!calm()) u.classList.add('go');
      });
    };
    var finish = function () {
      if (G !== g0) return;
      for (var r = 0; r < n; r++) goldRow(r);
      showDone(true);
    };
    if (calm()) { for (var r0 = 0; r0 < n; r0++) goldRow(r0); play('fanfare'); setTimeout(finish, 300); return; }
    var step = Math.max(45, Math.min(72, Math.round(560 / n))), t0 = 170;
    for (var r = 0; r < n; r++) (function (r) {
      setTimeout(function () {
        if (G !== g0) return;
        goldRow(r); play('gold', { row: r });
        (rows[r] || []).forEach(function (u) { spark(+u.parentNode.getAttribute('data-i'), true); });
      }, t0 + r * step);
    })(r);
    setTimeout(function () { if (G === g0) glare(); }, t0 + 40);
    var end = t0 + n * step;
    setTimeout(function () { if (G === g0) { play('fanfare'); confetti(); } }, end + 60);
    setTimeout(finish, end + 620);
  }
  function glare() {
    var W = G.n * 100, id = 'gl' + (++seq);
    var lg = el('linearGradient', { id: id, x1: 0, y1: 0, x2: 1, y2: 0 }, G.L.defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0 }, lg);
    el('stop', { offset: 0.5, 'stop-color': '#fff', 'stop-opacity': 0.46 }, lg);
    el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, lg);
    var outer = el('g', { 'clip-path': 'url(#' + G.L.cid + ')' }, G.L.fx);
    var rect = el('rect', { x: -W * 0.5, y: -W * 0.4, width: W * 0.34, height: W * 1.8, fill: 'url(#' + id + ')' }, el('g', { transform: 'rotate(20 ' + W / 2 + ' ' + W / 2 + ')' }, outer));
    try { rect.animate([{ transform: 'translateX(0px)' }, { transform: 'translateX(' + W * 1.7 + 'px)' }], { duration: 950, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }); } catch (e) {}
    setTimeout(function () { outer.remove(); lg.remove(); }, 1050);
  }
  var confRaf = 0;
  function confetti() {
    if (calm() || !conf.getContext) return;
    var box = stage.getBoundingClientRect(), W = Math.round(box.width * 1.5), H = Math.round(box.height * 1.6), dpr = Math.min(2, window.devicePixelRatio || 1);
    conf.style.left = (-box.width * 0.25) + 'px'; conf.style.top = (-box.height * 0.3) + 'px';
    conf.style.width = W + 'px'; conf.style.height = H + 'px';
    conf.width = Math.round(W * dpr); conf.height = Math.round(H * dpr);
    var c = conf.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var css = getComputedStyle(root), cols = ['#F3C24F', '#FFE08A', '#D9A12E', '#FFF4CF', '#F3C24F'];
    [0, 2, 3, 5, 7].forEach(function (i) { cols.push(css.getPropertyValue('--c' + i).trim() || '#F3C24F'); });
    var P = [], ox = W / 2, oy = H * 0.48;
    for (var i = 0; i < 90; i++) {
      var a = Math.random() * Math.PI * 2, v = 2.5 + Math.random() * 7.5;
      P.push({ x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4.5, w: 5 + Math.random() * 5, h: 8 + Math.random() * 7, r: Math.random() * 6.3,
        vr: (Math.random() - 0.5) * 0.32, p: Math.random() * 6.3, vp: 0.1 + Math.random() * 0.2, col: cols[(Math.random() * cols.length) | 0], round: Math.random() < 0.18 });
    }
    var start = performance.now(), last = start;
    cancelAnimationFrame(confRaf);
    var frame = function (now) {
      var dt = Math.min(2.5, (now - last) / 16.67), age = now - start;
      last = now;
      c.clearRect(0, 0, W, H);
      var fade = age > 2200 ? Math.max(0, 1 - (age - 2200) / 700) : 1, alive = 0;
      P.forEach(function (q) {
        q.vy += 0.16 * dt; q.vx *= Math.pow(0.985, dt); q.vy *= Math.pow(0.99, dt);
        q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; q.p += q.vp * dt;
        if (q.y > H + 20) return;
        alive++;
        c.save(); c.globalAlpha = fade; c.translate(q.x, q.y); c.rotate(q.r); c.scale(1, Math.abs(Math.cos(q.p)) * 0.85 + 0.15);
        c.fillStyle = q.col;
        if (q.round) { c.beginPath(); c.arc(0, 0, q.w * 0.45, 0, 6.283); c.fill(); } else c.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
        c.restore();
      });
      if (alive && fade > 0) confRaf = requestAnimationFrame(frame); else c.clearRect(0, 0, W, H);
    };
    confRaf = requestAnimationFrame(frame);
  }
  function showDone(fresh) {
    var t = Math.max(1, Math.floor(G.time)), k = games.indexOf(G), lastOne = k === games.length - 1, under = G.p.target - t;
    done.querySelector('.when').innerHTML = 'in <b>' + fmt(t) + '</b>. ' + (under >= 1 ? 'You were ' + fmtDur(under) + ' faster than the target time.' : 'Target was ' + fmt(G.p.target) + '.');
    var next = done.querySelector('.next');
    next.textContent = lastOne ? 'Play the 5×5 again' : 'Next puzzle: ' + games[k + 1].n + '×' + games[k + 1].n;
    done.hidden = false;
    if (fresh) say('Solved in ' + fmtDur(t) + '.');
  }
  done.querySelector('.next').addEventListener('click', function () {
    var k = games.indexOf(G);
    if (k === games.length - 1) { games[0] = build(DATA[0]); sizeBs[0].classList.remove('won'); select(0, true); }
    else select(k + 1, true);
    board.focus({ preventScroll: true });
  });

  // ---- choosing a puzzle
  function select(k, intro) {
    if (G) stopClock(G);
    clearInterval(tickT);
    cancelAnimationFrame(confRaf);
    if (conf.getContext) { var c = conf.getContext('2d'); c && c.clearRect(0, 0, conf.width, conf.height); }
    G = games[k];
    sizeBs.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === k)); });
    targetEl.textContent = 'Target ' + fmt(G.p.target);
    board.setAttribute('aria-label', 'Puzzle board, ' + G.n + ' by ' + G.n + ', ' + TIER[G.p.tier] + '. Arrow keys move, space marks a square: once for ✕, twice for a crown.');
    draw(intro && !calm());
    root.classList.toggle('won', G.solved);
    done.hidden = !G.solved;
    commit({ still: true });
    if (G.solved) {
      [].forEach.call(G.L.marks.querySelectorAll('use.mk-crown'), function (u) { u.classList.add('gold'); });
      showDone(false);
    } else if (G.marks.some(function (v) { return v; }) && inView && !document.hidden) G.since = performance.now();
    runClock();
    if (intro) play('paint', { steps: 2 * G.n - 1, gap: WAVE_MS / 1000 });
  }
  sizeBs.forEach(function (b, i) { b.addEventListener('click', function () { if (games[i] !== G) select(i, true); }); });
  root.classList.add('ready');
  select(0, false);
})();
