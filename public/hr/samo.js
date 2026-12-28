// ── TOSHKENT OSMONI (2026-12-28): bulut ustidan janubga qaralgan ko'rinish. Quyosh o'rni haqiqiy (41.3° sh.k., 69.24° shq.u.) ──
// WebGL2: bulutlar 3 o'lchamli shovqindan nur yurgizib (past o'lchamda), osmon, quyosh va yulduz to'liq o'lchamda. WebGL bo'lmasa — oddiy rang o'tishi.
const SAMO = (() => {
  const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  /** Quyosh: balandligi va janubga nisbatan burchagi (chap — sharq), radian */
  function quyosh(ms) {
    const d = ms / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, q = 280.459 + .98564736 * d, l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD, ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l)), st = (18.697374558 + 24.06570982441908 * d) * 15 * RAD + 69.24 * RAD, H = st - ra, f = 41.3 * RAD;
    const el = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f)); return { el, az };      // az: janubdan g'arbga musbat
  }
  const VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const UM = `#version 300 es
precision highp float; precision highp sampler3D; out vec4 o; uniform vec2 R; uniform float T, el, moon; uniform vec3 S, M; const float FOV=1.02, HZ=.40;
vec3 k7(vec3 a,vec3 b,vec3 c,vec3 d,vec3 e,vec3 f,vec3 g){ float x=el*57.2958; vec3 r=mix(a,b,smoothstep(-18.,-9.,x)); r=mix(r,c,smoothstep(-9.,-4.,x)); r=mix(r,d,smoothstep(-4.,0.,x)); r=mix(r,e,smoothstep(0.,7.,x)); r=mix(r,f,smoothstep(7.,18.,x)); return mix(r,g,smoothstep(18.,50.,x)); }
vec3 dirOf(vec2 uv){ float as=R.x/R.y; vec2 q=vec2((uv.x-.5)*2.*FOV, (uv.y-HZ)*2.*FOV/as); return normalize(vec3(q.x,q.y,1.)); }
vec3 osmon(vec3 d){
  float y=max(d.y,0.), s=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(S.x,0.,S.z))),0.);
  vec3 z=k7(vec3(.006,.013,.045),vec3(.012,.030,.105),vec3(.030,.075,.23),vec3(.045,.105,.29),vec3(.028,.115,.34),vec3(.014,.095,.33),vec3(.012,.09,.32));
  vec3 m=k7(vec3(.014,.030,.085),vec3(.035,.060,.18),vec3(.12,.15,.36),vec3(.20,.20,.40),vec3(.12,.25,.50),vec3(.055,.21,.50),vec3(.05,.20,.50));
  vec3 h0=k7(vec3(.030,.055,.13),vec3(.07,.09,.22),vec3(.26,.21,.38),vec3(.46,.30,.40),vec3(.40,.46,.60),vec3(.27,.46,.68),vec3(.26,.46,.68));
  vec3 h1=k7(vec3(.030,.055,.13),vec3(.20,.11,.20),vec3(.95,.28,.12),vec3(1.55,.50,.14),vec3(1.05,.66,.36),vec3(.46,.58,.70),vec3(.30,.50,.70));
  vec3 h=mix(h0,h1,pow(s,3.)); float k=1.-exp(-y*7.5); vec3 c=mix(h,m,k); return mix(c,z,1.-exp(-y*y*7.)); }
vec3 nurR(){ return k7(vec3(0.),vec3(.02,.01,.02),vec3(.40,.13,.10),vec3(2.0,.66,.24),vec3(1.9,1.08,.56),vec3(1.5,1.27,1.0),vec3(1.5,1.34,1.14)); }
`;
  const BUL = UM + `uniform sampler3D N;
float zich(vec3 p, float lod){ vec3 q=p; q.x+=T*.010; q.z+=T*.004; float w=texture(N,q*vec3(.034,.0,.034)+vec3(.1,.37,.2)).r; float top=mix(-1.75,.10,smoothstep(.36,.66,w)); float h=(p.y+2.4)/(top+2.4); if(h>1.) return 0.;
  float b=texture(N,q*.105).r*.62+mix(texture(N,q*.27+.3).g,.42,lod*.45)*.30; b+=mix(texture(N,q*.78+vec3(T*.004)).g,.42,min(lod*2.2,1.))*.13; float d=b-mix(.34,.60,smoothstep(.35,1.,h)); return clamp(d*6.5,0.,1.); }
void main(){ vec2 uv=gl_FragCoord.xy/R; vec3 d=dirOf(uv); if(d.y>.045){ o=vec4(0.); return; }
  vec3 ro=vec3(0.,.42,0.); float t0=max(.32/max(-d.y,.008),1.1), t1=min(3.0/max(-d.y,.012),60.); t0=min(t0,18.); if(d.y>-.012){ t0=18.; t1=60.; }
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); const int NS=72; float A=1.; vec3 C=vec3(0.); float gun=smoothstep(-.09,.05,el);
  vec3 L=normalize(gun>.02?vec3(S.x,max(S.y,.055),S.z):M), Lc=nurR()+vec3(.16,.23,.42)*moon*(1.-gun); vec3 up=osmon(normalize(vec3(0.,.55,1.))), hz=osmon(normalize(vec3(d.x,.03,d.z)));
  float mu=dot(d,L), ph=.62+.9*pow(max(mu,0.),10.)+1.6*pow(max(mu,0.),70.);
  float prev=t0; for(int i=0;i<NS;i++){ float f=(float(i)+jit)/float(NS); float t=t0+(t1-t0)*f*f*(.35+.65*f); float dt=max(t-prev,.0); prev=t; vec3 p=ro+d*t; float de=zich(p,smoothstep(5.,22.,t)); if(de>.004){
      vec3 L2=normalize(L+vec3(0.,.16,0.)); float s=zich(p+L2*.18,.3)*.5+zich(p+L2*.5,.6)*.9+zich(p+L2*1.2,1.)*1.1+zich(p+L2*2.4,1.)*.9; float sh=exp(-s*1.55)*.94+.06*exp(-s*.35); float pw=1.-.55*exp(-de*3.); float hh=smoothstep(-2.0,.0,p.y);
      vec3 c=Lc*sh*ph*pw*.92+(up*1.15+hz*.30)*mix(.22,.92,hh*hh); c=mix(c,hz,1.-exp(-t*t*.00062)); float a=1.-exp(-de*dt*6.5); C+=A*a*c; A*=1.-a; if(A<.015) break; } }
  float dn=smoothstep(.0,-.030,d.y); C=mix(C,hz*(1.),(1.-A<.98?0.:0.)); vec3 tub=mix(hz,(up*.6+hz*.4)*.8,smoothstep(0.,-.4,d.y)); C+=A*tub*dn; A*=1.-dn; o=vec4(C,1.-A); }`;
  const YIG = UM + `uniform sampler2D B; float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){ vec2 uv=gl_FragCoord.xy/R; vec3 d=dirOf(uv); vec3 c=osmon(d); float mu=dot(d,S), a=acos(clamp(mu,-1.,1.)); vec3 sr=nurR();
  c+=sr*(.055*exp(-a*3.2)+.20*exp(-a*11.)+.55*exp(-a*42.)); c+=sr*6.*smoothstep(.030,.024,length((uv-vec2(.5+S.x/S.z/(2.*FOV),HZ+S.y/S.z*(R.x/R.y)/(2.*FOV)))*vec2(R.x/R.y,1.)*1.15))*smoothstep(-.03,.0,el+.02);
  float tun=smoothstep(-.09,-.24,el); if(tun>0.&&d.y>0.){ vec2 g=vec2(atan(d.x,d.z),d.y)*mix(90.,90.,0.); g+=vec2(T*.004,0.); vec2 id=floor(g), f=fract(g)-.5; float r=h2(id); vec2 of=(vec2(h2(id+7.),h2(id+13.))-.5)*.7; float br=pow(r,14.)*1.5; float px=90./(R.x*.5); float st=smoothstep(.055+.05*r,.0,length(f-of)); st*=.75+.25*sin(T*1.7*(.5+r)+r*50.); c+=vec3(.85,.92,1.)*st*br*tun*smoothstep(.0,.18,d.y);
    vec2 g2=g*2.1+31.; vec2 i2=floor(g2), f2=fract(g2)-.5; float r2=h2(i2); c+=vec3(.7,.8,1.)*smoothstep(.09,.0,length(f2-(vec2(h2(i2+3.),h2(i2+5.))-.5)*.7))*pow(r2,16.)*.55*tun*smoothstep(.0,.25,d.y); }
  vec2 mq=(uv-vec2(.5+M.x/M.z/(2.*FOV),HZ+M.y/M.z*(R.x/R.y)/(2.*FOV)))*vec2(R.x/R.y,1.)*1.15; float am=length(mq); c+=moon*tun*(vec3(.95,.97,1.)*1.5*smoothstep(.0235,.0215,am)+vec3(.16,.22,.36)*exp(-am*9.)*.6);
  vec2 px=1./vec2(textureSize(B,0)); vec4 b=texture(B,uv)*.36; for(int i=0;i<4;i++){ vec2 q=vec2(i<2?(i==0?1.:-1.):0.,i<2?0.:(i==2?1.:-1.)); b+=texture(B,uv+q*px*.9)*.10+texture(B,uv+vec2(q.x+q.y,q.y-q.x)*px*.95)*.06; } c=c*(1.-b.a)+b.rgb; c*=mix(1.,.62,smoothstep(.45,1.,uv.y)*smoothstep(-.12,.12,el)); c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14)*1.12; c=pow(clamp(c,0.,1.),vec3(1./2.2)); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.10); c+=(h2(gl_FragCoord.xy+fract(T))-.5)*.012; o=vec4(c,1.); }`;
  function shovqin(n) {      // bir-biriga ulanadigan 3D shovqin: r — yirik bulut shakli, g — mayda paxtasi
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, grid = k => { const a = new Float32Array(k * k * k); for (let i = 0; i < a.length; i++) a[i] = r(); return (x, y, z) => { x *= k / n; y *= k / n; z *= k / n; const X = x | 0, Y = y | 0, Z = z | 0, f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), g = (i, j, l) => a[(X + i) % k + (Y + j) % k * k + (Z + l) % k * k * k], m = (p, q, t) => p + (q - p) * t; return m(m(m(g(0, 0, 0), g(1, 0, 0), u), m(g(0, 1, 0), g(1, 1, 0), u), v), m(m(g(0, 0, 1), g(1, 0, 1), u), m(g(0, 1, 1), g(1, 1, 1), u), v), w); }; };
    const wor = k => { const P = []; for (let i = 0; i < k * k * k; i++) P.push([r(), r(), r()]); return (x, y, z) => { x *= k / n; y *= k / n; z *= k / n; const X = x | 0, Y = y | 0, Z = z | 0; let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) { const q = P[(X + i + k) % k + (Y + j + k) % k * k + (Z + l + k) % k * k * k], a = X + i + q[0] - x, b = Y + j + q[1] - y, c = Z + l + q[2] - z, d = a * a + b * b + c * c; if (d < m) m = d; } return 1 - Math.min(1, Math.sqrt(m)); }; };
    const a = grid(4), b = grid(8), c = grid(16), w1 = wor(4), w2 = wor(8), w3 = wor(14), D = new Uint8Array(n * n * n * 2); let i = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = a(x, y, z) * .55 + b(x, y, z) * .3 + c(x, y, z) * .15, w = w1(x, y, z) * .6 + w2(x, y, z) * .28 + w3(x, y, z) * .12, g = w2(x, y, z) * .6 + w3(x, y, z) * .4; D[i++] = clamp(v * .52 + w * .62 - .02, 0, 1) * 255; D[i++] = clamp(g * 1.05, 0, 1) * 255; } return D;
  }
  let cv, gl, pB, pY, fb, tx, bw = 0, bh = 0, vaqt = Date.now(), nish = null, yon = false, raf = 0, oxs = 0, t0 = performance.now(), sek = .5, og = 0, sanoq = 0, kerak = 0, jonK = true; const kam = matchMedia('(prefers-reduced-motion: reduce)');
  function prog(f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); const U = {}; for (const n of ['R', 'T', 'el', 'moon', 'S', 'M', 'N', 'B']) U[n] = gl.getUniformLocation(p, n); return { p, U }; }
  function qur() {
    cv = document.createElement('canvas'); cv.id = 'samo'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
    try { gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw 0; pB = prog(BUL); pY = prog(YIG); } catch (e) { if (e) console.warn('[samo]', e.message || e); gl = null; return; }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const n = 48, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, n, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, shovqin(n)); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, a, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); fb = gl.createFramebuffer(); tx = gl.createTexture(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; css(); });
  }
  function olch() { const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d), a = Math.round(innerWidth * sek), b = Math.round(innerHeight * sek); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } if (a !== bw || b !== bh) { bw = a; bh = b; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, a, b, 0, gl.RGBA, gl.HALF_FLOAT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); } }
  const css = () => { const e = quyosh(vaqt).el / RAD; cv.style.background = e > 8 ? 'linear-gradient(#2f7fd0,#8cc4ee 58%,#eef5fb 62%,#cfdeec)' : e > -4 ? 'linear-gradient(#38598f,#c98a86 50%,#ffc48a 60%,#8a7f9c)' : 'linear-gradient(#060c1f,#1a2a4c 60%,#26375c)'; };
  function chiz1() {
    if (!gl) return css(); olch(); const q = quyosh(vaqt), T = (performance.now() - t0) / 1000 + (vaqt - Date.now()) / 36e5 * 7, az = q.az * .56, ko = q.el < .14 ? q.el : .14 + (1 - Math.exp((.14 - q.el) * 3)) * .1, S = [Math.sin(az) * Math.cos(ko), Math.sin(ko), Math.cos(az) * Math.cos(ko)], ms = ((vaqt / 36e5 + 5) % 24 + 24) % 24, ma = ((ms + 6) % 24 / 12 - 1) * .8, me = .19 * Math.cos(ma * 1.2), M = [Math.sin(ma) * Math.cos(me), Math.sin(me), Math.cos(ma) * Math.cos(me)];
    const U = (g, w, h) => { gl.useProgram(g.p); gl.viewport(0, 0, w, h); gl.uniform2f(g.U.R, w, h); gl.uniform1f(g.U.T, T % 4000); gl.uniform1f(g.U.el, q.el); gl.uniform1f(g.U.moon, 1); gl.uniform3fv(g.U.S, S); gl.uniform3fv(g.U.M, M); g.U.N && gl.uniform1i(g.U.N, 0); g.U.B && gl.uniform1i(g.U.B, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); U(pB, bw, bh); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, tx); U(pY, cv.width, cv.height);
    document.body.dataset.samo = q.el / RAD > 7 ? 'kun' : q.el / RAD > -7 ? 'shafaq' : 'tun';
  }
  function kadr(t) {      // tinch turganda 20 kadr/s, vaqt surilganda to'liq tezlik; sust kompyuterda bulut o'lchami pasayadi
    raf = yon ? requestAnimationFrame(kadr) : 0; if (!yon || document.hidden) return; const jon = nish != null || kerak; kerak = 0; if (nish != null) { vaqt += (nish - vaqt) * .22; if (Math.abs(nish - vaqt) < 2e4) { vaqt = nish; nish = null; } } if (!jon && (!jonK || t - oxs < 48)) return; const o = t - oxs; oxs = t; if (jon && o < 400) { og = og * .9 + o * .1; if (++sanoq > 25) { sanoq = 0; if (og > 42 && sek > .2) sek *= .75; } } chiz1();
  }
  addEventListener('resize', () => { if (cv && !cv.hidden) raf ? kerak = 1 : chiz1(); });
  return {
    quyosh, yoq() { yon = false; cancelAnimationFrame(raf); raf = 0; cv && (cv.hidden = true); },
    yoqil(j = true) { jonK = j; if (!cv) qur(); cv.hidden = false; if (yon) return; yon = true; chiz1(); if (!kam.matches && gl) raf = requestAnimationFrame(kadr); },
    qoy(ms, silliq) { if (silliq && gl && !kam.matches) nish = ms; else { nish = null; vaqt = ms; if (raf && !document.hidden) kerak = 1; else if (cv && !cv.hidden) chiz1(); } }, get vaqt() { return vaqt; }, get bor() { return !!gl; }
  };
})();
