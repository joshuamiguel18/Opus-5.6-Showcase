// The measuring part of the video checker: loudness (ITU-R BS.1770), silence, sudden changes, still stretches, loop and cover picks.
{
  const db = x => x > 0 ? 10 * Math.log10(x) : -Infinity;
  // Loudness as streaming apps measure it: weight the sound like an ear, average 0.4 s blocks, ignore the quiet ones
  const loudness = (ch, rate) => {
    const pre = (() => { const f = 1681.974450955533, G = 3.999843853973347, Q = .7071752369554196, K = Math.tan(Math.PI * f / rate), Vh = 10 ** (G / 20), Vb = Vh ** .4996667741545416, a = 1 + K / Q + K * K; return [(Vh + Vb * K / Q + K * K) / a, 2 * (K * K - Vh) / a, (Vh - Vb * K / Q + K * K) / a, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a]; })();
    const hp = (() => { const f = 38.13547087602444, Q = .5003270373238773, K = Math.tan(Math.PI * f / rate), a = 1 + K / Q + K * K; return [1, -2, 1, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a]; })();
    const hop = Math.round(rate * .1), n = ch[0].length, slots = Math.max(1, Math.ceil(n / hop)), pow = new Float64Array(slots), top = new Float64Array(slots); let peak = 0;
    for (const d of ch.length > 2 ? ch.slice(0, 2) : ch) { let a1 = 0, a2 = 0, b1 = 0, b2 = 0; const [p0, p1, p2, p3, p4] = pre, [, , , h3, h4] = hp;
      for (let i = 0, s = 0, left = hop; i < n; i++) { const x = d[i], A = Math.abs(x); if (A > top[s]) top[s] = A; const w = x - p3 * a1 - p4 * a2, y = p0 * w + p1 * a1 + p2 * a2; a2 = a1; a1 = w; const v = y - h3 * b1 - h4 * b2, z = v - 2 * b1 + b2; b2 = b1; b1 = v; pow[s] += z * z; if (!--left) { s++; left = hop; } } }
    for (const v of top) if (v > peak) peak = v;
    const same = ch.length === 1 ? 2 : 1, blocks = []; for (let i = 0; i + 4 <= Math.floor(n / hop); i++) blocks.push((pow[i] + pow[i + 1] + pow[i + 2] + pow[i + 3]) / (4 * hop) * same);
    const avg = a => a.reduce((p, q) => p + q, 0) / a.length, L = p => -.691 + db(p), g1 = blocks.filter(p => L(p) > -70); let I = -Infinity; if (g1.length) { const r = L(avg(g1)) - 10, g2 = g1.filter(p => L(p) > r); I = L(avg(g2)); }
    return { I, peak: 20 * Math.log10(peak || 1e-9), curve: Array.from(pow, p => L(p / hop * same)), level: Array.from(top, v => 20 * Math.log10(v || 1e-9)), hop: .1 };
  };
  const runs = (flags, step, least) => { const out = []; let a = -1; for (let i = 0; i <= flags.length; i++) if (flags[i]) { if (a < 0) a = i; } else if (a >= 0) { if ((i - a) * step >= least - 1e-6) out.push([a * step, i * step]); a = -1; } return out; };
  const silence = (snd, dur) => runs(snd.level.map((v, i) => v < -50 && i * snd.hop < dur - .05), snd.hop, .8).map(([a, b]) => [a, Math.min(b, dur)]);

  // Small copies of the frames: average colour change between neighbours, 0..255
  const differ = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) * .3 + Math.abs(a[i + 1] - b[i + 1]) * .59 + Math.abs(a[i + 2] - b[i + 2]) * .11; return s / (a.length / 4); };
  const measure = d => { let s = 0, s2 = 0, c = 0; const n = d.length / 4; for (let i = 0; i < d.length; i += 4) { const y = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11, m = Math.max(d[i], d[i + 1], d[i + 2]); s += y; s2 += y * y; c += m ? (m - Math.min(d[i], d[i + 1], d[i + 2])) / m * Math.min(1, m / 90) : 0; } const m = s / n; return { light: m, contrast: Math.sqrt(Math.max(0, s2 / n - m * m)), colour: c / n }; };
  const motion = (times, diff) => { // diff[i]: change from frame i-1 to frame i
    const step = times.length > 1 ? times[1] - times[0] : 1, sorted = diff.slice(1).sort((a, b) => a - b), mid = sorted[sorted.length >> 1] || 0, cuts = [];
    for (let i = 1; i < diff.length; i++) { const near = []; for (let k = Math.max(1, i - 4); k <= Math.min(diff.length - 1, i + 4); k++) if (k !== i) near.push(diff[k]); near.sort((a, b) => a - b); const base = near[near.length * .6 | 0] || 0, v = diff[i]; if (v > 14 && v > base * 2.4 + 4 && v > mid * 2 && v >= Math.max(diff[i - 1] || 0, diff[i + 1] || 0)) cuts.push(times[i]); }
    const still = runs(diff.map((v, i) => i > 0 && v < .22), step, 1.5).map(([a, b]) => [Math.max(0, a - step), b - step]);
    return { step, cuts, still, mid };
  };
  const covers = (times, info, diff, n = 4) => { const s = info.map((f, i) => f.colour * 60 + Math.min(70, f.contrast) * .9 - Math.max(0, 45 - f.light) * 1.2 - Math.max(0, f.light - 215) - Math.min(30, (diff[i] || 0) + (diff[i + 1] || 0)) * .8), order = s.map((v, i) => i).sort((a, b) => s[b] - s[a]), out = [], gap = Math.max(1.2, times[times.length - 1] / 14); for (const i of order) { if (out.every(k => Math.abs(times[k] - times[i]) > gap)) out.push(i); if (out.length === n) break; } return out; };
  self.CheckCore = { loudness, silence, differ, measure, motion, covers, runs };
}
