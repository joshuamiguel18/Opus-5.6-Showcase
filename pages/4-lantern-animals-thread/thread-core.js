// One thread, many nails: at every nail, try all the others and take the line that brings the picture closest.
{
  const N = 380; // working size in pixels
  const nailAt = (i, n, r, c) => { const a = i / n * Math.PI * 2; return [c + Math.sin(a) * r, c - Math.cos(a) * r]; };
  let table = null; // pixel lists for every pair of nails, kept while the number of nails stays the same
  const lines = n => {
    if (table?.n === n) return table; const c = (N - 1) / 2, P = Array.from({ length: n }, (_, i) => nailAt(i, n, c - 1, c)), start = new Int32Array(n * n + 1), px = []; let total = 0; const buf = new Int32Array(n * n * N >> 1);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { start[a * n + b] = total; if (b <= a) continue; const [x0, y0] = P[a], [x1, y1] = P[b], L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= L; i++) buf[total++] = Math.round(x0 + (x1 - x0) * i / L) + N * Math.round(y0 + (y1 - y0) * i / L); }
    start[n * n] = total; return table = { n, start, px: buf };
  };
  // dark: how much ink each pixel wants, 0 to 1
  const begin = (dark, nails, weight = .12) => {
    const T = lines(nails), R = Float32Array.from(dark), used = new Uint8Array(nails * nails), seq = [0], gap = Math.max(6, nails >> 4), c = (N - 1) / 2; for (let i = 0; i < R.length; i++) if (Math.hypot(i % N - c, (i / N | 0) - c) > c) R[i] = 0; let at = 0, done = false, e0 = 0, e1; for (const v of R) e0 += v * v; e1 = e0;
    const step = () => {
      if (done) return -1; let best = 0, to = -1; for (let d = gap; d <= nails - gap; d++) { const b = (at + d) % nails, k = at < b ? at * nails + b : b * nails + at; if (used[k] > 1) continue; const s = T.start[k], e = T.start[k + 1]; let sum = 0; for (let i = s; i < e; i++) sum += R[T.px[i]]; const gain = sum / (e - s) - weight * .5; if (gain > best) { best = gain; to = b; } }
      if (to < 0) { done = true; return -1; } const k = at < to ? at * nails + to : to * nails + at; used[k]++; for (let i = T.start[k]; i < T.start[k + 1]; i++) { const v = R[T.px[i]]; R[T.px[i]] = v - weight; e1 += weight * weight - 2 * weight * v; } seq.push(to); at = to; return to; };
    return { step, seq, get done() { return done; }, get match() { return 1 - Math.sqrt(Math.max(0, e1) / (e0 || 1)); }, nails };
  };
  // how much thread it takes, in metres, on a board of the given width
  const length = (seq, nails, width = .6) => { let m = 0; for (let i = 1; i < seq.length; i++) m += width * Math.abs(Math.sin((seq[i] - seq[i - 1]) / nails * Math.PI)); return m; };
  globalThis.Wind = { N, begin, nailAt, length };
}
