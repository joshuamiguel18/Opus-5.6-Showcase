// "The small light": a 40-second cartoon. draw(t) paints any moment from scratch, so it can be scrubbed.
// The score is rendered once into a buffer with the Web Audio API, then played in step with the picture.
{
  const $ = i => document.getElementById(i), cv = $('film'), g = cv.getContext('2d'), W = 1280, H = 720, END = 40, TAU = Math.PI * 2;
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ez = t => { t = cl(t); return t * t * (3 - 2 * t); }, seg = (t, a, b) => ez((t - a) / (b - a)), back = t => { t = cl(t); const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
  const rnd = i => { const s = Math.sin(i * 91.17 + 3.1) * 43758.5; return s - Math.floor(s); }, hexMix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], cl(t)))).join()})`; };

  const CAPS = [[0, ''], [2.6, 'On the smallest island in the sea, one small light did a very big job.'], [8, 'Then, on the worst night of the year, it went out.'], [13.4, 'And somewhere out there, a boat was still on its way home.'], [18.6, 'There were no spare bulbs. There was, however, a fishing rod.'], [27.2, 'It was not the right size. It was close enough.'], [32.6, 'Everyone got home. If you count the stars tonight, one is missing.'], [37.4, 'It is only borrowed.']];

  // ---------- drawing helpers ----------
  const fill = c => { g.fillStyle = c; g.fill(); }, poly = (p, c) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); fill(c); }, circ = (x, y, r, c) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); fill(c); }, ell = (x, y, a, b, c, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); fill(c); }, rr = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); fill(c); };
  const at = (x, y, s, r, f) => { g.save(); g.translate(x, y); g.rotate(r || 0); g.scale(s, s); f(); g.restore(); };
  const line = (p, w, c) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const vgrad = (c, y0 = 0, y1 = H) => { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; };
  const glow = (x, y, r, c, a) => { if (a <= 0) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c.slice(0, 7) + '00'); g.save(); g.globalAlpha *= cl(a); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
  const starShape = (x, y, r, rot, c) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * TAU / 10 - Math.PI / 2, q = i % 2 ? r * .5 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * .34; g.strokeStyle = c; g.stroke(); fill(c); };

  const sky = (calm, t, gap = 0) => {
    g.fillStyle = vgrad([hexMix('#0c2430', '#0d2f4a', calm), hexMix('#1d4450', '#1f6474', calm), hexMix('#3b6a70', '#6db0a6', calm)], 0, 560); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const x = rnd(i) * W, y = rnd(i + 200) * 400, a = calm * (.45 + .55 * Math.sin(t * 1.6 + i * 2.3) ** 2) * (1 - y / 520); if (a > .02) { g.globalAlpha = a; circ(x, y, 1.1 + rnd(i + 90) * 2, '#fdf6d8'); } } g.globalAlpha = 1;
  };
  const cloud = (x, y, s, c) => at(x, y, s, 0, () => { g.beginPath(); for (const [a, b, r] of [[-120, 10, 46], [-62, -22, 62], [10, -36, 74], [82, -14, 58], [134, 12, 40]]) { g.moveTo(a + r, b); g.arc(a, b, r, 0, TAU); } g.roundRect(-166, 2, 340, 52, 26); fill(c); });
  const storm = (t, k) => { for (let i = 0; i < 9; i++) { const y = -10 + (i % 3) * 58, x = ((i * 233 + t * (16 + i % 3 * 10)) % (W + 520)) - 260; g.globalAlpha = k; g.save(); g.translate(0, y - 34 - (1 - k) * 190); g.scale(1, -1); cloud(x, 0, 1.5 + (i % 3) * .22, ['#17353f', '#21444e', '#2b525b'][i % 3]); g.restore(); } g.globalAlpha = 1; };
  const rain = (t, k, n = 90) => { if (k <= 0) return; g.save(); g.globalAlpha = k * .45; g.beginPath(); for (let i = 0; i < n; i++) { const p = (rnd(i) + t * (1.5 + rnd(i + 7) * .7)) % 1, x = rnd(i + 33) * (W + 300) - p * 190, y = p * (H + 80) - 60; g.moveTo(x, y); g.lineTo(x - 10, y + 42); } g.lineWidth = 2.4; g.strokeStyle = '#cfe6e4'; g.stroke(); g.restore(); };
  const swell = (x, t, i, amp) => Math.sin(x * .0062 * (1 + i * .16) + t * (1.05 + i * .13) + i * 1.9) * amp + Math.sin(x * .0137 + t * 1.6 + i) * amp * .33;
  const wave = (y, t, i, amp, c, crest) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 16) g.lineTo(x, y + swell(x, t, i, amp)); g.lineTo(W, H); g.closePath(); fill(c); if (crest) { g.beginPath(); for (let x = 0; x <= W; x += 16) { const v = y + swell(x, t, i, amp) + 3; x ? g.lineTo(x, v) : g.moveTo(x, v); } g.lineWidth = 6; g.strokeStyle = crest; g.stroke(); } };
  const SEA = calm => [hexMix('#2b5a62', '#3d8f92', calm), hexMix('#204a54', '#2c7780', calm), hexMix('#183b46', '#1f5f6c', calm), hexMix('#102d38', '#164a58', calm)];

  const beam = (x, y, a, len, w, k) => { if (k <= 0) return; g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, 0, len, 0); q.addColorStop(0, `rgba(255,232,150,${.85 * k})`); q.addColorStop(1, 'rgba(255,232,150,0)'); g.beginPath(); g.moveTo(0, -7); g.lineTo(len, -w); g.lineTo(len, w); g.lineTo(0, 7); g.closePath(); g.fillStyle = q; g.fill(); g.restore(); };
  const tower = (lamp, starIn = 0, t = 0) => { // origin at the base centre, 430 tall
    poly([[-62, 0], [62, 0], [44, -330], [-44, -330]], '#f7eddc'); for (let i = 0; i < 3; i++) { const y0 = -38 - i * 112, y1 = y0 - 56, f = y => 62 + 18 * y / 330; poly([[-f(y0), y0], [f(y0), y0], [f(y1), y1], [-f(y1), y1]], '#d64533'); }
    g.save(); g.globalAlpha = .2; poly([[14, 0], [62, 0], [44, -330], [10, -330]], '#0b2a35'); g.restore();
    rr(-15, -58, 30, 58, [15, 15, 0, 0], '#3b2b2c'); rr(-9, -168, 18, 30, [9, 9, 0, 0], '#ffd97a'); rr(-9, -272, 18, 30, [9, 9, 0, 0], '#ffd97a');
    rr(-62, -344, 124, 16, 5, '#24333c'); for (let i = -3; i <= 3; i++) rr(i * 18 - 1.5, -372, 3, 30, 0, '#24333c'); rr(-60, -374, 120, 5, 2, '#24333c');
    rr(-32, -404, 64, 62, 4, hexMix('#28424c', '#ffe9a6', lamp)); if (starIn) starShape(0, -374, 17 * starIn, Math.sin(t * 2) * .12, '#fffbe6'); else circ(0, -372, 11, hexMix('#3f5a63', '#fffbe6', lamp)); for (const x of [-32, -11, 9, 29]) rr(x, -404, 3.5, 62, 0, '#24333c');
    g.beginPath(); g.moveTo(-42, -402); g.quadraticCurveTo(-30, -444, 0, -450); g.quadraticCurveTo(30, -444, 42, -402); g.closePath(); fill('#b5372a'); circ(0, -454, 7, '#e8b84a');
  };
  const rock = () => { g.beginPath(); g.moveTo(-230, 90); g.quadraticCurveTo(-190, -8, -96, -16); g.quadraticCurveTo(0, -34, 98, -14); g.quadraticCurveTo(200, 6, 250, 90); g.closePath(); fill('#33434a'); g.beginPath(); g.moveTo(-96, -16); g.quadraticCurveTo(0, -34, 98, -14); g.quadraticCurveTo(40, 6, -20, -2); g.quadraticCurveTo(-60, 4, -96, -16); fill('#5b8a5a'); poly([[98, -14], [170, 12], [250, 90], [120, 90]], '#26343b'); };

  // The keeper: origin between the feet, about 200 tall. Arms are angles from straight down.
  const keeper = ({ la = .3, ra = .3, look = 0, up = 0, mood = 0, blink = 0, sq = 0, rod = null, t = 0 }) => {
    g.save(); g.scale(1 + sq * .1, 1 - sq * .12); const Y = '#f6c42c', Y2 = '#dca01c';
    rr(-34, -22, 28, 24, [6, 6, 8, 8], '#7a2f26'); rr(6, -22, 28, 24, [6, 6, 8, 8], '#7a2f26');
    const arm = (s, a) => { const x = s * 34, y = -104, L = 58, hx = x + Math.sin(a) * L * s, hy = y + Math.cos(a) * L; line([[x, y], [hx, hy]], 25, s < 0 ? Y2 : Y); circ(hx, hy, 13, '#f2b98f'); return [hx, hy]; };
    const l = arm(-1, la); g.beginPath(); g.moveTo(-30, -128); g.quadraticCurveTo(-58, -70, -56, -18); g.quadraticCurveTo(0, -6, 56, -18); g.quadraticCurveTo(58, -70, 30, -128); g.closePath(); fill(Y); g.beginPath(); g.moveTo(16, -128); g.quadraticCurveTo(40, -70, 28, -13); g.quadraticCurveTo(48, -15, 56, -18); g.quadraticCurveTo(58, -70, 30, -128); g.closePath(); fill(Y2); for (const y of [-96, -70, -44]) circ(4 + look * 6, y, 4.5, '#7a4d10');
    if (rod) rod(); const r = arm(1, ra);
    ell(0, -156, 37, 35, '#f2b98f'); const ex = look * 11, ey = -160 - up * 9; // face
    g.beginPath(); g.moveTo(-35 + ex * .3, -150); g.quadraticCurveTo(-34, -112, ex * .5, -108); g.quadraticCurveTo(34, -112, 35 + ex * .3, -150); g.quadraticCurveTo(20 + ex, -132, ex, -136 - up * 5); g.quadraticCurveTo(-20 + ex, -132, -35 + ex * .3, -150); fill('#f4efe6'); ell(ex, -144 - up * 7, 9, 7, '#e59a76');
    for (const s of [-1, 1]) { const x = ex + s * 13; if (blink > .5) line([[x - 5, ey], [x + 5, ey]], 3, '#22303a'); else ell(x, ey, 4.4 + mood * 1.4, 5.6 + mood * 2.4, '#22303a'); line([[x - 7, ey - 13 - mood * 5 + (s < 0 ? 0 : -mood * 3)], [x + 7, ey - 13 - mood * 5 + (s < 0 ? -mood * 3 : 0)]], 4, '#f4efe6'); }
    if (mood > .5) ell(ex, -126, 6, 7.5 * mood, '#6b3028'); else line([[ex - 8, -127], [ex, -124 + 2], [ex + 8, -127]], 3, '#9c5a48');
    g.beginPath(); g.moveTo(-40, -172); g.quadraticCurveTo(-34, -212, 0, -214); g.quadraticCurveTo(34, -212, 40, -172); g.closePath(); fill(Y); g.beginPath(); g.ellipse(look * 5, -172 - up * 5, 55, 13, up * -.05, 0, TAU); fill(Y2); g.restore(); return [l, r];
  };
  // The sailor is a cat in a striped jumper. Origin at the waterline, middle of the boat.
  const boat = ({ t = 0, wave: wv = 0, scared = 0, look = 1, lamp = .3 }) => { g.scale(-1, 1); // it always sails left, towards the lighthouse
    line([[-14, -30], [-14, -196]], 8, '#6b4632'); poly([[-6, -188], [-6, -62], [86, -62]], '#fbf1de'); poly([[-6, -188], [-6, -62], [24, -62]], '#e5d5bb'); poly([[-22, -176], [-22, -70], [-74, -70]], '#e6664d'); poly([[-14, -200], [-14, -184], [18 + Math.sin(t * 9) * 5, -192]], '#f6c42c');
    at(-58, -44, .92, 0, () => { const F = '#5a5f6b'; line([[-26, 8], [-46, -6 + Math.sin(t * 5) * 6], [-40, -28]], 8, F); rr(-24, -34, 48, 56, 18, '#fbf1de'); for (const y of [-26, -12, 2]) rr(-24, y, 48, 7, 0, '#2f6d9a'); line([[20, -20], [34 + wv * 8, -26 - wv * (34 + Math.sin(t * 11) * 10)]], 12, '#fbf1de'); circ(34 + wv * 8, -28 - wv * (34 + Math.sin(t * 11) * 10), 7, F); poly([[-24, -72], [-22, -100], [-4, -82]], F); poly([[24, -72], [22, -100], [4, -82]], F); ell(0, -58, 29, 26, F); ell(look * 7, -49, 14, 10, '#f0e8dd'); for (const s of [-1, 1]) { ell(look * 7 + s * 11, -62, 6 + scared * 2, 7 + scared * 2.4, '#fff8d8'); ell(look * 9 + s * 11, -62, 2.6, 4.4, '#1a2329'); } ell(look * 7, -53, 3.6, 2.6, '#e08a78'); if (scared > .4) ell(look * 7, -44, 4, 5, '#6b3028'); });
    g.beginPath(); g.moveTo(-116, -42); g.quadraticCurveTo(-96, 26, -48, 30); g.lineTo(60, 30); g.quadraticCurveTo(112, 14, 132, -48); g.quadraticCurveTo(10, -26, -116, -42); g.closePath(); fill('#c8412f'); g.beginPath(); g.moveTo(-108, -16); g.quadraticCurveTo(0, 0, 121, -20); g.lineTo(116, -8); g.quadraticCurveTo(0, 12, -103, -4); g.closePath(); fill('#fbf1de'); line([[-116, -42], [-20, -32], [60, -34], [132, -48]], 8, '#8d2a1f');
    line([[118, -46], [118, -78]], 5, '#6b4632'); glow(118, -88, 90, '#ffe08aff', lamp); rr(109, -98, 18, 22, 5, '#ffe9a6');
  };
  const onSea = (x, y, t, i, amp, s, f) => { const a = y + swell(x, t, i, amp), b = swell(x + 50, t, i, amp) - swell(x - 50, t, i, amp); at(x, a, s, Math.atan2(b, 100) * .8, f); };
  const flash = (t, times) => times.reduce((m, k) => Math.max(m, t > k ? Math.exp(-(t - k) * 5) : 0), 0);

  // ---------- shots ----------
  const S1 = t => { // establishing: the light at work
    const z = mix(1, 1.09, t / 8), calm = 1 - seg(t, 4.6, 8); g.save(); g.translate(W * .64, 400); g.scale(z, z); g.translate(-W * .64, -400); sky(calm, t); if (calm > .1) { g.globalAlpha = calm; circ(250, 170, 62, '#fdf3cf'); circ(276, 156, 54, hexMix('#0c2430', '#12384f', calm)); g.globalAlpha = 1; } storm(t, 1 - calm);
    const c = SEA(calm), am = mix(9, 26, 1 - calm), a = -Math.PI + t * .75; wave(488, t, 0, am * .5, c[0]); beam(820, 192, a, 1100 * Math.max(.25, Math.abs(Math.cos(a))), 105, .95 * Math.abs(Math.cos(a)) ** .5);
    at(820, 560, .92, 0, rock); at(820, 545, .92, 0, () => tower(1)); glow(820, 203, 210, '#ffe9a6ff', .8); onSea(1130, 548, t, 1, am, .34, () => boat({ t, look: 1, lamp: .8 })); wave(560, t, 1, am, c[1], '#ffffff1c'); wave(620, t, 2, am * 1.2, c[2], '#ffffff14'); wave(684, t, 3, am * 1.3, c[3]); g.restore(); rain(t, seg(t, 6, 8));
    const q = seg(t, .5, 1.5) * (1 - seg(t, 4.2, 5)); if (q > 0) { g.globalAlpha = q; g.fillStyle = '#fff6dc'; g.font = '800 84px Gabarito, "Trebuchet MS", sans-serif'; g.textAlign = 'left'; g.fillText('The small', 84, 356 + (1 - q) * 16); g.fillText('light', 84, 438 + (1 - q) * 16); g.globalAlpha = 1; }
  };
  const lampRoom = (t, on, k = {}) => { // inside the lantern room
    const w = hexMix('#17323c', '#c98f3e', on); g.fillStyle = vgrad([hexMix('#0c2430', '#7a5a3a', on * .7), hexMix('#1d4450', '#d79a4a', on * .8)]); g.fillRect(0, 0, W, H); storm(t, 1); rain(t, 1 - on * .4, 70);
    for (const x of [120, 450, 800, 1130]) rr(x, 0, 24, 560, 0, hexMix('#0e2129', '#5a3a24', on)); rr(0, 0, W, 64, 0, hexMix('#0e2129', '#6b3324', on)); rr(0, 540, W, 180, 0, hexMix('#1d3037', '#8a5a34', on)); rr(0, 540, W, 16, 0, hexMix('#2f4a52', '#d79a5a', on));
    const L = [840, 330]; rr(L[0] - 100, 474, 200, 90, 12, hexMix('#24414b', '#7a4a32', on)); rr(L[0] - 70, 444, 140, 40, 8, hexMix('#35565f', '#a8683e', on)); glow(L[0], L[1], 620, '#ffe38aff', on); g.save(); g.beginPath(); g.ellipse(L[0], L[1], 92, 124, 0, 0, TAU); g.fillStyle = hexMix('#27464f', '#fff0b8', on); g.fill(); g.lineWidth = 9; g.strokeStyle = hexMix('#4d727a', '#fff9e2', on); g.stroke(); g.clip(); for (let i = -3; i <= 3; i++) line([[L[0] - 100, L[1] + i * 34], [L[0], L[1] + i * 34 + 12], [L[0] + 100, L[1] + i * 34]], 3, hexMix('#3c5f68', '#ffd873', on)); g.restore();
    if (k.star) { glow(L[0], L[1], 190, '#fffbe6ff', 1); starShape(L[0], L[1], k.star, Math.sin(t * 2) * .1, '#fffdf0'); } else { line([[L[0], 446], [L[0], 386]], 9, '#8a9da1'); circ(L[0], 352, 38, hexMix('#4a666d', '#fffdf0', on)); line([[L[0] - 13, 372], [L[0] - 6, 344], [L[0] + 6, 344], [L[0] + 13, 372]], 3, hexMix('#1b2b31', '#ffb52e', on)); }
  };
  const S2 = t => { // the lamp fails
    const f = t < 1 ? 1 : t < 2.6 ? (Math.sin(t * 31) * Math.sin(t * 13) > .05 ? .95 : .3) : t < 2.75 ? 1.2 : 0, on = cl(f), sh = seg(t, 2.75, 3.1), hop = Math.sin(cl((t - 2.8) / .4) * Math.PI) * 26; lampRoom(t, on);
    at(430, 640 - hop, 1.55, 0, () => keeper({ t, look: 1, up: .35, mood: sh, la: mix(.3, 2.5, sh), ra: mix(.6 + Math.sin(t * 5) * .2, 2.4, sh), blink: t > .5 && t < .65 ? 1 : 0 })); if (t > 2.75) { const q = t - 2.75; for (let i = 0; i < 4; i++) { const p = q - i * .28; if (p > 0) { g.globalAlpha = cl(1 - p / 2.2) * .5; circ(840 + Math.sin(p * 3 + i) * 16, 300 - p * 66, 12 + p * 15, '#b9cbcc'); } } g.globalAlpha = 1; }
    g.fillStyle = `rgba(4,16,22,${(1 - on) * .34})`; g.fillRect(0, 0, W, H); const l = flash(t, [3.9]); if (l > .02) { g.fillStyle = `rgba(215,240,240,${l * .4})`; g.fillRect(0, 0, W, H); }
  };
  const S3 = t => { // the boat in the dark
    sky(0, t); storm(t, 1); const l = flash(t, [1.7]), c = SEA(-.1); if (l > .02) { g.fillStyle = `rgba(205,235,235,${l * .4})`; g.fillRect(0, 0, W, H); line([[960, 90], [930, 190], [968, 200], [920, 330]], 7 * l, '#f4ffff'); }
    wave(410, t * 1.2, 0, 34, c[0], '#ffffff18'); wave(478, t * 1.3, 1, 46, c[1], '#ffffff20'); const x = mix(800, 560, t / 5.2); onSea(x, 548, t * 1.35, 2, 62, 1.32, () => boat({ t, scared: 1, look: Math.sin(t * 2.4) > 0 ? 1 : -1, lamp: .75 })); wave(566, t * 1.35, 2, 62, c[2], '#ffffff2b'); wave(668, t * 1.5, 3, 50, c[3], '#ffffff20'); rain(t, 1, 130); g.fillStyle = 'rgba(4,16,22,.24)'; g.fillRect(0, 0, W, H);
  };
  const S4 = t => { // fishing for a star, 8.6 s
    const open = seg(t, .6, 2.4), up = seg(t, 2.6, 4.6) * (1 - seg(t, 5.7, 7.6)), pan = up * 430; sky(open, t); g.save(); g.translate(0, pan); g.save(); g.translate(0, -430); for (let i = 0; i < 46; i++) { const y = rnd(i + 400) * 430, x = rnd(i + 300) * W; g.globalAlpha = open * (.5 + .5 * Math.sin(t * 2 + i) ** 2); circ(x, y, 1.6 + rnd(i) * 2.4, '#fdf6d8'); } g.globalAlpha = 1; g.restore();
    for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1; cloud(640 + s * (110 + open * 560 + (i % 3) * 120), 70 + (i % 3) * 54, 1.7, ['#17353f', '#21444e', '#2b525b'][i % 3]); }
    const c = SEA(open * .4); wave(560, t, 0, 16, c[1]); wave(640, t, 1, 20, c[2]);
    at(430, 1010, 1.7, 0, () => tower(0)); // gallery at y about 425
    const kx = 380, ky = 430, cast = seg(t, 1.5, 1.9) - seg(t, 1.9, 2.3) * 1.5 + seg(t, 2.6, 3) * .5, tug = t > 4.9 && t < 7.5 ? Math.sin(t * 26) * .05 : 0, ra = 1.9 + cast * .7 + tug, pull = seg(t, 5.6, 7.7);
    const home = [900, -215], tip = [0, 0], s = 1.12; { const hx = kx + (34 + Math.sin(ra) * 58) * s, hy = ky + (-104 + Math.cos(ra) * 58) * s, a = -1.02 + (-cast * .8) + tug * 2; tip[0] = hx + Math.cos(a) * 250; tip[1] = hy + Math.sin(a) * 250; const bend = t > 4.8 && t < 7.7 ? 34 : 0; g.beginPath(); g.moveTo(hx - Math.cos(a) * 40, hy - Math.sin(a) * 40); g.quadraticCurveTo(hx + Math.cos(a) * 160 - bend * .3, hy + Math.sin(a) * 160 - bend, tip[0] + bend * .6, tip[1] + bend * .5); g.lineWidth = 8; g.strokeStyle = '#8a5a3a'; g.lineCap = 'round'; g.stroke(); tip[0] += bend * .6; tip[1] += bend * .5; }
    const land = [tip[0] + 34, tip[1] + 130], fly = seg(t, 2.3, 4.7), hook = fly < 1 ? [mix(tip[0], home[0], fly), mix(tip[1] + 40, home[1], fly) - Math.sin(fly * Math.PI) * 90] : [mix(home[0], land[0], pull) + Math.sin(t * 7) * 16 * pull * (1 - pull) * 2, mix(home[1], land[1], pull)], caught = t > 4.7;
    const slack = caught ? 0 : 46; g.beginPath(); g.moveTo(...tip); g.quadraticCurveTo((tip[0] + hook[0]) / 2, (tip[1] + hook[1]) / 2 + slack, ...hook); g.lineWidth = 2.6; g.strokeStyle = '#f4efe6'; g.stroke();
    const sp = caught ? hook : home, wob = caught ? Math.sin(t * 18) * .22 * (1 - pull * .7) : Math.sin(t) * .08, pop = caught ? back((t - 4.7) / .4) : 0; if (open > 0) { g.globalAlpha = open; glow(sp[0], sp[1], 230, '#fff2b0ff', .55 + pop * .4); starShape(sp[0], sp[1] + (caught ? 24 : 0), 30 + pop * 10, wob, '#fff6cf'); if (caught) { const y = sp[1] + 22, bl = Math.sin(t * 3.1) > .96; for (const q of [-8, 8]) bl ? line([[sp[0] + q - 3, y], [sp[0] + q + 3, y]], 2.4, '#6b5320') : ell(sp[0] + q, y, 3, 4.4, '#6b5320'); pull > .55 ? line([[sp[0] - 6, y + 10], [sp[0], y + 14], [sp[0] + 6, y + 10]], 2.6, '#6b5320') : ell(sp[0], y + 12, 3.6, 4.6, '#6b5320'); } g.globalAlpha = 1; }
    if (t > 4.7 && t < 5.5) { const q = (t - 4.7) / .8; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r0 = 60 + q * 60; line([[home[0] + Math.cos(a) * r0, home[1] + 20 + Math.sin(a) * r0], [home[0] + Math.cos(a) * (r0 + 26 * (1 - q)), home[1] + 20 + Math.sin(a) * (r0 + 26 * (1 - q))]], 5 * (1 - q) + .5, '#fff6cf'); } }
    at(kx, ky, s, 0, () => keeper({ t, la: 1.0 + tug * 4 + cast * .5, ra, look: .9, up: cl(.4 + up), mood: t > 4.7 && t < 5.6 ? .9 : 0, sq: -Math.max(0, cast) * .3, blink: t > .9 && t < 1.05 ? 1 : 0 }));
    for (let i = -3; i <= 3; i++) rr(430 + i * 30.6 - 2.5, 378, 5, 51, 0, '#24333c'); rr(328, 374, 204, 9, 4, '#24333c'); g.restore(); rain(t, 1 - open);
  };
  const S5 = t => { // the star goes in; the beam wakes, 5.4 s
    if (t < 2.5) { const d = seg(t, .3, 1.3), on = seg(t, 1.35, 1.8); lampRoom(t, on, t > 1.3 ? { star: 46 + Math.sin(t * 9) * 3 } : {}); const a = [560, 300], q = [mix(a[0], 840, d), mix(a[1], 330, d) - Math.sin(d * Math.PI) * 80]; at(430, 640, 1.55, 0, () => keeper({ t, look: 1, up: .3, la: .5 + on * 1.9, ra: mix(2.0, 1.75, d) + on * .6 })); if (t <= 1.3) { glow(...q, 260, '#fff2b0ff', .9); starShape(...q, 42, d * 2.5, '#fff6cf'); } const l = flash(t, [1.38]); if (l > .02) { g.fillStyle = `rgba(255,248,214,${l * .75})`; g.fillRect(0, 0, W, H); } return; }
    const u = t - 2.5, k = seg(u, 0, .6), calm = seg(u, .3, 2.9); sky(calm * .8, t); storm(t, 1 - calm); const c = SEA(calm * .8), am = mix(38, 12, calm); wave(470, t, 0, am * .5, c[0]); at(330, 540, .82, 0, rock); beam(330, 219, mix(-.9, .16, seg(u, 0, 1.8)), 1250 * k, 150, 1); at(330, 526, .82, 0, () => tower(1, 1, t)); glow(330, 219, 300, '#fff2b0ff', k); wave(545, t, 1, am, c[1], '#ffffff1c'); onSea(980, 590, t, 1, am, .8, () => boat({ t, wave: seg(u, 1.6, 2.1), look: 1, lamp: .9 })); wave(612, t, 2, am, c[2], '#ffffff18'); wave(690, t, 3, am, c[3]); rain(t, 1 - calm);
  };
  const S6 = t => { // home, 7.4 s, then the end
    const z = mix(1.16, 1, seg(t, 0, 5)); g.save(); g.translate(W * .5, 520); g.scale(z, z); g.translate(-W * .5, -520); sky(1, t + 30); const c = SEA(1); wave(500, t, 0, 7, c[0]);
    { const q = .5 + .5 * Math.sin(t * 2.6); g.save(); g.globalAlpha = .75; g.setLineDash([7, 9]); g.lineWidth = 2.6; g.strokeStyle = '#fdf6d8'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, r = i % 2 ? 15 : 28; g.lineTo(900 + Math.cos(a) * r, 130 + Math.sin(a) * r); } g.closePath(); g.stroke(); g.restore(); for (const [x, y, r] of [[770, 96, 4], [840, 176, 3.4], [986, 92, 4.4], [1040, 170, 3.4]]) circ(x, y, r + q, '#fdf6d8'); }
    at(330, 566, 1.12, 0, rock); const a = t * .55 - .5; beam(330, 131, a, 1300 * Math.max(.2, Math.abs(Math.cos(a))), 130, Math.abs(Math.cos(a)) ** .5); at(330, 548, 1.12, 0, () => tower(1, 1, t)); glow(330, 131, 260, '#fff2b0ff', .9 + Math.sin(t * 5) * .1);
    rr(420, 530, 300, 16, 4, '#8a5a3a'); for (const x of [470, 580, 690]) rr(x, 540, 14, 130, 0, '#6b4632'); const wv = seg(t, .6, 1.2); at(560, 532, .72, 0, () => keeper({ t, look: 1, la: .3, ra: .5 + wv * (2.1 + Math.sin(t * 9) * .25), blink: t % 2.6 < .12 ? 1 : 0 }));
    onSea(mix(1120, 880, seg(t, 0, 3.4)), 590, t, 1, 7, 1, () => boat({ t, look: 1, wave: wv, lamp: .9 })); wave(596, t, 1, 7, c[1], '#ffffff22'); wave(642, t, 2, 8, c[2], '#ffffff18'); wave(694, t, 3, 7, c[3]); g.restore();
    const e = seg(t, 5.2, 6.4); if (e > 0) { const r = mix(900, 0, e); g.beginPath(); g.rect(0, 0, W, H); g.arc(mix(640, 330, e), mix(360, 131 * 1 + 0, e), Math.max(r, t < 6.8 ? 34 : mix(34, 0, seg(t, 6.8, 7.2))), 0, TAU, true); fill('#07202a'); }
  };
  const SHOTS = [[0, S1], [8, S2], [13.2, S3], [18.4, S4], [27, S5], [32.4, S6]];
  const draw = t => {
    const k = cv.width / W; g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; let i = SHOTS.length - 1; while (SHOTS[i][0] > t) i--; SHOTS[i][1](t - SHOTS[i][0]);
    const near = Math.min(...SHOTS.slice(1).map(s => Math.abs(s[0] - t))), d = Math.max(cl(1 - near / .14) * .9, cl(1 - t / .5)); if (d > 0) { g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = `rgba(7,32,42,${d})`; g.fillRect(0, 0, W, H); }
  };

  // ---------- score: a waltz, 92 beats a minute, D minor until the star, D major after ----------
  const HZ = n => 440 * 2 ** ((n - 69) / 12);
  // Four stretches are rendered side by side and added together, which is several times quicker than one long render.
  const compose = async () => {
    const PART = 10, rate = 32000, parts = await Promise.all([0, 1, 2, 3].map(i => stretch(i * PART, (i + 1) * PART, rate))), out = new AudioBuffer({ numberOfChannels: 2, length: rate * END, sampleRate: rate });
    for (let c = 0; c < 2; c++) { const o = out.getChannelData(c); parts.forEach((p, i) => { const d = p.getChannelData(c), s = i * PART * rate; for (let k = 0; k < d.length && s + k < o.length; k++) o[s + k] += d[k]; }); } return out;
  };
  const stretch = (lo, hi, rate) => {
    const ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, rate * Math.min(18, END - lo), rate), skip = t => t < lo || t >= hi, out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 3; const master = ac.createGain(); master.gain.value = 1.2; out.connect(master).connect(ac.destination);
    const verb = ac.createConvolver(), ir = ac.createBuffer(2, rate * 2.4, rate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; } verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = .32; verb.connect(wet).connect(out);
    const bus = (v, w = 1, pan = 0) => { const a = ac.createGain(), p = ac.createStereoPanner(); a.gain.value = v; p.pan.value = pan; a.connect(p); p.connect(out); const s = ac.createGain(); s.gain.value = w; p.connect(s).connect(verb); return a; };
    const bBox = bus(.2, 1, .2), bPad = bus(.075, .8), bBass = bus(.26, .15), bPlk = bus(.1, .5, -.25), bFx = bus(1, .5);
    const tone = (b, type, f, t, d, a, r, v, det = 0, to = 0) => { if (skip(t)) return; t -= lo; const o = ac.createOscillator(), e = ac.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; if (to) { o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); } e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + a); e.gain.setValueAtTime(v, t + Math.max(a, d - r)); e.gain.linearRampToValueAtTime(0, t + d); o.connect(e).connect(b); o.start(t); o.stop(t + d + .02); };
    const box = (n, t, v = 1) => { if (skip(t)) return; t -= lo; for (const [m, g_, d] of [[1, 1, 1.7], [3.01, .28, .7], [5.4, .12, .3]]) { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = HZ(n) * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * g_, t + .004); e.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(e).connect(bBox); o.start(t); o.stop(t + d); } };
    const pluck = (n, t, v = 1) => { if (skip(t)) return; t -= lo; const o = ac.createOscillator(), e = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = HZ(n); f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(400, t + .3); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + .006); e.gain.exponentialRampToValueAtTime(.001, t + .42); o.connect(f).connect(e).connect(bPlk); o.start(t); o.stop(t + .45); };
    const pad = (ns, t, d, v = 1, bright = 900) => { if (skip(t)) return; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = bright; f.connect(bPad); for (const n of ns) for (const q of [-7, 6]) tone(f, 'sawtooth', HZ(n), t, d + .35, .35, .45, v, q); };
    const bass = (n, t, d, v = 1) => { tone(bBass, 'sine', HZ(n), t, d, .015, d * .6, v); tone(bBass, 'triangle', HZ(n), t, d, .015, d * .6, v * .3); };
    const nb = ac.createBuffer(1, rate * 4, rate); { const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const hiss = (t, d, type, f0, f1, v, q = 1, a = .02) => { if (skip(t)) return; t -= lo; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + a); e.gain.linearRampToValueAtTime(0, t + d); s.connect(f).connect(e).connect(bFx); s.start(t, Math.random() * 2); s.stop(t + d); };

    const B = 60 / 92, bar = B * 3; // 1.957 s to a bar; 20 bars and a held ending
    const Dm = [50, [62, 65, 69]], Gm = [43, [62, 67, 70]], A7 = [45, [61, 64, 67]], Bb = [46, [62, 65, 70]], C = [48, [60, 64, 67]], F = [53, [60, 65, 69]], D = [50, [62, 66, 69]], G = [43, [62, 67, 71]], A = [45, [61, 64, 69]], Bm = [47, [62, 66, 71]], Em = [52, [64, 67, 71]];
    // 0-8 s calm; 8-13 failing; 13-18 storm; 18-27 the cast; 27 on: D major
    const prog = [D, G, Bm, A, Dm, Gm, A7, Dm, Bb, C, F, Gm, A7, A7, D, G, D, A, G, D];
    const tune = [[74, 0, 2, 78, 2, 1], [79, 0, 1, 78, 1, 1, 74, 2, 1], [73, 0, 2, 71, 2, 1], [69, 0, 3], [74, 0, 2, 77, 2, 1], [], [], [74, 0, 1, 76, 1, 1, 77, 2, 1], [70, 0, 2, 74, 2, 1], [72, 0, 1, 76, 1, 1, 79, 2, 1], [81, 0, 2, 77, 2, 1], [79, 0, 1, 82, 1, 1, 86, 2, 1], [85, 0, 2, 81, 2, 1], [], [78, 0, 2, 81, 2, 1], [83, 0, 1, 81, 1, 1, 79, 2, 1], [78, 0, 2, 74, 2, 1], [76, 0, 1, 78, 1, 1, 76, 2, 1], [79, 0, 1, 78, 1, 1, 76, 2, 1], [74, 0, 3]];
    prog.forEach(([b, ch], i) => { const t = i * bar + .05, storm = i >= 5 && i <= 8, big = i >= 14, hush = i === 13; if (t > END - 2) return;
      bass(b - (storm ? 12 : 0), t, storm ? bar : B * 1.4, hush ? .3 : big ? 1 : .8); pad(ch, t, bar, storm ? 1.2 : big ? 1.25 : .8, storm ? 620 : big ? 1700 : 950); if (big) pad(ch.map(n => n + 12), t, bar, .4, 2600);
      if (!storm && !hush) for (const k of [1, 2]) ch.forEach((n, j) => pluck(n + (j ? 0 : 12), t + k * B + j * .012, .75)); if (storm) for (let k = 0; k < 6; k++) bass(b - 12, t + k * B / 2, .22, .55);
      if (big && i < 19) for (let k = 0; k < 6; k++) box(ch[k % 3] + (k > 2 ? 24 : 12), t + k * B / 2, .22);
      const m = tune[i]; for (let k = 0; k < m.length; k += 3) box(m[k], t + m[k + 1] * B, big ? 1 : .85); });
    for (const n of [50, 57, 62, 66, 69, 74]) tone(bPad, 'triangle', HZ(n), 38.0, 1.95, .1, 1.8, .7); [74, 78, 81, 86].forEach((n, i) => box(n, 38 + i * .11, .7));
    // Weather and actions, placed on the picture's own cues
    hiss(4.5, 4, 'bandpass', 300, 520, .06, .7, 3); hiss(8, 5.2, 'bandpass', 480, 420, .05, .6, .3); hiss(13.2, 5.2, 'bandpass', 420, 640, .16, .6, .3); hiss(18.4, 2.6, 'bandpass', 520, 260, .08, .6, .1); hiss(29.5, 2.4, 'bandpass', 440, 240, .06, .6, .1); hiss(33, 6, 'lowpass', 500, 260, .05, .5, 2);
    for (const k of [11.9, 14.9]) { hiss(k + .12, 2.4, 'lowpass', 420, 60, .55, .6, .03); hiss(k + .1, .3, 'highpass', 1500, 600, .08, .5, .005); }
    for (let k = 9.05; k < 10.6; k += .17) hiss(k, .05, 'bandpass', 3200, 2400, .09, 6, .003); hiss(10.75, .5, 'bandpass', 2400, 180, .3, 2, .004); // the bulb dies
    tone(bFx, 'sine', 700, 20.35, .55, .02, .4, .06, 0, 1500); hiss(20.3, .5, 'bandpass', 600, 2600, .16, 2, .1); // the cast
    [86, 90, 93, 98].forEach((n, i) => box(n, 23.12 + i * .06, .8)); for (let k = 24; k < 26; k += .085) hiss(k, .025, 'bandpass', 2600, 2200, .1, 8, .002); // star hooked, reel clicks
    hiss(27.2, 1.2, 'bandpass', 900, 5200, .1, 1.5, 1); for (let i = 0; i < 12; i++) box([74, 78, 81, 86][i % 4] + (i > 7 ? 12 : 0), 28.38 + i * .045, .6); tone(bBass, 'sine', 36.7 * 2, 28.38, 1.6, .01, 1.4, 1.1);
    return ac.startRendering();
  };

  // ---------- player ----------
  let pos = 0, playing = false, buf = null, ctx = null, src = null, t0 = 0, making = null, cap = null; const play = $('play'), big = $('playBig'), seek = $('seek');
  const make = () => making || (making = compose().then(b => buf = b).catch(() => null)); const now = () => ctx ? ctx.currentTime : performance.now() / 1000;
  const show = () => { draw(pos); seek.value = pos; const f = s => `0:${String(Math.floor(s)).padStart(2, '0')}`; $('time').textContent = `${f(pos)} / ${f(END)}`; let c = ''; for (const [a, s] of CAPS) if (pos >= a) c = s; if (c !== cap) $('cap').textContent = cap = c; seek.setAttribute('aria-valuetext', `${Math.floor(pos)} seconds`); };
  const halt = () => { if (src) { src.onended = null; try { src.stop(); } catch {} src = null; } }, sound = () => { halt(); if (!buf || !ctx) return; src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.start(0, pos); };
  const label = () => { play.textContent = playing ? 'Pause' : pos >= END ? 'Watch again' : 'Play'; big.hidden = playing || !(poster || pos >= END); }; let poster = true;
  const go = async () => { if (playing) return stop(); try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { ctx = null; } if (!buf) { play.textContent = 'Tuning up…'; await make(); } if (ctx && ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 400))]); if (ctx && ctx.state !== 'running') ctx = null; if (poster || pos >= END - .05) pos = 0; poster = false; playing = true; t0 = now() - pos; sound(); label(); };
  const stop = () => { playing = false; halt(); label(); };
  play.addEventListener('click', go); big.addEventListener('click', go); cv.addEventListener('click', go); seek.addEventListener('input', () => { pos = +seek.value; if (playing) { t0 = now() - pos; sound(); } poster = false; show(); label(); });
  const fit = () => { const w = Math.min(1920, Math.round(cv.clientWidth * Math.min(devicePixelRatio || 1, 2))); if (w && cv.width !== w) { cv.width = w; cv.height = Math.round(w * 9 / 16); show(); } };
  const tick = () => { requestAnimationFrame(tick); if (!playing) return; pos = Math.min(END, now() - t0); show(); if (pos >= END) stop(); };
  const ro = new ResizeObserver(fit); ro.observe(cv); const io = new IntersectionObserver(e => { if (e[0].isIntersecting) make(); else if (playing) stop(); }, { rootMargin: '100px' }); io.observe(cv);
  document.fonts && document.fonts.ready.then(() => { if (!playing) show(); });
  pos = 3.2; fit(); show(); label();
  window.Film = { draw, at: t => { pos = t; show(); }, compose, END, state: () => ({ pos, playing, sound: !!src, ready: !!buf }) };
  setTimeout(make, 1200); // have the score ready before anyone scrolls down here
  requestAnimationFrame(tick);
}
