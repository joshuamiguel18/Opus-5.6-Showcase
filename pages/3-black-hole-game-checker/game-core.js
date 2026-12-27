// "Nine lives down": the rules of the game, with no drawing. World is 1800 units wide; the sea floor is at y = FLOOR.
{
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, WIDE = 1800, FLOOR = 14900, R = 50;
  const DEPTH = [[0, 0], [1200, 40], [2600, 200], [3600, 564], [4600, 1000], [6900, 2992], [8200, 3800], [10300, 6000], [12600, 8336], [FLOOR - 170, 10935]];
  const look = (rows, a, b, v) => { let i = 0; while (i < rows.length - 2 && rows[i + 1][a] < v) i++; const p = rows[i], q = rows[i + 1]; return mix(p[b], q[b], cl((v - p[a]) / (q[a] - p[a]))); };
  const metres = y => y <= 0 ? 0 : look(DEPTH, 0, 1, y), yOf = m => look(DEPTH, 1, 0, m);
  const trench = y => cl((y - 10500) / 900), wallL = y => 460 * trench(y) + Math.sin(y * .0031) * 60 * trench(y) - 10, wallR = y => WIDE - 440 * trench(y) + Math.sin(y * .0027 + 2) * 60 * trench(y) + 10;
  const dice = seed => { let s = (seed * 7919 + 13) % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };

  const create = (seed = 1) => {
    const r = dice(seed), G = { t: 0, x: 900, y: 40, vx: 0, vy: 0, aim: Math.PI / 2, face: 1, lives: 9, fish: 0, safe: 0, boost: 0, cool: 0, shake: 0, over: 0, won: 0, hits: 0, mark: 0, markX: 900, deepest: 0, shelves: [], foes: [], food: [], pals: [], rocks: [], ev: [], bag: { x: 0, y: FLOOR - 40 }, rockIn: 2 };
    const pick = (a, b) => a + (b - a) * r(); let gx = 900, prev = [900, 300];
    for (let i = 0; i < 14; i++) { const y = 1650 + i * 905, L = wallL(y), W = wallR(y), gap = mix(620, 370, i / 13); let x; do x = pick(L + gap / 2 + 60, W - gap / 2 - 60); while (Math.abs(x - gx) < Math.min(420, (W - L - gap) * .33)); gx = x; G.shelves.push({ y, x, gap, h: 34 + r() * 14, seed: i * 31 + seed }); }
    const stops = [...G.shelves.map(s => [s.x, s.y]), [pick(760, 1040), FLOOR - 120]]; G.bag.x = stops[14][0];
    const foe = (k, x, y, o = {}) => G.foes.push({ k, x, y, hx: x, hy: y, p: r() * 6.28, dir: r() < .5 ? -1 : 1, st: 'idle', u: 0, daze: 0, ...o });
    stops.forEach(([x, y], i) => { const [px, py] = prev, n = i ? 8 : 9, bend = pick(-150, 150); for (let k = 1; k <= n; k++) { const u = k / (n + 1), e = u * u * (3 - 2 * u); G.food.push({ x: cl(mix(px, x, e) + Math.sin(u * 3.14) * bend, wallL(y) + 70, wallR(y) - 70), y: mix(py + 90, y - 90, u), p: r() * 6 }); }
      const mid = f => mix(py, y, f), L = wallL(mid(.5)) + 90, W = wallR(mid(.5)) - 90, far = () => { let v; let c = 0; do v = pick(L, W); while (Math.abs(v - mix(px, x, .5)) < 190 && ++c < 20); return v; };
      const plan = [['j'], ['j', 'j', 'j'], ['j', 'j', 's'], ['s', 'j', 'j', 'j'], ['s', 's', 'j'], ['a', 'j', 'm'], ['a', 'm', 'm', 's'], ['a', 'a', 'j', 'j'], ['s', 's', 'm', 'a'], ['a', 'a', 'm', 'm'], ['m', 'a', 's', 'm'], ['a', 'j', 'j'], ['a', 'm'], ['a', 'j', 'm'], ['a']][i];
      plan.forEach((k, j) => { const f = (j + .8) / (plan.length + .6), yy = mid(f); if (k === 'j') foe('jelly', cl(mix(px, x, f) + pick(-260, 260), L, W), yy, { ax: pick(60, 170), ay: pick(20, 80), w: pick(.7, 1.3), r: 36 }); if (k === 's') foe('shark', pick(L, W), yy, { r: 52, v: pick(170, 240) }); if (k === 'a') foe('angler', far(), yy, { r: 62 }); if (k === 'm') foe('mine', cl(mix(px, x, f) + pick(130, 300) * (r() < .5 ? -1 : 1), L, W), yy, { r: 40 }); }); prev = [x, y]; });
    const pal = (k, m, x, o) => { const y = yOf(m); G.pals.push({ k, m, x: cl(x, wallL(y) + 190, wallR(y) - 190), y, met: 0, p: r() * 6, ...o }); };
    pal('turtle', 18, pick(300, 700), { r: 90 }); pal('diver', 40, pick(1100, 1500), { r: 100 }); pal('penguin', 564, pick(400, 1400), { r: 100 }); pal('whale', 2992, pick(600, 1200), { r: 150 }); pal('squat', 3800, 0, { r: 80 }); pal('snail', 8200, 900, { r: 110 });
    { const s = G.shelves.reduce((a, b) => Math.abs(b.y - yOf(3800)) < Math.abs(a.y - yOf(3800)) ? b : a), q = G.pals[4]; q.y = s.y - s.h - 24; q.x = s.x > 900 ? s.x - s.gap / 2 - 190 : s.x + s.gap / 2 + 190; q.m = metres(q.y); }
    for (const q of G.pals) if (q.k !== 'squat') for (const s of G.shelves) { const room = s.h + { turtle: 90, diver: 130, penguin: 165, whale: 110, snail: 100 }[q.k]; if (Math.abs(q.y - s.y) < room) q.y = s.y + (q.y > s.y ? room : -room); }
    for (const q of G.pals) for (const f of G.foes) if (Math.hypot(f.hx - q.x, f.hy - q.y) < 330) { f.hy += f.hy > q.y ? 200 : -200; f.y = f.hy; }
    for (const f of G.foes) for (const s of G.shelves) if (Math.abs(f.hy - s.y) < s.h + f.r + 70) { f.hy = s.y + (f.hy > s.y ? 1 : -1) * (s.h + f.r + 75); f.y = f.hy; }
    return G; };

  // nearest point of a ledge: two rounded bars with a gap between them
  const ledge = (s, x, y) => { const a = s.x - s.gap / 2 - s.h, b = s.x + s.gap / 2 + s.h, px = x < s.x ? Math.min(x, a) : Math.max(x, b), dx = x - px, dy = y - s.y, d = Math.hypot(dx, dy) || .001; return { d: d - s.h, nx: dx / d, ny: dy / d }; };

  const hurt = (G, x, y, why) => { if (G.safe > 0 || G.over || G.won) return false; G.lives--; G.hits++; G.safe = 2.1; G.shake = 1; const a = Math.atan2(G.y - y, G.x - x); G.vx = Math.cos(a) * 520; G.vy = Math.sin(a) * 520; G.ev.push({ k: 'hurt', why, x: G.x, y: G.y }); if (G.lives <= 0) { G.over = 1; G.ev.push({ k: 'over' }); } return true; };

  const step = (G, inp, dt) => {
    G.t += dt; G.safe = Math.max(0, G.safe - dt); G.boost = Math.max(0, G.boost - dt); G.cool = Math.max(0, G.cool - dt); G.shake = Math.max(0, G.shake - dt * 2.2);
    if (G.won || G.over) { G.vx *= Math.exp(-3 * dt); G.vy *= Math.exp(-3 * dt); if (G.over) { G.y += 40 * dt; } return; }
    const m = Math.hypot(inp.x, inp.y), k = m > 1 ? 1 / m : 1, ix = inp.x * k, iy = inp.y * k; if (m > .15) { const want = Math.atan2(iy, ix), d = Math.atan2(Math.sin(want - G.aim), Math.cos(want - G.aim)); G.aim += d * (1 - Math.exp(-9 * dt)); if (Math.abs(ix) > .2) G.face = Math.sign(ix); }
    if (inp.boost && G.cool <= 0) { const a = m > .15 ? Math.atan2(iy, ix) : G.aim; G.boost = .5; G.cool = 1.5; G.vx += Math.cos(a) * 820; G.vy += Math.sin(a) * 820; G.ev.push({ k: 'boost', x: G.x, y: G.y, a }); }
    const drag = Math.exp(-2.5 * dt); G.vx = (G.vx + ix * 1080 * dt) * drag; G.vy = (G.vy + iy * 1080 * dt) * drag; G.x += G.vx * dt; G.y += G.vy * dt;
    const L = wallL(G.y) + R + 6, W = wallR(G.y) - R - 6; if (G.x < L) { G.x = L; G.vx = Math.abs(G.vx) * .4; } if (G.x > W) { G.x = W; G.vx = -Math.abs(G.vx) * .4; } if (G.y < 20) { G.y = 20; G.vy = Math.max(0, G.vy); } if (G.y > FLOOR - R) { G.y = FLOOR - R; G.vy = -Math.abs(G.vy) * .3; }
    for (const s of G.shelves) if (Math.abs(s.y - G.y) < 140) { const q = ledge(s, G.x, G.y); if (q.d < R) { G.x += q.nx * (R - q.d); G.y += q.ny * (R - q.d); const v = G.vx * q.nx + G.vy * q.ny; if (v < 0) { if (v < -190) G.ev.push({ k: 'thud', x: G.x - q.nx * R, y: G.y - q.ny * R, v: -v }); G.vx -= q.nx * v * 1.5; G.vy -= q.ny * v * 1.5; } } if (G.y > s.y + s.h && s.y > G.mark) { G.mark = s.y; G.markX = s.x; } }
    if (G.y > G.deepest + 12) { G.deepest = G.y; G.fresh = G.t; }
    for (const f of G.food) if (!f.got) { const dx = G.x - f.x, dy = G.y - f.y, d = Math.hypot(dx, dy); if (d < 150) { const p = (150 - d) * 3.2 * dt; f.x += dx / d * p; f.y += dy / d * p; } if (d < R + 26) { f.got = 1; G.fish++; const up = G.fish % 10 === 0 && G.lives < 9; if (up) G.lives++; G.ev.push({ k: up ? 'life' : 'fish', x: f.x, y: f.y, n: G.fish }); } }
    for (const q of G.pals) if (!q.met && Math.hypot(G.x - q.x, G.y - q.y) < R + q.r) { q.met = G.t || .01; G.ev.push({ k: 'pal', who: q.k, x: q.x, y: q.y }); }
    const live = Math.abs, near = f => live(f.y - G.y) < 1100;
    for (const f of G.foes) { if (!near(f) || f.gone) continue; f.u += dt; f.daze = Math.max(0, f.daze - dt); const dx = G.x - f.x, dy = G.y - f.y, d = Math.hypot(dx, dy) || 1;
      if (f.k === 'jelly') { const b = f.daze > 0 ? 0 : 1; f.x += ((f.hx + Math.sin(G.t * f.w + f.p) * f.ax) - f.x) * dt * 3 * b + (f.kx || 0) * dt; f.y += ((f.hy + Math.sin(G.t * f.w * 1.4 + f.p) * f.ay) - f.y) * dt * 3 * b + (f.ky || 0) * dt; }
      if (f.k === 'shark') { if (f.daze > 0) f.y += Math.sin(f.u * 9) * 40 * dt; else { const hunt = d < 560 && dx * f.dir > 0; f.x += f.dir * f.v * (hunt ? 1.45 : 1) * dt; f.y += ((hunt ? cl(G.y, f.hy - 210, f.hy + 210) : f.hy) - f.y) * dt * 1.1; if (f.x < wallL(f.y) + 110) f.dir = 1; if (f.x > wallR(f.y) - 110) f.dir = -1; } f.x += (f.kx || 0) * dt; }
      if (f.k === 'angler') { if (f.daze > 0) { f.st = 'back'; } if (f.st === 'idle') { f.x += (f.hx - f.x) * dt; f.y += (f.hy + Math.sin(G.t * 1.3 + f.p) * 16 - f.y) * dt * 2; f.dir = dx < 0 ? -1 : 1; if (d < 400) { f.st = 'warn'; f.u = 0; G.ev.push({ k: 'warn', x: f.x, y: f.y }); } } else if (f.st === 'warn') { f.dir = dx < 0 ? -1 : 1; if (f.u > .55) { f.st = 'bite'; f.u = 0; f.ax = dx / d * 620; f.ay = dy / d * 620; } } else if (f.st === 'bite') { f.x += f.ax * dt; f.y += f.ay * dt; f.ax *= Math.exp(-1.3 * dt); f.ay *= Math.exp(-1.3 * dt); if (f.u > .8) { f.st = 'back'; f.u = 0; } } else { f.x += (f.hx - f.x) * dt * .8; f.y += (f.hy - f.y) * dt * .8; if (f.u > 3.2) { f.st = 'idle'; f.u = 0; } } f.x = cl(f.x, wallL(f.y) + 60, wallR(f.y) - 60); f.x += (f.kx || 0) * dt; f.y += (f.ky || 0) * dt; }
      if (f.k === 'mine') { f.y = f.hy + Math.sin(G.t * 1.1 + f.p) * 14; f.x = f.hx + Math.sin(G.t * .8 + f.p) * 9; }
      if (f.kx) { f.kx *= Math.exp(-2.6 * dt); f.ky *= Math.exp(-2.6 * dt); }
      if (d < f.r + R - 8 && f.daze <= 0) { if (f.k === 'mine') { if (G.safe <= 0) { f.gone = 1; G.ev.push({ k: 'bang', x: f.x, y: f.y }); hurt(G, f.x, f.y, 'mine'); } } else if (G.boost > 0) { f.daze = 2.4; f.kx = -dx / d * 700; f.ky = -dy / d * 500; G.vx += dx / d * 160; G.vy += dy / d * 160; G.ev.push({ k: 'bonk', x: (f.x + G.x) / 2, y: (f.y + G.y) / 2 }); } else hurt(G, f.x, f.y, f.k); } }
    if (G.y > 11000 && G.y < FLOOR - 700) { G.rockIn -= dt; if (G.rockIn <= 0) { G.rockIn = 1.5 + ((G.t * 7.3) % 1) * .9; const x = cl(G.x + G.vx * .7 + (((G.t * 13.7) % 1) - .5) * 460, wallL(G.y) + 60, wallR(G.y) - 60); G.rocks.push({ x, y: G.y - 760, v: 120, r: 26 + ((G.t * 5.1) % 1) * 20, a: 0 }); G.ev.push({ k: 'rumble', x, y: G.y - 700 }); } }
    for (const q of G.rocks) { q.v = Math.min(390, q.v + 260 * dt); q.y += q.v * dt; q.a += dt * 2; for (const s of G.shelves) if (Math.abs(s.y - q.y) < 100 && ledge(s, q.x, q.y).d < q.r) { q.gone = 1; G.ev.push({ k: 'crumble', x: q.x, y: q.y }); } if (!q.gone && Math.hypot(q.x - G.x, q.y - G.y) < q.r + R - 6) { q.gone = 1; G.ev.push({ k: 'crumble', x: q.x, y: q.y }); if (G.boost <= 0) hurt(G, q.x, q.y, 'rock'); } if (q.y > G.y + 900) q.gone = 1; } G.rocks = G.rocks.filter(q => !q.gone);
    if (Math.hypot(G.bag.x - G.x, G.bag.y - 20 - G.y) < 105) { G.won = G.t; G.ev.push({ k: 'won', x: G.bag.x, y: G.bag.y }); } };

  // Back to the last ledge passed, with nine new lives
  const retry = G => { G.over = 0; G.lives = 9; G.x = G.markX; G.y = Math.max(40, G.mark + 90); G.vx = G.vy = 0; G.safe = 2.5; G.rocks = []; G.again = (G.again || 0) + 1; };
  const score = G => G.fish * 10 + G.pals.filter(p => p.met).length * 150 + (G.won ? G.lives * 100 + Math.max(0, Math.round((240 - G.won) * 5)) : 0);

  // Autopilot: tries 16 directions, looks a second ahead, picks the least dangerous way towards the next gap
  const pilot = (G, skill = 1) => { if (G.t - (G.fresh || 0) > 4) skill *= G.t % 5 < 2.5 ? .12 : 1; const danger = [...G.foes, ...G.rocks].filter(f => !f.gone && !(f.daze > 0) && Math.abs(f.y - G.y) < 700), walls = G.shelves.filter(z => Math.abs(z.y - G.y) < 700), next = G.shelves.find(s => s.y > G.y - s.h - R + 4), through = next && Math.abs(G.x - next.x) < next.gap / 2 - R * .6; let tx = next ? next.x : G.bag.x, ty = next ? (through || next.y - G.y > 420 ? next.y + 120 : next.y - 130) : G.bag.y - 30;
    if (skill > .5) { let best = 1e9; for (const f of [...G.food.filter(f => !f.got), ...G.pals.filter(p => !p.met)]) { const dy = f.y - G.y, d = Math.hypot(f.x - G.x, dy); if (dy > -60 && dy < 420 && (!next || f.y < next.y - 60) && d < (f.r ? 620 : 420) && d < best) { best = d; tx = f.x; ty = f.y; } } }
    let win = null, top = -1e9; const d0 = Math.hypot(tx - G.x, ty - G.y) || 1; for (let i = 0; i < 17; i++) { const a = i / 16 * 6.2832, ux = i === 16 ? 0 : Math.cos(a), uy = i === 16 ? 0 : Math.sin(a); let s = ((tx - G.x) * ux + (ty - G.y) * uy) / d0 * 100;
      for (const q of [.12, .3, .5, .75, 1]) { const px = G.x + G.vx * q * .55 + ux * 390 * q * .6, py = G.y + G.vy * q * .55 + uy * 390 * q * .6; for (const f of danger) { const vx = f.k === 'shark' ? f.dir * f.v * 1.3 : f.st === 'bite' ? f.ax : 0, vy = f.st === 'bite' ? f.ay : f.k ? 0 : f.v, fx = f.x + vx * q, fy = f.y + vy * q, d = Math.hypot(px - fx, py - fy) - f.r - R, room = f.k === 'angler' ? 170 : 70; if (d < room) s -= (room - d) * 2.6 * skill * (1.2 - q); } for (const z of walls) if (Math.abs(z.y - py) < 150) { const e = ledge(z, px, py).d - R; if (e < 8) s -= (8 - e) * 1.5; } if (px < wallL(py) + R + 12 || px > wallR(py) - R - 12) s -= 60; } if (s > top) { top = s; win = [ux, uy]; } }
    const close = G.foes.some(f => !f.gone && f.k !== 'mine' && f.daze <= 0 && Math.hypot(f.x - G.x, f.y - G.y) < f.r + R + 45); const aimed = close && G.foes.find(f => !f.gone && f.k !== 'mine' && Math.hypot(f.x - G.x, f.y - G.y) < f.r + R + 45), mineNear = G.foes.some(f => !f.gone && f.k === 'mine' && Math.hypot(f.x - G.x, f.y - G.y) < 420);
    if (aimed && G.cool <= 0 && !mineNear && skill > .5) { const d = Math.hypot(aimed.x - G.x, aimed.y - G.y); return { x: (aimed.x - G.x) / d, y: (aimed.y - G.y) / d, boost: true }; } return { x: win[0], y: win[1], boost: false }; };

  self.GameCore = { create, step, retry, score, pilot, metres, yOf, wallL, wallR, ledge, WIDE, FLOOR, R, trench };
}
