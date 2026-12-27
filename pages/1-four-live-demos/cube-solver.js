// Two-phase Rubik's cube solver (Kociemba's method).
// Phase 1 brings the cube into the subgroup <U,D,R2,L2,F2,B2>; phase 2 finishes inside it.
// Runs in a worker on the page, and in Node for the tests.
(function (root) {
  const FACES = 'URFDLB';
  // One clockwise quarter turn of each face, as cubie permutations and orientations.
  const BASE = [
    { cp: [3,0,1,2,4,5,6,7], co: [0,0,0,0,0,0,0,0], ep: [3,0,1,2,4,5,6,7,8,9,10,11], eo: [0,0,0,0,0,0,0,0,0,0,0,0] },
    { cp: [4,1,2,0,7,5,6,3], co: [2,0,0,1,1,0,0,2], ep: [8,1,2,3,11,5,6,7,4,9,10,0], eo: [0,0,0,0,0,0,0,0,0,0,0,0] },
    { cp: [1,5,2,3,0,4,6,7], co: [1,2,0,0,2,1,0,0], ep: [0,9,2,3,4,8,6,7,1,5,10,11], eo: [0,1,0,0,0,1,0,0,1,1,0,0] },
    { cp: [0,1,2,3,5,6,7,4], co: [0,0,0,0,0,0,0,0], ep: [0,1,2,3,5,6,7,4,8,9,10,11], eo: [0,0,0,0,0,0,0,0,0,0,0,0] },
    { cp: [0,2,6,3,4,1,5,7], co: [0,1,2,0,0,2,1,0], ep: [0,1,10,3,4,5,9,7,8,2,6,11], eo: [0,0,0,0,0,0,0,0,0,0,0,0] },
    { cp: [0,1,3,7,4,5,2,6], co: [0,0,1,2,0,0,2,1], ep: [0,1,2,11,4,5,6,10,8,9,3,7], eo: [0,0,0,1,0,0,0,1,0,0,1,1] },
  ];

  const solved = () => ({ cp: [0,1,2,3,4,5,6,7], co: Array(8).fill(0), ep: [0,1,2,3,4,5,6,7,8,9,10,11], eo: Array(12).fill(0) });
  const mul = (a, b) => ({
    cp: b.cp.map(i => a.cp[i]), co: b.cp.map((i, k) => (a.co[i] + b.co[k]) % 3),
    ep: b.ep.map(i => a.ep[i]), eo: b.ep.map((i, k) => (a.eo[i] + b.eo[k]) % 2),
  });
  // Move m: face = m/3, turns = m%3 + 1 clockwise quarter turns.
  const MOVES = [];
  for (let f = 0; f < 6; f++) { let c = BASE[f]; for (let n = 0; n < 3; n++) { MOVES.push(c); c = mul(c, BASE[f]); } }
  const name = m => FACES[m / 3 | 0] + ['', '2', "'"][m % 3];
  const parse = s => s.trim().split(/\s+/).filter(Boolean).map(t => FACES.indexOf(t[0]) * 3 + (t[1] === '2' ? 1 : t[1] === "'" ? 2 : 0));
  const apply = (c, m) => mul(c, MOVES[m]);
  const isSolved = c => c.cp.every((v, i) => v === i) && c.ep.every((v, i) => v === i) && c.co.every(v => !v) && c.eo.every(v => !v);

  // Coordinates ------------------------------------------------------------
  const getTwist = c => { let r = 0; for (let i = 0; i < 7; i++) r = r * 3 + c.co[i]; return r; };
  const getFlip = c => { let r = 0; for (let i = 0; i < 11; i++) r = r * 2 + c.eo[i]; return r; };
  const maskRank = new Int16Array(4096).fill(-1), rankMask = [];
  for (let m = 0; m < 4096; m++) { let b = 0; for (let i = 0; i < 12; i++) b += m >> i & 1; if (b === 4) { maskRank[m] = rankMask.length; rankMask.push(m); } }
  const getSlice = c => { let m = 0; for (let i = 0; i < 12; i++) if (c.ep[i] > 7) m |= 1 << i; return maskRank[m]; };
  const permRank = (p, off, n, base) => { let r = 0; for (let i = 0; i < n; i++) { let k = 0; for (let j = i + 1; j < n; j++) if (p[off + j] < p[off + i]) k++; r = r * (n - i) + k; } return r; };
  const permAt = (r, n) => {
    const d = []; for (let i = 1; i <= n; i++) { d.unshift(r % i); r = r / i | 0; }
    const left = [...Array(n).keys()]; return d.map(k => left.splice(k, 1)[0]);
  };

  let T = null;
  const P2MOVES = [0,1,2, 4, 7, 9,10,11, 13, 16];

  function build() {
    if (T) return T;
    // Fill the quarter-turn columns, then compose them for half and reverse turns.
    const table = (size, make, get) => {
      const t = new Uint16Array(size * 18);
      for (let i = 0; i < size; i++) { const c = make(i); for (let f = 0; f < 6; f++) t[i * 18 + f * 3] = get(mul(c, BASE[f])); }
      for (let i = 0; i < size; i++) for (let f = 0; f < 6; f++) {
        const a = t[i * 18 + f * 3], b = t[a * 18 + f * 3];
        t[i * 18 + f * 3 + 1] = b; t[i * 18 + f * 3 + 2] = t[b * 18 + f * 3];
      }
      return t;
    };
    const twist = table(2187, i => { const c = solved(); let s = 0; for (let k = 6; k >= 0; k--) { c.co[k] = i % 3; s += c.co[k]; i = i / 3 | 0; } c.co[7] = (3 - s % 3) % 3; return c; }, getTwist);
    const flip = table(2048, i => { const c = solved(); let s = 0; for (let k = 10; k >= 0; k--) { c.eo[k] = i & 1; s += i & 1; i >>= 1; } c.eo[11] = s & 1; return c; }, getFlip);
    const slice = table(495, i => { const c = solved(), m = rankMask[i]; let a = 8, b = 0; for (let k = 0; k < 12; k++) c.ep[k] = m >> k & 1 ? a++ : b++; return c; }, getSlice);
    const cperm = table(40320, i => { const c = solved(); c.cp = permAt(i, 8); return c; }, c => permRank(c.cp, 0, 8));
    // Phase 2 only: ten moves keep the slice edges in the slice.
    const quarterOk = [0, 3];
    const p2 = (size, make, get) => {
      const t = new Uint16Array(size * 10);
      for (let i = 0; i < size; i++) { const c = make(i); P2MOVES.forEach((m, k) => { t[i * 10 + k] = get(mul(c, MOVES[m])); }); }
      return t;
    };
    const eperm = p2(40320, i => { const c = solved(); permAt(i, 8).forEach((v, k) => c.ep[k] = v); return c; }, c => permRank(c.ep, 0, 8));
    const sperm = p2(24, i => { const c = solved(); permAt(i, 4).forEach((v, k) => c.ep[8 + k] = v + 8); return c; }, c => permRank(c.ep, 8, 4));

    // Pruning tables: exact distance to the goal for each pair of coordinates.
    const prune = (n1, n2, step, nm, start) => {
      const d = new Int8Array(n1 * n2).fill(-1); let front = [start], depth = 0; d[start] = 0;
      while (front.length) {
        const next = []; depth++;
        for (const s of front) { const a = s / n2 | 0, b = s % n2; for (let m = 0; m < nm; m++) { const k = step(a, b, m); if (d[k] < 0) { d[k] = depth; next.push(k); } } }
        front = next;
      }
      return d;
    };
    const s0 = getSlice(solved());
    const pTwist = prune(495, 2187, (a, b, m) => slice[a * 18 + m] * 2187 + twist[b * 18 + m], 18, s0 * 2187);
    const pFlip = prune(495, 2048, (a, b, m) => slice[a * 18 + m] * 2048 + flip[b * 18 + m], 18, s0 * 2048);
    const pCorn = prune(24, 40320, (a, b, m) => sperm[a * 10 + m] * 40320 + cperm[b * 18 + P2MOVES[m]], 10, 0);
    const pEdge = prune(24, 40320, (a, b, m) => sperm[a * 10 + m] * 40320 + eperm[b * 10 + m], 10, 0);
    return T = { twist, flip, slice, cperm, eperm, sperm, pTwist, pFlip, pCorn, pEdge, s0 };
  }

  // Search -----------------------------------------------------------------
  function solve(cube, { ms = 1500, target = 0, onBetter } = {}) {
    const t = build(), t0 = Date.now(); let nodes = 0, best = null, bestLen = 31, stop = false;
    if (isSolved(cube)) return { moves: [], nodes: 0, ms: 0 };
    const path = [], path2 = [];
    const bad = (m, last) => { const f = m / 3 | 0; return last >= 0 && (f === last || f + 3 === last); }; // never X X, and only one order for opposite faces

    const phase2 = (c, e, s, left, last) => {
      nodes++;
      const k = Math.max(t.pCorn[s * 40320 + c], t.pEdge[s * 40320 + e]);
      if (k > left) return false; if (k === 0 && left === 0) return true; if (left === 0) return false;
      for (let i = 0; i < 10; i++) {
        const m = P2MOVES[i]; if (bad(m, last)) continue;
        path2.push(m);
        if (phase2(t.cperm[c * 18 + m], t.eperm[e * 10 + i], t.sperm[s * 10 + i], left - 1, m / 3 | 0)) return true;
        path2.pop();
      }
      return false;
    };
    const finish = () => {
      let c = cube; for (const m of path) c = mul(c, MOVES[m]);
      const cp = permRank(c.cp, 0, 8), ep = permRank(c.ep, 0, 8), sp = permRank(c.ep, 8, 4), last = path.length ? path[path.length - 1] / 3 | 0 : -1;
      const max = Math.min(11, bestLen - 1 - path.length), from = Math.max(t.pCorn[sp * 40320 + cp], t.pEdge[sp * 40320 + ep]);
      for (let d = from; d <= max; d++) {
        path2.length = 0;
        if (phase2(cp, ep, sp, d, last)) { best = path.concat(path2); bestLen = best.length; onBetter && onBetter(bestLen); if (bestLen <= target) stop = true; return; }
        if (Date.now() - t0 > ms && best) { stop = true; return; }
      }
    };
    const phase1 = (tw, fl, sl, left, last) => {
      if (stop) return;
      if ((++nodes & 4095) === 0 && best && Date.now() - t0 > ms) { stop = true; return; }
      const k = Math.max(t.pTwist[sl * 2187 + tw], t.pFlip[sl * 2048 + fl]);
      if (k > left) return;
      if (left === 0) { finish(); return; }
      for (let m = 0; m < 18; m++) {
        if (bad(m, last)) continue;
        path.push(m); phase1(t.twist[tw * 18 + m], t.flip[fl * 18 + m], t.slice[sl * 18 + m], left - 1, m / 3 | 0); path.pop();
        if (stop) return;
      }
    };
    const a = getTwist(cube), b = getFlip(cube), c = getSlice(cube);
    for (let d = 0; d <= 20 && !stop && d < bestLen; d++) phase1(a, b, c, d, -1);
    return { moves: best, nodes, ms: Date.now() - t0 };
  }

  const api = { solved, apply, solve, build, isSolved, name, parse, MOVES, FACES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CubeSolver = api;
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    root.onmessage = e => {
      if (e.data.build) { const s = Date.now(); build(); root.postMessage({ ready: Date.now() - s }); return; }
      root.postMessage({ id: e.data.id, ...solve(e.data.cube, e.data.opt) });
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
