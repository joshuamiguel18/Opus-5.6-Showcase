// "How heavy is a cloud?": a 15-second starter short. Copy it, keep the shape, replace the story.
// draw(ctx, t) paints second t. score(A) lists the notes and effects. Both run on a clock of 120 bpm: beats fall on .5 s.
{
  const { W, H, cl, mix, ez, seg, pop, rnd, hx, sceneAt, use, circ, ell, rr, poly, line, path, curve, at, inside, fade, down, glow, eye, blink, specks, big, caption } = Kit;
  const DUR = 15;

  // ---------- the plan: everything about timing lives here ----------
  const SCENES = [{ t: 0, top: '#3f9fe0', low: '#d8f1fb' }, { t: 3.5, top: '#f08a5d', low: '#ffd9a0' }, { t: 7, top: '#2f8f83', low: '#bfe6c4' }, { t: 11, top: '#2b4c9b', low: '#9cc3f0' }, { t: 14, top: '#3f9fe0', low: '#d8f1fb' }];
  const CAPS = [[0, 'How heavy is a cloud?'], [3.6, 'An average one weighs this much.'], [7.1, 'That is about 100 elephants.'], [10.9, 'So why doesn’t it fall?'], [12.4, 'Tiny drops, spread over a cubic kilometer.'], [14.4, '']];
  const LAND = 4.25, ROWS = [16, 15, 14, 13, 12, 11, 10, 9]; // exactly 100 elephants

  // ---------- the cast: each drawn around 0,0 so it can be placed, turned and scaled ----------
  const cloud = (t, { m = 'smug', lx = 0, ly = 0, squash = 0 } = {}) => { const b = Math.sin(t * 2.4) * .02 - squash, P = 'M-210 60C-290 60 -300 -50 -214 -62C-214 -150 -96 -176 -62 -112C-20 -196 120 -184 124 -88C214 -112 268 -10 214 40C200 62 180 60 160 60Z'; at(0, 60, 1, () => { g.scale(1 - b, 1 + b); g.translate(0, -60); path(P, '#ffffff'); inside(P, () => { path('M-320 10Q-120 74 40 34Q180 0 320 30L320 90L-320 90Z', '#d3e4f3'); ell(-150, -84, 46, 20, '#ffffff', -.4); });
      const shut = m === 'strain' || blink(t); for (const s of [-1, 1]) { eye(s * 48, -38, 21, lx, ly, shut); if (m === 'smug') line([[s * 26, -74 + (s > 0 ? -10 : 0)], [s * 74, -70 + (s > 0 ? -16 : 0)]], 8, '#33506e'); } for (const s of [-1, 1]) ell(s * 92, -6, 22, 12, '#ffb9c0'); if (m === 'oh') ell(0, 10, 13, 17, '#8a3b4c'); else if (m === 'strain') curve('M-22 14Q-11 2 0 12Q11 22 22 10', 8, '#33506e'); else curve(m === 'smug' ? 'M-20 6Q8 22 28 -4' : 'M-24 2Q0 28 24 2', 8, '#33506e'); }); };
  const elephant = (t, i) => { const c = ['#8b9bb0', '#7d8da3', '#99a8bb'][i % 3], d = '#66768c', w = Math.sin(t * 7 + i) * 2; for (const x of [-20, -6, 8, 20]) rr(x - 5, 8, 11, 20, 4, d); ell(0, 0, 32, 22, c); ell(28, -8, 17, 16, c); curve(`M42 -4Q52 4 ${48 + w} 20`, 8, c); ell(18, -8, 11, 14, d); circ(34, -11, 2.6, '#14202e'); curve('M-31 -4Q-40 2 -38 12', 3, d); };
  const scale = needle => { rr(-250, 0, 500, 60, 26, '#f4f1ea'); rr(-250, 34, 500, 40, 20, '#cfc7b8'); circ(0, 66, 74, '#f4f1ea'); circ(0, 66, 60, '#ffffff'); for (let i = 0; i < 9; i++) { const a = Math.PI * (1 + i / 8); line([[Math.cos(a) * 48, 70 + Math.sin(a) * 48], [Math.cos(a) * 56, 70 + Math.sin(a) * 56]], 4, '#8a8274'); } const a = Math.PI * (1 + needle); line([[0, 70], [Math.cos(a) * 46, 70 + Math.sin(a) * 46]], 8, '#e8485a'); circ(0, 70, 9, '#33312c'); };

  // ---------- one frame ----------
  let g; const draw = (ctx, t) => {
    g = use(ctx); const { i, s, prev, u, k } = sceneAt(SCENES, t), bob = Math.sin(t * 2.1) * 20, sway = Math.sin(t * Math.PI * 2 / 2.5) * 80 * (1 - seg(t, 2.6, 3.4));
    g.fillStyle = down(0, H, hx(prev.top, s.top, k), hx(prev.low, s.low, k)); g.fillRect(0, 0, W, H);
    // Sun, birds and hills never leave, so the scenes feel like one place
    const hit = t > LAND && t < LAND + .5 ? Math.exp(-(t - LAND) * 9) * Math.sin(t * 95) * 20 : 0; g.translate(0, hit); for (let j = 0; j < 12; j++) at(880, 760, 1, () => poly([[-20, -110], [20, -110], [64, -620], [-64, -620]], 'rgba(255,246,205,.16)'), j * Math.PI / 6 + t * .35); glow(880, 760, 300, '255,240,180', .8); circ(880, 760, 74, '#fff3c0');
    for (let j = 0; j < 4; j++) { const x = (t * 46 + j * 330) % 1360 - 140, y = 720 + j * 46 + Math.sin(t + j) * 14, f = Math.sin(t * 9 + j) * 14; curve(`M${x - 26} ${y - f}Q${x - 10} ${y - 12} ${x} ${y}Q${x + 10} ${y - 12} ${x + 26} ${y - f}`, 6, '#33506e'); }
    path('M0 1440Q220 1290 470 1410T1080 1350L1080 1980L0 1980Z', '#7cc47a'); path('M0 1560Q300 1430 620 1530T1080 1490L1080 1980L0 1980Z', '#4fa565'); path('M0 1690Q360 1600 1080 1670L1080 1980L0 1980Z', '#35824f'); for (let j = 0; j < 9; j++) { const x = 60 + j * 122, y = 1690 + rnd(j) * 60; rr(x - 5, y - 26, 10, 30, 3, '#6b4a35'); circ(x, y - 48, 30, '#2a6d42'); }

    // Scale: drops away when the elephants come
    const sIn = seg(t, 3.3, 3.75), sOut = seg(t, 6.6, 7), run = seg(t, LAND, LAND + 1.3); if (sIn > 0 && sOut < 1) at(540, mix(2100, 1430, sIn) + sOut * 700, 1.1, () => scale(run * .94 + (t > LAND ? Math.exp(-(t - LAND) * 2) * Math.sin(t * 30) * .05 : 0)));
    // A hundred elephants, row by row
    if (t > 6.9 && t < 11.6) { let n = 0; ROWS.forEach((c, r) => { for (let q = 0; q < c; q++, n++) { const f = cl((t - 7.05 - r * .24 - rnd(n) * .16) / .34), gone = seg(t, 11, 11.45); if (f > 0) at(540 + (q - (c - 1) / 2) * 62, mix(300, 1650 - r * 50, f * f) + (f >= 1 ? -Math.abs(Math.sin(cl((t - 7.05 - r * .24 - .5) * 3) * Math.PI)) * 10 : 0) + gone * 900, .98, () => elephant(t, n), 0, (q + r) % 2 ? 1 : -1); } }); }
    // The cloud: floats, lands on the scale, watches the pile, comes apart into drops, comes back together
    const drop = cl((t - 3.9) / (LAND - 3.9)), y = t < 3.9 ? 1000 + bob - seg(t, 3.4, 3.9) * 90 : t < 6.6 ? mix(910, 1372, drop * drop) : mix(1372, 1000 + bob, seg(t, 6.6, 7.2)), apart = seg(t, 12.1, 12.9) * (1 - seg(t, 14, 14.8)), sq = t > LAND && t < 6.6 ? .1 + Math.exp(-(t - LAND) * 5) * Math.cos((t - LAND) * 22) * .16 : 0;
    fade(1 - apart, () => at(540 + sway, y, mix(1.35, 1.1, seg(t, 6.6, 7.2) * (1 - seg(t, 11, 11.5))), () => cloud(t, { m: i === 0 ? 'smug' : i === 1 ? (t < LAND ? 'oh' : 'strain') : i === 2 ? 'happy' : 'smug', lx: i === 0 ? Math.sin(t * 1.4) * .6 : 0, ly: i === 2 ? .9 : 0, squash: sq })));
    if (apart > 0) for (let j = 0; j < 90; j++) { const a = rnd(j) * 6.283, r = Math.sqrt(rnd(j + 100)), hx0 = 540 + Math.cos(a) * r * 250, hy0 = 990 + Math.sin(a) * r * 110, e = ez(apart), x = mix(hx0, 540 + Math.cos(a) * r * 560, e), yy = mix(hy0, 1040 + Math.sin(a) * r * 420, e) + Math.sin(t * 2 + j) * 12, z = 13 + rnd(j + 50) * 15; fade(cl(apart * 3), () => { circ(x, yy, z, '#e9f6ff'); circ(x - z * .3, yy - z * .3, z * .25, '#ffffff'); if (z > 20) { circ(x - 6, yy, 3, '#33506e'); circ(x + 6, yy, 3, '#33506e'); curve(`M${x - 5} ${yy + 7}q5 5 10 0`, 2.5, '#33506e'); } }); }
    g.setTransform(1, 0, 0, 1, 0, 0);

    // Words last, so nothing covers them
    if (t > LAND && t < 7) { big(Math.round(1100000 * run / 1000).toLocaleString('en-US') + (run > .001 ? ',000' : '') + ' lb', { y: 330, size: 150 }); big('about 500,000 kg', { y: 412, size: 56, weight: 700, color: '#ffe08a' }); }
    caption(t, CAPS, { y: t > LAND && t < 7 ? 520 : 400, size: 80 });
  };

  // ---------- the sound: a groove, plus one effect for everything that moves ----------
  const score = A => { const C = [60, 64, 67], Am = [57, 60, 64], F = [53, 57, 60], G = [55, 59, 62];
    A.groove(0, 3.5, [C, Am]); A.groove(4.5, 7, [F, C], .8); A.groove(7, 11, [C, G]); A.groove(11, 14, [Am, F], .7, 0); A.groove(14, 15, [G]);
    A.whoosh(3.3, .6); A.tone('sine', 900, 3.9, .36, .14, { to: 260 }); A.thud(LAND, 1.3); A.boing(LAND + .05); for (let i = 0; i < 16; i++) A.tick(LAND + .1 + i * .075, .6, 1200 + i * 60); A.bell(84, 5.6, 1.2);
    ROWS.forEach((_, r) => { A.thud(7.38 + r * .24, .55 + r * .05); A.tone('triangle', 130 + r * 22, 7.38 + r * .24, .16, .2, { to: 90 }); }); for (const t of [9.55, 9.95]) A.tone('sawtooth', 300, t, .32, .12, { to: 560, vib: 24, vd: .06, a: .04, wet: 2 });
    A.whoosh(10.8, .7, .9, 0); A.whoosh(12, .9); for (let i = 0; i < 22; i++) A.bell([72, 76, 79, 81, 84][i % 5] + (i > 11 ? 12 : 0), 12.2 + i * .07, .4, .7); A.whoosh(14, .9, .8); A.bell(84, 14.75, .7, .3); };

  self.SHORT = { draw, score, DUR, fonts: ['Rubik:wght@300..900'], poster: 6.2 };
}
