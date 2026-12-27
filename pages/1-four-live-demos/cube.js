// The cube you can turn. Solving happens in cube-solver.js, in a worker so the page never freezes.
{
  const T = THREE, S = CubeSolver, $ = i => document.getElementById(i), cv = $('cubeCv'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 60), rig = new T.Group(); scene.add(rig); cam.position.set(0, 0, 12.6);
  scene.add(new T.HemisphereLight(0xffffff, 0xc4b8ee, .98)); const key = new T.DirectionalLight(0xffffff, .42); key.position.set(4, 8, 7); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -5 }); key.shadow.radius = 5; scene.add(key);
  const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ color: 0x20133d, opacity: .26 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.75; floor.receiveShadow = true; scene.add(floor);

  // Axis, layer and clockwise direction of each face, in solver order U R F D L B.
  const AX = [[1, 1, -1], [0, 1, -1], [2, 1, -1], [1, -1, 1], [0, -1, 1], [2, -1, 1]], COL = ['#ffffff', '#e0342c', '#12a150', '#ffd21f', '#ff8a1c', '#1f5fe0'];
  const round = (w, r) => { const s = new T.Shape(), a = w / 2; s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a); return s; };
  const stick = new T.ExtrudeGeometry(round(.8, .15), { depth: .02, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 6 }), body = new T.ExtrudeGeometry(round(.88, .12), { depth: .88, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 5 }).translate(0, 0, -.44);
  const black = new T.MeshStandardMaterial({ color: '#15121c', roughness: .5 }), mats = COL.map(c => new T.MeshStandardMaterial({ color: c, roughness: .32 })), bits = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const o = new T.Group(), m = new T.Mesh(body, black); m.castShadow = m.receiveShadow = true; o.add(m); o.position.set(x, y, z);
    AX.forEach(([a, s], f) => { if ([x, y, z][a] !== s) return; const p = new T.Mesh(stick, mats[f]), n = new T.Vector3(); n.setComponent(a, s); p.position.copy(n).multiplyScalar(.485); p.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n); p.userData.f = f; p.receiveShadow = true; o.add(p); });
    rig.add(o); bits.push(o);
  }
  let cube = S.solved(), queue = [], cur = null, sol = null, at = 0, busy = false, yaw = -.62, pitch = .5, vy = 0;
  const unit = a => { const v = new T.Vector3(); v.setComponent(a, 1); return v; }, layer = (a, s) => bits.filter(b => Math.round(b.position.getComponent(a)) === s);
  const start = (m, speed, from = 0) => { const [a, s, d] = AX[m / 3 | 0], q = m % 3 === 2 ? -1 : m % 3 + 1, set = layer(a, s); cur = { m, axis: unit(a), set, to: d * q * Math.PI / 2, ang: from, speed, home: set.map(b => [b.position.clone(), b.quaternion.clone()]) }; if (from) pose(cur, from); };
  const pose = (c, ang) => { const q = new T.Quaternion().setFromAxisAngle(c.axis, ang); c.set.forEach((b, i) => { b.position.copy(c.home[i][0]).applyQuaternion(q); b.quaternion.copy(q).multiply(c.home[i][1]); }); };
  const land = c => { pose(c, c.to); c.set.forEach(b => { for (let k = 0; k < 3; k++) b.position.setComponent(k, Math.round(b.position.getComponent(k))); b.quaternion.normalize(); }); if (c.m >= 0) cube = S.apply(cube, c.m); };
  const uniform = () => AX.every(([a, s]) => { const seen = new Set(); bits.forEach(b => { if (Math.round(b.position.getComponent(a)) !== s) return; b.children.forEach(p => { if (p.userData.f === undefined) return; const n = new T.Vector3(0, 0, 1).applyQuaternion(p.quaternion).applyQuaternion(b.quaternion); if (n.getComponent(a) * s > .9) seen.add(p.userData.f); }); }); return seen.size === 1; });

  const say = t => { if ($('cubeSay').textContent !== t) $('cubeSay').textContent = t; };
  const chips = () => { $('moves').innerHTML = sol ? sol.map((m, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}">${S.name(m)}</li>`).join('') : ''; };
  const drop = () => { sol = null; at = 0; chips(); };
  // Worker, with the main thread as a fallback
  let work = null, waiting = null; try { work = new Worker('cube-solver.js'); work.onmessage = e => { if (e.data.ready !== undefined) return; const w = waiting; waiting = null; w && w(e.data); }; work.onerror = () => { work = null; const w = waiting; waiting = null; if (w) w(S.solve(cube, { ms: 900 })); }; } catch { work = null; }
  const ask = c => new Promise(r => { if (work) { waiting = r; work.postMessage({ cube: c, opt: { ms: 1100 } }); } else setTimeout(() => r(S.solve(c, { ms: 900 })), 30); });

  const ui = () => { $('solve').disabled = busy || queue.length > 0 || S.isSolved(cube); $('scram').disabled = $('super').disabled = busy; };
  const solve = async () => { if (busy || S.isSolved(cube)) return; busy = true; drop(); ui(); say('Searching…'); const r = await ask(cube); busy = false; sol = r.moves; at = 0; chips(); say(`Solved in ${sol.length} move${sol.length === 1 ? '' : 's'}, after looking at ${r.nodes > 1e6 ? (r.nodes / 1e6).toFixed(1) + ' million' : r.nodes.toLocaleString('en-US')} positions.`); queue = sol.map(m => [m, 5.2, true]); ui(); };
  const run = (list, speed) => { drop(); queue = queue.filter(q => !q[2]).concat(list.map(m => [m, speed, false])); ui(); };
  $('solve').addEventListener('click', solve);
  $('scram').addEventListener('click', () => { const l = []; while (l.length < 24) { const m = Math.random() * 18 | 0, p = l[l.length - 1]; if (p === undefined || (m / 3 | 0) % 3 !== (p / 3 | 0) % 3) l.push(m); } run(l, 22); say('Now try to solve it, or let the solver do it.'); });
  $('super').addEventListener('click', () => { const l = S.parse("U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2"), go = () => run(l, 16); if (S.isSolved(cube) && !queue.length && !cur) go(); else { queue = []; reset(); go(); } say('Every edge is in its place but flipped. This one cannot be done in fewer than 20 moves.'); });
  const reset = () => { cur = null; cube = S.solved(); let i = 0; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { bits[i].position.set(x, y, z); bits[i++].quaternion.set(0, 0, 0, 1); } };
  $('faces').innerHTML = ['U', 'D', 'L', 'R', 'F', 'B'].map((f, i) => `<button class="quiet" data-f="${f}" aria-label="Turn the ${['top', 'bottom', 'left', 'right', 'front', 'back'][i]} side clockwise">${f}</button>`).join('');
  $('faces').addEventListener('click', e => { const f = e.target.dataset.f; if (f && !busy) { run([S.FACES.indexOf(f) * 3], 9); say(''); } });

  // Dragging: on a sticker turns its layer, elsewhere looks around
  const ray = new T.Raycaster(), P = new T.Vector2(); let grab = null;
  const hit = e => { const r = cv.getBoundingClientRect(); P.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(P, cam); return ray.intersectObjects(bits, true)[0]; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); vy = 0; const h = busy || cur || queue.length ? null : hit(e); grab = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY };
    if (h) { let b = h.object; while (b.parent !== rig) b = b.parent; const l = rig.worldToLocal(h.point.clone()); let a = 0; for (let k = 1; k < 3; k++) if (Math.abs(l.getComponent(k)) > Math.abs(l.getComponent(a))) a = k; grab.bit = b; grab.n = unit(a).multiplyScalar(Math.sign(l.getComponent(a))); grab.p = l; } });
  cv.addEventListener('pointermove', e => { if (!grab) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (grab.bit && !grab.turn) { if (Math.hypot(dx, dy) < 9) return;
      const scr = v => { const a = rig.localToWorld(grab.p.clone()).project(cam), b = rig.localToWorld(grab.p.clone().add(v)).project(cam); return new T.Vector2(b.x - a.x, a.y - b.y); }; let best = null;
      for (let k = 0; k < 3; k++) { if (Math.abs(grab.n.getComponent(k)) > .5) continue; const t = unit(k), s = scr(t), l = s.length(), d = (dx * s.x + dy * s.y) / l; if (!best || Math.abs(d) > Math.abs(best.d)) best = { d, t, s, l }; }
      const axis = new T.Vector3().crossVectors(grab.n, best.t); let a = 0; for (let k = 1; k < 3; k++) if (Math.abs(axis.getComponent(k)) > .5) a = k; const s = Math.round(grab.bit.position.getComponent(a));
      if (s === 0) { grab.bit = null; } else { drop(); say(''); const set = layer(a, s); grab.turn = { a, s, sign: Math.sign(axis.getComponent(a)), dir: best.s.clone().normalize(), px: best.l * cv.clientWidth / 2 }; cur = { m: -1, axis: unit(a), set, ang: 0, to: 0, held: true, speed: 9, home: set.map(b => [b.position.clone(), b.quaternion.clone()]) }; } }
    if (grab.turn) { const t = grab.turn; cur.ang = clampA((dx * t.dir.x + dy * t.dir.y) / t.px * .72 * t.sign); pose(cur, cur.ang); }
    else if (!grab.bit) { vy = (e.clientX - grab.px) * .009; yaw += vy; pitch = Math.max(-1.35, Math.min(1.35, pitch + (e.clientY - grab.py) * .009)); }
    grab.px = e.clientX; grab.py = e.clientY; });
  const clampA = v => Math.max(-Math.PI, Math.min(Math.PI, v));
  const letGo = () => { if (grab && grab.turn) { const t = grab.turn; let q = Math.round(cur.ang / (Math.PI / 2)); if (!q && Math.abs(cur.ang) > .3) q = Math.sign(cur.ang); cur.held = false; cur.to = q * Math.PI / 2; const f = AX.findIndex(([a, s]) => a === t.a && s === t.s), n = ((q * AX[f][2]) % 4 + 4) % 4; cur.m = n ? f * 3 + n - 1 : -1; } grab = null; };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);

  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (w && (cv.dataset.s !== w + 'x' + h)) { cv.dataset.s = w + 'x' + h; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } };
  const step = dt => {
    if (cur && !cur.held) { const d = cur.to - cur.ang, s = cur.speed * dt; if (Math.abs(d) <= s) { const done = cur; cur = null; land(done); if (sol && done.sol) { at++; chips(); if (at === sol.length) say(`${$('cubeSay').textContent.replace(/ Done\.$/, '')} Done.`); } ui(); } else { cur.ang += Math.sign(d) * s; pose(cur, cur.ang); } }
    if (!cur && queue.length) { const [m, sp, isSol] = queue.shift(); start(m, sp); cur.sol = isSol; }
    if (!grab) { yaw += vy; vy *= .92; } rig.rotation.set(0, 0, 0); rig.rotateX(pitch); rig.rotateY(yaw); rig.position.y = .12;
  };
  let last = 0, seen = false; const tick = now => { requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!seen) return; size(); step(dt); ren.render(scene, cam); };
  const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen && work) work.postMessage({ build: 1 }); }, { rootMargin: '200px' }); io.observe(cv);
  window.CubeUI = { step, solve, uniform, state: () => cube, isSolved: () => S.isSolved(cube), busy: () => busy || !!cur || queue.length > 0, draw: () => { size(); ren.render(scene, cam); }, worker: () => !!work };
  { let c = S.solved(); for (const m of S.parse("R U2 F' L D2 B R' U F2 L' D R2 B' U' L2 F D' R U B2")) { start(m, 1); land(cur); cur = null; } }
  say('Already scrambled for you.'); ui(); requestAnimationFrame(tick);
}
