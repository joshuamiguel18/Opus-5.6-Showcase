// Cars that learn to drive by evolution. No drawing in here: the page and the tests share this file.
// World is 1000 x 600. A track is a closed centre line with a fixed road width.
(function (root) {
  const W = 1000, H = 600, HALF = 31, STEP = 6, CELL = 5, GW = W / CELL, GH = H / CELL;
  const RAYS = [-1.45, -.8, -.36, 0, .36, .8, 1.45], REACH = 230;
  const NI = RAYS.length + 1, NH = 8, NO = 2, GENES = (NI + 1) * NH + (NH + 1) * NO;
  const POP = 48, DT = 1 / 60;

  // Named tracks, as control points of a closed curve.
  const TRACKS = {
    Bean: [[190,150],[420,95],[640,150],[850,110],[915,290],[820,480],[600,440],[430,500],[190,500],[90,320]],
    Hairpins: [[110,110],[300,75],[400,190],[400,370],[500,440],[590,350],[590,170],[700,75],[880,110],[915,300],[860,500],[640,530],[340,525],[120,500],[215,330]],
    Star: [[500,65],[600,205],[890,165],[735,320],[890,510],[610,440],[500,545],[390,440],[110,510],[265,320],[110,165],[400,205]],
  };

  const curve = pts => { // closed Catmull-Rom
    const out = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n];
      for (let k = 0; k < 16; k++) { const t = k / 16, u = t * t, v = u * t; out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v))); }
    }
    return out;
  };
  const resample = (pts, step) => { // even spacing round a closed line
    const n = pts.length, cum = [0]; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = cum[n], m = Math.max(8, Math.round(L / step)), out = []; let j = 0;
    for (let i = 0; i < m; i++) { const s = i * L / m; while (cum[j + 1] < s) j++; const a = pts[j], b = pts[(j + 1) % n], t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    return { pts: out, L };
  };
  const smooth = (pts, r) => { const n = pts.length; for (let k = 0; k < r; k++) pts = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); return pts; };

  function makeTrack(raw, drawn) {
    let line = drawn ? smooth(resample(raw, STEP).pts, 60) : curve(raw);
    line = line.map(p => [Math.min(W - HALF - 8, Math.max(HALF + 8, p[0])), Math.min(H - HALF - 8, Math.max(HALF + 8, p[1]))]);
    const { pts, L } = resample(line, STEP), n = pts.length;
    if (L < 700) return null;
    // Distance from every grid cell to the centre line, so a car can feel the road edge quickly.
    const d = new Float32Array(GW * GH).fill(1e6);
    for (const [x, y] of pts) {
      const cx = x / CELL | 0, cy = y / CELL | 0, r = 11;
      for (let j = Math.max(0, cy - r); j <= Math.min(GH - 1, cy + r); j++) for (let i = Math.max(0, cx - r); i <= Math.min(GW - 1, cx + r); i++) {
        const q = Math.hypot((i + .5) * CELL - x, (j + .5) * CELL - y), k = j * GW + i; if (q < d[k]) d[k] = q;
      }
    }
    return { pts, L, n, d, ds: L / n };
  }
  const room = (tr, x, y) => { // distance to the road edge; negative means off the road
    if (x < 0 || y < 0 || x >= W || y >= H) return -99;
    const fx = Math.max(0, Math.min(GW - 1.001, x / CELL - .5)), fy = Math.max(0, Math.min(GH - 1.001, y / CELL - .5)), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, d = tr.d, k = j * GW + i;
    return HALF - ((d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + GW] * (1 - u) + d[k + GW + 1] * u) * v);
  };
  const ray = (tr, x, y, a) => { const c = Math.cos(a), s = Math.sin(a); let t = 0; for (let k = 0; k < 40 && t < REACH; k++) { const r = room(tr, x + c * t, y + s * t); if (r < 1) break; t += Math.max(r, 2); } return Math.min(t, REACH); };

  const gauss = R => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());

  class Sim {
    constructor(track, R = Math.random) { this.R = R; this.setTrack(track); this.forget(); }
    setTrack(t) { this.track = t; this.gen = this.gen || 1; this.best = 0; this.lap = Infinity; this.hist = []; this.crash = []; this.solvedAt = 0; if (this.brains) this.spawn(); }
    forget() { this.gen = 1; this.best = 0; this.lap = Infinity; this.hist = []; this.crash = []; this.solvedAt = 0; this.brains = Array.from({ length: POP }, () => Float32Array.from({ length: GENES }, () => gauss(this.R) * .9)); this.spawn(); }
    spawn() {
      const t = this.track, [x, y] = t.pts[0], q = t.pts[3]; this.time = 0; this.limit = 6 + t.L / 62;
      const a = Math.atan2(q[1] - y, q[0] - x);
      this.cars = this.brains.map((g, i) => ({ g, x, y, a, v: 40, i: 0, prog: 0, mark: 0, markT: 0, alive: true, done: 0, steer: 0, rays: new Float32Array(RAYS.length), id: i }));
      this.lead = this.cars[0];
    }
    think(c) {
      const g = c.g, h = this.h || (this.h = new Float32Array(NH)); let k = 0;
      for (let r = 0; r < RAYS.length; r++) c.rays[r] = ray(this.track, c.x, c.y, c.a + RAYS[r]);
      for (let j = 0; j < NH; j++) { let s = g[k++]; for (let r = 0; r < RAYS.length; r++) s += g[k++] * (c.rays[r] / 100 - .6); s += g[k++] * (c.v / 130 - 1); h[j] = Math.tanh(s); }
      let a = g[k++]; for (let j = 0; j < NH; j++) a += g[k++] * h[j];
      let b = g[k++]; for (let j = 0; j < NH; j++) b += g[k++] * h[j];
      c.steer = Math.tanh(a); c.gas = Math.tanh(b);
    }
    step() {
      const t = this.track; this.time += DT; let live = 0, lead = null;
      for (const c of this.cars) {
        if (!c.alive || c.done) continue;
        this.think(c);
        c.v = Math.max(12, Math.min(300, c.v + (c.gas > 0 ? c.gas * 170 : c.gas * 330) * DT - c.v * .18 * DT));
        c.a += c.steer * Math.min(3.6, 560 / c.v) * Math.min(1, c.v / 45) * DT; // grip: the faster it goes, the wider it turns
        c.x += Math.cos(c.a) * c.v * DT; c.y += Math.sin(c.a) * c.v * DT;
        // Nearest point on the centre line, searched only near where the car already was.
        let bi = c.i, bd = 1e9; for (let k = -3; k <= 5; k++) { const q = (c.i + k + t.n) % t.n, p = t.pts[q], e = (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2; if (e < bd) { bd = e; bi = c.i + k; } }
        c.prog += (bi - c.i) * t.ds; c.i = (bi + t.n) % t.n;
        if (bd > HALF * HALF || c.prog < -30) { c.alive = false; this.crash.push([c.x, c.y]); }
        if (this.time - c.markT > 1.2) { if (c.prog - c.mark < 18) c.alive = false; c.mark = c.prog; c.markT = this.time; }
        if (c.prog >= t.L) { c.done = this.time; if (c.done < this.lap) this.lap = c.done; if (!this.solvedAt) this.solvedAt = this.gen; }
        if (c.alive && !c.done) { live++; if (!lead || c.prog > lead.prog) lead = c; }
      }
      if (lead && (!this.lead.alive || this.lead.done || lead.prog > this.lead.prog + 14)) this.lead = lead;
      if (this.crash.length > 900) this.crash.splice(0, this.crash.length - 900);
      if (!live || this.time > this.limit) { this.breed(); return true; }
      return false;
    }
    breed() {
      const t = this.track, R = this.R, fit = c => c.done ? t.L * (1 + 12 / c.done) : c.prog;
      const s = this.cars.slice().sort((a, b) => fit(b) - fit(a)), top = Math.min(1, s[0].prog / t.L);
      this.best = Math.max(this.best, top); this.hist.push(top); this.finished = s.filter(c => c.done).length;
      const pick = () => { let b = POP; for (let i = 0; i < 4; i++) b = Math.min(b, R() * POP | 0); return s[b].g; };
      const power = top >= 1 ? .22 : .42, next = s.slice(0, 4).map(c => c.g);
      while (next.length < POP) {
        const a = pick(), b = R() < .5 ? pick() : a, rate = R() < .3 ? .4 : .12;
        next.push(a.map((v, i) => { const w = R() < .5 ? v : b[i]; return R() < rate ? w + gauss(R) * power : w; }));
      }
      this.brains = next; this.gen++; this.spawn();
    }
  }
  const api = { W, H, HALF, RAYS, TRACKS, POP, DT, GENES, makeTrack, Sim };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Cars = api;
})(typeof self !== 'undefined' ? self : globalThis);
