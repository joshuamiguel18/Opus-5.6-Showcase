// Kit for code-drawn vertical shorts: easing, brushes, captions, light, camera journeys and a synth score.
// Everything is a pure function of time, so any frame can be drawn alone, in any order, by any worker.
{
  const W = 1080, H = 1920, TAU = Math.PI * 2;

  // ---------- numbers ----------
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ez = t => { t = cl(t); return t * t * t * (t * (t * 6 - 15) + 10); };              // soft start, soft stop
  const seg = (t, a, b) => ez((t - a) / (b - a));                                          // 0 before a, 1 after b, eased between
  const pop = t => { t = cl(t); return t === 0 ? 0 : 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2; }; // arrives with a small overshoot
  const rnd = i => { const s = Math.sin(i * 91.17 + 3.1) * 43758.5; return s - Math.floor(s); };     // use instead of Math.random
  const px = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hx = (a, b, t) => { const p = px(a), q = px(b); return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], cl(t)))).join()})`; };
  // Look up a value in [[x, v], ...]; v is a number or a '#rrggbb' colour
  const table = (x, rows) => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < x) i++; const [a, b] = [rows[i], rows[i + 1]], k = cl((x - a[0]) / (b[0] - a[0])); return typeof a[1] === 'number' ? mix(a[1], b[1], k) : hx(a[1], b[1], k); };

  // ---------- time ----------
  // scenes: [{ t, ... }] in order. Gives the current scene, seconds since it began, and k = 0..1 over the first `blend` seconds
  const sceneAt = (scenes, t, blend = .45) => { let i = scenes.length - 1; while (i && scenes[i].t > t) i--; const s = scenes[i]; return { i, s, prev: scenes[Math.max(0, i - 1)], u: t - s.t, left: (scenes[i + 1] ? scenes[i + 1].t : Infinity) - t, k: i ? seg(t - s.t, 0, blend) : 1 }; };
  // One unbroken camera move. stops: [{ t: arrive, end: leave, value: real-world number, gap: pixels to the next stop }]
  // loopBy: time at which the camera is back at the first stop, for a video that loops
  const journey = (stops, loopBy) => { let y = 0; for (const s of stops) { s.pos = y; y += s.gap || 0; } const L = stops.length - 1, last = stops[L];
    const pos = t => { t = Math.max(0, t); if (loopBy && t >= last.end) return mix(last.pos, 0, seg(t, last.end, loopBy)); let i = L; while (i && stops[i].t > t) i--; return i === L || t <= stops[i].end ? stops[i].pos : mix(stops[i].pos, stops[i + 1].pos, seg(t, stops[i].end, stops[i + 1].t)); };
    const valueAt = p => { let i = L - 1; while (i > 0 && stops[i].pos > p) i--; return mix(stops[i].value, stops[i + 1].value, cl((p - stops[i].pos) / (stops[i].gap || 1))); };
    return t => { let i = L; while (i && stops[i].t > t) i--; const back = !!loopBy && t >= last.end, a = stops[i], b = back ? stops[0] : stops[Math.min(L, i + 1)], k = back ? seg(t, last.end, loopBy) : t > a.end && i < L ? seg(t, a.end, b.t) : 0, p = pos(t); return { i, u: t - a.t, pos: p, v: (pos(t + .01) - pos(t - .01)) / .02, value: valueAt(p), k, moving: k > 0 && k < 1, back, mix: key => mix(a[key], b[key], k) }; }; };

  // ---------- brushes: call use(ctx) first in every draw ----------
  let g; const use = ctx => { g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.lineCap = g.lineJoin = 'round'; return g; };
  const fill = c => { g.fillStyle = c; g.fill(); }, trace = p => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
  const circ = (x, y, r, c) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); fill(c); };
  const ell = (x, y, a, b, c, q = 0) => { g.beginPath(); g.ellipse(x, y, Math.abs(a), Math.abs(b), q, 0, TAU); fill(c); };
  const rr = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); fill(c); };
  const poly = (p, c) => { trace(p); g.closePath(); fill(c); };
  const line = (p, w, c) => { trace(p); g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const path = (d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };                       // filled SVG path string
  const curve = (d, w, c) => { g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
  const at = (x, y, scale, draw, turn = 0, flip = 1) => { if (!scale) return; g.save(); g.translate(x, y); if (turn) g.rotate(turn); g.scale(scale * flip, scale); draw(); g.restore(); };
  const inside = (d, draw) => { g.save(); g.clip(new Path2D(d)); draw(); g.restore(); };    // shade within a shape
  const fade = (a, draw) => { if (a <= 0) return; const o = g.globalAlpha; g.globalAlpha = o * cl(a); draw(); g.globalAlpha = o; };
  const down = (y0, y1, ...stops) => { const f = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); return f; };
  const glow = (x, y, r, rgb, a = 1) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${rgb},${a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const eye = (x, y, r, lx = 0, ly = 0, shut = 0, ink = '#14202e') => { if (shut) return line([[x - r, y], [x + r, y]], r * .45, ink); circ(x, y, r, '#fff'); circ(x + lx * r * .4, y + ly * r * .4, r * .58, ink); circ(x + lx * r * .4 - r * .2, y + ly * r * .4 - r * .22, r * .18, '#fff'); };
  const blink = (t, off = 0) => (t + off) % 2.7 < .12;

  // Specks that stream past and stretch with speed. pos and v come from journey(); axis 'y' or 'x'
  const specks = (t, { n = 50, pos = 0, v = 0, depth = 1, color = 'rgba(255,255,255,.35)', size = 7, seed = 0, axis = 'y', top = -1e9 } = {}) => { const long = axis === 'y' ? H : W, wide = axis === 'y' ? W : H, span = long + 400, st = cl(Math.abs(v) * .017 * depth, 0, 520); g.strokeStyle = color; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const a = rnd(i + seed) * wide + Math.sin(t + i) * 8, b = ((rnd(i + seed + 40) * span - pos * depth) % span + span) % span - 200; if (axis === 'y' && b < top) continue; g.lineWidth = size * (.5 + rnd(i + seed + 80)); g.beginPath(); if (axis === 'y') { g.moveTo(a, b - st / 2); g.lineTo(a, b + st / 2 + .1); } else { g.moveTo(b - st / 2, a); g.lineTo(b + st / 2 + .1, a); } g.stroke(); } };

  // Night, deep water, a cave: draw the scene fully lit, then call dark() to cover it and cut soft holes where light falls.
  // holes: [{ x, y, r, core, a }]   cones: [{ x, y, angle, spread, length }]
  let layer; const dark = (alpha, { color = '#020b16', holes = [], cones = [], beam = '255,236,165' } = {}) => { if (alpha <= .005) return; layer = layer || new OffscreenCanvas(W / 4, H / 4); const c = layer.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.globalAlpha = alpha; c.fillStyle = color; c.fillRect(0, 0, W, H); c.globalAlpha = 1; c.setTransform(.25, 0, 0, .25, 0, 0); c.globalCompositeOperation = 'destination-out';
    for (const { x, y, r, core = r * .3, a = 1 } of holes) { const f = c.createRadialGradient(x, y, core, x, y, r); f.addColorStop(0, `rgba(0,0,0,${cl(a)})`); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(0, 0, W, H); }
    for (const { x, y, angle, spread = .45, length = 1050 } of cones) for (let k = 0; k < 10; k++) { const w = spread * (1.4 - k * .09), f = c.createRadialGradient(x, y, 40, x, y, length); f.addColorStop(0, 'rgba(0,0,0,.3)'); f.addColorStop(.6, 'rgba(0,0,0,.25)'); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.beginPath(); c.moveTo(x - Math.cos(angle) * 60, y - Math.sin(angle) * 60); c.arc(x, y, length, angle - w, angle + w); c.closePath(); c.fill(); }
    g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(layer, 0, 0, W, H); g.globalCompositeOperation = 'screen'; for (const { x, y, angle, spread = .45, length = 1050 } of cones) { const f = g.createRadialGradient(x, y, 8, x, y, length * .9); f.addColorStop(0, `rgba(${beam},${.12 * alpha})`); f.addColorStop(.25, `rgba(${beam},${.036 * alpha})`); f.addColorStop(1, `rgba(${beam},0)`); g.fillStyle = f; for (let k = 0; k < 7; k++) { const w = spread * (1 - k * .09); g.beginPath(); g.moveTo(x, y); g.arc(x, y, length * .9, angle - w, angle + w); g.closePath(); g.fill(); } } g.restore(); };

  // ---------- words ----------
  // Big text with fixed-width digits, so a running counter does not jitter. Shrinks if wider than `max`
  const big = (text, { x = W / 2, y = 312, size = 176, font = 'Rubik', weight = 900, color = '#fff', ink = '#06203a', outline = size * .15, max = 960 } = {}) => { const face = s => g.font = `${weight} ${s}px "${font}", "Arial Black", sans-serif`, meas = () => { const d = g.measureText('0').width; return [...text].map(c => /\d/.test(c) ? d : g.measureText(c).width); }; face(size); let w = meas(), L = w.reduce((a, b) => a + b, 0); if (L > max) { size *= max / L; outline *= max / L; face(size); w = meas(); L = w.reduce((a, b) => a + b, 0); } g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.lineJoin = 'round'; for (const pass of outline ? [0, 1] : [1]) { let p = x - L / 2; [...text].forEach((c, i) => { if (pass) { g.fillStyle = color; g.fillText(c, p + w[i] / 2, y); } else { g.lineWidth = outline; g.strokeStyle = ink; g.strokeText(c, p + w[i] / 2, y); } p += w[i]; }); } };
  // caps: [[start, 'words'], ...]. Balanced lines, words pop in one by one. The first caption is complete at t = 0 (it is the thumbnail)
  const caption = (t, caps, { y = 505, size = 72, gap = size * 1.17, font = 'Rubik', weight = 800, color = '#fff', ink = '#06203a', outline = size * .26, max = 860 } = {}) => { let j = caps.length - 1; while (j && caps[j][0] > t) j--; const [t0, text] = caps[j]; if (!text || t < t0) return; const u = t - t0 + (j ? 0 : 1); g.font = `${weight} ${size}px "${font}", "Arial Black", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; const sp = g.measureText(' ').width, words = text.split(' '), total = g.measureText(text).width, want = Math.ceil(total / max); let rows; for (let m = total / want; m < max + 80; m += 10) { rows = [[]]; let w = 0; for (const s of words) { const q = g.measureText(s).width; if (w + q > m && rows[rows.length - 1].length) { rows.push([]); w = 0; } rows[rows.length - 1].push([s, q]); w += q + sp; } if (rows.length <= want) break; } for (const pass of outline ? [0, 1] : [1]) { let n = 0; rows.forEach((r, k) => { let x = W / 2 - (r.reduce((a, b) => a + b[1], 0) + sp * (r.length - 1)) / 2; for (const [s, q] of r) { const z = pop((u - n++ * .06) / .2), lift = size / 3; if (z > 0) { g.save(); g.translate(x + q / 2, y + k * gap - lift); g.scale(z, z); if (pass) { g.fillStyle = color; g.fillText(s, -q / 2, lift); } else { g.lineWidth = outline; g.strokeStyle = ink; g.strokeText(s, -q / 2, lift); } g.restore(); } x += q + sp; } }); } };

  // ---------- sound ----------
  // score(A) only lists notes. The list is then rendered in overlapping slices side by side, which is several times faster than one long pass
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const studio = () => { const ev = []; let muffle = [[0, 14000], [1e3, 14000]]; const A = {
    hz, rnd,
    tone: (type, f, t, d, vol, o = {}) => ev.push({ k: 'tone', type, f, t, d, vol, o }),            // o: to (slide), a (attack), vib + vd (wobble), band (goes through muffle), wet (echo 0..3)
    noise: (t, d, vol, type, f0, f1 = f0, q = 1, a = .005, o = {}) => ev.push({ k: 'noise', type, f: f0, f1, q, t, d, vol, o: { ...o, a } }),
    muffle: pts => muffle = pts,                                                                     // [[seconds, cutoff Hz], ...] for the band only
    pluck: (p, t, k = 1, d = .38) => { A.tone('triangle', hz(p), t, d, .24 * k, { band: 1 }); A.tone('sine', hz(p) * 2, t, d * .5, .1 * k, { band: 1 }); A.tone('square', hz(p) * 3, t, .05, .025 * k, { band: 1 }); },
    bass: (p, t, d = .3, k = 1) => { A.tone('triangle', hz(p), t, d, .34 * k, { wet: 0 }); A.tone('sine', hz(p) * 2, t, d * .7, .12 * k, { wet: 0 }); },  // the octave above keeps it audible on a phone
    bell: (p, t, k = 1, d = 1.3) => { A.tone('sine', hz(p), t, d, .17 * k); A.tone('sine', hz(p) * 2.76, t, d * .4, .05 * k); A.tone('sine', hz(p) * 5.4, t, d * .15, .025 * k); },
    horn: (p, t, d = .4, k = 1) => { A.tone('sawtooth', hz(p), t, d, .1 * k, { a: .04, wet: 2 }); A.tone('triangle', hz(p), t, d, .18 * k, { a: .04, wet: 2 }); },
    kick: (t, k = 1) => A.tone('sine', 150, t, .2, .5 * k, { to: 45, wet: 0 }), snap: (t, k = 1) => A.noise(t, .1, .15 * k, 'bandpass', 2100, 1600, 1.1), hat: (t, k = 1) => A.noise(t, .035, .07 * k, 'highpass', 7500),
    tick: (t, k = 1, f = 1700) => { A.tone('sine', f, t, .04, .16 * k, { wet: 0 }); A.noise(t, .02, .1 * k, 'bandpass', 4200, 3800, 3); },
    whoosh: (t, d = .8, k = 1, up = 1) => A.noise(t, d, .24 * k, 'bandpass', up ? 400 : 3200, up ? 3400 : 400, 1.2, d * .7),
    boom: (t, k = 1) => { A.tone('sine', 90, t, 1.8, .9 * k, { to: 26, wet: 0 }); A.noise(t, 1.6, .6 * k, 'lowpass', 1400, 60, .7); A.noise(t, .25, .35 * k, 'highpass', 1800, 700); },
    thud: (t, k = 1) => { A.kick(t, 1.3 * k); A.noise(t, .3, .3 * k, 'lowpass', 420, 90, .8); }, blub: (t, k = 1, f = 300) => A.tone('sine', f, t, .1, .15 * k, { to: f * 2.3 }), boing: (t, k = 1) => A.tone('sine', 240, t, .35, .22 * k, { to: 520, vib: 14, vd: .12 }),
    splash: (t, k = 1) => { A.noise(t, .9, .6 * k, 'bandpass', 2600, 500, .6, .01); A.noise(t, .5, .3 * k, 'highpass', 4000, 2500); }, scare: (t, k = 1) => { for (const p of [38, 44, 50, 56, 61]) A.tone('sawtooth', hz(p), t, .8, .16 * k); A.kick(t, 1.6 * k); A.noise(t, .4, .4 * k, 'lowpass', 2600, 300); },
    // One riff bar per chord. chords are MIDI triads; 120 bpm by default, so a bar is 2 s and beats fall on .5 s
    groove: (from, to, chords, k = 1, drums = 1, bpm = 120) => { const s = 30 / bpm, riff = [0, 2, 1, 2, 3, 2, 1, 2]; for (let q = 0; from + q * s < to - .01; q++) { const t = from + q * s, c = chords[(q >> 3) % chords.length], r = riff[q % 8]; A.pluck((r === 3 ? c[0] + 12 : c[r]) + 12, t, k * (q % 2 ? .75 : 1)); if (q % 8 === 0 || q % 8 === 3 || q % 8 === 6) A.bass(c[0] - (q % 8 === 6 ? 5 : 0) - 12, t, .32, k); if (drums) { if (q % 4 === 0) A.kick(t, .8 * k); if (q % 8 === 4) A.snap(t, k); A.hat(t, q % 2 ? 1 : .6); } } } };
    return { A, ev, muffle: () => muffle }; };
  const renderScore = async (score, dur, slices = 5) => { const { A, ev, muffle } = studio(); score(A); const rate = 44100, tail = 2.6, out = [0, 1].map(() => new Float32Array(Math.ceil(dur * rate))), M = muffle(), cut = t => { let i = 0; while (i < M.length - 2 && M[i + 1][0] < t) i++; const [a, b] = [M[i], M[i + 1] || M[i]], k = b[0] > a[0] ? cl((t - a[0]) / (b[0] - a[0])) : 0; return a[1] * (b[1] / a[1]) ** k; };
    const good = ev.filter(e => e.t < dur && e.t + e.d > 0 && isFinite(e.t + e.d + e.vol + e.f)).map(e => ({ ...e, t: Math.max(0, e.t) })), seed = n => { let s = 7 + n; return () => (s = (s * 16807) % 2147483647) / 2147483647 * 2 - 1; }, X = .04;
    await Promise.all(Array.from({ length: slices }, async (_, si) => { const a = dur * si / slices, b = Math.min(dur, dur * (si + 1) / slices + X), mine = good.filter(e => e.t + e.d > a - tail && e.t < b), t0 = Math.max(0, Math.min(a, ...mine.map(e => e.t))), ac = new OfflineAudioContext(2, Math.ceil((b - t0) * rate) + 64, rate), cp = ac.createDynamicsCompressor(), band = ac.createBiquadFilter(), vb = ac.createConvolver(), wet = ac.createGain(); cp.threshold.value = -15; cp.ratio.value = 3.5; cp.connect(ac.destination); band.type = 'lowpass'; band.Q.value = .8; band.frequency.setValueAtTime(cut(t0), 0); for (const [t, f] of M) if (t > t0 && t < b) band.frequency.exponentialRampToValueAtTime(f, t - t0); const after = M.find(m => m[0] >= b); if (after) band.frequency.exponentialRampToValueAtTime(cut(b), b - t0); band.connect(cp);
      const ir = ac.createBuffer(2, rate * 2.2, rate), nb = ac.createBuffer(1, rate * 2, rate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), r = seed(c + 1); for (let i = 0; i < d.length; i++) d[i] = r() * (1 - i / d.length) ** 3.2; } { const d = nb.getChannelData(0), r = seed(9); for (let i = 0; i < d.length; i++) d[i] = r(); } vb.buffer = ir; wet.gain.value = .25; wet.connect(vb).connect(cp);
      for (const e of mine) { const t = e.t - t0, o = e.o, env = ac.createGain(); env.gain.value = 0; let src; if (e.k === 'tone') { src = ac.createOscillator(); src.type = e.type; src.frequency.setValueAtTime(e.f, t); if (o.to) src.frequency.exponentialRampToValueAtTime(o.to, t + e.d); if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib; lg.gain.value = e.f * (o.vd || .03); l.connect(lg).connect(src.frequency); l.start(t); l.stop(t + e.d); } src.connect(env); src.start(t); } else { src = ac.createBufferSource(); src.buffer = nb; src.loop = true; const l = ac.createBiquadFilter(); l.type = e.type; l.Q.value = e.q; l.frequency.setValueAtTime(e.f, t); l.frequency.exponentialRampToValueAtTime(e.f1, t + e.d); src.connect(l).connect(env); src.start(t, rnd(e.t * 7.3 + e.f)); } src.stop(t + e.d + .02); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(e.vol, t + Math.min(o.a || .004, e.d * .9)); env.gain.exponentialRampToValueAtTime(.0006, t + e.d); env.connect(o.band ? band : cp); if (o.wet !== 0) { const w = ac.createGain(); w.gain.value = o.wet || 1; env.connect(w).connect(wet); } }
      const buf = await ac.startRendering(), i0 = Math.round(a * rate), i1 = Math.min(out[0].length, Math.round(b * rate)), off = Math.round((a - t0) * rate); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c), O = out[c]; for (let i = i0; i < i1; i++) { let w = 1; if (si && i < i0 + X * rate) w = (i - i0) / (X * rate); if (si < slices - 1 && i > i1 - X * rate) w = Math.min(w, (i1 - i) / (X * rate)); O[i] += (d[i - i0 + off] || 0) * w; } } }));
    return { rate, ch: out, notes: good.length }; };

  self.Kit = { W, H, TAU, cl, mix, ez, seg, pop, rnd, hx, table, sceneAt, journey, use, fill, circ, ell, rr, poly, line, path, curve, at, inside, fade, down, glow, eye, blink, specks, dark, big, caption, renderScore };
}
