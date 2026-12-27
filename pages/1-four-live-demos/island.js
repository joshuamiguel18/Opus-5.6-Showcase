// The island: every shape is generated here. three.js only talks to the graphics card.
{
  const T = THREE, host = document.getElementById('isle'), cv = document.getElementById('isleCv');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ---------- Terrain ----------
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
  const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 5, y * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 9) * .15;
  const shore = a => 12.2 + 1.7 * Math.sin(a * 2 + .6) + 1.1 * Math.sin(a * 3 + 2.1) + .5 * Math.sin(a * 5);
  const LH = { x: 9.2, z: -1.4 }, DOCK = { x: 1.5, z: 10 };
  const flats = [[LH.x, LH.z, 1.5, 3.6], [1.2, 3.6, 4.6, 1.55], [-5.2, 4.2, 2.2, 2.1]];
  const H = (x, z) => {
    const r = Math.hypot(x, z * 1.15), a = Math.atan2(z * 1.15, x), e = 1 - r / shore(a);
    let h = e > 0 ? 2.2 * sm(0, .3, e) : e * 7;
    if (e > 0) h += (fbm(x * .22 + 3, z * .22) - .45) * 2.4 * sm(.08, .4, e);
    h += 7.6 * Math.exp(-((x + 4.6) ** 2 + (z + 4.2) ** 2) / 13) * sm(-.02, .22, e) * (.82 + .4 * fbm(x * .5, z * .5));
    h += 3.6 * Math.exp(-((x - 2.4) ** 2 + (z + 5.6) ** 2) / 9) * sm(0, .2, e);
    for (const [cx, cz, R, lv] of flats) { const k = 1 - sm(R, R * 1.75, Math.hypot(x - cx, z - cz)); h = lerp(h, lv, k * sm(-.12, .02, e)); }
    return h;
  };

  // ---------- A small mesh builder: everything static ends up in one vertex-coloured mesh ----------
  const C = c => new T.Color(c), M = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz));
  class Bag {
    constructor() { this.p = []; this.c = []; }
    add(g, m, col) {
      g = g.index ? g.toNonIndexed() : g; const a = g.attributes.position, v = new T.Vector3(), c = C(col);
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); }
      return this;
    }
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
  }
  const box = new T.BoxGeometry(1, 1, 1), cyl = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n);
  const prism = (() => { const g = new T.BufferGeometry(), a = [-.5, 0, .5], b = [.5, 0, .5], c = [0, 1, .5], d = [-.5, 0, -.5], e = [.5, 0, -.5], f = [0, 1, -.5]; g.setAttribute('position', new T.Float32BufferAttribute([a, b, c, e, d, f, b, e, f, b, f, c, d, a, c, d, c, f, a, d, e, a, e, b].flat(), 3)); return g; })();

  const uSnow = { value: 0 };
  const paint = (opt = {}) => {
    const m = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .92, metalness: 0, ...opt });
    m.onBeforeCompile = s => { // snow settles on whatever faces the sky
      s.uniforms.uSnow = uSnow;
      s.fragmentShader = 'uniform float uSnow;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float up = inverseTransformDirection(normal, viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93,.95,.99), uSnow * smoothstep(.3,.6,up));`);
    };
    return m;
  };

  const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 700);
  scene.fog = new T.Fog(0xffffff, 60, 150);
  const still = paint(), addMesh = (g, m = still, cast = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };

  { // land
    const n = 116, S = 36, p = [], c = [], sand = C('#ecd29a'), grass = C('#7fb35a'), grass2 = C('#5d9a50'), rock = C('#8b7f7c'), rock2 = C('#a89a90'), sea = C('#b9a77e'), P = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const jx = (hash(i, j) - .5) * .2, jz = (hash(j + 40, i) - .5) * .2, x = (i / n - .5) * S + jx, z = (j / n - .5) * S + jz; P.push([x, H(x, z), z]); }
    const tri = (a, b, d) => {
      const h = (a[1] + b[1] + d[1]) / 3; if (h < -3.4) return;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, up = ny / Math.hypot(nx, ny, nz), k = hash(a[0] * 3, a[2] * 3);
      const col = h < -.15 ? sea : h < .42 ? sand : up < .74 ? (k > .5 ? rock : rock2) : h > 6.2 ? rock2 : (k > .55 ? grass : grass2);
      const t = .95 + k * .1; p.push(...a, ...b, ...d); for (let q = 0; q < 3; q++) c.push(col.r * t, col.g * t, col.b * t);
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = P[j * (n + 1) + i], b = P[j * (n + 1) + i + 1], d = P[(j + 1) * (n + 1) + i], e = P[(j + 1) * (n + 1) + i + 1]; if ((i + j) & 1) { tri(a, d, b); tri(b, d, e); } else { tri(a, d, e); tri(a, e, b); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); addMesh(g);
  }

  const props = new Bag(), glow = new Bag(), taken = [[LH.x, LH.z, 2.2]];
  // ---------- Village ----------
  const window_ = (m, x, y, z, w, h, ry = 0) => { glow.add(box, m.clone().multiply(M(x, y, z, ry, w, h, .05)), '#ffffff'); props.add(box, m.clone().multiply(M(x, y - h / 2 - .035, z, ry, w + .1, .05, .1)), '#f7efe2'); };
  const smokeAt = [];
  const house = (x, z, ry, w, d, h, wall, roof) => {
    const y = H(x, z) - .1, m = M(x, y, z, ry); taken.push([x, z, Math.max(w, d) * .85]);
    props.add(box, m.clone().multiply(M(0, .1, 0, 0, w + .14, .34, d + .14)), '#8d8580').add(box, m.clone().multiply(M(0, h / 2 + .2, 0, 0, w, h, d)), wall);
    props.add(prism, m.clone().multiply(M(0, h + .2, 0, 0, w, w * .52, d)), wall).add(prism, m.clone().multiply(M(0, h + .2, 0, 0, w + .001, w * .5, d * .98)), wall);
    const s = Math.hypot(w / 2, w * .54), ang = Math.atan2(w * .54, w / 2);
    for (const k of [-1, 1]) props.add(box, m.clone().multiply(M(k * (w / 4 + .06), h + .2 + w * .27, 0, 0, s + .3, .1, d + .36, 0, -k * ang)), roof);
    props.add(box, m.clone().multiply(M(w * .24, h + w * .5, -d * .22, 0, .24, .7, .24)), '#a4574a').add(box, m.clone().multiply(M(w * .24, h + w * .5 + .37, -d * .22, 0, .32, .08, .32)), '#6e4540');
    smokeAt.push(new T.Vector3(w * .24, h + w * .5 + .5, -d * .22).applyMatrix4(m));
    props.add(box, m.clone().multiply(M(0, .55, d / 2 + .02, 0, .36, .74, .06)), '#4a3b3a');
    window_(m, -w * .3, h * .62, d / 2 + .01, .28, .34); window_(m, w * .3, h * .62, d / 2 + .01, .28, .34); window_(m, 0, h + .2 + w * .17, d / 2 + .01, .24, .26);
    window_(m, w / 2 + .01, h * .62, d * .2, .28, .34, Math.PI / 2); window_(m, w / 2 + .01, h * .62, -d * .2, .28, .34, Math.PI / 2); window_(m, -w / 2 - .01, h * .62, 0, .28, .34, Math.PI / 2);
  };
  const slate = '#46566b', tile = '#b5483c', teal = '#2f6d70';
  house(-1.9, 5.1, .35, 1.5, 1.8, 1.25, '#f3e3c3', tile); house(.2, 2.2, .1, 1.7, 1.6, 1.35, '#e2725b', slate); house(3.0, 1.6, -.2, 1.5, 1.9, 1.2, '#f6efe4', teal);
  house(4.9, 3.6, -.55, 1.6, 1.7, 1.3, '#8fc1c4', tile); house(2.9, 6.0, -.25, 1.4, 1.5, 1.1, '#f0b94d', slate); house(-5.6, 4.7, .75, 1.5, 1.6, 1.15, '#e9a6a0', slate); house(-3.6, 2.4, .5, 1.4, 1.7, 1.2, '#f6efe4', tile);
  { // chapel
    const x = -.9, z = -.5, m = M(x, H(x, z) - .12, z, .15); taken.push([x, z, 2]);
    props.add(box, m.clone().multiply(M(0, .8, -.6, 0, 1.4, 1.6, 2.4)), '#f8f3ea');
    for (const k of [-1, 1]) props.add(box, m.clone().multiply(M(k * .43, 2.06, -.6, 0, 1.24, .1, 2.6, 0, -k * .88)), slate);
    props.add(prism, m.clone().multiply(M(0, 1.6, -.6, 0, 1.4, .84, 2.4)), '#f8f3ea').add(box, m.clone().multiply(M(0, 1.5, .8, 0, .9, 3, .9)), '#fffaf1').add(new T.ConeGeometry(.78, 1.9, 4), m.clone().multiply(M(0, 3.95, .8, Math.PI / 4)), slate).add(cyl(.02, .02, .6, 4), m.clone().multiply(M(0, 5.1, .8)), '#d8a63a').add(box, m.clone().multiply(M(0, 5.2, .8, 0, .26, .04, .04)), '#d8a63a');
    window_(m, 0, 2.45, 1.26, .3, .5); props.add(box, m.clone().multiply(M(0, .5, 1.27, 0, .42, .95, .06)), '#7a3f36');
    for (const k of [-1, 1]) for (const q of [-1.3, -.6, .1]) window_(m, k * .71, .95, q, .22, .62, Math.PI / 2);
  }
  { // village tree with lights, in the square
    const x = .9, z = 4.6, y = H(x, z); taken.push([x, z, 1.1]);
    props.add(cyl(.12, .16, .5, 6), M(x, y + .2, z), '#6b4a35'); [[.95, 1.1, .75], [.76, 1, 1.35], [.52, .9, 1.95]].forEach(([r, h, q], i) => props.add(new T.ConeGeometry(r, h, 9), M(x, y + q, z, i), '#2f6b4a'));
    for (let i = 0; i < 26; i++) { const q = i / 26, a = i * 2.4, r = .92 * (1 - q) + .05; glow.add(new T.OctahedronGeometry(.055), M(x + Math.cos(a) * r, y + .5 + q * 1.75, z + Math.sin(a) * r), ['#ffffff', '#ffb0a0', '#ffffff', '#ffe08a'][i % 4]); }
    glow.add(new T.OctahedronGeometry(.17), M(x, y + 2.52, z), '#fff3b0');
  }
  // ---------- Lighthouse ----------
  const baseY = H(LH.x, LH.z) - .2, lampY = baseY + 6.1;
  {
    const L = (g, y, c) => props.add(g, M(LH.x, baseY + y, LH.z), c); L(cyl(1.25, 1.4, .5, 14), .25, '#8d8580');
    const rad = y => lerp(.98, .62, y / 5); for (let i = 0; i < 5; i++) L(cyl(rad(i + 1), rad(i), 1, 16), i + 1, i % 2 ? '#d5483a' : '#fbf5ea');
    L(cyl(1.0, .8, .18, 16), 5.55, '#3c4753'); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; props.add(box, M(LH.x + Math.cos(a) * .94, baseY + 5.84, LH.z + Math.sin(a) * .94, 0, .035, .42, .035), '#3c4753'); }
    L(new T.TorusGeometry(.94, .025, 5, 22).rotateX(Math.PI / 2), 6.05, '#3c4753'); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; props.add(box, M(LH.x + Math.cos(a) * .5, baseY + 6.08, LH.z + Math.sin(a) * .5, 0, .05, .9, .05), '#3c4753'); }
    L(new T.ConeGeometry(.74, .6, 14), 6.84, '#b93a30'); L(new T.SphereGeometry(.11, 8, 6), 7.18, '#d8a63a'); glow.add(new T.SphereGeometry(.27, 10, 8), M(LH.x, lampY, LH.z), '#fff6d0');
    [[1.6, .2], [2.9, 2.2], [4.1, .9]].forEach(([y, a]) => { const r = rad(y - .5); glow.add(box, M(LH.x + Math.sin(a) * r, baseY + y, LH.z + Math.cos(a) * r, a, .22, .36, .06), '#ffffff'); });
    props.add(box, M(LH.x + .1, baseY + .95, LH.z + 1.0, .1, .5, .95, .1), '#4a3b3a');
    // the keeper, in a yellow coat
    const kx = LH.x - 1.25, kz = LH.z + 1.15, ky = H(kx, kz); props.add(cyl(.13, .24, .5, 8), M(kx, ky + .3, kz), '#f2c230').add(new T.SphereGeometry(.14, 8, 6), M(kx, ky + .64, kz), '#f0c4a0').add(new T.ConeGeometry(.2, .2, 8), M(kx, ky + .8, kz), '#f2c230');
  }
  // ---------- Dock ----------
  { const y = .62; for (let i = 0; i < 15; i++) { const z = 8.3 + i * .5; props.add(box, M(DOCK.x, y, z, 0, 1.3, .1, .42), i % 2 ? '#a77b54' : '#96694a'); if (i % 3 === 0) for (const k of [-.55, .55]) props.add(cyl(.08, .09, 3, 6), M(DOCK.x + k, y - 1.3, z), '#6b4a35'); }
    for (const [x, z] of [[DOCK.x + .4, 14.6], [DOCK.x - .4, 12.6]]) props.add(cyl(.16, .16, .32, 8), M(x, y + .2, z), '#7a5338'); props.add(cyl(.03, .04, 1.3, 5), M(DOCK.x - .5, y + .6, 15.2), '#3c4753'); glow.add(new T.SphereGeometry(.13, 8, 6), M(DOCK.x - .5, y + 1.32, 15.2), '#ffffff'); }

  // ---------- Railway on trestles ----------
  const railY = 1.62, ring = [], RN = 720; for (let i = 0; i < RN; i++) { const a = i / RN * 6.28319, r = shore(a) * .55 + 13.4 * .45 + 2.2; ring.push(new T.Vector3(Math.cos(a) * r, railY, Math.sin(a) * r / 1.12)); }
  const path = new T.CatmullRomCurve3(ring.filter((_, i) => i % 12 === 0), true); path.arcLengthDivisions = 900; const PL = path.getLength();
  { const n = Math.round(PL / .42), up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const p = path.getPointAt(i / n), t = path.getTangentAt(i / n), ry = Math.atan2(t.x, t.z), s = new T.Vector3().crossVectors(up, t);
      props.add(box, M(p.x, p.y - .08, p.z, ry, .95, .07, .17), '#6b4a35'); for (const k of [-.3, .3]) props.add(box, M(p.x + s.x * k, p.y, p.z + s.z * k, ry, .05, .07, .46), '#59636e');
      if (i % 7 === 0) { props.add(box, M(p.x, p.y - .2, p.z, ry, 1.2, .16, .2), '#7a5338'); for (const k of [-.4, .4]) props.add(box, M(p.x + s.x * k * 1.25, p.y - 1.7, p.z + s.z * k * 1.25, ry, .13, 3, .13, 0, k * .22), '#7a5338'); props.add(box, M(p.x, p.y - .95, p.z, ry, 1.15, .09, .09), '#7a5338'); }
    } }
  addMesh(props.geo());
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true, fog: false }), glowMesh = new T.Mesh(glow.geo(), glowMat); scene.add(glowMesh);

  // ---------- Trees ----------
  { const b = new Bag().add(cyl(.09, .13, .5, 5), M(0, .2, 0), '#6b4a35'); [[.62, .9, .75], [.48, .8, 1.2], [.32, .7, 1.62]].forEach(([r, h, y], i) => b.add(new T.ConeGeometry(r, h, 7), M(0, y, 0, i), ['#2c6a4c', '#35784f', '#41865a'][i]));
    const spots = []; for (let k = 0; k < 9000 && spots.length < 210; k++) { const x = (rnd() - .5) * 27, z = (rnd() - .5) * 24, h = H(x, z); if (h < .85 || h > 6.4) continue; const sl = Math.hypot(H(x + .3, z) - h, H(x, z + .3) - h) / .3; if (sl > 1.05) continue; if (taken.some(([a, c, r]) => Math.hypot(x - a, z - c) < r + .25)) continue; if (Math.hypot(x - 1.2, z - 4) < 4.6 && rnd() > .1) continue; if (z > 3.6 && x > -4.4 && x < 7.4 && rnd() > .07) continue; if (spots.some(s => Math.hypot(x - s[0], z - s[2]) < .62)) continue; spots.push([x, h - .05, z]); }
    const im = new T.InstancedMesh(b.geo(), paint(), spots.length); spots.forEach((s, i) => { const k = .65 + rnd() * .6; im.setMatrixAt(i, M(s[0], s[1], s[2], rnd() * 6, k, k * (.9 + rnd() * .35), k)); }); im.castShadow = im.receiveShadow = true; scene.add(im); }

  // ---------- Train ----------
  const trainGlow = new T.MeshBasicMaterial({ color: 0xffffff }), cars = [];
  const wheels = (b, zs) => { for (const z of zs) for (const k of [-.31, .31]) b.add(cyl(.15, .15, .06, 10), M(k, .16, z, 0, 1, 1, 1, 0, Math.PI / 2), '#2b3038'); };
  { const b = new Bag(), g = new Bag(); b.add(box, M(0, .3, 0, 0, .56, .14, 1.7), '#2b3038').add(cyl(.27, .27, 1.05, 12), M(0, .62, .3, 0, 1, 1, 1, Math.PI / 2), '#c23b32').add(cyl(.29, .29, .1, 12), M(0, .62, .84, 0, 1, 1, 1, Math.PI / 2), '#2b3038').add(box, M(0, .72, -.5, 0, .62, .75, .62), '#c23b32').add(box, M(0, 1.14, -.5, 0, .76, .08, .8), '#2b3038').add(cyl(.12, .07, .36, 8), M(0, 1.02, .6), '#2b3038').add(new T.SphereGeometry(.11, 8, 6), M(0, .9, .15), '#d8a63a').add(box, M(0, .18, .98, 0, .6, .16, .12), '#d8a63a');
    g.add(new T.SphereGeometry(.08, 8, 6), M(0, .66, .92), '#fff6d0').add(box, M(.31, .84, -.5, 0, .03, .26, .34), '#fff').add(box, M(-.31, .84, -.5, 0, .03, .26, .34), '#fff'); wheels(b, [-.6, -.1, .45]); cars.push([b, g]); }
  for (const c of ['#2f6d70', '#e0a83a', '#2f6d70']) { const b = new Bag(), g = new Bag(); b.add(box, M(0, .3, 0, 0, .56, .12, 1.6), '#2b3038').add(box, M(0, .68, 0, 0, .64, .66, 1.56), c).add(box, M(0, 1.05, 0, 0, .74, .09, 1.7), '#f3e9d8'); for (const k of [-.33, .33]) for (const z of [-.5, 0, .5]) g.add(box, M(k, .76, z, 0, .02, .28, .32), '#fff'); wheels(b, [-.5, .5]); cars.push([b, g]); }
  const tm = paint(), train = cars.map(([b, g]) => { const o = new T.Group(), a = new T.Mesh(b.geo(), tm); a.castShadow = true; o.add(a, new T.Mesh(g.geo(), new T.MeshBasicMaterial({ vertexColors: true }))); scene.add(o); return o; });

  // ---------- Boats ----------
  const hull = (() => { const s = new T.Shape(); s.moveTo(0, 1.05); s.quadraticCurveTo(.5, .5, .42, -.75); s.lineTo(-.42, -.75); s.quadraticCurveTo(-.5, .5, 0, 1.05); return new T.ExtrudeGeometry(s, { depth: .38, bevelEnabled: false }).rotateX(Math.PI / 2); })();
  const boats = [[4.1, 16.4, .5, '#c23b32', 1], [-2.2, 17.8, -2.2, '#f3e9d8', 1.15], [-14, 15.5, 2.3, '#2f6d70', 1.3], [22, 3, 1.1, '#e0a83a', 1.1]].map(([x, z, ry, c, k], i) => {
    const b = new Bag().add(hull, M(0, .3, 0), c).add(hull, M(0, .34, 0, 0, .9, .3, .9), '#a77b54').add(box, M(0, .5, -.35, 0, .5, .5, .5), '#fbf5ea').add(box, M(0, .78, -.35, 0, .62, .07, .64), '#46566b').add(cyl(.025, .035, 1.5, 5), M(0, .95, .15), '#6b4a35');
    const o = new T.Mesh(b.geo(), tm); o.castShadow = true; o.position.set(x, 0, z); o.scale.setScalar(k); o.rotation.y = ry; scene.add(o);
    const l = new T.Mesh(new T.SphereGeometry(.09, 8, 6), new T.MeshBasicMaterial({ color: 0xffe9b0 })); l.position.set(0, 1.75, .15); o.add(l); o.userData = { x, z, ry, p: i * 1.7, l, drift: i > 1 }; return o; });

  // ---------- Whale ----------
  const whale = new T.Group(); { const b = new Bag(), pr = [[0, -2.1], [.12, -1.9], [.34, -1.2], [.62, -.3], [.72, .5], [.62, 1.2], [.36, 1.65], [0, 1.8]].map(([r, y]) => new T.Vector2(r, y)); const g = new T.LatheGeometry(pr, 14).rotateX(Math.PI / 2).toNonIndexed(), a = g.attributes.position; b.add(g, M(0, 0, 0, 0, 1, .86, 1), '#3f5f7d'); for (let i = 0; i < a.count; i += 3) { const y = (a.getY(i) + a.getY(i + 1) + a.getY(i + 2)) / 3; if (y < -.22) for (let k = 0; k < 3; k++) { b.c[(i + k) * 3] = .87; b.c[(i + k) * 3 + 1] = .9; b.c[(i + k) * 3 + 2] = .91; } }
    const s = new T.SphereGeometry(1, 8, 6); for (const k of [-1, 1]) b.add(s, M(k * .85, -.2, .55, k * .6, .55, .08, .24, 0, -k * .5), '#35526d').add(s, M(k * .42, .05, -2.25, -k * .5, .5, .07, .24), '#35526d').add(new T.SphereGeometry(.06, 6, 5), M(k * .56, .08, 1.2), '#101820');
    const m = new T.Mesh(b.geo(), paint({ roughness: .5 })); m.castShadow = true; whale.add(m); whale.visible = false; whale.scale.setScalar(1.15); scene.add(whale); }
  let breach = null; const SP = 150, splashG = new T.BufferGeometry(); splashG.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(SP * 3), 3)); const splash = new T.Points(splashG, new T.PointsMaterial({ color: 0xffffff, size: .2, transparent: true, opacity: .95 })); splash.visible = false; splash.frustumCulled = false; scene.add(splash); let drops = [];
  const splashAt = (x, z, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = .8 + Math.random() * 2.4; drops.push({ x, y: .1, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 3 + Math.random() * 4.5 }); } if (drops.length > SP) drops = drops.slice(-SP); };

  // ---------- Smoke, clouds ----------
  const puffM = () => new T.MeshStandardMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: 0, roughness: 1, depthWrite: false }), ico = new T.IcosahedronGeometry(1, 1);
  const puffs = Array.from({ length: 26 }, () => { const o = new T.Mesh(ico, puffM()); o.visible = false; o.userData = { age: 9 }; scene.add(o); return o; }); let pi = 0, pt = 0, ct = 0;
  const puff = (p, s, life) => { const o = puffs[pi++ % puffs.length]; o.position.copy(p); o.userData = { age: 0, life, s, r: Math.random() * 6 }; o.visible = true; };
  const cloudM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .9, fog: false }), clouds = Array.from({ length: 7 }, (_, i) => { const b = new Bag(); for (let k = 0; k < 6; k++) b.add(ico, M((k - 2.5) * 1.35, Math.sin(k * 2.1 + i) * .3 + (k > 0 && k < 5 ? .45 : 0), (rnd() - .5) * 1.4, rnd() * 6, 1 + rnd() * .7 - (k % 5 ? 0 : .4), .75 + rnd() * .5), '#fff'); const o = new T.Mesh(b.geo(), cloudM); o.position.set(-150 + i * 46, 13 + rnd() * 12, -120 - rnd() * 40); o.scale.set(4.6 + rnd() * 2, 1.5 + rnd() * .5, 2); scene.add(o); return o; });

  // ---------- Sky and sea shaders ----------
  const U = { t: { value: 0 }, top: { value: C('#fff') }, hor: { value: C('#fff') }, sunD: { value: new T.Vector3() }, moonD: { value: new T.Vector3() }, sunC: { value: C('#fff') }, night: { value: 0 }, storm: { value: 0 }, flash: { value: 0 }, deep: { value: C('#fff') }, shal: { value: C('#fff') }, lightD: { value: new T.Vector3(0, 1, 0) }, lightC: { value: C('#fff') }, beam: { value: 0 }, lamp: { value: new T.Vector3(LH.x, lampY, LH.z) }, lampOn: { value: 0 }, hm: { value: null }, whale: { value: new T.Vector3(0, 0, -99) } };
  const sky = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top,hor,sunD,moonD,sunC; uniform float night,storm,flash,t;
    float h(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453); }
    void main(){ vec3 n=normalize(d); float y=clamp(n.y,0.,1.); vec3 c=mix(hor,top,smoothstep(-.01,.15,y));
      float s=max(dot(n,sunD),0.); c+=sunC*(pow(s,900.)*1.2+pow(s,24.)*.28+pow(s,5.)*.16)*(1.-storm)*(1.-night);
      float m=dot(n,moonD); vec3 q=normalize(moonD+vec3(.017,.012,0.)); c=mix(c,vec3(.98,.96,.88),smoothstep(.99945,.9996,m)*night*(1.-storm)*.98); c=mix(c,mix(hor,top,.8),smoothstep(.9995,.99965,dot(n,q))*night*step(.9993,m)*(1.-storm)); c+=vec3(.5,.6,.8)*pow(max(m,0.),180.)*.35*night*(1.-storm);
      vec3 g=floor(n*110.); float r=h(g); vec3 f=fract(n*110.)-.5; float st=step(.982,r)*smoothstep(.42,.05,length(f))*(.6+.4*sin(t*1.7+r*900.)); c+=st*night*(1.-storm)*smoothstep(.02,.25,y);
      gl_FragColor=vec4(c+flash*.35,1.); }` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  { const n = 160, S = 40, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = H(((i + .5) / n - .5) * S, ((j + .5) / n - .5) * S), k = (j * n + i) * 4; d[k] = clamp((h + 6) / 8, 0, 1) * 255; d[k + 3] = 255; } const x = new T.DataTexture(d, n, n, T.RGBAFormat); x.minFilter = x.magFilter = T.LinearFilter; x.needsUpdate = true; U.hm.value = x; }
  const seaG = (() => { const R = 96, A = 150, p = [], ix = []; for (let r = 0; r <= R; r++) for (let a = 0; a < A; a++) { const q = 210 * Math.pow(r / R, 1.9) + r * .12, w = (a + (r & 1) * .5) / A * 6.28319; p.push(Math.cos(w) * q, 0, Math.sin(w) * q); } for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, i = r * A + a, j = r * A + b, k = i + A, l = j + A; r & 1 ? ix.push(i, j, l, i, l, k) : ix.push(i, j, k, j, l, k); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
  const wave = 'float wv(vec2 p,float t,float k){ return (sin(p.x*.55+t*1.1)*.11+sin(p.y*.7-t*.9+p.x*.2)*.1+sin((p.x+p.y)*1.3+t*1.7)*.045)*(1.+k*2.1); }';
  const sea = new T.Mesh(seaG, new T.ShaderMaterial({ uniforms: U, extensions: { derivatives: true },
    vertexShader: `${wave} uniform float t,storm; varying vec3 w; void main(){ vec3 p=position; p.y=wv(p.xz,t,storm)*smoothstep(120.,30.,length(p.xz)); w=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 w; uniform vec3 top,hor,deep,shal,lightD,lightC,lamp,whale; uniform float t,night,storm,flash,beam,lampOn; uniform sampler2D hm;
    void main(){ vec3 N=normalize(cross(dFdx(w),dFdy(w))); if(N.y<0.)N=-N; vec3 V=normalize(cameraPosition-w); vec2 uv=w.xz/40.+.5;
      float in_=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.), dp=mix(6.,-(texture2D(hm,uv).r*8.-6.),in_);
      vec3 c=mix(shal,deep,smoothstep(.1,3.6,dp)); float fr=pow(1.-max(dot(N,V),0.),3.); c=mix(c,mix(hor,top,.35),clamp(fr*.75,0.,.8)); c*=.86+.28*max(dot(N,normalize(lightD+vec3(0.,.4,0.))),0.);
      float gl=pow(max(dot(reflect(-V,N),lightD),0.),46.); c+=lightC*gl*.75*(1.-storm*.85);
      float wob=sin(w.x*1.9+w.z*1.3)*.07+sin(w.x*.7-w.z*2.1)*.07; float a=smoothstep(.34,.2,dp+wob+sin(t*.9)*.06); float b=dp+wob*1.8, ph=.75+.35*sin(t*.55); a=max(a,smoothstep(.09,.03,abs(b-ph))*.65);
      float crest=smoothstep(.36,.56,w.y+sin(w.x*3.1+w.z*2.3)*.07)*storm; a=max(a,crest*.55); float wr=length(w.xz-whale.xy); a=max(a,smoothstep(.28,.05,abs(wr-whale.z*2.4))*smoothstep(3.,.4,whale.z)*step(0.,whale.z)*.8);
      vec3 foam=mix(vec3(1.),mix(hor,vec3(.75,.84,.95),.5),night*.62+storm*.2); c=mix(c,foam,a*(.92-night*.35));
      vec2 q=w.xz-lamp.xz; float L=length(q), an=atan(q.y,q.x), da=min(abs(mod(an-beam+3.14159,6.28318)-3.14159),abs(mod(an-beam,6.28318)-3.14159)); c+=vec3(1.,.86,.5)*smoothstep(.13,.0,da)*smoothstep(70.,6.,L)*lampOn*.34;
      c=mix(c,hor,smoothstep(38.,125.,length(w.xz-cameraPosition.xz*.0))); gl_FragColor=vec4(c+flash*.18,1.); }` })); sea.frustumCulled = false; scene.add(sea);

  // ---------- Lights ----------
  const hemi = new T.HemisphereLight(0xffffff, 0x888888, 1), sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 90 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03; scene.add(hemi, sun, sun.target);
  const town = [[1, 3.4, 4.4], [-3.6, 3.8, 4], [LH.x - 1.2, 4.6, 1.2]].map(([x, y, z]) => { const l = new T.PointLight(0xffb765, 0, 10, 1.6); l.position.set(x, y, z); scene.add(l); return l; });
  const beamM = new T.ShaderMaterial({ uniforms: { on: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying float k; varying vec3 n,v; void main(){ k=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float k; varying vec3 n,v; uniform float on; void main(){ float e=pow(abs(dot(normalize(n),normalize(v))),1.6); gl_FragColor=vec4(vec3(1.,.88,.58)*pow(k,1.7)*e*on,1.); }' });
  const beams = new T.Group(); for (const k of [0, Math.PI]) { const g = new T.CylinderGeometry(.16, 2.5, 26, 24, 1, true).translate(0, -13, 0).rotateZ(Math.PI / 2); const o = new T.Mesh(g, beamM); o.rotation.y = k; o.rotation.order = 'YXZ'; beams.add(o); } beams.position.set(LH.x, lampY, LH.z); scene.add(beams);

  // ---------- Falling weather ----------
  const FN = 1500, fall = (seg) => { const n = FN * (seg ? 2 : 1), a = new Float32Array(n * 3), e = new Float32Array(n); for (let i = 0; i < FN; i++) { const v = [Math.random(), Math.random(), Math.random()]; for (let k = 0; k < (seg ? 2 : 1); k++) { a.set(v, (i * (seg ? 2 : 1) + k) * 3); e[i * (seg ? 2 : 1) + k] = k; } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1)); return g; };
  const fallMat = (seg) => new T.ShaderMaterial({ uniforms: { t: U.t, a: { value: 0 }, px: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: `attribute float e; uniform float t,px; void main(){ vec3 p=position; float s=fract(p.x*37.+p.z*11.); ${seg ? 'p.y=fract(p.y-t*(1.15+s*.3)); vec3 q=vec3((p.x-.5)*62.+p.y*3.,p.y*26.,(p.z-.5)*56.); q+=e*vec3(.12,.95,0.);' : 'p.y=fract(p.y-t*(.045+s*.035)); vec3 q=vec3((p.x-.5)*56.+sin(t*.7+s*30.)*.8,p.y*24.,(p.z-.5)*50.+cos(t*.5+s*20.)*.8);'} vec4 v=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*v; gl_PointSize=px*(.7+s)*62./-v.z; }`, fragmentShader: seg ? 'uniform float a; void main(){ gl_FragColor=vec4(.8,.88,.94,a*.34); }' : 'uniform float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,1.,1.,a*smoothstep(.5,.25,d)); }' });
  const snow = new T.Points(fall(false), fallMat(false)), rain = new T.LineSegments(fall(true), fallMat(true)); snow.frustumCulled = rain.frustumCulled = false; scene.add(snow, rain);

  // ---------- Time of day ----------
  const K = [ // hour, sky top, horizon, light, light strength, sky fill, ground fill, fill strength, deep sea, shallow sea, night
    [0, '#0a1a33', '#1d4159', '#a9c4ff', .5, '#5a7fb0', '#2b3b55', .62, '#0b2740', '#1c5566', 1],
    [5, '#12304f', '#3f6b7f', '#a9c4ff', .4, '#6a8fb5', '#34465e', .64, '#113650', '#2a6a78', .85],
    [6.6, '#4f86a8', '#ffc39a', '#ffb27a', .85, '#a9bccb', '#7a6a66', .68, '#25607f', '#6fb7b4', .12],
    [9, '#3f93d6', '#cfeaf2', '#fff0d2', 1.0, '#d5e9f7', '#8f8a78', .68, '#17699c', '#58c9c4', 0],
    [15, '#3f93d6', '#d6ecf0', '#fff0d2', 1.0, '#d5e9f7', '#8f8a78', .68, '#17699c', '#58c9c4', 0],
    [17.2, '#38789c', '#ffbf8c', '#ff9d5c', 1.05, '#b3bccb', '#806a66', .66, '#215f80', '#72b3ac', .3],
    [18.6, '#1f4a6b', '#f08e78', '#ff8a66', .62, '#8c9fbe', '#5a5062', .68, '#1b4766', '#5a929c', .72],
    [20.3, '#0d2340', '#2d5a70', '#a9c4ff', .42, '#5f83b0', '#2d3d57', .62, '#0c2c47', '#205c6c', 1],
    [24, '#0a1a33', '#1d4159', '#a9c4ff', .5, '#5a7fb0', '#2b3b55', .62, '#0b2740', '#1c5566', 1]].map(k => k.map(v => typeof v === 'string' ? C(v) : v));
  const st = { hour: 19.1, want: 19.1, sky: 'snow', mix: { snow: 1, storm: 0 }, settle: .8, yaw: .1, pitch: .215, vy: 0, vp: 0, flash: 0, next: 5, day: false };
  const G1 = C('#33434d'), G2 = C('#7f9299'), G3 = C('#24454f'), G4 = C('#4d7a7d'), tmp = C('#fff'), bar = document.getElementById('isleBar');
  const light = () => {
    const h = st.hour; let i = 0; while (K[i + 1][0] <= h && i < K.length - 2) i++; const a = K[i], b = K[i + 1], t = sm(0, 1, (h - a[0]) / (b[0] - a[0])), s = st.mix.storm, col = (o, k) => o.copy(a[k]).lerp(b[k], t), num = k => lerp(a[k], b[k], t), nite = num(10);
    const dark = 1 - nite * .72; col(U.top.value, 1).lerp(tmp.copy(G1).multiplyScalar(dark), s * .88); col(U.hor.value, 2).lerp(tmp.copy(G2).multiplyScalar(dark), s * .85); col(U.deep.value, 8).lerp(tmp.copy(G3).multiplyScalar(dark), s * .8); col(U.shal.value, 9).lerp(tmp.copy(G4).multiplyScalar(dark), s * .7);
    U.night.value = sm(.55, 1, nite); U.storm.value = s; U.flash.value = st.flash;
    const w = (h - 6) / 12 * Math.PI; U.sunD.value.set(Math.cos(w) * .95, Math.sin(w), -.32 + .5 * Math.sin(w)).normalize(); U.moonD.value.set(.36, .30 + .05 * Math.sin((h + 6) / 12 * Math.PI), -.9).normalize();
    const moon = nite > .8, L = U.lightD.value; if (moon) L.set(.55, .72, -.25).normalize(); else { L.copy(U.sunD.value); L.z = Math.max(L.z, .28); L.y = Math.max(L.y, .2); L.normalize(); }
    const swap = 1 - sm(0, .07, .09 - Math.abs(nite - .8)); col(sun.color, 3); sun.intensity = num(4) * (1 - s * .72) * lerp(.35, 1, swap); sun.position.copy(L).multiplyScalar(45); U.lightC.value.copy(sun.color).multiplyScalar(moon ? .55 : 1); col(U.sunC.value, 3);
    col(hemi.color, 5); col(hemi.groundColor, 6); hemi.intensity = num(7) * (1 - s * .12) + st.flash * 1.4; scene.fog.color.copy(U.hor.value); cloudM.color.set('#ffffff').lerp(U.hor.value, .3 + nite * .3).lerp(tmp.set('#5d6c74').multiplyScalar(dark), s * .8).multiplyScalar(.35); cloudM.emissive.set('#ffffff').lerp(U.hor.value, .55 + nite * .4).lerp(tmp.set('#5d6c74').multiplyScalar(dark), s * .8).multiplyScalar(.78);
    const lit = Math.max(sm(.1, .6, nite), s * .75); glowMat.color.set('#4d6272').lerp(tmp.set('#ffd486'), lit); train.forEach(o => o.children[1].material.color.copy(glowMat.color)); boats.forEach(o => o.userData.l.material.color.set('#7a6a55').lerp(tmp.set('#ffe9b0'), lit)); town.forEach((l, i) => l.intensity = lit * (i ? .85 : 1.25)); U.lampOn.value = lit; beamM.uniforms.on.value = lit * .62;
    host.style.setProperty('--sky', '#' + U.top.value.getHexString()); host.classList.toggle('lightsky', (U.top.value.r * .3 + U.top.value.g * .59 + U.top.value.b * .11) > .46);
  };

  // ---------- Camera, input ----------
  let Wd = 0, Hd = 0, ratio = Math.min(devicePixelRatio || 1, 2);
  const size = () => { const r = host.getBoundingClientRect(); if (r.width === Wd && r.height === Hd) return; Wd = r.width; Hd = r.height; ren.setPixelRatio(ratio); ren.setSize(Wd, Hd, false); cam.aspect = Wd / Hd; const wide = Wd > 900; cam.setViewOffset(Wd, Hd, wide ? -Wd * .13 : 0, wide ? -Hd * .02 : -Hd * .055, Wd, Hd); cam.updateProjectionMatrix(); };
  const aim = () => { const d = clamp(Wd > 900 ? 94 / cam.aspect : 60 / Math.min(1, cam.aspect * 1.02), 56, 128); cam.position.set(Math.sin(st.yaw) * Math.cos(st.pitch) * d, Math.sin(st.pitch) * d + 1, Math.cos(st.yaw) * Math.cos(st.pitch) * d); cam.lookAt(0, 2.6, 0); sky.position.copy(cam.position); scene.fog.near = d + 4; scene.fog.far = d + 95; };
  let drag = null, moved = 0;
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; moved = 0; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); drag = [e.clientX, e.clientY]; st.vy = -dx * .005; st.yaw += st.vy; if (e.pointerType !== 'touch') st.pitch = clamp(st.pitch + dy * .003, .07, 1.1); });
  const ray = new T.Raycaster(), flat = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const call = (x, z) => { if (breach) return; const out = Math.atan2(x, z) + Math.PI / 2; breach = { x, z, a: out, t: 0, s: 0 }; U.whale.value.set(x, z, 0); };
  addEventListener('pointerup', e => { if (drag && moved < 8 && e.target === cv) { const r = cv.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const p = ray.ray.intersectPlane(flat, new T.Vector3()); if (p && Math.hypot(p.x, p.z) < 60) { const l = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x), m = shore(a) + 6.5; if (l < m) { p.x *= m / l; p.z *= m / l; } call(p.x, p.z); } } drag = null; });
  addEventListener('pointercancel', () => drag = null);
  const hourEl = document.getElementById('hour'), hourOut = document.getElementById('hourOut'), dayBtn = document.getElementById('dayBtn');
  const clock = h => { const m = Math.floor(h * 60) % 1440, H_ = m / 60 | 0; return `${(H_ + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${H_ < 12 ? 'am' : 'pm'}`; };
  const showHour = () => { hourOut.textContent = clock(st.want); hourEl.setAttribute('aria-valuetext', clock(st.want)); };
  hourEl.addEventListener('input', () => { st.want = +hourEl.value; st.day = false; dayBtn.setAttribute('aria-pressed', false); showHour(); });
  dayBtn.addEventListener('click', () => { st.day = !st.day; dayBtn.setAttribute('aria-pressed', st.day); });
  document.getElementById('whaleBtn').addEventListener('click', () => { const y = st.yaw + (Wd > 900 ? -.42 : -.1); call(Math.sin(y) * 20.5, Math.cos(y) * 20.5); });
  document.querySelectorAll('[name=sky]').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.sky = r.value; st.next = 1.5; } }));
  hourEl.value = st.hour; showHour();

  // ---------- Frame ----------
  let last = 0, t = 0, seen = true, slow = 0, frames = 0, dist = 34; const v = new T.Vector3(), wv = (x, z) => (Math.sin(x * .55 + t * 1.1) * .11 + Math.sin(z * .7 - t * .9 + x * .2) * .1 + Math.sin((x + z) * 1.3 + t * 1.7) * .045) * (1 + st.mix.storm * 2.1);
  const step = dt => {
    t += calm ? dt * .35 : dt; U.t.value = t;
    if (st.day) { st.want = (st.want + dt * .9) % 24; hourEl.value = st.want; showHour(); st.hour = st.want; } else { const d = st.want - st.hour; st.hour += Math.abs(d) < .004 ? d : d * Math.min(1, dt * 5); }
    for (const k of ['snow', 'storm']) st.mix[k] += clamp((st.sky === k ? 1 : 0) - st.mix[k], -dt * .7, dt * .7); st.settle = clamp(st.settle + (st.sky === 'snow' ? .09 : st.sky === 'storm' ? -.3 : -.1) * dt, 0, 1); uSnow.value = st.settle * .96;
    if (!drag) { st.yaw += st.vy; st.vy *= .93; if (!calm) st.yaw += dt * .012; }
    st.flash = Math.max(0, st.flash - dt * 2.4); if (st.mix.storm > .9 && !calm && (st.next -= dt) < 0) { st.flash = .8; st.next = 7 + Math.random() * 7; }
    light();
    const be = t * .42; U.beam.value = -be; beams.rotation.y = be;
    dist += dt * (calm ? 0 : 2.1); train.forEach((o, i) => { const u = ((dist - i * 1.86 + PL * 9) % PL) / PL, p = path.getPointAt(u), q = path.getTangentAt(u); o.position.set(p.x, p.y + .03, p.z); o.rotation.y = Math.atan2(q.x, q.z); });
    if ((pt += dt) > .34 && !calm) { pt = 0; puff(v.set(0, 1.25, .6).applyMatrix4(train[0].matrixWorld), .17, 2.6); } if ((ct += dt) > .8 && !calm) { ct = 0; puff(smokeAt[Math.random() * smokeAt.length | 0], .13, 3.4); }
    puffs.forEach(o => { const u = o.userData; if (!o.visible) return; u.age += dt; const k = u.age / u.life; if (k >= 1) { o.visible = false; return; } o.position.y += dt * .55; o.position.x += dt * (.25 + st.mix.storm * 1.6); o.scale.setScalar(u.s * (1 + k * 2.4)); o.rotation.y = u.r; o.material.opacity = .8 * (1 - k) * Math.min(1, k * 8); });
    boats.forEach(o => { const u = o.userData; let x = u.x, z = u.z; if (u.drift) { const a = t * .018 * (u.p > 4 ? -1 : 1), c = Math.cos(a), s = Math.sin(a); x = u.x * c - u.z * s; z = u.x * s + u.z * c; o.rotation.y = Math.atan2(-z, x) + (u.p > 4 ? Math.PI : 0); } o.position.set(x, wv(x, z) - .02, z); o.rotation.x = (wv(x, z + .8) - wv(x, z - .8)) * -.55; o.rotation.z = (wv(x + .6, z) - wv(x - .6, z)) * .7; });
    clouds.forEach((o, i) => { o.position.x += dt * (.22 + i * .02 + st.mix.storm * .8); if (o.position.x > 165) o.position.x = -165; });
    if (breach) { const b = breach; b.t += dt; const k = b.t / 2.5, hgt = 3.5 * Math.sin(Math.min(1, k) * Math.PI) - 1.7; whale.visible = k < 1; whale.position.set(b.x + Math.sin(b.a) * (k - .5) * 6.4, hgt, b.z + Math.cos(b.a) * (k - .5) * 6.4); whale.rotation.set(-Math.cos(Math.min(1, k) * Math.PI) * 1.05, b.a, k * .9, 'YXZ');
      if (b.s === 0 && k > .16) { b.s = 1; splashAt(whale.position.x, whale.position.z, 55); } if (b.s === 1 && k > .84) { b.s = 2; splashAt(whale.position.x, whale.position.z, 95); U.whale.value.set(whale.position.x, whale.position.z, 0); b.r = b.t; } if (b.r) U.whale.value.z = (b.t - b.r) * 1.1; if (b.t > 6) { breach = null; U.whale.value.z = -99; } }
    if (drops.length) { const a = splashG.attributes.position; drops = drops.filter(d => { d.vy -= 11 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; return d.y > -.1; }); for (let i = 0; i < SP; i++) { const d = drops[i]; a.setXYZ(i, d ? d.x : 0, d ? d.y : -50, d ? d.z : 0); } a.needsUpdate = true; } splash.visible = drops.length > 0;
    snow.material.uniforms.a.value = st.mix.snow * .92; snow.visible = st.mix.snow > .01; snow.material.uniforms.px.value = ratio * Math.min(1.2, Hd / 620) * 3.4; rain.material.uniforms.a.value = st.mix.storm; rain.visible = st.mix.storm > .01;
  };
  const frame = now => {
    requestAnimationFrame(frame); if (!seen) { last = now; return; } const raw = now - last, dt = Math.min(.05, raw / 1000 || .016); last = now; size(); if (!Wd) return; step(dt); aim(); ren.render(scene, cam);
    // If the graphics card is struggling, draw fewer pixels instead of dropping frames.
    if (raw < 200 && ++frames > 40) { slow = slow * .95 + raw * .05; if (slow > 27 && ratio > .8) { ratio = Math.max(.8, ratio * .8); Wd = 0; slow = 16; frames = 0; } }
  };
  const io = new IntersectionObserver(e => seen = e[0].isIntersecting); io.observe(host);
  window.Isle = { st, step, draw: () => { size(); aim(); ren.render(scene, cam); }, info: () => ({ tris: ren.info.render.triangles, calls: ren.info.render.calls, ratio, slow }) };
  requestAnimationFrame(frame);
}
