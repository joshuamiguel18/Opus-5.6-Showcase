// Rockets, their tiny brains, and the rule that improves the brains.
// No drawing here, so the same code runs in the page and in a test.
(root => {
  const HID = 6, STEER = 4 * HID + HID, GENES = STEER + 5 * HID + HID + 1, N = 144, DT = 1 / 30, DROPS = 5;
  const WORLDS = { mars: { g: 3.7, engine: 11.5 }, earth: { g: 9.8, engine: 22 }, moon: { g: 1.62, engine: 7 } };
  const FUEL = 9, PAD = 5.2, LIMIT = 17;   // seconds of full engine, pad radius m, longest flight s
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const bell = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // One rocket: x and z across the ground, y up, tilt a (towards x) and b (towards z).
  const start = r => ({ x: (r() - .5) * 30, z: (r() - .5) * 30, y: 118 + r() * 22, vx: (r() - .5) * 7, vz: (r() - .5) * 7, vy: -10 - r() * 6, a: (r() - .5) * .5, b: (r() - .5) * .5, wa: 0, wb: 0, fuel: FUEL, th: 0, ga: 0, gb: 0, t: 0, end: 0, why: '', hitV: 0, gust: r() * 9 });

  // Two small halves. Steering looks along one direction at a time and is used for both, and it has no
  // built-in lean, so what it learns on the left also works on the right. The engine half looks at height.
  const seeS = new Float64Array(4), hidS = new Float64Array(HID), seeE = new Float64Array(4), hidE = new Float64Array(HID);
  const steer = (w, o, x, v, a, s) => {
    seeS[0] = clamp(x / 12, -3, 3); seeS[1] = clamp(v / 5, -3, 3); seeS[2] = clamp(a / .2, -3, 3); seeS[3] = clamp(s / .5, -3, 3); let k = o, sum = 0;
    for (let h = 0; h < HID; h++) { hidS[h] = Math.tanh(w[k] * seeS[0] + w[k + 1] * seeS[1] + w[k + 2] * seeS[2] + w[k + 3] * seeS[3]); sum += hidS[h] * w[o + 4 * HID + h]; k += 4; } return Math.tanh(sum);
  };
  const burn = (w, o, y, vy, off, tilt) => {
    seeE[0] = Math.sqrt(Math.max(0, y) / 30); seeE[1] = clamp(vy / 8, -4, 4); seeE[2] = off / 12; seeE[3] = tilt / .3; let k = o + STEER, sum = 0; const q = k + 5 * HID;
    for (let h = 0; h < HID; h++) { hidE[h] = Math.tanh(w[k] * seeE[0] + w[k + 1] * seeE[1] + w[k + 2] * seeE[2] + w[k + 3] * seeE[3] + w[k + 4]); sum += hidE[h] * w[q + h]; k += 5; } return 1 / (1 + Math.exp(-sum - w[q + HID]));
  };

  // stick: {steer, engine} when a person flies, otherwise the brain at w[o…] flies.
  const step = (s, w, o, env, stick) => {
    if (s.end) return; let th, ga, gb;
    if (stick) { th = stick.engine; ga = clamp((stick.steer * .3 - s.a) * 2.4 - s.wa * 1.5, -1, 1); gb = clamp(-s.b * 2.4 - s.wb * 1.5 - 0, -1, 1); }
    else { gb = steer(w, o, s.z, s.vz, s.b, s.wb); ga = steer(w, o, s.x, s.vx, s.a, s.wa); th = burn(w, o, s.y, s.vy, Math.hypot(s.x, s.z), Math.hypot(s.a, s.b)); }
    if (th < .12) th = 0; if (s.fuel <= 0 || s.lost) th = ga = gb = 0; s.fuel -= th * DT; s.th += (th - s.th) * .45; s.ga = ga; s.gb = gb;
    const wx = (env.push || 0) * (1 + .5 * Math.sin(s.t * 1.7 + s.gust)), wz = (env.push || 0) * .35 * Math.sin(s.t * 1.1 + s.gust * 2), F = s.th * env.engine, ca = Math.cos(s.a), cb = Math.cos(s.b);
    s.wa += (ga * (.9 + s.th * 2.2) - s.wa * .9) * DT; s.wb += (gb * (.9 + s.th * 2.2) - s.wb * .9) * DT; s.a += s.wa * DT; s.b += s.wb * DT;
    s.vx += (F * Math.sin(s.a) + wx) * DT; s.vz += (F * Math.sin(s.b) + wz) * DT; s.vy += (F * ca * cb - env.g) * DT; s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT; s.t += DT;
    const off = Math.hypot(s.x, s.z), tilt = Math.hypot(s.a, s.b), side = Math.hypot(s.vx, s.vz);
    if (tilt > 1.7) s.lost = 1;
    if (s.y <= 0) { s.hitV = -s.vy; const ok = s.hitV < 3.4 && side < 2.2 && tilt < .22 && off < PAD; s.end = ok ? 1 : 2; s.why = ok ? 'landed' : s.lost ? 'tumbled' : s.hitV >= 3.4 ? 'too fast' : off >= PAD ? 'missed the pad' : 'tipped over'; s.y = 0; }
    else if ((s.t > LIMIT && !s.lost) || s.y > 230 || off > 140) { s.end = 3; s.why = 'never came down'; }
  };
  // How good was that? Soft, straight and near the middle is best.
  const score = s => {
    const off = Math.hypot(s.x, s.z), tilt = Math.hypot(s.a, s.b), v = Math.hypot(s.vx, s.vy, s.vz); if (s.end === 1) return 10 + 2 * (1 - off / PAD) + (1 - s.hitV / 3.4) + s.fuel / FUEL;
    return 8 - Math.min(60, off) / 7 - Math.min(60, Math.max(0, v - 1.5)) / 4 - Math.min(3, tilt) * 3 - (s.lost ? 4 : 0) - (s.end === 3 ? 5 + s.y / 25 : 0);
  };

  const MU = N / 4, WT = Array.from({ length: MU }, (_, i) => Math.log(MU + .5) - Math.log(i + 1)); { const s = WT.reduce((a, b) => a + b); WT.forEach((v, i) => { WT[i] = v / s; }); }
  const MUE = 1 / WT.reduce((a, b) => a + b * b, 0), CS = (MUE + 2) / (GENES + MUE + 5), DS = 1 + CS + 2 * Math.max(0, Math.sqrt((MUE - 1) / (GENES + 1)) - 1), CC = 4 / (GENES + 4), C1 = 2 / ((GENES + 1.3) ** 2 + MUE) * (GENES + 2) / 3, CM = Math.min(1 - C1, 2 * (MUE - 2 + 1 / MUE) / ((GENES + 2) ** 2 + MUE) * (GENES + 2) / 3);

  // The school: 144 brains fly the same five practice drops, then the class moves towards its best quarter.
  class School {
    constructor(seed = 1, world = 'mars') { const z = v => new Float64Array(GENES).fill(v); this.r = rng(seed); this.sigma = 1.2; this.w = new Float64Array(N * GENES); this.mean = z(0); this.dev = z(1); this.ps = z(0); this.pc = z(0); this.gen = 1; this.env = { ...WORLDS[world], push: 0 }; this.hist = []; this.breed(); }
    // new conditions: keep what was learned, but start experimenting again
    move(world, push) { Object.assign(this.env, WORLDS[world], { push }); this.sigma = Math.max(this.sigma, .5); this.breed(); }
    breed() { const r = this.r; for (let i = 0; i < N; i++) for (let k = 0; k < GENES; k++) this.w[i * GENES + k] = this.mean[k] + this.sigma * this.dev[k] * bell(r); this.seeds = Array.from({ length: DROPS }, () => Math.floor(r() * 1e9)); this.sum = new Float64Array(N); this.done = 0; this.ok = 0; }
    // practise for about ms milliseconds; true when one whole try is finished
    practise(ms) {
      const t0 = Date.now(); while (this.done < N * DROPS) { const i = Math.floor(this.done / DROPS), s = start(rng(this.seeds[this.done++ % DROPS])); while (!s.end) step(s, this.w, i * GENES, this.env); this.sum[i] += score(s); if (s.end === 1) this.ok++; if (Date.now() - t0 >= ms) break; }
      if (this.done < N * DROPS) return false; this.learn(); return true;
    }
    // Separable CMA-ES: move the class towards its best quarter, and widen or narrow the search in each direction.
    learn() {
      const n = GENES, landed = this.ok / (N * DROPS), rank = Array.from(this.sum.keys()).sort((a, b) => this.sum[b] - this.sum[a]), old = this.mean.slice(); this.hist.push(landed);
      for (let k = 0; k < n; k++) { let m = 0; for (let j = 0; j < MU; j++) m += WT[j] * this.w[rank[j] * n + k]; this.mean[k] = m; }
      let len = 0; for (let k = 0; k < n; k++) { const y = (this.mean[k] - old[k]) / this.sigma; this.ps[k] = (1 - CS) * this.ps[k] + Math.sqrt(CS * (2 - CS) * MUE) * y / this.dev[k]; this.pc[k] = (1 - CC) * this.pc[k] + Math.sqrt(CC * (2 - CC) * MUE) * y; len += this.ps[k] ** 2; }
      for (let k = 0; k < n; k++) { let v = 0; for (let j = 0; j < MU; j++) v += WT[j] * ((this.w[rank[j] * n + k] - old[k]) / this.sigma) ** 2; this.dev[k] = Math.sqrt(clamp((1 - C1 - CM) * this.dev[k] ** 2 + C1 * this.pc[k] ** 2 + CM * v, 1e-4, 25)); }
      // once a fair share can land, wild ideas cost more than they teach
      this.sigma = landed > .18 ? Math.max(.12, this.sigma * .86) : clamp(this.sigma * Math.exp(CS / DS * (Math.sqrt(len) / Math.sqrt(n) - 1)), .05, 2); this.gen++; this.breed();
    }
  }
  root.Fly = { N, GENES, HID, STEER, DT, PAD, WORLDS, FUEL, School, start, step, score, steer, burn, seeS, hidS, seeE, hidE, rng };
})(typeof self !== 'undefined' ? self : globalThis);
