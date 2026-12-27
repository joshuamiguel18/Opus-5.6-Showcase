// Finds a cloud of cubes with three chosen shadows. No drawing here.
(root => {
  const { hypot, sin, cos, abs, max, min, PI } = Math;
  // Floor shapes, drawn pointing up in a -1…1 square.
  const SHAPES = {
    heart: (x, y) => { const a = x * 1.18, b = y * 1.12 + .12; return (a * a + b * b - .72) ** 3 - a * a * b * b * b * 1.35 <= 0; },
    star: (x, y) => { const r = hypot(x, y), t = Math.atan2(x, y), s = PI / 5, u = abs(((t % (2 * s)) + 3 * s) % (2 * s) - s), k = .5; return r * (cos(u) + sin(u) * (1 / k - cos(s)) / sin(s)) <= 1; },
    moon: (x, y) => hypot(x, y) < .95 && hypot(x - .46, y - .3) > .74
  };
  // Turn the shape so that its top points into the corner of the room, then stretch it to fill the footprint.
  const mask = (name, w, d) => {
    const f = SHAPES[name], q = Math.SQRT1_2, at = (x, z) => f((x - z) * q, (-x - z) * q); let x0 = 9, x1 = -9, z0 = 9, z1 = -9;
    for (let x = -1.5; x <= 1.5; x += .02) for (let z = -1.5; z <= 1.5; z += .02) if (at(x, z)) { x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z); }
    const m = new Uint8Array(w * d); for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) m[i * d + k] = at(x0 + (i + .5) / w * (x1 - x0), z1 - (k + .5) / d * (z1 - z0)) ? 1 : 0; return m;
  };

  // A and B are {w, d: Uint8Array(w * rows)} with row 0 at the top. Returns [x, row, z, …] and how good the fit is.
  const solve = (A, B, rows, shape, seed = 1) => {
    const w = A.w, d = B.w, F = mask(shape, w, d), full = new Uint8Array(rows * w * d), out = [], hitA = new Uint8Array(w * rows), hitB = new Uint8Array(d * rows);
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, ph = rnd() * 9;
    const put = (x, y, z) => { const k = (y * w + x) * d + z; if (full[k]) return; full[k] = 1; out.push(x, y, z); hitA[y * w + x] = 1; hitB[y * d + z] = 1; };
    // the cubes try to lie on a gently rolling sheet, so the cloud has a shape of its own
    const sheet = (x, z) => { const u = x / w, v = z / d; return rows * (.5 + .27 * sin(u * 5.2 + ph) * cos(v * 4.4 - ph) + .2 * sin((u + v) * 3.4 + ph * 2)); };
    let hole = 0, area = 0, spill = 0;
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) if (F[x * d + z]) {
      area++; const t = Math.round(sheet(x, z)); let y = -1; for (let r = 0; r < rows && y < 0; r++) for (const q of [t - r, t + r]) if (q >= 0 && q < rows && A.d[q * w + x] && B.d[q * d + z]) { y = q; break; }
      if (y < 0) hole++; else put(x, y, z);
    }
    // steps from each cell to the floor shape
    const far = new Float32Array(w * d); for (let i = 0; i < far.length; i++) far[i] = F[i] ? 0 : 999;
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) { const k = x * d + z; if (x) far[k] = min(far[k], far[k - d] + 1); if (z) far[k] = min(far[k], far[k - 1] + 1); }
    for (let x = w - 1; x >= 0; x--) for (let z = d - 1; z >= 0; z--) { const k = x * d + z; if (x < w - 1) far[k] = min(far[k], far[k + d] + 1); if (z < d - 1) far[k] = min(far[k], far[k + 1] + 1); }
    const roll = new Float32Array(w * d); for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) roll[x * d + z] = sheet(x, z);
    for (let y = 0; y < rows; y++) {
      const X = [], Z = []; for (let x = 0; x < w; x++) if (A.d[y * w + x]) X.push(x); for (let z = 0; z < d; z++) if (B.d[y * d + z]) Z.push(z);
      // a row that only one word has (an accent, say) borrows a single column of the other word
      if (X.length && !Z.length) Z.push(d >> 1); if (Z.length && !X.length) X.push(w >> 1);
      const fill = (list, other, hit, wide, cell) => { for (const p of list) { if (hit[y * wide + p]) continue; let best = null, bc = 1e9; for (const o of other) { const [x, z] = cell(p, o), k = x * d + z, c = (F[k] ? 0 : 1000 + 50 * far[k]) + abs(roll[k] - y) + rnd() * 1.5; if (c < bc) { bc = c; best = [x, z]; } } if (bc >= 1000) spill++; put(best[0], y, best[1]); } };
      fill(X, Z, hitA, w, (p, o) => [p, o]); fill(Z, X, hitB, d, (p, o) => [o, p]);
    }
    return { cells: Int16Array.from(out), w, d, rows, hole: hole / area, spill: spill / area };
  };
  root.Shade = { solve, mask, SHAPES };
})(typeof self !== 'undefined' ? self : globalThis);
