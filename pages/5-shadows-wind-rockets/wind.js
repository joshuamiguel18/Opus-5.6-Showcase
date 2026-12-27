// A wind tunnel. The air is solved on the graphics card with the lattice Boltzmann method (D2Q9, recursively
// regularised up to fourth order, with a small eddy model), and stripes of ink are carried along by it.
{
  const $ = id => document.getElementById(id), cv = $('windCv'), pen = $('penCv'), box = $('tunnel'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  try {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('no float targets');
    const FINE = gl.getExtension('OES_texture_float_linear') ? 32 : 16, NY = 224, INK = ['#ffffff', '#1f35d6', '#ffffff', '#f0468c', '#ffffff', '#fbbd1c', '#ffffff', '#1c0b2e', '#ffffff', '#ee5a2a'];
    const VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}', H = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
    const prog = fs => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, H + fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
    const LAT = `const ivec2 C[9]=ivec2[9](ivec2(0,0),ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));
const float W[9]=float[9](4./9.,1./9.,1./9.,1./9.,1./9.,1./36.,1./36.,1./36.,1./36.);const int OPP[9]=int[9](0,3,4,1,2,7,8,5,6);const int MIR[9]=int[9](0,1,4,3,2,8,7,6,5);
uniform sampler2D a,b,c,m;uniform ivec2 N;float get(int i,ivec2 p){return i<4?texelFetch(a,p,0)[i]:i<8?texelFetch(b,p,0)[i-4]:texelFetch(c,p,0).x;}bool solid(ivec2 p){return texelFetch(m,clamp(p,ivec2(0),N-1),0).r>.5;}
float eq(int i,float r,vec2 u){vec2 k=vec2(C[i]);float d=dot(k,u),X=k.x*k.x-1./3.,Y=k.y*k.y-1./3.,m=u.x*u.y;return W[i]*(r*(1.+3.*d+4.5*d*d-1.5*dot(u,u)+13.5*m*(X*k.y*u.x+Y*k.x*u.y)+20.25*X*Y*m*m)-1.);}
`;
    // one step: air streams in from the neighbours, bounces off solids, then relaxes. Values are stored as differences from still air.
    const air = prog(LAT + `uniform float U,nu;layout(location=0)out vec4 A;layout(location=1)out vec4 B;layout(location=2)out vec4 D;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);if(solid(p)){A=B=D=vec4(0);return;}float f[9];
if(p.x==0){float r=1.+texelFetch(c,p+ivec2(1,0),0).y;for(int i=0;i<9;i++)f[i]=eq(i,r,vec2(U,0));}
else if(p.x==N.x-1){vec2 v=texelFetch(c,p-ivec2(1,0),0).zw;v=mix(vec2(max(v.x,0.),v.y),vec2(U,0),.5);for(int i=0;i<9;i++)f[i]=eq(i,1.,v);}
else for(int i=0;i<9;i++){ivec2 s=p-C[i];if(s.y<0||s.y>=N.y)f[i]=get(MIR[i],ivec2(s.x,p.y));else f[i]=solid(s)?get(OPP[i],p):get(i,s);}
float r=1.;vec2 j=vec2(0);for(int i=0;i<9;i++){r+=f[i];j+=f[i]*vec2(C[i]);}r=clamp(r,.6,1.6);vec2 u=j/r;float sp=length(u);if(sp>.3)u*=.3/sp;
vec3 P=vec3(0);for(int i=0;i<9;i++){float q=f[i]-eq(i,r,u);vec2 k=vec2(C[i]);P+=q*vec3(k.x*k.x,k.y*k.y,k.x*k.y);}
float at=float(p.x)/float(N.x),edge=smoothstep(.86,1.,at),t=.5+3.*(nu+edge*.05),S=sqrt(P.x*P.x+P.y*P.y+2.*P.z*P.z);t=.5*(t+sqrt(t*t+18.*1.41421*.012*S/r));float o=1.-1./t,p3=u.y*P.x+2.*u.x*P.z,q3=u.x*P.y+2.*u.y*P.z,p4=u.x*u.x*P.y+u.y*u.y*P.x+4.*u.x*u.y*P.z;
for(int i=0;i<9;i++){vec2 k=vec2(C[i]);float X=k.x*k.x-1./3.,Y=k.y*k.y-1./3.;f[i]=eq(i,r,u)+o*W[i]*(4.5*(X*P.x+Y*P.y+2.*k.x*k.y*P.z)+13.5*(X*k.y*p3+Y*k.x*q3)+20.25*X*Y*p4);}
// soft edges: near the rim the air is eased back to a steady breeze, which soaks up sound instead of bouncing it back
// and stops a whirl at the exit from sucking air in backwards
float rim=float(min(p.x,min(p.y,N.y-1-p.y))),s1=.07*pow(clamp(1.-rim/22.,0.,1.),2.),s2=.05*edge*edge;for(int i=0;i<9;i++)f[i]+=s1*(eq(i,1.,vec2(U,0))-f[i])+s2*(eq(i,1.,mix(u,vec2(U,0),.5))-f[i]);
A=vec4(f[0],f[1],f[2],f[3]);B=vec4(f[4],f[5],f[6],f[7]);D=vec4(f[8],r-1.,u);}`);
    const speedP = prog(`uniform sampler2D c,m,v;uniform float keep;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy);ivec2 M=textureSize(c,0)-1;vec4 q=vec4(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)q+=texelFetch(c,clamp(p+ivec2(x,y),ivec2(0),M),0)*float((2-abs(x))*(2-abs(y)))/16.;vec4 w=texelFetch(v,p,0);o=vec4(mix(vec3(q.zw,q.y),w.xyz,keep),1);}`);
    const forceP = prog(LAT + `out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy);o=vec4(0);if(solid(p)||p.x<2||p.x>N.x-3)return;for(int i=1;i<9;i++){ivec2 q=p+C[i];if(q.y>=0&&q.y<N.y&&solid(q))o.xy+=2.*get(i,p)*vec2(C[i]);}}`);
    const sumP = prog(`uniform sampler2D t;uniform ivec2 N;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy)*8;o=vec4(0);for(int y=0;y<8;y++)for(int x=0;x<8;x++){ivec2 q=p+ivec2(x,y);if(q.x<N.x&&q.y<N.y)o+=texelFetch(t,q,0);}}`);
    // ink: each point remembers how far its air has moved up or down since it came in, so the stripes never blur into mud
    const inkP = prog(`uniform sampler2D d,v;uniform vec2 px,cell;uniform float n;out vec4 o;
vec4 cat(vec2 u){vec2 s=u/px,t=floor(s-.5)+.5,f=s-t,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(t-1.)*px,b=(t+2.)*px,c=(t+w2/w)*px;
vec4 mid=texture(d,c),r=texture(d,vec2(c.x,a.y))*w.x*w0.y+texture(d,vec2(a.x,c.y))*w0.x*w.y+mid*w.x*w.y+texture(d,vec2(b.x,c.y))*w3.x*w.y+texture(d,vec2(c.x,b.y))*w.x*w3.y;r/=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;
vec4 p=texture(d,t*px),q=texture(d,(t+vec2(1,0))*px),g=texture(d,(t+vec2(0,1))*px),h=texture(d,(t+1.)*px);vec4 lo=min(min(p,q),min(g,h)),hi=max(max(p,q),max(g,h)),gap=(hi-lo)*.35;return mix(clamp(r,lo-gap,hi+gap),texture(d,u),.16);}
void main(){vec2 u=gl_FragCoord.xy*px,v1=texture(v,u).xy*cell,v2=texture(v,u-v1*n*.5).xy*cell,s=u-v2*n;if(s.x<0.)o=vec4(s.y-u.y,0,0,1);else{s.y=clamp(s.y,0.,1.);o=cat(s);o.x+=s.y-u.y;}}`);
    const seeP = prog(`uniform sampler2D d,v,s;uniform vec2 px;uniform float U,mode,asp;uniform vec3 ink[10];out vec4 o;float h(float n){return fract(sin(n*91.7)*4375.5);}
vec3 band(float k){float i=mod(floor(k),10.);return ink[int(i)];}
void main(){vec2 u=gl_FragCoord.xy*px;vec4 q=texture(v,u),e=texture(d,u);vec3 c;
if(mode<.5){float r=clamp(e.x+u.y,0.,1.),y=.3+r*46.+.55*sin(r*61.)+.3*sin(r*143.),a=max(fwidth(y),.0001),f=fract(y),w=clamp(a,.02,1.);c=mix(band(y-1.),band(y),smoothstep(0.,w,f));vec3 avg=vec3(.80,.62,.62);c=mix(c,avg,smoothstep(.9,2.6,a));}
else if(mode<1.5){float k=length(q.xy)/U;vec3 A=vec3(.11,.04,.18),B=vec3(.12,.21,.84),C=vec3(.94,.27,.55),D=vec3(.98,.74,.11),E=vec3(1);c=k<.5?mix(A,B,k*2.):k<1.?mix(B,C,k*2.-1.):k<1.5?mix(C,D,k*2.-2.):mix(D,E,min(1.,k*2.-3.));}
else{float k=clamp(q.z/(U*U*1.7),-1.4,1.);vec3 P=vec3(.94,.27,.55),M=vec3(1),L=vec3(.12,.21,.84);c=k>0.?mix(M,P,k):mix(M,L,min(1.,-k));c*=1.-.10*step(.86,fract(k*9.));if(k<-1.)c=mix(c,vec3(.11,.04,.18),(-k-1.)*2.);}
vec2 g=vec2(u.x,1.-u.y);float sh=texture(s,g+vec2(-.006/asp,-.012)).a;vec4 t=texture(s,g);c*=1.-.28*sh*(1.-t.a);c=mix(c,t.rgb/max(t.a,.001),t.a);o=vec4(c,1);}`);

    // ---------- textures ----------
    const tex = (w, h, f, filter, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const [i, F, y] = { 32: [gl.RGBA32F, gl.RGBA, gl.FLOAT], 16: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], 8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], 1: [gl.R8, gl.RED, gl.UNSIGNED_BYTE] }[f]; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, F, y, data || null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter ? gl.LINEAR : gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    const target = (w, h, ...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { f, w, h, ts }; };
    const use = (P, to, set) => { gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : cv.width, to ? to.h : cv.height); let n = 0; for (const k in set) { const v = set[k], u = P.u[k]; if (!u) continue; if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u, n++); } else if (k === 'N') gl.uniform2i(u, ...v); else if (k === 'ink') gl.uniform3fv(u, v); else if (v.length === 2) gl.uniform2f(u, ...v); else gl.uniform1f(u, v); } gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.bindVertexArray(gl.createVertexArray()); gl.disable(gl.BLEND); const inks = new Float32Array(INK.flatMap(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)));
    let NX = 0, S = null, cur = 0, asp = 2, DX, DY, U = .1, nu = .0032, stepN = 0;
    const setup = () => {
      if (S) { for (const t of S.all) gl.deleteTexture(t); for (const f of S.fb) gl.deleteFramebuffer(f.f); } const all = [], T = (...a) => { const t = tex(...a); all.push(t); return t; };
      NX = Math.round(clamp(NY * asp, 150, 620)); DY = 672; DX = Math.round(DY * asp); if (DX > 1600) { DY = Math.round(1600 / asp); DX = 1600; }
      const still = new Float32Array(NX * NY * 4), sets = [0, 1].map(() => target(NX, NY, T(NX, NY, 32, 0, still), T(NX, NY, 32, 0, still), T(NX, NY, 32, 0, still))), first = new Float32Array(4), dye = [0, 1].map(() => target(DX, DY, T(DX, DY, FINE, 1))), vel = [0, 1].map(() => target(NX, NY, T(NX, NY, FINE, 1))), sums = [target(NX, NY, T(NX, NY, 32, 0))]; let w = NX, h = NY; while (w > 1 || h > 1) { w = Math.ceil(w / 8); h = Math.ceil(h / 8); sums.push(target(w, h, T(w, h, 32, 0))); }
      S = { all, sets, dye, vel, sums, fb: [...sets, ...dye, ...vel, ...sums], mask: T(NX, NY, 1, 0, new Uint8Array(NX * NY)), shape: T(4, 4, 8, 1) }; cur = 0; stepN = 0; force = [0, 0]; fresh = true;
      // fill the tunnel with moving air and unbent stripes
      const start = prog0(); use(start, S.sets[0], { U }); use(start2(), S.dye[0], {}); dyeAt = 0;
    };
    let p0, p1, dyeAt = 0, velAt = 0, force = [0, 0], fresh = true; const prog0 = () => p0 ||= prog(LAT + 'uniform float U;layout(location=0)out vec4 A;layout(location=1)out vec4 B;layout(location=2)out vec4 D;void main(){float f[9];for(int i=0;i<9;i++)f[i]=eq(i,1.,vec2(U,0));A=vec4(f[0],f[1],f[2],f[3]);B=vec4(f[4],f[5],f[6],f[7]);D=vec4(f[8],0,U,0);}'), start2 = () => p1 ||= prog('out vec4 o;void main(){o=vec4(0,0,0,1);}');

    // ---------- the solid thing in the tunnel ----------
    const SH = 672, art = document.createElement('canvas'), posed = document.createElement('canvas'), small = document.createElement('canvas'), ag = art.getContext('2d'), qg = posed.getContext('2d'), sg = small.getContext('2d', { willReadFrequently: true }); let tilt = 0, strokes = [], shape = 'jeepney', tall = 1, mid = [0, 0];
    const INKY = '#1c0b2e', P = (g, d) => new Path2D(d), body = (g, d, c = INKY) => { g.fillStyle = c; g.fill(P(g, d)); };
    // drawn about 0,0 in a space where the tunnel is 672 tall
    const SHAPES = {
      jeepney: ['Jeepney', g => { body(g, 'M-190 62V28q0-12 12-14l72-10 26-68q4-12 18-12h236q16 0 16 16v64q0 8-8 8h4v40H-190z'); for (const x of [-46, 12, 70, 128]) { g.fillStyle = '#fbbd1c'; g.fillRect(x, -48, 44, 34); } body(g, 'M-84-10l18-44h12v44z', '#fbbd1c'); g.fillStyle = '#f0468c'; g.fillRect(-176, 26, 358, 9); g.fillStyle = '#fff'; g.fillRect(-176, 38, 358, 4); for (const x of [-120, 118]) { g.fillStyle = INKY; g.beginPath(); g.arc(x, 62, 34, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 62, 14, 0, 7); g.fill(); } }],
      car: ['Race car', g => { body(g, 'M-200 44c0-14 20-22 60-28l64-10c30-24 62-38 104-38 44 0 74 14 104 34l58-8 10-26h16l-6 76z'); body(g, 'M-58 4c22-16 46-24 78-24l4 26z', '#fbbd1c'); body(g, 'M34-20c28 2 50 12 68 26H40z', '#fbbd1c'); g.fillStyle = '#f0468c'; g.fillRect(-188, 24, 372, 7); for (const x of [-122, 126]) { g.fillStyle = INKY; g.beginPath(); g.arc(x, 40, 29, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 40, 11, 0, 7); g.fill(); } }],
      wing: ['Wing', g => body(g, 'M-172 12C-176-18-128-48-46-48 48-48 132-12 190 26 112 14 30 8-48 22-112 34-168 34-172 12z')],
      fish: ['Fish', g => { body(g, 'M-170 0C-130-56-40-72 40-44c40 14 70 28 96 36l54-44c4 34-6 62-14 52 8 10 18 40 14 60L136 12C110 22 80 36 40 48-40 72-130 54-170 0z'); g.fillStyle = '#fff'; g.beginPath(); g.arc(-118, -14, 11, 0, 7); g.fill(); g.strokeStyle = '#f0468c'; g.lineWidth = 7; g.beginPath(); g.arc(-108, 0, 46, -.9, .9); g.stroke(); }],
      ball: ['Ball', g => { g.fillStyle = INKY; g.beginPath(); g.arc(0, 0, 78, 0, 7); g.fill(); g.strokeStyle = '#f0468c'; g.lineWidth = 8; g.beginPath(); g.arc(-96, 0, 78, -.72, .72); g.moveTo(37, -52); g.arc(96, 0, 78, Math.PI + .72, Math.PI - .72, true); g.stroke(); }],
      brick: ['Brick wall', g => { g.fillStyle = INKY; g.fillRect(-30, -92, 60, 184); g.fillStyle = '#ee5a2a'; for (let r = 0; r < 6; r++) for (let k = 0; k < 2; k++) g.fillRect(-26 + (r % 2 ? k * 34 - (k ? 0 : 0) : k * 18), -88 + r * 30, r % 2 ? (k ? 18 : 30) : (k ? 34 : 14), 25); }]
    };
    const upload = () => {
      const SW = Math.round(SH * asp); for (const c of [art, posed]) if (c.width !== SW || c.height !== SH) { c.width = SW; c.height = SH; } small.width = NX; small.height = NY; const cx = SW * (asp > 1.35 ? .33 : .42), cy = SH / 2, fit = Math.min(1, SW / 640);
      ag.setTransform(1, 0, 0, 1, 0, 0); ag.clearRect(0, 0, SW, SH); if (SHAPES[shape]) { ag.setTransform(fit, 0, 0, fit, cx, cy); SHAPES[shape][1](ag); ag.setTransform(1, 0, 0, 1, 0, 0); }
      ag.lineCap = ag.lineJoin = 'round'; ag.strokeStyle = ag.fillStyle = INKY; for (const s of strokes) { ag.lineWidth = 17; ag.beginPath(); s.p.forEach(([x, y], i) => i ? ag.lineTo(x * SH, y * SH) : ag.moveTo(x * SH, y * SH)); if (s.p.length === 1) ag.lineTo(s.p[0][0] * SH + .1, s.p[0][1] * SH); if (s.shut) { ag.closePath(); ag.fill(); } ag.stroke(); }
      qg.setTransform(1, 0, 0, 1, 0, 0); qg.clearRect(0, 0, SW, SH); qg.translate(cx, cy); qg.rotate(tilt); qg.translate(-cx, -cy); qg.drawImage(art, 0, 0);
      sg.clearRect(0, 0, NX, NY); sg.imageSmoothingQuality = 'high'; sg.drawImage(posed, 0, 0, NX, NY); const d = sg.getImageData(0, 0, NX, NY).data, M = new Uint8Array(NX * NY); let y0 = NY, y1 = -1, sx = 0, sy = 0, n = 0;
      for (let y = 0; y < NY; y++) for (let x = 4; x < NX - 8; x++) if (d[(y * NX + x) * 4 + 3] > 127) { M[(NY - 1 - y) * NX + x] = 255; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; sy += y; n++; }
      tall = Math.max(1, y1 - y0 + 1); mid = n ? [sx / n / NX, sy / n / NY] : [0, 0]; empty = !n; gl.bindTexture(gl.TEXTURE_2D, S.mask); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NY, gl.RED, gl.UNSIGNED_BYTE, M);
      gl.bindTexture(gl.TEXTURE_2D, S.shape); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, posed); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); settle = 0; seen2 = 0; $('undo').disabled = !strokes.length; dirty = true;
    };
    let empty = false, settle = 0, seen2 = 0, avg = [0, 0], dirty = true;

    // ---------- running ----------
    const steps = n => { for (let i = 0; i < n; i++) { const A = S.sets[cur], B = S.sets[1 - cur]; use(air, B, { a: A.ts[0], b: A.ts[1], c: A.ts[2], m: S.mask, N: [NX, NY], U, nu: nu + .06 * Math.max(0, 1 - stepN++ / 900) }); cur = 1 - cur; } };
    const carry = n => { const A = S.sets[cur]; use(speedP, S.vel[1 - velAt], { c: A.ts[2], m: S.mask, v: S.vel[velAt].ts[0], keep: stepN < 60 ? 0 : .72 }); velAt = 1 - velAt; use(inkP, S.dye[1 - dyeAt], { d: S.dye[dyeAt].ts[0], v: S.vel[velAt].ts[0], px: [1 / DX, 1 / DY], cell: [1 / NX, 1 / NY], n }); dyeAt = 1 - dyeAt; };
    const probe = new Float32Array(4), measure = () => { const A = S.sets[cur]; use(forceP, S.sums[0], { a: A.ts[0], b: A.ts[1], c: A.ts[2], m: S.mask, N: [NX, NY] }); for (let i = 1; i < S.sums.length; i++) use(sumP, S.sums[i], { t: S.sums[i - 1].ts[0], N: [S.sums[i - 1].w, S.sums[i - 1].h] }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, probe); return [probe[0], probe[1]]; };
    let view = 0; const show = () => use(seeP, null, { d: S.dye[dyeAt].ts[0], v: S.vel[velAt].ts[0], s: S.shape, px: [1 / cv.width, 1 / cv.height], U: Math.max(U, .02), mode: view, asp, ink: inks });
    // Push on the shape as a drag number: force / (½ · speed² · height). A ball in this same tunnel is the yardstick.
    const BALL = 2.15, coef = f => 2 * f / (U * U * tall);
    // Measured beforehand in this tunnel at this wind speed; the shape being tested updates as it runs.
    const tally = { ball: 1, brick: 2.23, jeepney: .98, car: .55, wing: .38, fish: .9 }; let leaning = null; const rows = () => { const now = leaning != null ? 'lean' : shape || (strokes.length ? 'mine' : ''), list = [...Object.entries(tally), ...(leaning != null ? [['lean', leaning]] : [])].sort((a, b) => a[1] - b[1]), top = Math.max(1.2, ...list.map(v => v[1])); $('push').innerHTML = list.map(([k, v]) => `<li${k === now ? ' class="now"' : ''}><span>${k === 'mine' ? 'Your shape' : k === 'lean' ? SHAPES[shape][0] + ' ' + Math.round(tilt * 180 / Math.PI) + '°' : SHAPES[k][0]}</span><i style="width:${(v / top * 100).toFixed(1)}%"></i><b>${v.toFixed(1)}</b></li>`).join(''); };
    const talk = () => { const l = avg[1] / Math.max(.02, U * U * tall / 2) / BALL; $('lift').textContent = empty ? 'The tunnel is empty. Draw something.' : U < .012 ? 'Turn the wind up to measure it.' : Math.abs(l) < .12 ? 'The air barely lifts it or presses it down.' : `The air also ${l > 0 ? 'lifts it up' : 'presses it down'}, by ${Math.abs(l).toFixed(1)}.`; };
    let on = !calm, seen = false, before = 0, k = 0, slow = 0, wantU = .1;
    const tick = n => { U += (wantU - U) * .05; steps(n); carry(n); settle += n; if (++k % 4 === 0 && !empty && settle > 1500) { const f = measure(), w = Math.max(4 * n / Math.max(4 * n, settle - 1500), 4 * n / 9000); if (Number.isFinite(f[0])) { const r = seen2 ? w : 1; avg[0] += (f[0] - avg[0]) * r; avg[1] += (f[1] - avg[1]) * r; seen2++; if (!Number.isFinite(avg[0])) avg = [0, 0]; } if (k % 32 === 0 && settle > 2600 && U > .012) { const v = Math.max(0, coef(avg[0]) / BALL); if (shape && tilt) leaning = v; else if (!shape || settle > 12000) tally[shape || 'mine'] = v; rows(); talk(); } } };
    const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const d = Math.min(devicePixelRatio || 1, 1.75); cv.width = Math.round(w * d); cv.height = Math.round(h * d); const a = clamp(w / h, .5, 3.4); if (!S || Math.abs(a - asp) > .02) { asp = a; setup(); upload(); } dirty = true; };
    const warm = n => { for (let i = 0; i < n; i++) { steps(12); carry(12); settle += 12; } };
    const frame = (t, force2) => { const dt = clamp((t - before) / 1000, 0, .05); before = t; if ((!seen || document.hidden) && !force2) return; if (!S) size(); if (!S) return; if (fresh) { fresh = false; warm(calm ? 260 : 90); dirty = true; } if (stepN < 3600) warm(4); if (on || force2 === 2) { slow += ((dt > .03 ? 1 : 0) - slow) * .03; tick(slow > .6 ? 8 : clamp(Math.round(dt * 840), 6, 28)); dirty = true; } if (dirty) { show(); dirty = false; } };
    const loop = t => { frame(t); requestAnimationFrame(loop); };

    // ---------- controls ----------
    $('shapes').innerHTML = Object.entries(SHAPES).map(([id, [n]]) => `<button class="quiet" data-s="${id}" aria-pressed="${id === shape}">${n}</button>`).join('');
    const mark = () => { for (const b of $('shapes').children) b.setAttribute('aria-pressed', b.dataset.s === shape); rows(); }, turn = v => { $('tilt').value = v; tilt = v * Math.PI / 180; $('tiltOut').textContent = Math.round(v) + '°'; if (!v) leaning = null; };
    $('shapes').onclick = e => { const s = e.target.dataset?.s; if (!s) return; shape = s; strokes = []; turn(0); upload(); mark(); };
    $('tilt').oninput = e => { turn(+e.target.value); upload(); rows(); }; $('speed').oninput = e => { wantU = .002 + e.target.value / 100 * .14; settle = 0; seen2 = 0; }; $('viewSet').onchange = e => { view = +e.target.value; dirty = true; };
    $('undo').onclick = () => { strokes.pop(); if (!strokes.length) delete tally.mine; upload(); mark(); }; $('wipe').onclick = () => { shape = ''; strokes = []; delete tally.mine; turn(0); upload(); mark(); talk(); };
    const run = v => { on = v; $('windStop').textContent = on ? 'Pause' : 'Play'; }; run(on); $('windStop').onclick = () => run(!on);
    let line = null; const spot = e => { const b = pen.getBoundingClientRect(), x = (e.clientX - b.left) / b.height, y = (e.clientY - b.top) / b.height, cx = asp * (asp > 1.35 ? .33 : .42), dx = x - cx, dy = y - .5, c = Math.cos(-tilt), s = Math.sin(-tilt); return [cx + dx * c - dy * s, .5 + dx * s + dy * c]; };
    pen.onpointerdown = e => { if (e.button) return; pen.setPointerCapture(e.pointerId); line = { p: [spot(e)] }; if (shape) { shape = ''; strokes = []; turn(0); mark(); } strokes.push(line); upload(); };
    pen.onpointermove = e => { if (!line) return; const all = e.getCoalescedEvents?.() || []; for (const q of all.length ? all : [e]) { const p = spot(q), l = line.p.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) > .006) line.p.push(p); } upload(); };
    pen.onpointerup = pen.onpointercancel = () => { if (!line) return; let len = 0; for (let i = 1; i < line.p.length; i++) len += Math.hypot(line.p[i][0] - line.p[i - 1][0], line.p[i][1] - line.p[i - 1][1]); const a = line.p[0], b = line.p.at(-1); line.shut = len > .12 && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(.05, len * .16); line = null; upload(); };
    new ResizeObserver(size).observe(box); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(box); wantU = .002 + $('speed').value / 100 * .14; U = wantU; rows(); talk(); requestAnimationFrame(loop);
    window.Tunnel = { SHAPES, frame, gl, steps, carry, measure, warm, tally, upload, coef, show, state: () => ({ NX, NY, U, nu, tall, avg, settle, asp }), set: o => { if ('U' in o) U = wantU = o.U; if ('nu' in o) nu = o.nu; if ('shape' in o) { shape = o.shape; strokes = []; upload(); } if ('strokes' in o) { shape = ''; strokes = o.strokes; upload(); } }, rho: () => { const q = new Float32Array(4 * NX * NY), A = S.sets[cur]; gl.bindFramebuffer(gl.FRAMEBUFFER, A.f); gl.readBuffer(gl.COLOR_ATTACHMENT2); gl.readPixels(0, 0, NX, NY, gl.RGBA, gl.FLOAT, q); gl.readBuffer(gl.COLOR_ATTACHMENT0); return q; } };
  } catch (e) { console.error(e); $('noWind').hidden = false; }
}
