// The town square: a giant lantern whose bulbs follow the music, a crowd, a church, wet stone and fireworks.
{
  const $ = id => document.getElementById(id), T = globalThis.THREE, TAU = Math.PI * 2;
  const cv = $('lanternCv'), sec = $('plaza'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const rnd = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(20261224);

  // ---------- the bulbs ----------
  const RINGS = 34, ringN = i => 10 * Math.max(1, Math.round(TAU * (i + .5) / 10)), W = ringN(RINGS - 1);
  const RO = .63, RI = .265, B5 = Math.PI / 5;
  const starR = a => { const f = Math.abs(((a / (2 * B5)) % 1 + 1.5) % 1 - .5) * 2 * B5; return RO * RI * Math.sin(B5) / (Math.cos(f) * RI * Math.sin(B5) - Math.sin(f) * (RI * Math.cos(B5) - RO)); };
  const bulbs = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0, n = ringN(i); j < n; j++) {
    const r = (i + .5) / RINGS, a = (j + .5) / n * TAU, sec10 = a / TAU * 10, fold = Math.abs((sec10 + .5) % 1 - .5) * 2;
    const k = Math.round(a / TAU * 10) % 10, pa = k * TAU / 10, dx = r * Math.sin(a) - .755 * Math.sin(pa), dy = r * Math.cos(a) - .755 * Math.cos(pa);
    const reg = r < .115 ? 0 : r < starR(a) ? 1 : r < .645 ? 2 : r < .87 ? (Math.hypot(dx, dy) < .108 ? 3 : 4) : 5;
    bulbs.push({ i, j, r, a, reg, fold, k, tip: Math.round(a / TAU * 5) % 5, side: (a / TAU * 5 + .5) % 1 < .5 ? 0 : 1, x: r * Math.sin(a), y: r * Math.cos(a), p: null, h: rnd() });
  }
  const px = new Uint8Array(W * RINGS * 4), live = new Float32Array(bulbs.length * 3);
  const C = { red: [1, .035, .03], green: [.03, .8, .16], gold: [1, .5, .05], white: [1, .82, .58], pink: [1, .1, .36], blue: [.05, .3, 1], aqua: [.04, .8, .75], orange: [1, .24, .02] };
  const PALS = [['red', 'gold', 'green', 'white'], ['pink', 'white', 'blue', 'gold'], ['green', 'white', 'red', 'gold'], ['aqua', 'gold', 'pink', 'white'], ['orange', 'white', 'red', 'green'], ['blue', 'aqua', 'white', 'pink']].map(p => p.map(n => C[n]));
  const fr = x => x - Math.floor(x);
  // every pattern answers: which of the four colours, and how bright (0 to 1)
  const PAT = [
    { n: 'Star', f: (b, t) => b.reg === 1 ? [(b.side + Math.floor(t)) % 2 ? 0 : 1, 1] : b.reg === 0 ? [3, 1] : b.reg === 3 ? [2, (b.k + Math.floor(t)) % 2 ? 1 : .25] : b.reg === 5 ? [3, fr(b.a / TAU * 20 - t / 2) < .5 ? 1 : .12] : b.reg === 2 ? [2, .1 + .25 * (1 - b.fold)] : [0, .12] },
    { n: 'Rings', f: (b, t) => [(Math.floor(b.r * 9 - t * 1.0) % 4 + 4) % 4, .35 + .65 * sm(0, .5, fr(b.r * 9 - t))] },
    { n: 'Pinwheel', f: (b, t) => { const v = fr(b.a / TAU * 5 + b.r * 1.3 - t * .25) * 4; return [Math.floor(v), .3 + .7 * (1 - fr(v))]; } },
    { n: 'Bloom', f: (b, t) => { const q = t / 2, w = fr(q) * 1.25, n = Math.floor(q), e = b.r + .08 * Math.cos(b.a * 10); return [e < w ? n % 4 : (n + 3) % 4, Math.abs(e - w) < .05 ? 1 : e < w ? .85 : .55]; } },
    { n: 'Kaleidoscope', f: (b, t) => { const v = Math.sin(b.r * 17 - t * 1.1) + Math.sin(b.fold * 5 + t * .7) + Math.sin(b.fold * 4 * b.r + b.r * 9 + t * .5); return [Math.floor((v + 3) * 1.33) % 4, .3 + .7 * fr((v + 3) * 1.33)]; } },
    { n: 'Petals', f: (b, t, m) => { const s = (m.m * 7) % 10; return b.reg === 3 ? (b.k === s || b.k === (s + 5) % 10 ? [3, 1] : [0, .32]) : b.reg === 1 ? (b.tip === m.note % 5 ? [1, 1] : [1, .22]) : b.reg === 5 ? [2, .5 + .5 * Math.cos(b.a * 10 - t * Math.PI)] : b.reg === 0 ? [3, 1] : [2, .1]; } },
    { n: 'Rays', f: (b, t) => { const s = Math.floor(b.a / TAU * 20 + .5), v = fr(b.r * .8 - t * .5 + (s % 2) * .5); return [s % 2 ? 0 : (Math.floor(t / 2) % 2 ? 1 : 3), Math.pow(1 - v, 2.2)]; } },
    { n: 'Snow', f: (b, t) => { const c = Math.floor(b.x * 16), v = fr(b.y * .9 + t * .22 + fr(Math.sin(c * 91.7) * 437.5)); return v < .1 ? [3, 1] : v < .32 ? [2, 1 - v * 2.6] : [b.reg === 1 ? 0 : 2, b.reg === 1 ? .45 : .1]; } },
  ];
  const ORDER = [0, 3, 2, 5, 4, 1, 6, 7], BRUSH = [['Red', C.red], ['Gold', C.gold], ['Green', C.green], ['White', C.white], ['Pink', C.pink], ['Blue', C.blue]];
  let pinned = -1, painted = 0, brush = 1, avg = [.4, .2, .1];

  // ---------- time and music ----------
  let tune = 0, ctx = null, on = false, t0 = performance.now() / 1000, nextEv = 0, bus, out, hall, inView = true;
  const now = () => on ? ctx.currentTime : performance.now() / 1000;
  const spb = () => 60 / Band.TUNES[tune].bpm, beat = () => (now() - t0) / spb();
  const noise = c => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  let nz;
  const setup = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); nz = noise(ctx);
    out = ctx.createGain(); out.gain.value = .5; const cmp = ctx.createDynamicsCompressor(); cmp.threshold.value = -14; cmp.ratio.value = 5; out.connect(cmp).connect(ctx.destination);
    bus = ctx.createGain(); bus.connect(out);
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.2, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
    const rv = ctx.createConvolver(); rv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .22; hall = rv; bus.connect(rv).connect(wet).connect(out);
  };
  const env = (g, t, a, v, d, r) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(v * .72, t + a, .08); g.gain.setTargetAtTime(0, t + d, r); };
  const sound = (e, t, beatLen) => {
    const d = e.d * beatLen, g = ctx.createGain(); let end = t + d + .6; g.connect(bus);
    const osc = (type, f, det = 0, dst = g) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(dst); o.start(t); o.stop(end); return o; };
    const hit = (type, f, q, v, dec) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(); s.buffer = nz; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dec); s.connect(fl).connect(g); s.start(t, Math.random() * .4); s.stop(t + dec + .05); };
    const f = e.m ? 440 * Math.pow(2, (e.m - 69) / 12) : 0;
    if (e.i === 'brass' || e.i === 'horn' || e.i === 'tuba') {
      const lp = ctx.createBiquadFilter(), lo = f * 1.5, hi = Math.min(9000, f * (e.i === 'brass' ? 6.5 : 3.6)); lp.type = 'lowpass'; lp.Q.value = .8; lp.connect(g);
      lp.frequency.setValueAtTime(lo, t); lp.frequency.linearRampToValueAtTime(hi, t + .05); lp.frequency.setTargetAtTime(lo * 1.6, t + .06, .18);
      osc('sawtooth', f, -5, lp); osc('sawtooth', f, 6, lp); if (e.i === 'tuba') osc('triangle', f, 0, lp);
      env(g, t, .022, e.v * (e.i === 'brass' ? .15 : e.i === 'tuba' ? .26 : .1), d, .045);
    } else if (e.i === 'choir') {
      end = t + d + 1.4; for (const [ff, gg] of [[620, 1], [1080, .5], [2600, .16]]) { const bp = ctx.createBiquadFilter(), k = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = 5; k.gain.value = gg; bp.connect(k).connect(g); for (const dt of [-9, 3, 10]) osc('sawtooth', f, dt, bp); }
      env(g, t, .12, e.v * .3, d, .22);
    } else if (e.i === 'bell') {
      end = t + 1.8; g.gain.setValueAtTime(e.v * .16, t); g.gain.exponentialRampToValueAtTime(.0004, t + 1.7); osc('sine', f); const k = ctx.createGain(); k.connect(g); k.gain.setValueAtTime(.5, t); k.gain.exponentialRampToValueAtTime(.001, t + .35); osc('sine', f * 2.76, 0, k); osc('sine', f * 5.4, 0, k);
    } else if (e.i === 'kick') { const o = osc('sine', 120); o.frequency.exponentialRampToValueAtTime(44, t + .12); g.gain.setValueAtTime(.6 * e.v, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); }
    else if (e.i === 'snare') hit('bandpass', 2100, .6, .26 * e.v, .15); else if (e.i === 'hat') hit('highpass', 7800, .7, .1 * e.v, .05); else if (e.i === 'crash') hit('highpass', 4200, .5, .15 * e.v, 1.5);
  };
  const begin = i => { tune = i; t0 = now() + (on ? .12 : 0); nextEv = 0; for (const b of document.querySelectorAll('[name=tune]')) b.checked = +b.value === i; };
  const pump = () => {
    const S = Band.TUNES[tune];
    if (beat() > S.beats + S.bar) return begin((tune + 1) % Band.TUNES.length);
    if (on) while (nextEv < S.ev.length && S.ev[nextEv].t * spb() + t0 < now() + .22) { const e = S.ev[nextEv++], at = e.t * spb() + t0; if (at > now() - .05) sound(e, Math.max(at, now()), spb()); }
  };
  setInterval(() => { if (!document.hidden) pump(); }, 60);
  $('tunes').innerHTML = Band.TUNES.map((x, i) => `<label><input type="radio" name="tune" id="tn${i}" value="${i}"${i ? '' : ' checked'}><span>${x.name}</span></label>`).join('');
  $('tunes').onchange = e => { hush(); begin(+e.target.value); };
  const hush = () => { if (!ctx) return; const old = bus; old.gain.setTargetAtTime(0, ctx.currentTime, .03); setTimeout(() => old.disconnect(), 300); bus = ctx.createGain(); bus.connect(out); bus.connect(hall); };
  $('playBand').onclick = async () => {
    try { if (!ctx) setup(); await ctx.resume(); } catch { return; }
    if (on) { hush(); on = false; t0 = performance.now() / 1000 - (ctx.currentTime - t0); } else { on = true; begin(tune); }
    $('playBand').textContent = on ? 'Stop the band' : 'Play the band'; $('playBand').setAttribute('aria-pressed', on);
  };
  document.addEventListener('visibilitychange', () => { if (ctx && on) document.hidden ? ctx.suspend() : ctx.resume(); });

  // ---------- lights ----------
  const wash = t => {
    const S = Band.TUNES[tune], slow = S.drums ? 1 : .8, m = Band.moment(S, Math.max(0, t)), span = S.bar * 2, step = Math.floor(Math.max(0, t) / span);
    const A = pinned >= 0 ? PAT[pinned] : PAT[ORDER[step % 8]], Bp = pinned >= 0 ? A : PAT[ORDER[(step + 7) % 8]], pal = PALS[(Math.floor(step / 2) + tune * 2) % PALS.length], w = fr(Math.max(0, t) / span) * span * 1.4;
    const tt = t * slow * .5 + (S.drums ? .5 * (Math.floor(t) + sm(0, .45, fr(t))) : t * .5), kick = S.drums ? Math.exp(-(m.inBar % 2) * 2.4) : Math.exp(-m.inBar * 1.2) * .6;
    const rad = m.since * 1.15, hit = Math.exp(-m.since * 1.3); let ar = 0, ag = 0, ab = 0;
    for (let n = 0; n < bulbs.length; n++) {
      const b = bulbs[n], [c, v] = (b.r < w ? A : Bp).f(b, tt, m), q = pal[c]; let r = q[0] * v, g = q[1] * v, bl = q[2] * v;
      if (b.p) { const k = .55 + .45 * Math.cos(b.r * 9 - t * Math.PI); r = b.p[0] * k; g = b.p[1] * k; bl = b.p[2] * k; } else if (painted) { r *= .13; g *= .13; bl *= .13; }
      else { const e = hit * .8 * Math.max(0, 1 - Math.abs(b.r - rad) * 14); r += e; g += e * .8; bl += e * .55; }
      if (b.reg === 0) { r += kick * .8; g += kick * .6; bl += kick * .35; }
      const o = n * 3, f = .45; r = live[o] += (r - live[o]) * f; g = live[o + 1] += (g - live[o + 1]) * f; bl = live[o + 2] += (bl - live[o + 2]) * f;
      const x = (b.i * W + b.j) * 4; px[x] = 255 * Math.sqrt(Math.min(1, r)); px[x + 1] = 255 * Math.sqrt(Math.min(1, g)); px[x + 2] = 255 * Math.sqrt(Math.min(1, bl)); px[x + 3] = 255; ar += r; ag += g; ab += bl;
    }
    const N = bulbs.length; avg = [ar / N, ag / N, ab / N]; return { m, kick, name: A.n, pal };
  };

  // ---------- the scene ----------
  let ren = null; try { ren = T && new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch { ren = null; }
  if (!ren) { $('noPlaza').hidden = false; $('brushArea').hidden = true; }
  else {
    const lin = h => new T.Color(h).convertSRGBToLinear(), scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 200), LR = 5.2, LC = new T.Vector3(0, 7.1, 0);
    const G = 'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}';
    const HASH = 'float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
    const uAvg = { value: new T.Vector3() }, uT = { value: 0 }, uFlash = { value: new T.Vector3() };

    const sky = new T.Mesh(new T.SphereGeometry(120, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uFlash, uAvg }, vertexShader: G,
      fragmentShader: HASH + `varying vec3 w;uniform vec3 uFlash,uAvg;void main(){vec3 d=normalize(w);float h=clamp(d.y*1.5,0.,1.);vec3 c=mix(vec3(.018,.125,.095),vec3(.0015,.014,.014),pow(h,.55));
      float cl=ns(d.xz/(d.y+.25)*3.)*.6+ns(d.xz/(d.y+.25)*7.)*.4;c+=vec3(.012,.05,.04)*smoothstep(.45,.95,cl)*(1.-h);c+=uFlash*(.05+.1*cl)*(1.-h*.4);c+=uAvg*.02*(1.-h);
      vec2 s=vec2(atan(d.x,d.z)*60.,d.y*70.);float r=h2(floor(s));c+=vec3(.8,.95,.85)*step(.985,r)*smoothstep(.2,.0,length(fract(s)-.5))*h*(r-.985)*34.;gl_FragColor=vec4(c,1.);}` }));
    scene.add(sky);

    // lantern face
    const tex = new T.DataTexture(px, W, RINGS, T.RGBAFormat); tex.magFilter = tex.minFilter = T.NearestFilter;
    const face = new T.Mesh(new T.CircleGeometry(LR * 1.05, 120), new T.ShaderMaterial({ transparent: true, uniforms: { b: { value: tex } }, vertexShader: `varying vec2 p;void main(){p=position.xy/${LR.toFixed(2)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform sampler2D b;const float R=${RINGS}.,TAU=6.2831853;
      float cnt(float i){return 10.*max(1.,floor(TAU*(i+.5)/10.+.5));}
      void main(){float r=length(p),a=mod(atan(p.x,p.y),TAU);float sc=.985+.03*abs(cos(a*10.));if(r>sc)discard;
        vec3 glow=vec3(0),hot=vec3(0);float fi=floor(r*R);
        for(float di=-1.;di<2.;di++){float i=fi+di;if(i<0.||i>=R)continue;float n=cnt(i),j0=floor(a/TAU*n);for(float dj=-1.;dj<2.;dj++){float j=mod(j0+dj+n,n),g=(j+.5)/n*TAU;vec2 c=(i+.5)/R*vec2(sin(g),cos(g));float d=distance(p,c)*R;vec3 q=texture2D(b,vec2((j+.5)/${W}.,(i+.5)/R)).rgb;q*=q;glow+=q*exp(-d*d*1.5);hot+=q*smoothstep(.4,.12,d);}}
        float s5=TAU/5.,f=abs(mod(a+s5*.5,s5)-s5*.5),B=TAU/10.;vec2 P=vec2(${RO},0.),Q=${RI}*vec2(cos(B),sin(B)),e=normalize(Q-P),o=r*vec2(cos(f),sin(f))-P;float star=abs(o.x*e.y-o.y*e.x);if(r<${RI}-.02)star=1.;
        float g10=mod(a+B*.5,B)-B*.5;vec2 pc=r*vec2(cos(g10),sin(g10))-vec2(.755,0.);float pet=abs(length(pc)-.108);float rad=(r<.62&&r>.115)?min(abs(r*sin(f)),(r<${RI}?1.:abs(r*sin(B-f))*3.)):1.;
        float rib=min(min(min(star,pet),min(abs(r-.115),abs(r-.645))),min(abs(r-.87),abs(r-sc+.008)));float line=smoothstep(.0085,.004,rib),thin=smoothstep(.005,.002,rad);
        float paper=.8+.2*sin(a*${W}.*.5)*sin(r*R*3.1416);vec3 c=glow*.16*paper+hot*1.5+vec3(.004,.008,.006);
        c=mix(c,glow*vec3(1.,.8,.45)*.16+vec3(.05,.034,.01),line);c=mix(c,c*.35,thin*(1.-line));gl_FragColor=vec4(c,1.);}` }));
    face.position.copy(LC); face.position.z = .32; scene.add(face);
    const dark = new T.MeshBasicMaterial({ color: lin('#0b1f19') }), rim = new T.Mesh(new T.CylinderGeometry(LR * 1.0, LR * 1.0, .6, 90, 1, true), new T.MeshBasicMaterial({ color: lin('#5c4520'), side: T.DoubleSide })); rim.rotation.x = Math.PI / 2; rim.position.copy(LC); scene.add(rim);
    const box = (w, h, d, x, y, z, m = dark) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); scene.add(b); return b; };
    for (const s of [-1, 1]) { box(.22, 9, .22, s * 3.4, 4.5, -.7).rotation.z = s * .12; box(.16, 6, .16, s * 1.6, 3, -.9); } for (let i = 0; i < 4; i++) box(7.4 - i * .3, .12, .12, 0, 1.6 + i * 2.2, -.8);
    { const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#7d1616'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#f2b92f'; g.fillRect(0, 0, 1024, 14); g.fillRect(0, 146, 1024, 14); for (let i = 0; i < 17; i++) { g.fillStyle = ['#f2b92f', '#f7ead0', '#2f9a58'][i % 3]; g.save(); g.translate(32 + i * 60, 80); g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 11 : 27, a = k * Math.PI / 5; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.fill(); g.restore(); }
      const t = new T.CanvasTexture(c), m = new T.ShaderMaterial({ uniforms: { t: { value: t }, uAvg }, vertexShader: G, fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec3 uAvg;void main(){vec3 c=texture2D(t,u).rgb;c*=c;gl_FragColor=vec4(c*(uAvg*1.5+.05)*(.35+.65*u.y),1.);}' }); box(9.4, 1.35, 2.4, 0, .68, 0, m); }

    // church, drawn once; its outline is hung with bulbs
    const half = [[0, 13.6], [.8, 13.1], [1.5, 12], [2.6, 11.4], [3.4, 10.2], [5.4, 9.8], [5.4, 14], [6, 14.4], [6, 16.4], [6.9, 18.6], [7.7, 19.6], [8.5, 18.6], [9.4, 16.4], [9.4, 14.4], [10, 14], [10, 0]];
    const line = [...half.map(([x, y]) => [-x, y]).reverse(), ...half.slice(1)];
    { const c = document.createElement('canvas'), k = 48; c.width = 22 * k; c.height = 21 * k; const g = c.getContext('2d'); g.translate(11 * k, 21 * k); g.scale(k, -k);
      const gr = g.createLinearGradient(0, 0, 0, 18); gr.addColorStop(0, '#6a6a4c'); gr.addColorStop(.45, '#3b5946'); gr.addColorStop(1, '#234338'); g.fillStyle = gr; g.beginPath(); line.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill();
      g.strokeStyle = '#17332a'; g.lineWidth = .16; for (const y of [4.9, 9.6]) { g.beginPath(); g.moveTo(-10, y); g.lineTo(10, y); g.stroke(); } for (const x of [-5.4, -3.2, 3.2, 5.4]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 9.8); g.stroke(); }
      const win = (x, y, w, h, l) => { const a = g.createRadialGradient(x, y + h * .4, .1, x, y + h * .5, h); a.addColorStop(0, l || '#ffd98c'); a.addColorStop(1, '#b8651f'); g.fillStyle = a; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y + h - w / 2); g.arc(x, y + h - w / 2, w / 2, Math.PI, 0, true); g.lineTo(x + w / 2, y); g.fill(); g.strokeStyle = '#2b2414'; g.lineWidth = .09; g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.moveTo(x - w / 2, y + h * .5); g.lineTo(x + w / 2, y + h * .5); g.stroke(); };
      for (const s of [-1, 1]) { win(s * 7.7, .3, 1.7, 3.6); win(s * 7.7, 6, 1.4, 2.6); win(s * 7.7, 10.4, 1.5, 2.8); win(s * 7.7, 14.7, 1.5, 1.9, '#fff0c4'); win(s * 4.3, 5.8, 1, 2.4); win(s * 4.3, .4, 1.1, 3.2); } win(0, 0, 3.4, 4.4);
      const t = new T.CanvasTexture(c); const m = new T.Mesh(new T.PlaneGeometry(22, 21), new T.ShaderMaterial({ transparent: true, uniforms: { t: { value: t }, uFlash, uAvg }, vertexShader: G, fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec3 uFlash,uAvg;void main(){vec4 c=texture2D(t,u);if(c.a<.5)discard;vec3 q=c.rgb*c.rgb;float lit=smoothstep(.55,.8,c.r);gl_FragColor=vec4(q*(.2+uFlash*.45+uAvg*.55)+q*q*vec3(1.,.72,.42)*lit*.75,1.);}' })); m.position.set(0, 10.5 - .3, -13); m.scale.setScalar(1.12); scene.add(m); }
    // bulbs on strings: church outline and lines over the square
    const pos = [], col = [], ph = []; const lamp = (x, y, z, c) => { pos.push(x, y, z); col.push(...c); ph.push(rnd() * TAU); };
    const along = (pts, d, f) => { let left = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(...a.map((v, k) => v - b[k])); for (let s = left; s < L; s += d) f(a.map((v, k) => mix(v, b[k], s / L))); left = (d - (L - left) % d) % d; } };
    along(line.map(([x, y]) => [x * 1.12, (y - 10.5) * 1.12 + 10.2, -12.8]), .42, p => lamp(...p, [1, .62, .25]));
    const wires = [], parols = [];
    const wire = (a, b, sag, n, sp) => { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)]); } for (let i = 1; i <= 40; i++) wires.push(...pts[i - 1], ...pts[i]); along(pts, sp, p => lamp(p[0], p[1] - .08, p[2], [1, .7, .34])); for (let i = 0; i < n; i++) { const p = pts[Math.round((i + .5) / n * 40)]; parols.push([p[0], p[1] - .95, p[2], .62 + rnd() * .22]); } };
    for (const s of [-1, 1]) { wire([s * 16.5, 7.6, 1], [s * 6.4, 9.3, -6], 1.1, 6, .55); wire([s * 13.5, 8.6, -7], [s * 7.2, 12.6, -11.5], .8, 3, .55); }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: lin('#0c1f19') })));
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); lg.setAttribute('c', new T.Float32BufferAttribute(col, 3)); lg.setAttribute('ph', new T.Float32BufferAttribute(ph, 1)); const uPx = { value: 1 };
    scene.add(new T.Points(lg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT, uPx }, vertexShader: 'attribute vec3 c;attribute float ph;uniform float uT,uPx;varying vec3 v;void main(){v=c*(.75+.5*pow(.5+.5*sin(uT*1.7+ph),3.));vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=max(2.,.17*uPx/-q.z);}', fragmentShader: 'varying vec3 v;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v*1.1*smoothstep(1.,.2,d),1.);}' })));

    // small star lanterns
    { const p = [], sh = []; const tri = (a, b, c, s) => { p.push(...a, ...b, ...c); sh.push(s, s, s); }; const pt = k => { const r = k % 2 ? .42 : 1, a = k * Math.PI / 5; return [Math.sin(a) * r, Math.cos(a) * r, 0]; };
      for (let k = 0; k < 10; k++) for (const z of [.34, -.34]) tri([0, 0, z], pt(k), pt(k + 1), k % 2 ? .45 : 1); for (let k = 0; k < 36; k++) { const a = k / 36 * TAU, b = (k + 1) / 36 * TAU, f = (t, r) => [Math.sin(t) * r, Math.cos(t) * r, 0]; tri(f(a, 1.04), f(a, 1.14), f(b, 1.14), .8); tri(f(a, 1.04), f(b, 1.14), f(b, 1.04), .8); }
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const x = s * .62 + (k - 2) * .07; tri([x - .03, -.9, 0], [x + .03, -.9, 0], [x + s * .12, -2, 0], k % 2 ? .4 : .9); }
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('s', new T.Float32BufferAttribute(sh, 1)); g.setAttribute('o', new T.InstancedBufferAttribute(new Float32Array(parols.flat()), 4)); g.setAttribute('i', new T.InstancedBufferAttribute(new Float32Array(parols.map((_, i) => i)), 1)); g.instanceCount = parols.length;
      const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uT, pal: { value: PALS[0].map(c => new T.Vector3(...c)) }, uB: { value: 0 } }, vertexShader: 'attribute vec4 o;attribute float s,i;uniform float uT,uB;uniform vec3 pal[4];varying vec3 v;void main(){float a=sin(uT*.8+i*2.1)*.5;vec3 q=position*o.w;q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;int k=int(mod(i+floor(uB/2.),4.));vec3 c=k==0?pal[0]:k==1?pal[1]:k==2?pal[2]:pal[3];v=c*s*s*(.62+.4*exp(-fract(uB/2.)*3.));gl_Position=projectionMatrix*viewMatrix*vec4(q+o.xyz,1.);}', fragmentShader: 'varying vec3 v;void main(){gl_FragColor=vec4(v*1.15,1.);}' });
      const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); scene.userData.parol = m; }

    // old houses with shell windows
    const house = seed => { const c = document.createElement('canvas'); c.width = 640; c.height = 640; const g = c.getContext('2d'), R = (a, x, y, w, h) => { g.fillStyle = a; g.fillRect(x, y, w, h); }, wood = ['#4b3324', '#2f4f42', '#5a3a2c'][seed % 3];
      R('#39483b', 30, 360, 580, 280); g.strokeStyle = '#26352b'; g.lineWidth = 3; for (let y = 390; y < 640; y += 34) { g.beginPath(); g.moveTo(30, y); g.lineTo(610, y); g.stroke(); }
      R(wood, 12, 150, 616, 220); R('#1b2a22', 12, 352, 616, 18); g.fillStyle = '#1a3029'; g.beginPath(); g.moveTo(-6, 156); g.lineTo(90, 30); g.lineTo(550, 30); g.lineTo(646, 156); g.fill(); g.strokeStyle = '#28473c'; for (let x = 100; x < 560; x += 24) { g.beginPath(); g.moveTo(x, 32); g.lineTo(320 + (x - 320) * 1.42, 154); g.stroke(); }
      for (let i = 0; i < 4; i++) { const x = 36 + i * 146, lit = (seed * 7 + i * 5) % 4 !== 1; for (let a = 0; a < 6; a++) for (let b = 0; b < 7; b++) R(lit ? ['#ffd48a', '#f7bd68', '#ffe2a8'][(a * 3 + b * 5 + i) % 3] : '#2b4438', x + a * 21, 186 + b * 21, 18, 18); }
      if (seed % 2) { R('#ffc970', 70, 420, 250, 150); for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) R(['#d8432f', '#2f9a58', '#f7ead0', '#e98f2c', '#2d74b8'][(i * 2 + k * 3) % 5], 78 + i * 27, 424 + k * 34, 20, 26); R('#5a3420', 60, 552, 270, 88); for (let i = 0; i < 10; i++) R(i % 2 ? '#f7ead0' : '#c4302a', 56 + i * 28, 388, 28, 34); R('#20362c', 400, 430, 110, 210); } else { R('#ffbe62', 260, 430, 120, 210); R('#2a1b10', 316, 430, 7, 210); for (const x of [80, 450]) { R('#f0ac55', x, 440, 110, 110); R('#2a3a2e', x + 52, 440, 6, 110); R('#2a3a2e', x, 492, 110, 6); } }
      return new T.CanvasTexture(c); };
    const HT = [0, 1, 2, 3].map(house);
    [[-13.2, -7, .6, 0], [-16.6, 0, 1.05, 1], [-18.5, 8, 1.3, 2], [13.2, -7, -.6, 3], [16.6, 0, -1.05, 2], [18.5, 8, -1.3, 1]].forEach(([x, z, a, k]) => { const m = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShaderMaterial({ transparent: true, uniforms: { t: { value: HT[k] }, uFlash, uAvg }, vertexShader: G, fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec3 uFlash,uAvg;void main(){vec4 c=texture2D(t,u);if(c.a<.5)discard;vec3 q=c.rgb*c.rgb;float lit=smoothstep(.72,.9,c.r);gl_FragColor=vec4(q*(.13+uAvg*.7+uFlash*.5)+q*q*vec3(1.,.75,.45)*lit*.55,1.);}' })); m.position.set(x, 4.5, z); m.rotation.y = a; scene.add(m); });

    // the crowd: cut-out people, lit from the lantern side
    { const c = document.createElement('canvas'), N = 6, cw = 160, hh = 320; c.width = cw * N; c.height = hh; const g = c.getContext('2d');
      const draw = (k, f) => { g.save(); g.beginPath(); g.rect(k * cw, 0, cw, hh); g.clip(); g.translate(k * cw + cw / 2, hh); f((path, blue = 90) => { g.fillStyle = `rgb(255,0,${blue})`; g.beginPath(); path(); g.fill(); g.save(); g.beginPath(); path(); g.clip(); g.fillStyle = `rgb(255,235,${blue})`; g.fillRect(-90, -330, 180, 340); g.fillStyle = `rgb(255,95,${blue})`; g.translate(0, 5); g.beginPath(); path(); g.fill(); g.fillStyle = `rgb(255,0,${blue})`; g.translate(0, 9); g.beginPath(); path(); g.fill(); g.restore(); }); g.restore(); };
      const adult = (P, x, h, w, arms) => { P(() => { g.moveTo(x - w * .3, 0); g.lineTo(x - w * .34, -h * .5); g.lineTo(x + w * .34, -h * .5); g.lineTo(x + w * .3, 0); g.lineTo(x + w * .05, 0); g.lineTo(x, -h * .42); g.lineTo(x - w * .05, 0); }, 60); P(() => { g.moveTo(x - w * .42, -h * .42); g.quadraticCurveTo(x - w * .62, -h * .84, x, -h * .85); g.quadraticCurveTo(x + w * .62, -h * .84, x + w * .42, -h * .42); }, 150); if (arms) P(() => { g.moveTo(x + w * .3, -h * .78); g.lineTo(x + w * .66, -h * 1.05); g.lineTo(x + w * .8, -h * 1.02); g.lineTo(x + w * .5, -h * .66); }, 150); P(() => { g.ellipse(x, -h * .92, w * .23, h * .085, 0, 0, TAU); }, 30); };
      draw(0, P => adult(P, 0, 220, 78)); draw(1, P => { adult(P, -8, 226, 74, true); g.fillStyle = 'rgb(0,0,255)'; g.fillRect(36, -258, 17, 28); }); draw(2, P => adult(P, 0, 140, 58)); draw(3, P => { adult(P, 0, 212, 82); P(() => { g.moveTo(-24, -210); g.quadraticCurveTo(-30, -272, 0, -274); g.quadraticCurveTo(30, -272, 24, -210); }, 220); P(() => g.ellipse(0, -288, 17, 18, 0, 0, TAU), 30); });
      draw(4, P => { adult(P, -34, 222, 70); adult(P, 40, 206, 66); }); draw(5, P => { adult(P, -30, 216, 70); adult(P, 38, 120, 48); });
      const t = new T.CanvasTexture(c), I = []; t.generateMipmaps = true;
      for (let i = 0; i < 150; i++) { const s = i % 2 ? 1 : -1, z = 1.5 + rnd() * 10.5, x = s * (3.4 + z * .22 + Math.pow(rnd(), .8) * (9.5 + z * .1)); I.push([x, z, Math.floor(rnd() * 6), rnd()]); } I.sort((a, b) => a[1] - b[1]);
      const pg = new T.PlaneGeometry(1.15, 2.3); pg.translate(0, 1.15, 0); const ig = new T.InstancedBufferGeometry(); ig.index = pg.index; ig.setAttribute('position', pg.attributes.position); ig.setAttribute('uv', pg.attributes.uv); ig.setAttribute('o', new T.InstancedBufferAttribute(new Float32Array(I.flat()), 4)); ig.instanceCount = I.length;
      const m = new T.ShaderMaterial({ transparent: false, side: T.DoubleSide, uniforms: { t: { value: t }, uAvg, uFlash, uB: { value: 0 } }, vertexShader: 'attribute vec4 o;uniform float uB;varying vec2 u;varying float k;void main(){u=vec2((uv.x+o.z)/6.,uv.y);k=o.w;vec3 q=position*(.92+.16*o.w);if(o.w>.5)q.x=-q.x;q.x+=q.y*sin(uB*1.5708+o.w*1.5)*.028;q.y+=abs(sin(uB*1.5708+o.w*.8))*.07*step(.35,o.w);gl_Position=projectionMatrix*viewMatrix*vec4(q+vec3(o.x,0.,o.y),1.);}',
        fragmentShader: 'varying vec2 u;varying float k;uniform sampler2D t;uniform vec3 uAvg,uFlash;void main(){vec4 c=texture2D(t,u);if(c.a<.5)discard;if(c.r<.5&&c.b>.6){gl_FragColor=vec4(uAvg*2.+vec3(.25,.3,.3),1.);return;}vec3 cloth=k<.25?vec3(.8,.2,.15):k<.5?vec3(.9,.75,.5):k<.75?vec3(.15,.5,.35):vec3(.25,.35,.6);gl_FragColor=vec4(vec3(.003,.009,.008)+cloth*c.b*(vec3(.011)+uAvg*.05+uFlash*.12)+(uAvg*1.25+vec3(.008))*c.g*c.g*u.y*u.y,1.);}' });
      const mesh = new T.Mesh(ig, m); mesh.frustumCulled = false; scene.add(mesh); scene.userData.crowd = m; }

    // fireworks
    const FN = 3600, fp = new Float32Array(FN * 3).fill(-99), fc = new Float32Array(FN * 3), fv = new Float32Array(FN * 3), fl = new Float32Array(FN), fm = new Float32Array(FN), rockets = []; let fi = 0, flash = [0, 0, 0];
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); fg.setAttribute('c', new T.BufferAttribute(fc, 3));
    const fire = new T.Points(fg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uPx }, vertexShader: 'attribute vec3 c;uniform float uPx;varying vec3 v;void main(){v=c;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=max(1.5,.34*uPx/-q.z);}', fragmentShader: 'varying vec3 v;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v*smoothstep(1.,.0,d),1.);}' })); fire.frustumCulled = false; scene.add(fire);
    const spark = (x, y, z, vx, vy, vz, c, life) => { const i = fi++ % FN; fp.set([x, y, z], i * 3); fv.set([vx, vy, vz], i * 3); fc.set(c, i * 3); fl[i] = fm[i] = life; i; };
    const base = new Float32Array(FN * 3); const pop = () => { if (!ctx || !on) return; sound({ i: 'kick', v: .5, d: .3, m: 0 }, ctx.currentTime, 1); sound({ i: 'crash', v: .35, d: 1, m: 0 }, ctx.currentTime + .03, 1); };
    const burst = (x, y, z) => { const a = PALS[Math.floor(Math.random() * 6)], c1 = a[0], c2 = a[1], star = Math.random() < .35, sp = 5.5 + Math.random() * 2; for (let i = 0; i < 260; i++) { const u = Math.random() * 2 - 1, t = Math.random() * TAU, s = Math.sqrt(1 - u * u); let d = [s * Math.cos(t), u, s * Math.sin(t)], v = sp * (.92 + Math.random() * .12); if (star) { const g = i / 260 * TAU; d = [Math.sin(g), Math.cos(g), 0]; v = sp * starR(g) / RO * 1.15; } const c = (i % 3 ? c1 : c2).map(q => q * 1.7 + .06); const j = fi % FN; spark(x, y, z, d[0] * v, d[1] * v, d[2] * v, c, 1.5 + Math.random() * .8); base.set(c, j * 3); } flash = flash.map((v, i) => Math.min(.16, v + c1[i] * .11 + .012)); pop(); };
    const launch = (x, y) => { if (rockets.length < 7) rockets.push({ x: x * .7, y: 2, z: -17, tx: x, ty: y, t: 0 }); };
    $('boom').onclick = () => { for (let i = 0; i < 3; i++) setTimeout(() => launch((i - 1) * 9 + (Math.random() - .5) * 5, 17 + Math.random() * 4), i * 260); };

    // wet stone floor with a mirror
    const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), mcam = new T.PerspectiveCamera(), tm = { value: new T.Matrix4() };
    const floor = new T.Mesh(new T.PlaneGeometry(90, 90), new T.ShaderMaterial({ uniforms: { r: { value: rt.texture }, tm, uAvg, uFlash, uT }, vertexShader: 'uniform mat4 tm;varying vec4 q;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=tm*p;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: HASH + `varying vec4 q;varying vec3 w;uniform sampler2D r;uniform vec3 uAvg,uFlash;uniform float uT;void main(){vec2 p=w.xz;float n=ns(p*.35)*.6+ns(p*.9)*.4,pud=smoothstep(.42,.6,n);vec2 t=p*vec2(.8,1.1);t.x+=floor(mod(t.y,2.))*.5;vec2 g=abs(fract(t)-.5);float seam=smoothstep(.46,.49,max(g.x,g.y))*(1.-pud*.8),tone=h2(floor(t));
      vec2 b=(vec2(ns(p*3.+uT*.12),ns(p*3.+9.-uT*.1))-.5)*.02+(vec2(tone,h2(floor(t)+7.))-.5)*.03*(1.-pud);vec2 s=q.xy/q.w+b;float bl=mix(.05,.008,pud);vec3 c=vec3(0);for(int i=0;i<7;i++){float k=float(i)-3.;c+=texture2D(r,s+vec2(k*bl*.12,k*bl)).rgb*exp(-k*k*.14);}c/=4.5;
      float d=length(p-vec2(0.,1.5));vec3 st=vec3(.012,.026,.021)*(.7+.6*tone);st+=vec3(.16,.17,.15)*(uAvg*3.2/(1.+d*d*.05)+uFlash*.25)*(.55+.45*tone);float fre=mix(.28,.75,pud);vec3 o=st*(1.-pud*.6)+c*fre;o*=1.-seam*.65;o=mix(o,vec3(.004,.028,.022),smoothstep(22.,42.,length(p)));gl_FragColor=vec4(o,1.);}` })); floor.rotation.x = -Math.PI / 2; scene.add(floor);

    // glow and grading
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
    const QV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mat = (f, uni, add) => new T.ShaderMaterial({ uniforms: uni, vertexShader: QV, fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec2 px;' + f, depthTest: false, depthWrite: false, blending: add ? T.AdditiveBlending : T.NoBlending, transparent: !!add });
    const main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), mips = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }));
    const down = mat('uniform float k;void main(){vec3 c=texture2D(t,u+px*vec2(-1,-1)).rgb+texture2D(t,u+px*vec2(1,-1)).rgb+texture2D(t,u+px*vec2(-1,1)).rgb+texture2D(t,u+px).rgb+texture2D(t,u).rgb*4.;c/=8.;if(k>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.22,1.1,l);c=min(c,vec3(4.));}gl_FragColor=vec4(c,1.);}', { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 0 } });
    const up = mat('void main(){vec3 c=vec3(0);for(float x=-1.;x<2.;x++)for(float y=-1.;y<2.;y++)c+=texture2D(t,u+px*vec2(x,y)).rgb*(2.-abs(x))*(2.-abs(y));gl_FragColor=vec4(c/16.,1.);}', { t: { value: null }, px: { value: new T.Vector2() } }, true);
    const fin = mat('uniform sampler2D g;uniform float s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){vec3 c=texture2D(t,u).rgb+texture2D(g,u).rgb*.2;c*=1.25;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));vec2 v=u-.5;c*=1.-dot(v,v)*.45;c+=(h(u+s)-.5)/160.;gl_FragColor=vec4(c,1.);}', { t: { value: null }, px: { value: new T.Vector2() }, g: { value: null }, s: { value: 0 } });
    const pass = (m, to) => { quad.material = m; ren.setRenderTarget(to); ren.render(qs, qc); }; ren.autoClear = false;

    // size, camera, brush
    let cw = 0, ch = 0, scale = 1, az = 0, azT = 0, look = new T.Vector3(), area = $('brushArea');
    const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; cw = w; ch = h; const d = Math.min(devicePixelRatio || 1, 1.75) * scale; ren.setPixelRatio(d); ren.setSize(w, h, false); const W2 = Math.round(w * d), H2 = Math.round(h * d); main.setSize(W2, H2); rt.setSize(W2 >> 1, H2 >> 1); mips.forEach((m, i) => m.setSize(Math.max(2, W2 >> i + 1), Math.max(2, H2 >> i + 1))); uPx.value = H2 / (2 * Math.tan(cam.fov * Math.PI / 360)); };
    let gap = [0, 1]; const room = () => { const b = cv.getBoundingClientRect(); gap = [document.querySelector('.head').getBoundingClientRect().bottom - b.top, document.querySelector('#plazaBar .wrap>div').getBoundingClientRect().top - b.top]; };
    const place = () => { const wide = cw > 900, a = cw / ch, tan = Math.tan(cam.fov * Math.PI / 360), d = wide ? Math.max(19.5, 9.8 / (tan * a * .62)) : LR * ch / (tan * Math.min(cw * .92, Math.max(200, gap[1] - gap[0] - 26))); cam.aspect = a; cam.position.set(Math.sin(az) * d, 3.1, Math.cos(az) * d); look.set(0, wide ? 6.0 : 6.3, 0); cam.up.set(0, 1, 0); cam.lookAt(look); let oy = ch * .085; if (!wide) { cam.clearViewOffset(); cam.updateMatrixWorld(); v3.set(LC.x, LC.y, .32).project(cam); oy = (1 - v3.y) / 2 * ch - (gap[0] + gap[1]) / 2; } cam.setViewOffset(cw, ch, wide ? -cw * .2 : 0, oy, cw, ch); cam.updateMatrixWorld(); };
    const v3 = new T.Vector3(), ray = new T.Raycaster();
    const fitBrush = () => { const p = (x, y) => { v3.set(LC.x + x, LC.y + y, .32).project(cam); return [(v3.x + 1) / 2 * cw, (1 - v3.y) / 2 * ch]; }, c = p(0, 0), r = p(LR, 0), u = p(0, LR); const rw = Math.hypot(r[0] - c[0], r[1] - c[1]), rh = Math.hypot(u[0] - c[0], u[1] - c[1]); area.style.cssText = `left:${(c[0] - rw).toFixed(1)}px;top:${(c[1] - rh).toFixed(1)}px;width:${(rw * 2).toFixed(1)}px;height:${(rh * 2).toFixed(1)}px`; };
    const fit = new ResizeObserver(() => { size(); room(); place(); fitBrush(); }); for (const q of [cv, document.querySelector('.head'), document.querySelector('#plazaBar .wrap>div')]) fit.observe(q);
    const local = e => { const b = cv.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam); const h = ray.intersectObject(face)[0]; return h ? [(h.point.x - LC.x) / LR, (h.point.y - LC.y) / LR] : null; };
    const paint = (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(x, y), S = TAU / 10, f = Math.abs(((a % S) + S * 1.5) % S - S / 2); for (const b of bulbs) { const g = Math.abs(((b.a % S) + S * 1.5) % S - S / 2), d = Math.hypot(b.r * Math.cos(g) - r * Math.cos(f), b.r * Math.sin(g) - r * Math.sin(f)); if (d < .034) { if (!b.p) painted++; b.p = BRUSH[brush][1]; } } $('wipe').disabled = !painted; };
    let last = null; const stroke = e => { for (const q of e.getCoalescedEvents?.() || [e]) { const p = local(q); if (!p) { last = null; continue; } if (last) { const n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / .025); for (let i = 1; i <= n; i++) paint(mix(last[0], p[0], i / n), mix(last[1], p[1], i / n)); } else paint(...p); last = p; } };
    area.onpointerdown = e => { area.setPointerCapture(e.pointerId); last = null; stroke(e); $('hint').hidden = true; }; area.onpointermove = e => { if (area.hasPointerCapture(e.pointerId)) stroke(e); }; area.onpointerup = area.onpointercancel = () => { last = null; };
    let drag = null; cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, a: azT, m: 0 }; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (!drag) return; drag.m = Math.max(drag.m, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); azT = clamp(drag.a - (e.clientX - drag.x) / cw * 1.3, -.62, .62); };
    cv.onpointerup = e => { if (drag && drag.m < 6) { const b = cv.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam); const r = ray.ray, t = (-17 - r.origin.z) / r.direction.z, y = r.origin.y + r.direction.y * t; if (y > 5) launch(r.origin.x + r.direction.x * t, clamp(y, 10, 26)); } drag = null; }; cv.onpointercancel = () => { drag = null; };
    const flower = () => { for (const b of bulbs) b.p = null; painted = 0; const old = brush; for (let s = 0; s < 4; s++) { brush = Math.floor(Math.random() * 6); let r = .12 + Math.random() * .7, a = Math.random() * .3; const dr = (Math.random() - .4) * .05, da = .012 + Math.random() * .03; for (let i = 0; i < 26; i++) { paint(r * Math.sin(a), r * Math.cos(a)); r = clamp(r + dr * Math.cos(i * .35), .05, .97); a += da; } } brush = old; $('hint').hidden = true; };
    $('flower').onclick = flower; $('wipe').onclick = () => { for (const b of bulbs) b.p = null; painted = 0; $('wipe').disabled = true; };
    $('dyes').innerHTML = BRUSH.map(([n, c], i) => `<label title="${n}"><input type="radio" name="dye" id="dye${i}" value="${i}" aria-label="${n}"${i === brush ? ' checked' : ''}><i style="background:rgb(${c.map(v => Math.round(255 * Math.pow(v, .45))).join()})"></i></label>`).join(''); $('dyes').onchange = e => { brush = +e.target.value; };
    $('look').innerHTML = '<option value="-1">Follow the tune</option>' + PAT.map((p, i) => `<option value="${i}">${p.n}</option>`).join(''); $('look').onchange = e => { pinned = +e.target.value; };

    let seen = true, tick = performance.now(), slow = 0, frames = 0, auto = 2.5; new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (out) out.gain.setTargetAtTime(seen ? .5 : .0001, ctx.currentTime, .4); }).observe(sec);
    const frame = (t, force) => {
      if (force !== 1) requestAnimationFrame(frame); const dt = Math.min(.05, (t - tick) / 1000); const raw = t - tick; tick = t; if (force !== 1 && (!seen || document.hidden) || !cw) return;
      if (++frames > 40 && raw < 200) { slow = slow * .95 + raw * .05; if (slow > 27 && scale > .5) { scale -= .15; slow = 14; frames = 0; size(); } }
      const bt = beat(), still = calm && !on, s = wash(still ? 6.6 : bt); tex.needsUpdate = true; uT.value = still ? 3 : t / 1000; uAvg.value.set(...avg); scene.userData.crowd.uniforms.uB.value = still ? 0 : bt; scene.userData.parol.uniforms.uB.value = still ? 0 : bt; scene.userData.parol.uniforms.pal.value.forEach((v, i) => v.set(...s.pal[i]));
      auto -= dt; if (auto < 0 && !still) { auto = 7 + Math.random() * 6; launch((Math.random() < .5 ? -1 : 1) * (9 + Math.random() * 8), 16 + Math.random() * 5); }
      for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.t += dt / .85; const k = 1 - (1 - Math.min(1, r.t)) ** 2, x = mix(r.x, r.tx, k), y = mix(r.y, r.ty, k); spark(x, y, r.z, (Math.random() - .5) * .6, -1.5, 0, [1.6, .9, .35], .45); base.set([1.6, .9, .35], ((fi - 1) % FN) * 3); if (r.t >= 1) { burst(r.tx, r.ty, r.z); rockets.splice(i, 1); } }
      const dr = Math.exp(-dt * 1.7); for (let i = 0; i < FN; i++) if (fl[i] > 0) { fl[i] -= dt; const o = i * 3; if (fl[i] <= 0) { fp[o + 1] = -99; continue; } fv[o] *= dr; fv[o + 1] = fv[o + 1] * dr - 2.2 * dt; fv[o + 2] *= dr; fp[o] += fv[o] * dt; fp[o + 1] += fv[o + 1] * dt; fp[o + 2] += fv[o + 2] * dt; const l = fl[i] / fm[i], q = l * l * (l < .4 && Math.random() < .4 ? .3 : 1); fc[o] = base[o] * q; fc[o + 1] = base[o + 1] * q; fc[o + 2] = base[o + 2] * q; }
      fg.attributes.position.needsUpdate = fg.attributes.c.needsUpdate = true; const fd = Math.exp(-dt * 3); flash = flash.map(v => v * fd); uFlash.value.set(...flash);
      if (Math.abs(azT - az) > .0005 || force === 1) { az += (azT - az) * Math.min(1, dt * 7); place(); fitBrush(); }
      // mirror image, from below the floor
      mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mcam.position.set(cam.position.x, -cam.position.y, cam.position.z); mcam.up.set(0, -1, 0); mcam.lookAt(look.x, -look.y, look.z); mcam.updateMatrixWorld(); mcam.matrixWorldInverse.copy(mcam.matrixWorld).invert();
      tm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
      floor.visible = false; ren.setRenderTarget(rt); ren.clear(); ren.render(scene, mcam); floor.visible = true; ren.setRenderTarget(main); ren.clear(); ren.render(scene, cam);
      let src = main; mips.forEach((m, i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.k.value = i ? 0 : 1; pass(down, m); src = m; });
      for (let i = 4; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); pass(up, mips[i - 1]); }
      fin.uniforms.t.value = main.texture; fin.uniforms.g.value = mips[0].texture; fin.uniforms.s.value = t % 1000 / 1000; pass(fin, null);
    };
    size(); place(); fitBrush(); requestAnimationFrame(frame);
    globalThis.Plaza = { frame, bulbs, paint, launch, get scale() { return scale; }, get slow() { return slow; } };
  }
}
