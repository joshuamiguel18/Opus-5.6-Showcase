// The black hole. Every pixel follows its own light ray through curved space (Schwarzschild metric).
// Distances are in Schwarzschild radii: the edge of the hole is at r = 1.
{
  const $ = id => document.getElementById(id), cv = $('holeCv'), box = $('hole'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  const { cl, mix, ez } = Cast, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ---------- how time runs for someone hovering just above the edge ----------
  const SUNS = 4.3e6, RS = 2953.25 * SUNS, C = 299792458, G0 = 9.80665, EPS = [6.5, 2.65e-10];
  const epsAt = s => EPS[0] * (EPS[1] / EPS[0]) ** s;                                       // height above the edge, slider 0..1
  const slow = e => Math.sqrt((1 + e) / e);                                                 // hours at home for each hour on board
  const push = e => C * C / (2 * RS * (1 + e) ** 2) * slow(e) / G0;                         // rocket thrust needed to hover, in g
  const sliderFor = k => { const e = 1 / (k * k - 1); return Math.log(e / EPS[0]) / Math.log(EPS[1] / EPS[0]); };
  const say = v => v >= 1e9 ? (v / 1e9).toFixed(1) + ' billion' : v >= 1e6 ? (v / 1e6).toFixed(0) + ' million' : Number(v.toPrecision(2)).toLocaleString('en-US');
  const span = h => h < 1.095 ? `1 hour ${Math.round((h - 1) * 60)} min` : h < 47.5 ? `${h < 9.95 ? h.toFixed(1) : Math.round(h)} hours` : h < 24 * 60 ? `${Math.round(h / 24)} days` : h < 24 * 700 ? `${Math.round(h / 730.5)} months` : `${(h / 8766).toFixed(1)} years`;

  const V = `#version 300 es
in vec2 q; out vec2 uv; void main(){ uv=q*.5+.5; gl_Position=vec4(q,0.,1.); }`;
  const HASH = `
float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h3(vec3 p){ return vec3(h1(p),h1(p+17.3),h1(p+41.9)); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
 return mix(mix(mix(h1(i),h1(i+e.yxx),f.x),mix(h1(i+e.xyx),h1(i+e.yyx),f.x),f.y),mix(mix(h1(i+e.xxy),h1(i+e.yxy),f.x),mix(h1(i+e.xyy),h1(i+e.yyy),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }`;
  // The sky: painted once into a cube, so the bent rays only have to look it up
  const SKY = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform mat3 face;${HASH}
void main(){ vec3 d=normalize(face*vec3(uv*2.-1.,1.)); vec3 n=normalize(vec3(.32,.86,-.4)); float b=dot(d,n);
 float band=exp(-b*b*9.), core=exp(-dot(d-normalize(vec3(.75,-.1,.55)),d-normalize(vec3(.75,-.1,.55)))*2.2);
 float c=fbm(d*3.2+3.), f=fbm(d*8.+vec3(5.,1.,9.)), dust=smoothstep(.42,.68,fbm(d*5.+c*1.6+20.));
 vec3 col=mix(vec3(.004,.006,.016),vec3(.012,.012,.035),c);
 col+=band*(.25+1.5*f*f)*mix(vec3(.10,.13,.26),vec3(.42,.26,.2),core)*(1.-.86*dust*band)*.34;
 col+=pow(smoothstep(.45,.85,fbm(d*2.4+11.)),2.)*vec3(.02,.13,.15)*.55; col+=pow(smoothstep(.5,.85,fbm(d*2.7+31.)),2.)*vec3(.2,.03,.13)*.55;
 for(int k=0;k<3;k++){ float s=k==0?34.:k==1?80.:150.; vec3 p=d*s,i=floor(p); vec3 r=h3(i+float(k)*91.); float m=h1(i+7.+float(k)*13.);
  float keep=k==0?.05:k==1?.03+.12*band:.03+.2*band; if(m<keep){ vec3 at=i+.25+.5*r; float e=length(p-at)/s*620.; float w=pow(r.x,k==0?4.:7.)*(k==0?6.:2.6)+.12;
   vec3 t=mix(vec3(1.,.66,.42),vec3(.62,.78,1.),r.y); col+=w*t*exp(-e*e*(k==0?.55:.95)); } }
 o=vec4(col,1.); }`;
  const RAY = `#version 300 es
precision highp float; precision highp samplerCube; in vec2 uv; out vec4 o;
uniform vec2 size,shift; uniform vec3 cam; uniform mat3 look; uniform float zoom,time,bend,disc,catR,catG,catLod; uniform vec3 catP,catN,catX,catY;
uniform samplerCube sky; uniform sampler2D cat,fog;
vec3 heat(float k){ k=clamp(k,.8,30.)*10.; vec3 c; c.r=k<66.?255.:329.7*pow(k-60.,-.1332); c.g=k<66.?99.47*log(k)-161.12:288.12*pow(k-60.,-.0755); c.b=k>=66.?255.:k<19.?0.:138.52*log(k-10.)-305.04; return pow(clamp(c/255.,0.,1.),vec3(2.2)); }
float swirl(float r,float a,float t){ float s=0.,w=sqrt(.5/(r*r*r)); for(int i=0;i<2;i++){ float u=fract(t/26.+float(i)*.5), z=a+w*u*26.*1.15; float k=1.-abs(2.*u-1.);
  s+=k*(textureLod(fog,vec2(z*.4774648+r*.11,r*.17+float(i)*.37),0.).r*.55+textureLod(fog,vec2(z*1.2732395-r*.2,r*.9+float(i)*.61),0.).r*.45); } return s; }
void main(){
 vec2 s=(uv-.5)*size/size.y*2.-shift; vec3 d=normalize(look*vec3(s*zoom,1.)); float rc=length(cam); vec3 n=cam/rc; float vr=dot(d,n);
 vec3 p=cam, v=d+n*vr*(sqrt(1.-bend/rc)-1.); vec3 L=cross(p,v); float hh=dot(L,L), E=sqrt(pow(dot(v,n),2.)+hh/(rc*rc)*(1.-1./rc)), by=-L.y/E;
 vec3 sum=vec3(0.); float through=1.; bool gone=false; float r=rc;
 for(int i=0;i<260;i++){
  if(r<1.004){ gone=true; break; } if(r>rc*1.15&&dot(p,v)>0.) break; if(through<.01) break;
  float dt=.075*r/length(v), a=-1.5*hh*bend/(r*r*r*r*r); v+=a*p*dt*.5; vec3 q=p+v*dt; float rq=length(q); a=-1.5*hh*bend/(rq*rq*rq*rq*rq); v+=a*q*dt*.5;
  if(disc>.001&&p.y*q.y<0.){ vec3 x=mix(p,q,p.y/(p.y-q.y)); float R=length(x); if(R>2.9&&R<13.){
    float ang=atan(x.z,x.x), g=sqrt(max(1.-1.5/R,.01))/(1.-sqrt(.5/(R*R*R))*by*bend), f=swirl(R,ang,time);
    float T=10.5*pow(3./R,.75)*pow(max(1.-sqrt(2.9/R),.0),.25)*g, edge=smoothstep(2.9,3.3,R)*(1.-smoothstep(6.5,13.,R));
    float dens=clamp(edge*(.16+2.5*pow(f,1.7)),0.,1.)*disc; vec3 c=heat(T)*pow(T/5.2,3.4)*(.16+2.3*f*f)*.62; sum+=through*dens*c; through*=1.-dens*.93; } }
  float d0=dot(p-catP,catN), d1=dot(q-catP,catN); if(d0*d1<0.){ vec3 x=mix(p,q,d0/(d0-d1))-catP; vec2 c=vec2(dot(x,catX),dot(x,catY))/catR; if(abs(c.x)<1.&&abs(c.y)<1.){
    vec4 k=textureLod(cat,vec2(c.x,-c.y)*.5+.5,catLod); vec3 z=pow(k.rgb/max(k.a,.001),vec3(2.2)); float l=dot(z,vec3(.3,.6,.1)), g=catG; z=mix(vec3(l*1.4,l*.12,l*.03),z*vec3(1.,mix(g,1.,g),g),smoothstep(.1,.62,g))*pow(g,1.6)*.5;
    sum+=through*k.a*z; through*=1.-k.a; } }
  p=q; r=rq; }
 vec3 far=texture(sky,v).rgb; if(!gone) sum+=through*far; o=vec4(min(sum,vec3(60.)),1.); }`;
  const OUT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D img; uniform float hdr; uniform vec2 px;
vec3 soft(float l){ vec2 e=px*exp2(l)*.75; vec3 s=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s+=textureLod(img,uv+vec2(x,y)*e,l).rgb*(x==0?2.:1.)*(y==0?2.:1.); return s/16.; }
void main(){ vec3 c=texture(img,uv).rgb; c+=(soft(2.)*.10+soft(3.)*.09+soft(4.)*.08+soft(5.)*.07+soft(6.)*.05)*hdr; c*=1.05; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.; o=vec4(c,1.); }`;

  const start = () => {
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) }; };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')), F = float ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3), fb = gl.createFramebuffer();
    const sky = gl.createTexture(), S = Math.min(1024, gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE)), T3 = gl.TEXTURE_CUBE_MAP; gl.bindTexture(T3, sky); for (let i = 0; i < 6; i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, F[0], S, S, 0, F[1], F[2], null); gl.texParameteri(T3, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T3, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    { const p = prog(V, SKY); gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, S, S); [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]].forEach((m, i) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, sky, 0); gl.uniformMatrix3fv(p.u('face'), false, m); tri(); }); gl.generateMipmap(T3); }
    const tex2 = (wrap, min) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const fog = tex2(gl.REPEAT, gl.LINEAR); { const n = 256, d = new Uint8Array(n * n), H = (x, y, m, k) => Cast.rnd(((x % m + m) % m) * 57 + ((y % m + m) % m) * 131 + k * 997); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, a = .5; for (let k = 0, m = 6; k < 5; k++, m *= 2, a *= .52) { const X = x / n * m, Y = y / n * m, i = Math.floor(X), j = Math.floor(Y), f = (X - i) ** 2 * (3 - 2 * (X - i)), g = (Y - j) ** 2 * (3 - 2 * (Y - j)); s += a * mix(mix(H(i, j, m, k), H(i + 1, j, m, k), f), mix(H(i, j + 1, m, k), H(i + 1, j + 1, m, k), f), g); } d[y * n + x] = cl((s - .2) * 1.55) * 255; } gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, d); }
    const cat = tex2(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR), img = tex2(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR), ray = prog(V, RAY), fin = prog(V, OUT);
    const art = new OffscreenCanvas(512, 512), ac = art.getContext('2d', { willReadFrequently: false }), port = $('port').getContext('2d');

    // ---------- where things are ----------
    let yaw = .5, pitch = .13, dist = 17, want = null, s = 0, bend = 1, disc = 1, wantBend = 1, wantDisc = 1, time = 40, last = 0, W = 1, H = 1, scale = 1, slowFrames = 0, fast = 0, seen = true, burn = .3; const CAT = { yaw: .5 - .78, up: .23 };
    const unit = (y, p) => [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, face = n => { const x = nrm(cross([0, 1, 0], n)); return [x, cross(n, x)]; };
    const fit = () => { const d = Math.min(devicePixelRatio || 1, 1.5), b = box.getBoundingClientRect(), k = Math.min(1, Math.sqrt(1.9e6 / (b.width * b.height * d * d))); W = Math.max(2, Math.round(b.width * d * k * scale)); H = Math.max(2, Math.round(b.height * d * k * scale)); cv.width = W; cv.height = H; gl.bindTexture(gl.TEXTURE_2D, img); gl.texImage2D(gl.TEXTURE_2D, 0, F[0], W, H, 0, F[1], F[2], null); };
    const ro = new ResizeObserver(() => { fit(); frame(performance.now(), 1); }); ro.observe(box); fit();

    const paintCat = (t, e) => { const near = cl(-Math.log10(e) / 3), m = e > 1.2 ? 'calm' : e > .01 ? 'wow' : 'scared', j = near * 5; Cast.use(ac); ac.setTransform(1, 0, 0, 1, 0, 0); ac.clearRect(0, 0, 512, 512); ac.setTransform(1, 0, 0, 1, 262 + Math.sin(t * 47) * j, 262 + Math.sin(t * 61) * j); ac.scale(.98, .98); Cast.at(-120, 84, .62, () => Cast.rocket(t, burn), -Math.PI / 2 + .1); Cast.at(112, 84, .62, () => Cast.rocket(t + .4, burn), -Math.PI / 2 - .1); Cast.sub(t, { m, lx: Math.sin(t * .7) * .6, ly: .7, lamp: 1, v: 0 });
      gl.bindTexture(gl.TEXTURE_2D, cat); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      Cast.use(port); port.setTransform(1, 0, 0, 1, 0, 0); port.clearRect(0, 0, 176, 176); port.beginPath(); port.arc(88, 88, 88, 0, 7); Cast.fill('#ffc83a'); port.save(); port.beginPath(); port.arc(88, 88, 76, 0, 7); port.clip(); port.fillStyle = '#a9dfe6'; port.fillRect(0, 0, 176, 176); port.translate(88 + Math.sin(t * 47) * j * .6, 100 + Math.sin(t * 61) * j * .6); port.scale(.92, .92); Cast.cat(t, m, Math.sin(t * .7) * .6, .4); port.restore(); };

    const frame = (now, still) => {
      const dt = still ? 0 : Math.min(.05, (now - last) / 1000); last = now; time += dt; const e = epsAt(s), k = 1 - Math.exp(-dt * 3.2);
      if (want) { yaw += (want[0] - yaw) * k; pitch += (want[1] - pitch) * k; dist += (want[2] - dist) * k; if (Math.abs(want[0] - yaw) < .002 && Math.abs(want[1] - pitch) < .002) want = null; } else if (!calm && !held) yaw += Math.sin(time * .11) * .012 * dt;
      bend += (wantBend - bend) * k; disc += (wantDisc - disc) * k; if (still) { bend = wantBend; disc = wantDisc; } burn = mix(.3, 1, cl(-Math.log10(e / 6.5) / 4)); paintCat(time, e);
      const wide = W / H, tall = wide < 1, cam = unit(yaw, pitch).map(v => v * dist), n = nrm(cam), [x, y] = face(n), z = n.map(v => -v), show = 1 + Math.max(e, .075), cp = unit(CAT.yaw, CAT.up).map(v => v * show), cn = nrm(cam.map((v, i) => v - cp[i])), [cx, cy] = face(cn), R = Math.min(2.1, .62 + (show - 1) * .8), zoom = tall ? .82 : .5, pxPer = H / 2 / zoom / dist;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, img, 0); gl.viewport(0, 0, W, H); gl.useProgram(ray.p); const u = ray.u;
      gl.uniform2f(u('size'), W, H); gl.uniform2f(u('shift'), wide > 1.25 ? .3 : 0, tall ? .1 : -.02); gl.uniform3fv(u('cam'), cam); gl.uniformMatrix3fv(u('look'), false, [...x, ...y, ...z]); gl.uniform1f(u('zoom'), zoom); gl.uniform1f(u('time'), time); gl.uniform1f(u('bend'), bend); gl.uniform1f(u('disc'), disc);
      gl.uniform1f(u('catR'), R); gl.uniform1f(u('catG'), mix(1, Math.sqrt((show - 1) / show) / Math.sqrt(1 - 1 / dist), bend)); gl.uniform1f(u('catLod'), Math.max(0, Math.log2(256 / Math.max(8, R * pxPer)))); gl.uniform3fv(u('catP'), cp); gl.uniform3fv(u('catN'), cn); gl.uniform3fv(u('catX'), cx); gl.uniform3fv(u('catY'), cy);
      [[sky, T3, 'sky'], [cat, gl.TEXTURE_2D, 'cat'], [fog, gl.TEXTURE_2D, 'fog']].forEach(([t, k, name], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k, t); gl.uniform1i(u(name), i); }); tri();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(fin.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, img); gl.generateMipmap(gl.TEXTURE_2D); gl.uniform1i(fin.u('img'), 0); gl.uniform1f(fin.u('hdr'), float ? 1 : .6); gl.uniform2f(fin.u('px'), 1 / W, 1 / H); tri();
    };
    const loop = now => { if (!seen) return; const gap = now - last; frame(now); if (gap > 24 && gap < 400) { if (++slowFrames > 24 && scale > .36) { scale *= .82; slowFrames = 0; fit(); } } else slowFrames = Math.max(0, slowFrames - 1); if (!calm || want || held || Math.abs(bend - wantBend) > .003 || Math.abs(disc - wantDisc) > .003) requestAnimationFrame(loop); else idle = true; };
    let idle = false; const wake = () => { if (idle) { idle = false; last = performance.now(); requestAnimationFrame(loop); } };
    const io = new IntersectionObserver(([q]) => { const was = seen; seen = q.isIntersecting; if (seen && !was) { last = performance.now(); requestAnimationFrame(loop); } }); io.observe(box);

    // ---------- controls ----------
    let held = null; cv.addEventListener('pointerdown', q => { held = [q.clientX, q.clientY, yaw, pitch]; want = null; cv.setPointerCapture(q.pointerId); wake(); });
    cv.addEventListener('pointermove', q => { if (!held) return; yaw = held[2] - (q.clientX - held[0]) * .006; pitch = cl(held[3] + (q.clientY - held[1]) * .005, -1.35, 1.35); }); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => held = null);
    cv.tabIndex = 0; cv.addEventListener('keydown', q => { const d = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[q.key]; if (!d) return; q.preventDefault(); const w = want || [yaw, pitch, dist]; want = [w[0] + d[0], cl(w[1] + d[1], -1.35, 1.35), w[2]]; wake(); });
    const near = y => yaw + Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)), go = (y, p, d) => { want = [near(y), p, d]; wake(); }, slider = $('closer');
    const tell = () => { const e = epsAt(s), k = slow(e); $('hourOut').textContent = span(k); $('pushOut').textContent = say(push(e)); const ring = $('ring').getAttribute('aria-pressed') === 'true' && s < .03; $('facts').hidden = ring; $('ringNote').hidden = !ring; slider.setAttribute('aria-valuetext', `One hour on board is ${span(k)} at home`); wake(); };
    let glide = 0; const set = (v, soft) => { cancelAnimationFrame(glide); if (!soft || calm) { s = v; slider.value = v; return tell(); } const a = s, t0 = performance.now(), run = n => { const q = cl((n - t0) / 2600); s = mix(a, v, ez(q)); slider.value = s; tell(); if (q < 1) glide = requestAnimationFrame(run); }; glide = requestAnimationFrame(run); };
    slider.addEventListener('input', () => set(+slider.value)); $('year7').addEventListener('click', () => { if ($('ring').getAttribute('aria-pressed') === 'true') view(false); set(sliderFor(7 * 8766), 1); }); $('safe').addEventListener('click', () => { set(0, 1); view(false); });
    const tick = (id, on) => $(id).setAttribute('aria-pressed', on), view = ring => { tick('ring', ring); tell(); wantDisc = ring ? 0 : 1; if (ring) { set(Math.log(6.5 / EPS[0]) / Math.log(EPS[1] / EPS[0]), 0); go(CAT.yaw + Math.PI + .035, -CAT.up + .02, 17); } else go(.5, .13, 17); };
    $('ring').addEventListener('click', () => view($('ring').getAttribute('aria-pressed') !== 'true'));
    $('bendBtn').addEventListener('click', () => { wantBend = wantBend ? 0 : 1; tick('bendBtn', wantBend === 0); wake(); });
    set(.055); last = performance.now(); requestAnimationFrame(loop);
    self.Hole = { frame, set, view, get s() { return s; }, look: (y, p, d) => { yaw = y; pitch = p; if (d) dist = d; want = null; }, get scale() { return scale; }, size: () => [W, H], slow, push, sliderFor, epsAt, span, say };
  };
  const fail = m => { box.classList.add('plain'); $('noGl').hidden = false; console.warn('Black hole not shown:', m); };
  if (!gl) fail('no WebGL 2'); else try { start(); } catch (q) { fail(q.message); }
}
