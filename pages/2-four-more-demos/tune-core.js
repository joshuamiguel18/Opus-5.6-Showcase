// Turns any drawn line into a tune with a key, chords, bass and drums. Pure functions; the page plays the result.
(function (root) {
  const STEPS = 32, BAR = 8, ROWS = 15; // four bars of eighth notes; two octaves of the scale
  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  const STYLES = {
    box: { name: 'Music box', scale: MAJ, root: 65, bpm: 84, swing: 0, drums: null, bass: [[0, 0, 4], [4, 4, 4]], comp: 'arp', lead: 'bell' },
    disco: { name: 'Disco', scale: MIN, root: 57, bpm: 118, swing: 0, drums: { k: [0, 2, 4, 6], s: [2, 6], h: [1, 3, 5, 7] }, bass: [[0, 0, 1], [1, 7, 1], [2, 0, 1], [3, 7, 1], [4, 0, 1], [5, 7, 1], [6, 0, 1], [7, 7, 1]], comp: 'stab', lead: 'synth' },
    bossa: { name: 'Bossa nova', scale: MAJ, root: 62, bpm: 124, swing: 0, drums: { k: [0, 3, 4, 7], s: [0, 3, 6], h: [0, 1, 2, 3, 4, 5, 6, 7] }, bass: [[0, 0, 3], [3, 4, 1], [4, 4, 3], [7, 0, 1]], comp: 'bossa', lead: 'flute' },
    chip: { name: '8-bit', scale: MAJ, root: 60, bpm: 150, swing: 0, drums: { k: [0, 4, 5], s: [2, 6], h: [0, 1, 2, 3, 4, 5, 6, 7] }, bass: [[0, 0, 1], [2, 0, 1], [3, 7, 1], [4, 0, 1], [6, 4, 1], [7, 7, 1]], comp: 'fast', lead: 'chip' } };
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  // How naturally one chord follows another (rows: from I ii iii IV V vi; columns the same)
  const MOVE = [[0, 1, .4, 2, 2, 2], [.2, -1, .2, .6, 2.4, .3], [.2, .4, -1, 1.6, .3, 2], [1.6, 1, .2, -1, 2.2, .4], [2.4, -.5, .3, .4, -1, 1.8], [.4, 1.6, .4, 2.2, 1.4, -1]];
  const MOVEM = [[0, -9, 1.2, 1.6, 1.4, 2, 1.8], [-9, -9, -9, -9, -9, -9, -9], [1, -9, -1, 1, .6, 1.8, 1.6], [1.4, -9, .8, -1, 1.6, .8, 1.8], [2, -9, .6, .6, -1, 1.6, .4], [1.2, -9, 1.6, 1, 1.2, -1, 2.2], [2, -9, 2, .6, .4, 1.4, -1]];
  const tones = c => [c % 7, (c + 2) % 7, (c + 4) % 7];
  function arrange(line, style) { // line: 32 rows (0 = lowest) or null for silence
    const st = STYLES[style], minor = st.scale === MIN, set = minor ? [0, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5], mv = minor ? MOVEM : MOVE;
    const deg = line.map(v => v == null ? null : Math.max(0, Math.min(ROWS - 1, Math.round(v))));
    const fit = (b, c) => { let s = 0; const q = tones(c); for (let k = 0; k < BAR; k++) { const d = deg[b * BAR + k]; if (d == null) continue; s += (q.includes(d % 7) ? 1 : -.45) * (k % 4 === 0 ? 1.7 : k % 2 === 0 ? 1 : .5); } return s; };
    // Best chord path through four bars, judged on fit and on how the chords follow each other round the loop
    let best = null; for (const a of set) for (const b of set) for (const c of set) for (const d of set) { const v = fit(0, a) + fit(1, b) + fit(2, c) + fit(3, d) + mv[a][b] + mv[b][c] + mv[c][d] + mv[d][a] + (a === 0 ? 1.6 : 0) + (d === 4 ? .8 : 0); if (!best || v > best.v) best = { v, ch: [a, b, c, d] }; }
    const midi = d => st.root + 12 * Math.floor(d / 7) + st.scale[((d % 7) + 7) % 7], notes = [];
    deg.forEach((d, i) => { if (d == null) return; const q = tones(best.ch[i / BAR | 0]); let n = d; if (i % 4 === 0 && !q.includes(d % 7)) { n = [d - 1, d + 1, d - 2, d + 2].find(x => x >= 0 && x < ROWS && q.includes(x % 7)); } const p = notes[notes.length - 1]; if (p && p.d === n && p.i + p.len === i && (i % BAR !== 0) && p.len < 6) p.len++; else notes.push({ i, d: n, len: 1, midi: midi(n) }); });
    const chords = best.ch.map(c => { const m = tones(c).map(k => st.root - 12 + st.scale[k]).map(n => n < st.root - 10 ? n + 12 : n).sort((x, y) => x - y), third = ((st.scale[(c + 2) % 7] - st.scale[c] + 12) % 12), fifth = ((st.scale[(c + 4) % 7] - st.scale[c] + 12) % 12); return { deg: c, midi: m, root: st.root - 24 + st.scale[c] - (st.scale[c] > 7 ? 12 : 0), name: NAMES[(st.root + st.scale[c]) % 12] + (fifth === 6 ? 'dim' : third === 3 ? 'm' : '') }; });
    const bass = []; chords.forEach((c, b) => st.bass.forEach(([k, iv, len]) => { const f = iv === 4 ? 7 : iv === 7 ? 12 : 0; bass.push({ i: b * BAR + k, midi: c.root + f, len }); }));
    return { notes, chords, bass, st, key: NAMES[st.root % 12] + (minor ? ' minor' : ' major') };
  }
  const api = { arrange, STYLES, STEPS, BAR, ROWS, tones }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TuneCore = api;
})(typeof self !== 'undefined' ? self : globalThis);
