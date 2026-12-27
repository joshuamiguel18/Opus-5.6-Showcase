// Draws the learning cars. The driving and the evolution live in cars-core.js.
{
  const { W, H, HALF, RAYS, TRACKS, DT, makeTrack, Sim } = Cars, $ = i => document.getElementById(i), cv = $('track'), g = cv.getContext('2d'), gc = $('gens'), gg = gc.getContext('2d');
  let track = makeTrack(TRACKS.Star), sim = new Sim(track), pace = 3, base = null, seen = false, pen = null, note = '', kept = false, trail = [];
  const INK = '#2b0f0a', ROAD = '#4a2f36', LEAD = '#ffd22e', smoothPath = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };

  const paintRoad = () => { // the still parts, drawn once per track
    base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height; const c = base.getContext('2d'), k = cv.width / W; c.scale(k, k);
    c.fillStyle = '#ffd9c4'; c.fillRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
    if (!track) return;
    smoothPath(c, track.pts); c.strokeStyle = '#eab49a'; c.lineWidth = HALF * 2 + 26; c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = HALF * 2 + 11; c.stroke(); c.lineCap = 'butt'; c.setLineDash([17, 17]); c.strokeStyle = '#d8432f'; c.stroke(); c.setLineDash([]);
    c.strokeStyle = ROAD; c.lineWidth = HALF * 2; c.stroke(); c.strokeStyle = '#ffffff4d'; c.lineWidth = 2; c.setLineDash([13, 17]); c.stroke(); c.setLineDash([]);
    const [x, y] = track.pts[0], q = track.pts[3], a = Math.atan2(q[1] - y, q[0] - x); c.save(); c.translate(x, y); c.rotate(a); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#1d1216'; c.fillRect(j * 7 - 18, -HALF + i * HALF / 4, 7, HALF / 4); } c.restore();
  };
  const car = (c, col, big) => {
    g.save(); g.translate(c.x, c.y); g.rotate(c.a); const s = big ? 1.35 : 1; g.scale(s, s);
    g.fillStyle = '#1d1216'; for (const u of [-7, 6]) for (const v of [-6.4, 4.2]) g.fillRect(u - 2.4, v, 5, 2.4);
    g.fillStyle = col; g.beginPath(); g.moveTo(-11, -4.6); g.lineTo(5, -4.6); g.quadraticCurveTo(12, -4, 12, 0); g.quadraticCurveTo(12, 4, 5, 4.6); g.lineTo(-11, 4.6); g.closePath(); g.fill();
    g.fillStyle = '#1d1216c0'; g.fillRect(1.4, -3.3, 3.6, 6.6); g.fillRect(-8.4, -3, 2.2, 6); g.restore();
  };
  const draw = () => {
    const k = cv.width / W; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.setTransform(k, 0, 0, k, 0, 0);
    if (pen) { g.lineCap = g.lineJoin = 'round'; g.beginPath(); pen.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = ROAD; g.lineWidth = HALF * 2; g.stroke(); g.strokeStyle = '#ffffff80'; g.lineWidth = 2; g.stroke(); return; }
    g.strokeStyle = '#ff9c80'; g.lineWidth = 1.6; g.beginPath(); for (const [x, y] of sim.crash) { g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); } g.stroke();
    g.lineCap = 'round'; g.strokeStyle = '#ffd22e'; for (let i = 1; i < trail.length; i++) { g.globalAlpha = i / trail.length * .5; g.lineWidth = 4; g.beginPath(); g.moveTo(...trail[i - 1]); g.lineTo(...trail[i]); g.stroke(); } g.globalAlpha = 1;
    for (const c of sim.cars) if (!c.alive) { g.globalAlpha = .28; car(c, '#e9dcd6'); } g.globalAlpha = 1;
    const l = sim.lead; for (const c of sim.cars) if (c.alive && !c.done && c !== l) car(c, '#fff4ec');
    if (l && l.alive && !l.done) { g.lineWidth = 1.5; for (let i = 0; i < RAYS.length; i++) { const a = l.a + RAYS[i], d = l.rays[i], x = l.x + Math.cos(a) * d, y = l.y + Math.sin(a) * d; g.strokeStyle = '#ffd22e90'; g.beginPath(); g.moveTo(l.x, l.y); g.lineTo(x, y); g.stroke(); g.fillStyle = '#ffd22e'; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); } car(l, LEAD, true); }
  };
  const drawGens = () => {
    const r = devicePixelRatio || 1, w = gc.clientWidth, h = gc.clientHeight; if (!w) return; if (gc.width !== Math.round(w * r)) { gc.width = Math.round(w * r); gc.height = Math.round(h * r); }
    gg.setTransform(r, 0, 0, r, 0, 0); gg.clearRect(0, 0, w, h); const top = 24, bot = h - 2, n = Math.max(24, sim.hist.length + 1), bw = w / n, d = sim.hist.slice(-160);
    gg.fillStyle = INK; gg.font = '600 14px Figtree, sans-serif'; gg.textBaseline = 'alphabetic'; gg.fillText('Full lap', 0, 14); gg.globalAlpha = .35; gg.fillRect(0, top - 2, w, 1.5); gg.fillRect(0, bot, w, 1.5); gg.globalAlpha = 1;
    d.forEach((v, i) => { const q = Math.max(2, v * (bot - top)); gg.fillStyle = v >= 1 ? '#fff' : INK; gg.fillRect(i * bw, bot - q, Math.max(1, bw - (bw > 5 ? 2 : .5)), q); });
  };
  let shown = ''; const stats = () => {
    $('gGen').textContent = sim.gen; const now = Math.max(sim.best, ...sim.cars.map(c => Math.min(1, c.prog / track.L))); $('gBest').innerHTML = `${Math.max(0, Math.floor(now * 100))}<small>%</small>`; $('gLap').innerHTML = sim.lap < 1e6 ? `${sim.lap.toFixed(1)}<small> s</small>` : 'none';
    const s = note || (pen ? 'Draw one loop with your finger or mouse, then let go.' : sim.solvedAt ? `First full lap in generation ${sim.solvedAt}.${sim.finished ? ` Last time, ${sim.finished} of 48 made it round.` : ''} Now they are learning to go faster.` : kept ? 'Same brains, new road. Watch how much carries over.' : sim.gen < 3 ? 'The yellow car is in front. Its lines show what it can see.' : `Each cross marks a crash. ${sim.crash.length} so far on this road.`);
    if (s !== shown) $('say').textContent = shown = s;
  };
  const fit = () => { const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * r), h = Math.round(w * .6); if (w && (cv.width !== w || !base)) { cv.width = w; cv.height = h; paintRoad(); } };
  const use = (t, keep) => { track = t; note = ''; trail = []; kept = keep && sim.gen > 1; if (sim.gen > 1 || keep) { sim.gen = 1; } sim.setTrack(t); base = null; fit(); stats(); drawGens(); };

  let acc = 0, last = 0; const tick = now => {
    requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!seen) return; fit(); if (!base) return;
    if (!pen) { acc += dt * pace; const t0 = performance.now(); let turned = false; while (acc > DT) { acc -= DT; if (sim.step()) { turned = true; trail = []; kept = false; } if (performance.now() - t0 > 13) { acc = 0; break; } }
      const l = sim.lead; if (l && l.alive) { const q = trail[trail.length - 1]; if (q && Math.hypot(q[0] - l.x, q[1] - l.y) > 60) trail = []; trail.push([l.x, l.y]); if (trail.length > 46) trail.shift(); } if (turned) drawGens(); }
    draw(); stats();
  };
  // Drawing a road
  const btn = $('drawBtn'), pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  let arm = false, down = false; const setArm = v => { arm = v; btn.setAttribute('aria-pressed', v); btn.textContent = v ? 'Cancel' : 'Draw a road'; cv.classList.toggle('drawing', v); };
  btn.addEventListener('click', () => { if (arm) { setArm(false); pen = null; base = null; fit(); return; } setArm(true); pen = []; note = ''; const t = track; track = null; paintRoad(); track = t; });
  cv.addEventListener('pointerdown', e => { if (!arm) return; down = true; cv.setPointerCapture(e.pointerId); pen = [pt(e)]; e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!down) return; const p = pt(e), q = pen[pen.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 5) pen.push(p); });
  const end = () => { if (!down) return; down = false; const t = pen.length > 12 ? makeTrack(pen, true) : null; if (!t) { note = 'That loop is too small for the cars. Try a bigger one.'; pen = []; return; } setArm(false); pen = null; document.querySelectorAll('[name=road]').forEach(r => r.checked = false); use(t, true); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  document.querySelectorAll('[name=road]').forEach(r => r.addEventListener('change', () => { if (r.checked) { setArm(false); pen = null; use(makeTrack(TRACKS[r.value]), true); } }));
  document.querySelectorAll('[name=pace]').forEach(r => r.addEventListener('change', () => { if (r.checked) pace = +r.value; }));
  $('forget').addEventListener('click', () => { sim.forget(); trail = []; kept = false; note = ''; stats(); drawGens(); });
  const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) drawGens(); }, { rootMargin: '-60px' }); io.observe(cv);
  const ro = new ResizeObserver(() => { fit(); if (base) draw(); drawGens(); }); ro.observe(cv);
  window.Drive = { get sim() { return sim; }, draw, stats, drawGens, use };
  fit(); if (base) draw(); stats(); drawGens(); requestAnimationFrame(tick);
}
