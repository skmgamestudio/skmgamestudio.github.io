// Crownwise sound engine. Every sound is synthesised here with the Web Audio API:
// no audio files, nothing to license, almost no size.
function makeSfx() {
  'use strict';
  const W = typeof window !== 'undefined' ? window : {};
  const AC = W.AudioContext || W.webkitAudioContext || null;
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];
  const C4 = 261.63;
  const hz = (semi) => C4 * Math.pow(2, semi / 12);
  const NOISE = new WeakMap();

  // deterministic noise so the room sound is the same on every phone
  function lcg(seed) { let s = seed >>> 0; return () => { s = (s * 1103515245 + 12345) >>> 0; return (s / 4294967296) * 2 - 1; }; }
  function impulse(c, sec, decay) {
    const rate = c.sampleRate, len = Math.max(1, Math.floor(rate * sec)), buf = c.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch), r = lcg(9001 + ch * 77);
      for (let i = 0; i < len; i++) d[i] = r() * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  function noiseBuf(c) {
    let b = NOISE.get(c);
    if (b) return b;
    b = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = b.getChannelData(0), r = lcg(42);
    for (let i = 0; i < d.length; i++) d[i] = r();
    NOISE.set(c, b);
    return b;
  }
  // master chain: gentle compressor + a small warm room
  function graph(c, vol) {
    const input = c.createGain(); input.gain.value = vol;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.003; comp.release.value = 0.2;
    input.connect(comp); comp.connect(c.destination);
    const verb = c.createConvolver(); verb.buffer = impulse(c, 1.6, 2.8);
    const send = c.createGain(); send.gain.value = 1;
    const ret = c.createGain(); ret.gain.value = 0.32;
    send.connect(verb); verb.connect(ret); ret.connect(input);
    return { c, dry: input, wet: send };
  }

  // ---- building blocks
  function tone(G, t, o) {
    const c = G.c, a = o.a || 0.003, hold = o.hold || 0, d = o.d;
    const osc = c.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || d));
    if (o.det) osc.detune.value = o.det;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v, t + a);
    if (hold) g.gain.setValueAtTime(o.v, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
    let node = osc;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || 0.7; osc.connect(f); node = f; }
    node.connect(g);
    g.connect(G.dry);
    if (o.wet) { const s = c.createGain(); s.gain.value = o.wet; g.connect(s); s.connect(G.wet); }
    osc.start(t);
    osc.stop(t + a + hold + d + 0.05);
  }
  function noise(G, t, o) {
    const c = G.c, a = o.a || 0.002;
    const src = c.createBufferSource(); src.buffer = noiseBuf(c);
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + o.d);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + o.d);
    src.connect(f); f.connect(g); g.connect(G.dry);
    if (o.wet) { const s = c.createGain(); s.gain.value = o.wet; g.connect(s); s.connect(G.wet); }
    src.start(t, Math.random() * 0.4, a + o.d + 0.05);
  }
  // a small metal bell: a few inharmonic partials that ring and fade
  const BELL = [[1, 1, 1], [2.0, 0.45, 0.6], [2.99, 0.24, 0.4], [4.16, 0.13, 0.26], [5.43, 0.07, 0.17]];
  function bell(G, t, f, v, len, wet) {
    for (const [r, a, d] of BELL) if (f * r < 15000) tone(G, t, { f: f * r, v: v * a, d: len * d, a: 0.002, wet });
  }
  // a soft brass voice for fanfares
  function brass(G, t, f, dur, v) {
    const c = G.c;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1;
    lp.frequency.setValueAtTime(f * 1.3, t);
    lp.frequency.linearRampToValueAtTime(f * 5, t + 0.045);
    lp.frequency.exponentialRampToValueAtTime(f * 2.6, t + dur + 0.12);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.026);
    g.gain.linearRampToValueAtTime(v * 0.8, t + Math.min(dur, 0.12));
    g.gain.setValueAtTime(v * 0.8, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.24);
    const vib = c.createOscillator(); vib.frequency.value = 5.3;
    const vg = c.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(dur > 0.3 ? f * 0.0045 : 0, t + 0.22);
    vib.connect(vg);
    for (const det of [-7, 0, 7]) {
      const o = c.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t); o.detune.value = det;
      vg.connect(o.frequency);
      o.connect(lp); o.start(t); o.stop(t + dur + 0.32);
    }
    vib.start(t); vib.stop(t + dur + 0.32);
    lp.connect(g); g.connect(G.dry);
    const s = c.createGain(); s.gain.value = 0.38; g.connect(s); s.connect(G.wet);
  }
  function timp(G, t, f, v) {
    tone(G, t, { f: f * 1.45, f2: f, glide: 0.07, v, d: 0.75, a: 0.003, wet: 0.35 });
    tone(G, t, { f: f * 2.38, v: v * 0.28, d: 0.28, a: 0.003 });
    noise(G, t, { type: 'lowpass', f: 320, v: v * 0.45, d: 0.12 });
  }

  // ---- the sounds
  const SOUNDS = {
    // a soft wooden tap for ✕
    x(G, t) {
      const p = 0.95 + Math.random() * 0.1;
      tone(G, t, { f: 980 * p, f2: 900 * p, glide: 0.04, v: 0.17, d: 0.045, a: 0.0012 });
      tone(G, t, { f: 520 * p, f2: 430 * p, glide: 0.05, v: 0.16, d: 0.07, a: 0.0015 });
      tone(G, t, { f: 2650 * p, v: 0.035, d: 0.016, a: 0.001 });
      noise(G, t, { f: 1900 * p, q: 1.3, v: 0.12, d: 0.018 });
    },
    // the same tap while dragging: rises a little with every square
    tick(G, t, p) {
      const k = 1 + Math.min(14, p.k || 0) * 0.03;
      tone(G, t, { f: 980 * k, f2: 900 * k, glide: 0.03, v: 0.12, d: 0.035, a: 0.0012 });
      tone(G, t, { f: 520 * k, f2: 440 * k, glide: 0.04, v: 0.11, d: 0.05, a: 0.0015 });
      noise(G, t, { f: 1900 * k, q: 1.3, v: 0.09, d: 0.015 });
    },
    remove(G, t) {
      tone(G, t, { f: 640, f2: 420, glide: 0.06, v: 0.12, d: 0.06, a: 0.0015 });
      tone(G, t, { f: 380, f2: 300, glide: 0.06, v: 0.1, d: 0.07, a: 0.0015 });
      noise(G, t, { f: 1400, q: 1.2, v: 0.07, d: 0.02 });
    },
    dot(G, t) {
      tone(G, t, { f: 2100, v: 0.08, d: 0.03, a: 0.001 });
      noise(G, t, { type: 'highpass', f: 5000, v: 0.06, d: 0.015 });
    },
    // a bright clink for a crown; each crown rings a step higher
    crown(G, t, p) {
      const k = Math.max(0, Math.min(PENTA.length - 3, (p.step || 1) - 1));
      bell(G, t, hz(12 + PENTA[k + 2]), 0.2, 0.95, 0.45);
      tone(G, t, { f: 330, f2: 220, glide: 0.06, v: 0.14, d: 0.08, a: 0.002 });
      tone(G, t, { f: 150, f2: 105, glide: 0.06, v: 0.14, d: 0.09, a: 0.002 });
      noise(G, t, { type: 'highpass', f: 6000, v: 0.05, d: 0.012 });
    },
    clash(G, t) {
      for (const [at, v] of [[0, 1], [0.12, 0.7]]) {
        tone(G, t + at, { type: 'sawtooth', f: 233, f2: 205, glide: 0.12, v: 0.13 * v, d: 0.13, lp: 1100, q: 1.5 });
        tone(G, t + at, { type: 'sawtooth', f: 247, f2: 218, glide: 0.12, v: 0.115 * v, d: 0.13, lp: 1100, q: 1.5 });
        noise(G, t + at, { type: 'lowpass', f: 700, v: 0.14 * v, d: 0.05 });
      }
    },
    undo(G, t) {
      tone(G, t, { f: 820, f2: 470, glide: 0.08, v: 0.1, d: 0.1, a: 0.004 });
      SOUNDS.remove(G, t);
    },
    clear(G, t) { noise(G, t, { f: 2200, f2: 420, q: 0.9, v: 0.2, d: 0.3, a: 0.02, wet: 0.3 }); },
    hint(G, t) { [28, 31, 36].forEach((s, i) => bell(G, t + i * 0.055, hz(s), 0.045, 0.7, 0.6)); },
    ui(G, t) { tone(G, t, { f: 1250, f2: 980, glide: 0.02, v: 0.08, d: 0.03, a: 0.001 }); },
    toggle(G, t, p) { tone(G, t, { f: p.on ? 880 : 700, f2: p.on ? 1320 : 470, glide: 0.04, v: 0.08, d: 0.05, a: 0.001 }); },
    sheet(G, t) { noise(G, t, { f: 500, f2: 2600, q: 0.8, v: 0.06, d: 0.2, a: 0.05 }); },
    // a quiet harp run while the board paints in
    paint(G, t, p) {
      const steps = Math.min(20, p.steps || 11), gap = p.gap || 0.022;
      for (let i = 0; i < steps; i++) tone(G, t + i * gap, { type: 'triangle', f: hz(12 + PENTA[i % 10] + 12 * Math.floor(i / 10)), v: 0.026, d: 0.45, a: 0.003, wet: 0.6 });
    },
    // one bell per row as the crowns turn gold
    gold(G, t, p) { bell(G, t, hz(12 + PENTA[2 + Math.max(0, Math.min(11, p.row || 0))]), 0.09, 0.8, 0.6); },
    roundDone(G, t) { [12, 16, 19, 24].forEach((s, i) => bell(G, t + i * 0.07, hz(s), 0.07, 0.9, 0.6)); },
    // the short royal fanfare for a win
    fanfare(G, t) {
      [[7, 0, 0.1], [12, 0.12, 0.1], [16, 0.24, 0.1], [19, 0.36, 0.34]].forEach(([s, at, d]) => brass(G, t + at, hz(s), d, 0.075));
      const tc = t + 0.78;
      for (const s of [12, 16, 19, 24]) brass(G, tc, hz(s), 0.75, 0.055);
      timp(G, t, 65.41, 0.2);
      timp(G, tc, 65.41, 0.26);
      [36, 40, 43, 48].forEach((s, i) => bell(G, tc + 0.05 + i * 0.06, hz(s), 0.04, 0.9, 0.7));
    },
    // the call before each round of the Sunday Final
    roundIn(G, t) {
      brass(G, t, hz(7), 0.12, 0.075);
      brass(G, t + 0.15, hz(12), 0.55, 0.075);
      brass(G, t + 0.15, hz(16), 0.55, 0.05);
      timp(G, t + 0.15, 65.41, 0.24);
    },
    // level up and the Final trophy: a swell, a run and a big chord
    levelUp(G, t) {
      noise(G, t, { f: 300, f2: 4000, q: 0.7, v: 0.08, d: 0.45, a: 0.3, wet: 0.5 });
      const tm = t + 0.42;
      [[12, 0], [16, 0.1], [19, 0.2], [24, 0.3]].forEach(([s, at]) => brass(G, tm + at, hz(s), 0.09, 0.075));
      const tc = tm + 0.42;
      for (const s of [12, 19, 24, 28]) brass(G, tc, hz(s), 0.95, 0.06);
      timp(G, tc, 65.41, 0.3);
      noise(G, tc, { type: 'highpass', f: 6500, v: 0.05, d: 1.3, a: 0.01, wet: 0.6 });
      [36, 40, 43, 48, 52].forEach((s, i) => bell(G, tc + 0.06 + i * 0.07, hz(s), 0.045, 1, 0.7));
    },
    trophy(G, t) { SOUNDS.levelUp(G, t); },
    // a treasure is unveiled: a soft harp run up into a ringing chord
    reveal(G, t) {
      noise(G, t, { f: 600, f2: 5200, q: 0.7, v: 0.05, d: 0.5, a: 0.35, wet: 0.6 });
      [12, 16, 19, 24, 28, 31].forEach((s, i) => tone(G, t + 0.05 + i * 0.055, { type: 'triangle', f: hz(s), v: 0.045, d: 0.6, a: 0.003, wet: 0.6 }));
      [24, 28, 31, 36].forEach((s) => bell(G, t + 0.42, hz(s), 0.05, 1.3, 0.7));
    },
    // the crown is put on: two warm bells and a soft weight
    wear(G, t) {
      bell(G, t, hz(24), 0.11, 1.1, 0.5);
      bell(G, t + 0.13, hz(31), 0.1, 1.3, 0.55);
      tone(G, t, { f: 330, f2: 220, glide: 0.07, v: 0.14, d: 0.1, a: 0.002 });
      noise(G, t + 0.13, { type: 'highpass', f: 6500, v: 0.035, d: 0.6, a: 0.01, wet: 0.6 });
    },
    // a wax seal pressed onto the result: a firm knock with a little body, audible on phone speakers
    seal(G, t) {
      tone(G, t, { f: 620, f2: 380, glide: 0.04, v: 0.42, d: 0.13, a: 0.0015 });
      tone(G, t, { f: 470, f2: 430, glide: 0.1, v: 0.16, d: 0.2, a: 0.002 });
      tone(G, t, { type: 'triangle', f: 1010, f2: 640, glide: 0.03, v: 0.08, d: 0.06, a: 0.001 });
      tone(G, t, { f: 170, f2: 62, glide: 0.09, v: 0.2, d: 0.18, a: 0.003 });
      noise(G, t, { type: 'lowpass', f: 2800, f2: 560, v: 0.26, d: 0.09, a: 0.001 });
      noise(G, t + 0.01, { type: 'bandpass', f: 900, q: 2.2, v: 0.1, d: 0.13, a: 0.004 });
    },
    // the third practice crown lights up: three quick rising bells and a bright shimmer
    bonus(G, t) {
      [19, 24, 28].forEach((s, i) => bell(G, t + i * 0.075, hz(12 + s), 0.075, 0.9, 0.55));
      noise(G, t + 0.15, { type: 'highpass', f: 7000, v: 0.03, d: 0.5, a: 0.02, wet: 0.7 });
    }
  };

  // ---- runtime
  let ctx = null, G = null, on = true;
  const VOL = 0.8;
  // Browsers only allow sound after the player has touched the page.
  const activated = () => { const ua = W.navigator && W.navigator.userActivation; return !ua || ua.hasBeenActive; };
  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      if (!activated()) return null;
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
      G = graph(ctx, VOL);
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return G;
  }
  function play(name, p, delay) {
    if (!on) return;
    const fn = SOUNDS[name];
    if (!fn) return;
    const g = ensure();
    if (!g) return;
    try { fn(g, g.c.currentTime + 0.012 + (delay || 0), p || {}); } catch (e) {}
  }
  function unlock() { if (on) ensure(); }
  function setEnabled(v) {
    on = !!v;
    if (!on && ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} }
  }
  function sleep() { if (ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} } }
  // Offline render for testing: peak, loudness and length of a sound.
  async function measure(name, p, secs, raw) {
    const OC = W.OfflineAudioContext || W.webkitOfflineAudioContext;
    const sr = 44100, oc = new OC(2, Math.ceil(sr * (secs || 3)), sr);
    SOUNDS[name](graph(oc, VOL), 0.02, p || {});
    const buf = await oc.startRendering();
    let peak = 0, sum = 0, last = 0, cnt = 0, nan = false;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        const v = d[i];
        if (v !== v) { nan = true; continue; }
        const a = Math.abs(v);
        if (a > peak) peak = a;
        if (a > 0.002 && i > last) last = i;
        sum += v * v; cnt++;
      }
    }
    // loudness over the audible part only
    const len = Math.max(1, last), d0 = buf.getChannelData(0);
    let s2 = 0;
    for (let i = 0; i < len; i++) s2 += d0[i] * d0[i];
    const res = { peak, rms: Math.sqrt(s2 / len), dur: last / sr, nan };
    if (raw) res.data = Array.from(d0.subarray(0, Math.min(d0.length, len + 2000)));
    return res;
  }
  return { play, unlock, setEnabled, sleep, measure, names: Object.keys(SOUNDS), get supported() { return !!AC; } };
}
