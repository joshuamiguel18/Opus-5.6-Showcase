// The room, the lamps and the cloud of cubes.
{
  const T = window.THREE, $ = id => document.getElementById(id), sec = $('shade'), cv = $('shadeCv'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  try {
    const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: false }), scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .5, 400);
    scene.background = new T.Color('#fbbd1c'); ren.outputEncoding = T.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; const col = h => new T.Color(h).convertSRGBToLinear();
    const YELLOW = '#fbbd1c', PINK = '#f0468c', FLOOR = '#ee5a2a', D = 4.5, SIZE = 5.1, BASE = 1.5;

    // ---------- room ----------
    const grain = () => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, 512, 512); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { const v = r() > .5 ? 255 : 226, a = r() * 6.3, l = 14 + r() * 70; g.strokeStyle = `rgba(${v},${v},${v},${.05 + r() * .09})`; g.lineWidth = 4 + r() * 16; g.lineCap = 'round'; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.beginPath(); const x = ((i * 97) % 512) + ox, y = ((i * 211) % 512) + oy; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + .8) * l, y + Math.sin(a + .8) * l); g.stroke(); } } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
    const skin = grain(), BIG = 60, wall = (c, place) => { const t = skin.clone(); t.needsUpdate = true; t.repeat.set(BIG / 5, BIG / 5); const m = new T.Mesh(new T.PlaneGeometry(BIG, BIG), new T.MeshLambertMaterial({ color: col(c), map: t })); place(m); m.receiveShadow = true; scene.add(m); return m; };
    wall(PINK, m => m.position.set(BIG / 2 - D, BIG / 2, -D)); wall(YELLOW, m => { m.rotation.y = Math.PI / 2; m.position.set(-D, BIG / 2, BIG / 2 - D); }); wall(FLOOR, m => { m.rotation.x = -Math.PI / 2; m.position.set(BIG / 2 - D, 0, BIG / 2 - D); });
    // the corners collect a little darkness
    { const c = document.createElement('canvas'); c.width = 128; c.height = 4; const g = c.getContext('2d'), h = g.createLinearGradient(0, 0, 128, 0); h.addColorStop(0, 'rgba(60,6,30,.34)'); h.addColorStop(.25, 'rgba(60,6,30,.14)'); h.addColorStop(1, 'rgba(60,6,30,0)'); g.fillStyle = h; g.fillRect(0, 0, 128, 4); const t = new T.CanvasTexture(c), W = 3.2, e = .004, strip = (len, basis, pos) => { const m = new T.Mesh(new T.PlaneGeometry(W, len), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.matrixAutoUpdate = false; m.matrix.makeBasis(...basis.map(v => new T.Vector3(...v))).setPosition(...pos); scene.add(m); };
      const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], h2 = BIG / 2, nx = [-1, 0, 0], nz = [0, 0, -1], ny = [0, -1, 0];
      strip(BIG, [X, Y, Z], [-D + W / 2, h2, -D + e]); strip(BIG, [Z, ny, X], [-D + e, h2, -D + W / 2]); strip(BIG, [Y, nx, Z], [h2 - D, W / 2, -D + e]); strip(BIG, [Y, Z, X], [-D + e, W / 2, h2 - D]); strip(BIG, [Z, X, Y], [h2 - D, e, -D + W / 2]); strip(BIG, [X, nz, Y], [-D + W / 2, e, h2 - D]); }

    // ---------- lamps: one for each surface ----------
    scene.add(new T.AmbientLight(0xffffff, .3)); const R = SIZE / 2 + .15, MAP = Math.min(2048, ren.capabilities.maxTextureSize);
    const lamp = (pos, tar, power, top) => { const l = new T.DirectionalLight(0xffffff, power), c = l.shadow.camera; l.position.set(...pos); l.target.position.set(...tar); l.castShadow = true; l.shadow.mapSize.set(MAP, MAP); c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = .1; c.far = 22; l.shadow.bias = -.0016; l.shadow.radius = 1.3; scene.add(l, l.target); };
    const midY = BASE + 1.4; lamp([0, midY, 10], [0, midY, -D], .74); lamp([10, midY, 0], [-D, midY, 0], .74); lamp([0, 12, .0001], [0, 0, 0], .74);

    // ---------- cubes ----------
    const MAX = 16000, box = new T.BoxGeometry(1, 1, 1), geo = new T.InstancedBufferGeometry(); geo.index = box.index; geo.setAttribute('position', box.attributes.position); geo.setAttribute('normal', box.attributes.normal);
    const from = new Float32Array(MAX * 4), to = new Float32Array(MAX * 4), tone = new Float32Array(MAX * 2), aF = new T.InstancedBufferAttribute(from, 4), aT = new T.InstancedBufferAttribute(to, 4), aN = new T.InstancedBufferAttribute(tone, 2); geo.setAttribute('iF', aF); geo.setAttribute('iT', aT); geo.setAttribute('iN', aN); geo.instanceCount = 0;
    const go = { value: 1 }, head = 'attribute vec4 iF,iT;attribute vec2 iN;uniform float go;varying float vN;\n', move = k => `float q=clamp(go*1.7-iN.x*.7,0.,1.);q=q*q*(3.-2.*q);float arc=sin(q*3.14159);vec3 at=mix(iF.xyz,iT.xyz,q);vec3 way=normalize(at-vec3(0.,${midY.toFixed(2)},0.)+vec3(.01));at+=way*arc*(.35+iN.x*.8)+vec3(sin(iN.x*40.),cos(iN.x*57.),sin(iN.x*23.))*arc*.3;vN=iN.y;vec3 transformed=position*mix(iF.w,iT.w,q)*${k}+at;`;
    const hook = (m, k) => { m.onBeforeCompile = s => { s.uniforms.go = go; s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', move(k)); if (s.fragmentShader.includes('#include <color_fragment>')) s.fragmentShader = 'varying float vN;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vN<1.?mix(vec3(.011,.028,.52),vec3(.03,.13,.92),vN):vec3(.93,.95,1.);'); }; m.customProgramCacheKey = () => 'cube' + k; return m; };
    const cubes = new T.Mesh(geo, hook(new T.MeshLambertMaterial({ color: 0xffffff }), .93)); cubes.customDepthMaterial = hook(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), 1.04); cubes.castShadow = cubes.receiveShadow = true; cubes.frustumCulled = false; scene.add(cubes);

    // ---------- words to cells ----------
    const pad = document.createElement('canvas'), pg = pad.getContext('2d', { willReadFrequently: true }), FONT = '900 160px Archivo, "Arial Black", Impact, sans-serif';
    const glyph = ch => { pad.width = Math.ceil((pg.font = FONT, pg.measureText(ch).width)) + 80; pad.height = 300; pg.font = FONT; pg.fillText(ch, 40, 210); const { data, width: w, height: h } = pg.getImageData(0, 0, pad.width, pad.height); let a = w, b = -1; for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (data[(y * w + x) * 4 + 3] > 120) { if (x < a) a = x; b = x; break; } return b < 0 ? null : [a, b - a + 1]; };
    // letters stand close together, with just a sliver of light between them
    const ink = word => { const L = [...word].map(c => [c, glyph(c)]), GAP = 4; let W = 80; for (const [, q] of L) W += q ? q[1] + GAP : 40; pad.width = W; pad.height = 300; pg.font = FONT; let at = 40; for (const [c, q] of L) { if (q) pg.fillText(c, at + 40 - 40 - (q[0] - 40), 210); at += q ? q[1] + GAP : 40; } const { data, width: w, height: h } = pg.getImageData(0, 0, pad.width, pad.height); let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 120) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < x0 ? null : { data, w, x0, y0, W: x1 - x0 + 1, H: y1 - y0 + 1 }; };
    const cells = (k, w, rows) => { const d = new Uint8Array(w * rows), n = 4; for (let r = 0; r < rows; r++) for (let c = 0; c < w; c++) { let a = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) a += k.data[((k.y0 + Math.floor((r + (i + .5) / n) / rows * k.H)) * k.w + k.x0 + Math.floor((c + (j + .5) / n) / w * k.W)) * 4 + 3]; d[r * w + c] = a / n / n > 118 ? 1 : 0; } return { w, d }; };
    let floor = 'heart', last = null, seed = 3;
    const spot = (S, i, size) => [(S.cells[i * 3] + .5 - S.w / 2) * size, BASE + (S.rows - S.cells[i * 3 + 1] - .5) * size, -(S.cells[i * 3 + 2] + .5 - S.d / 2) * size];
    const build = (left, right, jump) => {
      const a = ink(right), b = ink(left); if (!a || !b) return null; const ra = a.W / a.H, rb = b.W / b.H, long = Math.max(ra, rb), rows = Math.round(clamp(150 / long, 26, 40)), fit = r => Math.round(clamp(r * rows, Math.min(150, long * rows) * .92, 150)), wa = fit(ra), wb = fit(rb);
      const S = Shade.solve(cells(a, wa, rows), cells(b, wb, rows), rows, floor, seed), size = Math.min(SIZE / Math.max(wa, wb), 3.3 / rows), n = Math.min(MAX, S.cells.length / 3), q = clamp(go.value, 0, 1), was = geo.instanceCount;
      // carry on from wherever each cube is now
      for (let i = 0; i < was; i++) { let e = clamp(q * 1.7 - tone[i * 2] * .7, 0, 1); e = e * e * (3 - 2 * e); for (let k = 0; k < 4; k++) from[i * 4 + k] = mix(from[i * 4 + k], to[i * 4 + k], e); }
      const order = Array.from({ length: n }, (_, i) => i).sort((p, r) => S.cells[p * 3 + 1] - S.cells[r * 3 + 1] || S.cells[p * 3] - S.cells[r * 3]);
      for (let i = 0; i < Math.max(n, was); i++) { if (i < n) { const [x, y, z] = spot(S, order[i], size); to.set([x, y, z, size], i * 4); if (i >= was) from.set([x * 2.2, y + 2 + (i % 7) * .3, z * 2.2, 0], i * 4); } else { to.set([from[i * 4] * 1.8, from[i * 4 + 1] + 1.5, from[i * 4 + 2] * 1.8, 0], i * 4); } const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1; tone[i * 2] = h; tone[i * 2 + 1] = (i * 7919 % 100) / 100 > .975 ? 1.5 : (i * 104729 % 97) / 97 * .96; }
      geo.instanceCount = Math.max(n, was); aF.needsUpdate = aT.needsUpdate = aN.needsUpdate = true; go.value = jump || calm ? 1 : 0; ren.shadowMap.needsUpdate = true; last = S; last.n = n; last.size = size; dirty = true; return S;
    };

    // ---------- looking ----------
    const VIEWS = { c: [.76, .5], r: [0, 0], l: [Math.PI / 2, 0], t: [.7854, 1.5650] }; let view = 'c', az = .76, el = .5, azT = az, elT = el, cw = 0, ch = 0, gap = [0, 1], seen = true, dirty = true, idle = 0, drag = null; const eye = new T.Vector3(), aim = new T.Vector3();
    const size = () => { cw = cv.clientWidth; ch = cv.clientHeight; if (!cw) return; ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.setSize(cw, ch, false); const b = cv.getBoundingClientRect(); gap = [document.querySelector('.top').getBoundingClientRect().bottom - b.top, $('words').getBoundingClientRect().top - b.top]; dirty = true; };
    const near = (a, e) => { const d = Math.acos(clamp(Math.sin(e) * Math.sin(el) + Math.cos(e) * Math.cos(el) * Math.cos(a - az), -1, 1)); return 1 - sm(.04, .34, d); };
    const place = () => {
      const flat = Math.max(near(0, 0), near(Math.PI / 2, 0), 1 - sm(.04, .3, 1.565 - el)), wide = cw > 900, a = cw / ch, fov = mix(30, 4, flat), tan = Math.tan(fov * Math.PI / 360), room = wide ? [ch * .96, cw * .64] : [Math.max(260, gap[1] - gap[0]) * 1.02, cw * 1.02], need = mix(9.6, 6.6, flat), wideNeed = mix(10.4, 6.4, flat), span = Math.max(need * ch / room[0], wideNeed * ch / room[1]);
      const d = span / 2 / tan; aim.set(mix(-.9, 0, flat), mix(2.1, midY, flat), mix(-.9, 0, flat)); eye.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(aim); cam.fov = fov; cam.aspect = a; cam.near = Math.max(.5, d - 14); cam.far = d + 90; cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(aim); cam.setViewOffset(cw, ch, wide ? -cw * .165 : 0, wide ? 0 : ch / 2 - (gap[0] + gap[1]) / 2, cw, ch); cam.updateProjectionMatrix();
    };
    const pickView = v => { view = v; if (v) [azT, elT] = VIEWS[v]; idle = 0; for (const b of document.querySelectorAll('#views [data-v]')) b.setAttribute('aria-pressed', b.dataset.v === v); dirty = true; };
    let before = 0; const frame = (t, force) => {
      const dt = clamp((t - before) / 1000, 0, .05); before = t; if ((!seen || document.hidden) && !force) return; if (!cw) size(); if (!cw) return;
      idle += dt; const sway = view === 'c' && !drag && !calm ? Math.sin(idle * .32) * .17 : 0, k = calm ? 1 : 1 - Math.exp(-dt * 4.2), a0 = az, e0 = el; az += (azT + sway - az) * k; el += (elT + (sway ? Math.sin(idle * .21) * .05 : 0) - el) * k;
      if (go.value < 1) { go.value = Math.min(1, go.value + dt / 1.7); ren.shadowMap.needsUpdate = true; dirty = true; if (go.value === 1 && last) geo.instanceCount = last.n; }
      if (Math.abs(az - a0) + Math.abs(el - e0) > 1e-5) dirty = true; if (!dirty && !force) return; dirty = false; place(); ren.render(scene, cam);
    };
    const loop = t => { frame(t); requestAnimationFrame(loop); };
    cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, a: az, e: el }; azT = az; elT = el; cv.setPointerCapture(e.pointerId); pickView(''); }; cv.onpointermove = e => { if (!drag) return; azT = clamp(drag.a - (e.clientX - drag.x) * .006, -.05, Math.PI / 2 + .05); if (e.pointerType === 'mouse') elT = clamp(drag.e + (e.clientY - drag.y) * .005, -.02, 1.565); dirty = true; };
    cv.onpointerup = cv.onpointercancel = () => { if (!drag) return; drag = null; for (const v of ['r', 'l', 't']) { const [a, e] = VIEWS[v]; if (Math.abs(e - elT) < .1 && (v === 't' || Math.abs(a - azT) < .13)) return pickView(v); } };
    $('views').onclick = e => { const v = e.target.dataset?.v; if (v) pickView(v); };
    let wait = 0; const typed = () => { clearTimeout(wait); wait = setTimeout(() => { seed = 3 + (seed * 7) % 91; build($('wordL').value.trim().toUpperCase(), $('wordR').value.trim().toUpperCase()); }, 220); }; $('wordL').oninput = $('wordR').oninput = typed; $('wordForm').onsubmit = e => { e.preventDefault(); typed(); }; $('floorSet').onchange = e => { floor = e.target.value; typed(); };
    new ResizeObserver(size).observe(cv); new ResizeObserver(size).observe($('words')); new IntersectionObserver(([e]) => { seen = e.isIntersecting; dirty = true; }).observe(sec);
    (async () => { let d = null; try { d = await globalThis.claude?.use?.('downloads'); } catch { } if (!d) return; $('keep').hidden = false; $('keep').onclick = () => { place(); ren.render(scene, cam); cv.toBlob(async b => { try { await d.save({ filename: 'two-words.png', data: b }); } catch { } }, 'image/png'); }; })();
    const start = () => { build($('wordL').value.trim().toUpperCase() || 'NIGHT', $('wordR').value.trim().toUpperCase() || 'DAY', true); geo.instanceCount = last.n; size(); requestAnimationFrame(loop); };
    Promise.race([document.fonts?.load ? document.fonts.load(FONT, 'NIGHTDAY') : 0, new Promise(r => setTimeout(r, 2500))]).then(start, start);
    window.Room = { frame, build, pickView, info: () => last, ren };
  } catch (e) { console.error(e); $('noShade').hidden = false; }
}
