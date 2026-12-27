// Three old carols (all long out of copyright), written as notes, then arranged for a small brass band.
// Pure data and maths: no sound here, so it can be tested on its own.
{
  const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
  const CH = { F: [5, 'M'], C: [0, 'M'], G: [7, 'M'], D: [2, 'M'], A: [9, 'M'], Bb: [10, 'M'], Dm: [2, 'm'] };

  const deckA = 'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 F4:1 E4:1 F4:2';
  const deckB = 'G4:1.5 A4:.5 Bb4:1 G4:1 A4:1.5 Bb4:.5 C5:1 G4:1 A4:.5 B4:.5 C5:1 D5:.5 E5:.5 F5:1 E5:1 D5:1 C5:2';
  const deckC = 'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 D5:.5 D5:.5 D5:.5 D5:.5 C5:1.5 Bb4:.5 A4:1 G4:1 F4:2';
  const jingle = 'B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 ';
  const TUNES = [
    { id: 'deck', name: 'Deck the Halls', bpm: 176, bar: 4, drums: true,
      notes: [deckA, deckA, deckB, deckC].join(' '),
      chords: ['F F F F F F F F C C F F C C F F', 'F F F F F F F F C C F F C C F F', 'C C C C F F C C Dm C G F C G C C', 'F F F F F F F F Bb Bb F F F C F F'].join(' ') },
    { id: 'jingle', name: 'Jingle Bells', bpm: 190, bar: 4, drums: true,
      notes: jingle + 'B4:1 A4:1 A4:1 B4:1 A4:2 D5:2 ' + jingle + 'D5:1 D5:1 C5:1 A4:1 G4:4',
      chords: ['G', 'G', 'G', 'G', 'C', 'G', 'A', 'D', 'G', 'G', 'G', 'G', 'C', 'G', 'D', 'G'].map(c => Array(4).fill(c).join(' ')).join(' ') },
    { id: 'silent', name: 'Silent Night', bpm: 92, bar: 3, drums: false,
      notes: 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:3 C4:3',
      chords: ['C', 'C', 'C', 'C', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'C', 'G', 'C', 'C'].map(c => Array(3).fill(c).join(' ')).join(' ') },
  ];

  for (const T of TUNES) {
    let t = 0; const ev = [], mel = [];
    for (const n of T.notes.trim().split(/\s+/)) { const [p, d] = n.split(':'); mel.push({ t, d: +d, m: midi(p) }); t += +d; }
    T.mel = mel; T.beats = t; T.ch = T.chords.trim().split(/\s+/).map(c => CH[c]);
    if (T.ch.length !== t) throw new Error(T.id + ': ' + T.ch.length + ' chords for ' + t + ' beats');
    const tones = ([r, q]) => [r, r + (q === 'M' ? 4 : 3), r + 7];
    const near = (pc, c) => { let m = c - 6 + ((pc - (c - 6)) % 12 + 12) % 12; return m; };
    for (const n of mel) {
      ev.push({ t: n.t, d: n.d * .92, m: n.m, i: T.drums ? 'brass' : 'choir', v: .9 });
      ev.push({ t: n.t, d: n.d, m: n.m + 12, i: 'bell', v: T.drums ? .5 : .8 });
      if (T.drums) { // second trumpet: the chord note just under the tune
        const c = tones(T.ch[Math.floor(n.t)]).map(p => near(p, n.m - 5)).filter(m => m < n.m - 2).sort((a, b) => b - a)[0];
        if (c) ev.push({ t: n.t, d: n.d * .9, m: c, i: 'brass', v: .45 });
      }
    }
    for (let b = 0; b < t; b++) {
      const c = T.ch[b], on = b % T.bar, tn = tones(c);
      if (T.drums) {
        if (on % 2 === 0) { ev.push({ t: b, d: .8, m: near(on ? c[0] + 7 : c[0], 41), i: 'tuba', v: 1 }); ev.push({ t: b, d: .2, i: 'kick', v: 1 }); }
        else { for (const p of tn) ev.push({ t: b, d: .35, m: near(p, 62), i: 'horn', v: .5 }); ev.push({ t: b, d: .2, i: 'snare', v: .8 }); }
        ev.push({ t: b, d: .1, i: 'hat', v: .5 }, { t: b + .5, d: .1, i: 'hat', v: .3 });
        if (b % (T.bar * 4) === T.bar * 4 - 1) for (let k = 0; k < 4; k++) ev.push({ t: b + k / 4, d: .1, i: 'snare', v: .3 + k * .15 });
        if (b % (T.bar * 4) === 0) ev.push({ t: b, d: 2, i: 'crash', v: .6 });
      } else {
        if (on === 0) { ev.push({ t: b, d: 2.9, m: near(c[0], 43), i: 'tuba', v: .5 }); for (const p of tn) ev.push({ t: b, d: 3.1, m: near(p, 60), i: 'choir', v: .3 }); }
        const arp = [tn[0], tn[1], tn[2]]; ev.push({ t: b + .5, d: 1, m: near(arp[(on + 1) % 3], 74), i: 'bell', v: .28 });
      }
    }
    T.ev = ev.sort((a, b) => a.t - b.t);
  }

  // Everything the lights need to know at one moment of the tune
  const moment = (T, b) => {
    const wrap = ((b % T.beats) + T.beats) % T.beats; let i = T.mel.length - 1;
    while (i > 0 && T.mel[i].t > wrap) i--;
    return { bar: Math.floor(wrap / T.bar), inBar: wrap % T.bar, note: i, since: wrap - T.mel[i].t, m: T.mel[i].m, root: T.ch[Math.floor(wrap)][0], beat: wrap };
  };
  globalThis.Band = { TUNES, moment };
}
