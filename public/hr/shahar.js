// Shahar: filiallar turgan joyning haqiqiy uylari 3D (OpenStreetMap, services/xarita plitkalari). Bosh ekran va filial tepasi shu bitta tuvaldan.
// Uylar o'rni haqiqiy, balandligi taxminiy (OSM'da kam yozilgan: maydonidan olinadi). WebGL2 yo'q yoki kompyuter ulgurmasa — tekis xarita (xarita.js).
const S3 = (() => {
  const sekin = matchMedia('(prefers-reduced-motion:reduce)').matches, R = 40075016, N14 = 16384, PMAX = 260, V = .4;     // V — ko'rish burchagining yarmi
  let c, g, ok = null, P = {}, K = null, M, CP, RT, w = 1, h = 1, O = null, m1 = 1, uchT = null, kut = 0, oxirgi = 0, dar = 1, olchov = [], maq = null, otil = null, tezl = null, oxHar = -1e9, toliq = 1, tq = null, gpu = 0, gpuT = 0, eskT = 0, rej = '', tinch = 0, sozla = null;
  const GL = new Map(), YUK = new Set(); let NAV = [], F = [];

  // ── Shaderlar ──
  const umum = `#version 300 es
precision highp float; precision highp int;
uniform mat4 M; uniform vec3 cam; uniform vec4 T; uniform vec2 tm; uniform vec4 L[6]; uniform vec3 LC[6]; uniform float D,BM,uz,os; float bl(float q){ return os*q*.25*mix(1.+(BM-1.)*.3,BM,smoothstep(26.,64.,q)); }`;
  const nur = `vec3 yor(vec3 p,vec3 n){ vec3 s=vec3(0); for(int i=0;i<6;i++){ if(L[i].w<=0.) continue; vec3 d=vec3(L[i].x,45.,L[i].y)-p; float r=length(d),a=1./(1.+r*r/(L[i].z*L[i].z)); s+=LC[i]*L[i].w*a*a*(.35+.65*max(dot(n,d/r),0.)); } return s; }
vec3 tum(vec3 q,vec3 p){ return mix(q,vec3(.0706,.051,.157),smoothstep(tm.x,tm.y,distance(p,cam)/D)); }
float hs(vec2 p){ p=mod(p,vec2(977.,991.)); return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }`;
  const KOD = {
    dev: [`layout(location=0) in vec4 e; layout(location=1) in vec2 q; out vec3 X; out vec3 S; flat out vec3 N;
void main(){ float t=float(gl_VertexID&1),y=float(gl_VertexID>>1); vec2 a=e.xy*T.z,b=e.zw*T.z,d=b-a,o=mix(a,b,t)+T.xy; float H=q.x*.25; X=vec3(o.x,y*bl(q.x),o.y); S=vec3(t*length(d),y*H,q.y); N=normalize(vec3(d.y,0,-d.x)+1e-4); gl_Position=dot(vec2(d.y,-d.x),cam.xz-a)<0.?vec4(2,2,2,1):M*vec4(X,1); }`,
      `in vec3 X; in vec3 S; flat in vec3 N; out vec4 O; void main(){ vec3 n=N; if(dot(n,cam-X)<0.) n=-n; float d=distance(X,cam); bool F=S.z>253.; vec3 a=mix(vec3(.17,.125,.34),vec3(.36,.28,.62),max(dot(n,normalize(vec3(-.7,.2,.5))),0.)); if(F) a=vec3(.62,.5,.95); a*=.45+.55*clamp(S.y/14.,0.,1.);
vec2 k=vec2(S.x/3.4,S.y/3.1),id=floor(k),f=fract(k); float o=step(.24,f.x)*step(f.x,.76)*step(.25,f.y)*step(f.y,.78),y=step(F?.3:.72,hs(id+S.z*9.1)),u=smoothstep(1700.,380.,d); vec3 r=mix(vec3(1.,.66,.32),vec3(.78,.72,1.),step(.8,hs(id.yx+S.z*3.7)));
a+=r*o*y*.85*u+vec3(1.,.66,.32)*.06*(1.-u); a+=yor(X,n)*vec3(.9,.85,1.); O=vec4(tum(mix(vec3(.078,.055,.17),a,os),X),1); }`],
    tom: [`layout(location=0) in vec4 v; out vec3 X; flat out float S; flat out float H; void main(){ H=v.z; vec2 o=v.xy*T.z+T.xy; X=vec3(o.x,bl(v.z),o.y); S=v.w; gl_Position=M*vec4(X,1); }`,
      `in vec3 X; flat in float S; flat in float H; out vec4 O; void main(){ vec3 a=S>253.?vec3(.8,.7,1.):mix(vec3(.2,.15,.4),vec3(.3,.23,.55),fract(S*.0731)); if(S<253.) a=mix(a,mix(vec3(.125,.09,.265),vec3(.36,.28,.66),smoothstep(26.,120.,H)),uz); a+=yor(X,vec3(0,1,0))*.75; O=vec4(tum(mix(vec3(.078,.055,.17),a,os),X),1); }`],
    yuza: [`layout(location=0) in vec2 v; uniform float Y; out vec3 X; void main(){ vec2 o=v*T.z+T.xy; X=vec3(o.x,Y,o.y); gl_Position=M*vec4(X,1); }`,
      `in vec3 X; uniform vec3 C; out vec4 O; void main(){ O=vec4(tum(C+yor(X,vec3(0,1,0))*.55,X),1); }`],
    yol: [`layout(location=0) in vec4 e; layout(location=1) in vec2 q; uniform float px; out vec3 X; out vec3 S; out vec4 Z; void main(){ float t=float(gl_VertexID&1),y=float(gl_VertexID>>1)*2.-1.; vec2 a=e.xy*T.z+T.xy,b=e.zw*T.z+T.xy,d=normalize(b-a+1e-4); int k=int(q.x); float r=k==1?24.:k==2?17.:k==3?12.:k==4?9.:k==9?14.:5.5; float w=max(r,px*(k==1?2.3:k==2?1.7:k==3?1.15:k==9?1.6:.62)); vec2 o=mix(a-d*w*.5,b+d*w*.5,t)+vec2(-d.y,d.x)*y*w*.5; float l=length(b-a); Z=vec4(mix(-w*.5,l+w*.5,t),y*w*.5,l,w*.5); X=vec3(o.x,k==9?.5:.7+(6.-min(q.x,6.))*.22,o.y); S=vec3(q.y+t*length(b-a),y,q.x); gl_Position=M*vec4(X,1); }`,
      `in vec3 X; in vec3 S; in vec4 Z; uniform float vq,px,us; out vec4 O; void main(){ int k=int(S.z+.5); if(us>0.&&k>2) discard; float zx=Z.x-clamp(Z.x,0.,Z.z); if(zx*zx+Z.y*Z.y>Z.w*Z.w) discard; vec3 a=k==9?vec3(.09,.17,.42):k==1?vec3(.46,.36,.86):k==2?vec3(.36,.27,.72):k==3?vec3(.25,.185,.52):vec3(.155,.115,.33);
if(us>0.){ O=vec4(a*us*(1.-smoothstep(tm.x,tm.y,distance(X,cam)/D)),1); return; } if(k<4&&T.w>0.){ float y=S.y>0.?1.:-1.,m=(k==1?70.:95.)*max(1.,px/5.),u=(S.x*y-vq*(k==1?26.:15.)*max(1.,px/9.))/m,id=floor(u),f=fract(u),q=step(.5,hs(vec2(id,y+float(k)*3.+T.w))),b=exp(-pow((f-.5)*(k==1?9.:14.),2.))*exp(-pow((abs(S.y)-.5)*3.4,2.))*q; a+=mix(vec3(1.,.8,.5),vec3(1.,.32,.14),step(0.,y))*b*.95; }
a+=yor(X,vec3(0,1,0))*.7; O=vec4(tum(a,X),1); }`],
    ustun: [`uniform vec4 Q; uniform vec2 yn; out vec2 W; void main(){ W=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)); gl_Position=M*vec4(Q.x+yn.x*W.x*Q.w,W.y*Q.z,Q.y+yn.y*W.x*Q.w,1); }`,
      `in vec2 W; uniform vec3 C; out vec4 O; void main(){ float x=abs(W.x); O=vec4(C*(exp(-x*x*90.)*1.1+exp(-x*x*9.)*.34)*smoothstep(1.,0.,x)*mix(1.,.3,W.y)*smoothstep(0.,.05,W.y),1); }`],
  };
  function boshla() {
    if (ok !== null) return ok; try { if (localStorage.hrTekis) { S3.yop = 1; return ok = false; } } catch { /* xotira yopiq */ }
    c = document.createElement('canvas'); c.className = 'd3'; c.setAttribute('aria-hidden', 'true'); g = c.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); if (!g) return ok = false;
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; GL.clear(); if (S) chiz(true); });
    try { for (const n in KOD) { const p = g.createProgram(); for (const [t, q] of [[g.VERTEX_SHADER, KOD[n][0]], [g.FRAGMENT_SHADER, nur + KOD[n][1]]]) { const s = g.createShader(t); g.shaderSource(s, umum + q); g.compileShader(s); g.attachShader(p, s); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p) || n); const u = {}; P[n] = { p, u: k => u[k] ??= g.getUniformLocation(p, k) }; } } catch (e) { console.warn('3D ochilmadi', e.message); return ok = false; }
    P.kv = vao([[new Int16Array([0, 0, 1024, 0, 0, 1024, 1024, 1024]), 2, g.SHORT]]); P.bosh = { v: g.createVertexArray(), b: [] }; tq = g.getExtension('EXT_disjoint_timer_query_webgl2'); return ok = true;
  }
  const vao = (A, bir) => { const v = g.createVertexArray(), b = []; g.bindVertexArray(v); A.forEach(([d, k, t], i) => { const q = g.createBuffer(); b.push(q); g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, t, false, 0, 0); if (bir) g.vertexAttribDivisor(i, 1); }); g.bindVertexArray(null); return { v, b }; };
  const och = v => { if (v) { g.deleteVertexArray(v.v); v.b.forEach(q => g.deleteBuffer(q)); } };

  // ── Plitkadan shaklga. Shu funksiya alohida oqimda ishlaydi (Worker): bitta bo'lakda 10 ming uy bor, sahifaning o'zida hisoblansa surish qotadi ──
  function ISH() {
    const yoy = q => { const o = [q[0], q[1]]; for (let i = 2; i < q.length; i += 2) o.push(o[i - 2] + q[i], o[i - 1] + q[i + 1]); return o; };
    const yuz2 = A => { let s = 0; const n = A.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; s += A[i] * A[j + 1] - A[j] * A[i + 1]; } return s / 2; };
    // Ko'pburchakni uchburchaklarga bo'lish (quloq kesish). A soat yo'nalishida emas: yuz2 > 0
    function quloq(A) { const n = A.length / 2, I = [...Array(n).keys()], o = [], kr = (a, b, q) => (A[b * 2] - A[a * 2]) * (A[q * 2 + 1] - A[a * 2 + 1]) - (A[b * 2 + 1] - A[a * 2 + 1]) * (A[q * 2] - A[a * 2]); let him = n * 3; while (I.length > 3 && him--) { let k = 0; for (let i = 0; i < I.length; i++) { const a = I[(i + I.length - 1) % I.length], b = I[i], q = I[(i + 1) % I.length]; if (kr(a, b, q) <= 0) continue; if (I.some(z => z !== a && z !== b && z !== q && kr(a, b, z) >= 0 && kr(b, q, z) >= 0 && kr(q, a, z) >= 0)) continue; o.push(a, b, q); I.splice(i, 1); k = 1; break; } if (!k) break; } for (let i = 1; i < I.length - 1; i++) o.push(I[0], I[i], I[i + 1]); return o; }
    const teng = A => { if (A.length > 2 && A[0] === A[A.length - 2] && A[1] === A[A.length - 1]) A.length -= 2; return A; };
    function yuzalar(Q, chek) { const o = []; for (const q of Q || []) { const A = teng(yoy(q)); if (A.length < 6 || A.length > chek || yuz2(A) <= 0) continue; for (const i of quloq(A)) o.push(A[i * 2], A[i * 2 + 1]); } return o.length ? new Int16Array(o) : null; }
    const yolV = (J, m1, cheg) => { const e = [], q = []; const qo = (k, Q) => { for (const r of Q || []) { const A = yoy(r); let u = 0; for (let i = 2; i < A.length; i += 2) { if (!cheg || cheg((A[i - 2] + A[i]) / 2, (A[i - 1] + A[i + 1]) / 2)) { e.push(A[i - 2], A[i - 1], A[i], A[i + 1]); q.push(k, u); } u += Math.hypot(A[i] - A[i - 2], A[i + 1] - A[i - 1]) * m1; } } }; qo(9, J.a); for (const k of [5, 4, 3, 2, 1]) qo(k, J.y[k]); return e.length ? [new Int16Array(e), new Float32Array(q)] : null; };
    function yasa(J, X, Y, FF, m1, MAY) { // 14-masshtab: bitta plitka ~1,8 km. FF — filiallar shu bo'lak birligida
      const U = [];
      for (const q of J.u) { const A = teng(yoy(q)); if (A.length < 6 || A.length > 130) continue; const s = yuz2(A), S_ = s * m1 * m1; if (S_ < 45) continue; let x = 0, y = 0; for (let i = 0; i < A.length; i += 2) { x += A[i]; y += A[i + 1]; } x /= A.length / 2; y /= A.length / 2; if (x < 0 || y < 0 || x >= 1024 || y >= 1024) continue;
        const a = Math.abs(Math.sin((X + x / 1024) * 127.1 + (Y + y / 1024) * 311.7) * 43758.5453) % 1, b = a * 97.13 % 1, H = S_ < 220 ? 4 + a * 4 : S_ < 700 ? 7 + a * 9 : S_ < 3000 ? 12 + a * b * 34 : 12 + a * 14; U.push([Math.min(252, Math.round(H * 4)), a * 250 | 0, A, x, y, S_]); }
      // Filial binosi: eng yaqin uy oqroq va chiroqlari yoniq, uzoqdan ham chiziladi
      for (const f of FF) { let e = 45 / m1, k = null; for (const u of U) { const d = Math.hypot(u[3] - f[0], u[4] - f[1]); if (d < e) { e = d; k = u; } } if (k) { k[1] = 255; k[5] = 1e9; } }
      // Kattasi oldin turadi: uzoqdagi bo'lakning bir pikselga ham yetmaydigan uylari chizilmaydi (nd, nt — MAY dagi har maydongacha nechtasi)
      U.sort((a, b) => b[5] - a[5]); const e = [], q = [], t = [], nd = [], nt = []; let m = MAY.length - 1;
      for (const [H, s, A, , , S_] of U) { while (S_ < MAY[m]) { nd[m] = e.length / 4; nt[m--] = t.length / 4; } const n = A.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; e.push(A[i], A[i + 1], A[j], A[j + 1]); q.push(H, s); } for (const i of quloq(A)) t.push(A[i * 2], A[i * 2 + 1], H, s); } while (m >= 0) { nd[m] = e.length / 4; nt[m--] = t.length / 4; }
      return { dev: [new Int16Array(e), new Uint8Array(q)], nd, tom: new Int16Array(t), nt, yol: yolV(J, m1), suv: yuzalar(J.s, 1200), bog: yuzalar(J.b, 600) };
    }
    return { yasa, yuzalar, yolV };
  }
  const MAY = [0, 70, 110, 160, 230, 330, 480, 700, 1000, 1500, 2300], asb = ISH(), yolQ = v => v && [vao([[v[0], 4, g.SHORT], [v[1], 2, g.FLOAT]], 1), v[0].length / 4], yuzQ = v => v && [vao([[v, 2, g.SHORT]]), v.length / 2];
  const yasa = ({ q, x, y }) => ({ z14: 1, x, y, dev: q.nd[0] ? vao([[q.dev[0], 4, g.SHORT], [q.dev[1], 2, g.UNSIGNED_BYTE]], 1) : null, nd: q.nd, tom: q.nt[0] ? vao([[q.tom, 4, g.SHORT]]) : null, nt: q.nt, yol: yolQ(q.yol), suv: yuzQ(q.suv), bog: yuzQ(q.bog), t: performance.now(), tug: performance.now() });
  // 12-masshtab: uylari hali kelmagan joylarda yirik ko'chalar. 4x4 katak, o'rnini 14-masshtab egallasa chizilmaydi
  const yasa12 = p => { const k = []; for (let i = 0; i < 16; i++) k.push(yolQ(asb.yolV({ a: p.d.j.a, y: { 1: p.d.j.y[1], 2: p.d.j.y[2], 3: p.d.j.y[3] } }, m1, (x, y) => (Math.max(0, Math.min(3, x / 256 | 0)) + Math.max(0, Math.min(3, y / 256 | 0)) * 4) === i))); return { x: p.x, y: p.y, k, suv: yuzQ(asb.yuzalar(p.d.j.s, 900)) }; };
  // Bo'lakni alohida oqim yuklaydi, ochadi va hisoblaydi; bu yerga tayyor sonlar keladi. Worker ochilmasa — shu yerning o'zida
  const KUT = new Map(); let ishchi = null;
  const ol14 = async (m, A, may) => { const r = await fetch(m.url, { headers: { 'X-TH-HR': '1' }, credentials: 'same-origin' }); if (!r.ok) throw Error(r.status); return A.yasa(await r.json(), m.x, m.y, m.FF, m.m1, may); };
  function bolak(x, y, tugadi) {
    const k = `14/${x}/${y}`, FF = F.map(f => [(f.mx * N14 - x) * 1024, (f.my * N14 - y) * 1024]).filter(f => f[0] > -60 && f[1] > -60 && f[0] < 1084 && f[1] < 1084), m = { k, x, y, FF, m1, iz: F.iz, url: location.origin + '/api/hr/map/' + k };
    if (ishchi === null) try { ishchi = new Worker(URL.createObjectURL(new Blob([`const A=(${ISH})(),MAY=${JSON.stringify(MAY)},ol14=${ol14};onmessage=async({data:m})=>{try{const q=await ol14(m,A,MAY);postMessage({k:m.k,x:m.x,y:m.y,iz:m.iz,q},[q.dev[0],q.dev[1],q.tom,...(q.yol||[]),q.suv,q.bog].filter(Boolean).map(v=>v.buffer))}catch(e){postMessage({k:m.k,xato:1})}}`], { type: 'text/javascript' })));
      ishchi.onmessage = ({ data: d }) => { const f = KUT.get(d.k); KUT.delete(d.k); f?.(d.xato ? null : d); }; ishchi.onerror = () => { ishchi = false; for (const f of KUT.values()) f(null); KUT.clear(); }; } catch { ishchi = false; }
    if (ishchi) { KUT.set(k, tugadi); ishchi.postMessage(m); } else ol14(m, asb, MAY).then(q => tugadi({ ...m, q }), () => tugadi(null));
  }
  const tash = q => { for (const v of [q.dev, q.tom]) och(v); for (const v of [q.yol, q.suv, q.bog, ...(q.k || [])]) if (v) och(v[0]); };

  // ── Kamera. K = { x, z — qarash nuqtasi (metr, O dan), d — masofa, a — burilish, p — egilish } ──
  const egil = d => { const t = Math.max(0, Math.min(1, (Math.log(d) - Math.log(700)) / (Math.log(16000) - Math.log(700)))); return .42 + t * .2; };
  const joy = (mx, my) => [(mx - O[0]) * m1 * 1024 * N14, (my - O[1]) * m1 * 1024 * N14];
  const nr = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, X3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ick = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let UV;
  function matr() {
    const cp = Math.cos(K.p), C = [K.x + Math.sin(K.a) * cp * K.d, Math.sin(K.p) * K.d, K.z + Math.cos(K.a) * cp * K.d], f = nr([C[0] - K.x, C[1], C[2] - K.z]), r = nr(X3([0, 1, 0], f)), u = X3(f, r), n = K.d * .08, e = K.d * 9, q = 1 / Math.tan(V), a = w / h, z = [-ick(r, C), -ick(u, C), -ick(f, C)]; CP = C; RT = r; UV = [r, u, f]; const A = q / a, B = (e + n) / (n - e), E = 2 * e * n / (n - e), [sx, sy] = sozla || [0, 0];
    M = new Float32Array([A * r[0] - sx * f[0], q * u[0] - sy * f[0], B * f[0], -f[0], A * r[1] - sx * f[1], q * u[1] - sy * f[1], B * f[1], -f[1], A * r[2] - sx * f[2], q * u[2] - sy * f[2], B * f[2], -f[2], A * z[0] - sx * z[2], q * z[1] - sy * z[2], B * z[2] + E, -z[2]]);
  }
  const pr = (x, y, z) => { const v = M[3] * x + M[7] * y + M[11] * z + M[15]; return v < K.d * .05 ? [-9999, -9999] : [((M[0] * x + M[4] * y + M[8] * z + M[12]) / v * .5 + .5) * w, (.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / v * .5) * h]; };
  const yer = (px, py) => { const q = Math.tan(V), a = (px / w * 2 - 1 - (sozla?.[0] || 0)) * q * w / h, b = (1 - py / h * 2 - (sozla?.[1] || 0)) * q, [r, u, f] = UV, d = [0, 1, 2].map(i => r[i] * a + u[i] * b - f[i]), t = CP[1] / Math.max(.05, -d[1]); return [CP[0] + d[0] * t, CP[2] + d[2] * t]; };
  // Filiallar bo'sh joyga (l, t, r, b) sig'adigan ko'rinish
  function sig(Q, [keng, tor]) {
    const o = sig1(Q, keng), esk = K; K = { ...o }; matr(); const yom = Q.some(f => { const [a, b] = joy(f.mx, f.my), [x, y] = pr(a, 0, b); return x !== -9999 && x < tor[0] - 10 && y < 460; }); K = esk; matr(); return yom ? sig1(Q, tor) : o;
  }
  // Hamma filial sig'adigan eng yaqin masofa bo'linib qidiriladi. Kamera orqasida qolgan filial (pr: -9999) — «sig'madi» degani
  function sig1(Q, [l, t, r, b]) {
    const J = Q.map(f => joy(f.mx, f.my)), X0 = J.reduce((s, q) => s + q[0], 0) / J.length, Z0 = J.reduce((s, q) => s + q[1], 0) / J.length, esk = K;
    const mos = d => { K = { x: X0, z: Z0, d, a: -.12, p: egil(d) }; let k = 9; for (let i = 0; i < 12; i++) { matr(); const E = J.map(q => pr(q[0], 0, q[1])); if (E.some(q => q[0] === -9999)) return null; const X = E.map(q => q[0]), Y = E.map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), dx = (l + r - x0 - x1) / 2, dy = (t + b - y0 - y1) / 2; k = Math.max((x1 - x0) / (r - l), (y1 - y0) / (b - t)); if (Math.hypot(dx, dy) < 1) break; const A = yer((x0 + x1) / 2, (y0 + y1) / 2), B = yer((x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy); K.x += A[0] - B[0]; K.z += A[1] - B[1]; } return k <= 1.01 ? K : null; };
    let d = 4200, o = mos(d), quyi = d; while (!o && d < 2e5) { quyi = d; o = mos(d *= 1.5); } if (o && d > 4200) for (let i = 0; i < 7; i++) { const q = Math.sqrt(quyi * o.d), e = mos(q); if (e) o = e; else quyi = q; }
    o ||= { x: X0, z: Z0, d: 42000, a: -.12, p: egil(42000) }; K = esk || { ...o }; matr(); return o;
  }

  // ── Chizish ──
  const YIR = 1;      // uy maydoni ekranda shuncha pikseldan kichik bo'lsa, chizilmaydi
  const rgb = { k: [1, .36, .1], n: [.52, .4, 1] };
  // Harakatda yengilroq, to'xtaganda to'liq sifatda chiziladi: [aniqlik, chet silliqligi]. Darajani video karta vaqti tanlaydi (sifat)
  const DAR = [[1, 4], [1, 2], [.85, 2], [.72, 2], [.6, 0]], NS = [];
  function nishon(i, W, H, n) {
    const k = [W, H, n].join(); if (NS[i]?.k === k) return NS[i]; const yasaF = s => { const f = g.createFramebuffer(), R = [[g.RGB8, g.COLOR_ATTACHMENT0], ...(s === n ? [[g.DEPTH_COMPONENT24, g.DEPTH_ATTACHMENT]] : [])].map(([q, a]) => { const r = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, r); g.renderbufferStorageMultisample(g.RENDERBUFFER, s, q, W, H); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferRenderbuffer(g.FRAMEBUFFER, a, g.RENDERBUFFER, r); return r; }); return { f, R }; };
    for (const q of NS[i]?.Q || []) { g.deleteFramebuffer(q.f); q.R.forEach(r => g.deleteRenderbuffer(r)); } const a = yasaF(n), b = n && W !== c.width ? yasaF(0) : null; return NS[i] = { k, Q: b ? [a, b] : [a], a: a.f, b: b?.f };
  }
  const kochir = (a, b, W, H, X, Y) => { g.bindFramebuffer(g.READ_FRAMEBUFFER, a); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, b); g.blitFramebuffer(0, 0, W, H, 0, 0, X, Y, g.COLOR_BUFFER_BIT, W === X ? g.NEAREST : g.LINEAR); };
  function kadr(har) {
    const dp = Math.min(2, Math.max(1, devicePixelRatio)), X = Math.round(w * dp), Y = Math.round(h * dp), [a, n] = DAR[har ? dar : 0], W = Math.round(X * a), H = Math.round(Y * a); if (c.width !== X || c.height !== Y) { c.width = X; c.height = Y; } toliq = !har;
    const N = nishon(har ? 1 : 0, W, H, n), s = tq && har && !gpuT && performance.now() - eskT > 60 ? g.createQuery() : null; if (s) g.beginQuery(tq.TIME_ELAPSED_EXT, s); g.bindFramebuffer(g.FRAMEBUFFER, N.a); chizK(W, H); if (N.b) { kochir(N.a, N.b, W, H, W, H); kochir(N.b, null, W, H, X, Y); } else kochir(N.a, null, W, H, X, Y); g.bindFramebuffer(g.FRAMEBUFFER, null);
    if (s) { g.endQuery(tq.TIME_ELAPSED_EXT); gpuT = 1; eskT = performance.now(); const kut_ = i => { if (g.isContextLost()) return; if (!g.getQueryParameter(s, g.QUERY_RESULT_AVAILABLE)) return i ? setTimeout(kut_, 12, i - 1) : (gpuT = 0); if (!g.getParameter(tq.GPU_DISJOINT_EXT)) sifatG(g.getQueryParameter(s, g.QUERY_RESULT) / 1e6); g.deleteQuery(s); gpuT = 0; }; setTimeout(kut_, 12, 40); }
  }
  function chizK(W, H) {
    const t = performance.now(), D = K.d;
    matr(); const px = 2 * Math.tan(V) * D / h, uz = Math.max(0, Math.min(1, (Math.log(D) - Math.log(4000)) / (Math.log(22000) - Math.log(4000)))), BM = 1 + 4.6 * uz, yaq = Math.max(0, Math.min(1, (3200 - D) / 2200)), nr_ = 240 + Math.max(0, D - 6500) * .04 - yaq * 120;
    g.viewport(0, 0, W, H); g.clearColor(.0706, .051, .157, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.depthMask(true);
    const TM = rej === 'uy' ? [1.3, 2.7] : [1.5, 3.6], T14 = [], T12 = [], S14 = m1 * 1024, kor = (x, z, s) => { let a = 0, b = 0, e = 0, d = 0, o = 0; for (const [i, j] of [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]]) { const q = [x + i, z + j], v = M[3] * q[0] + M[11] * q[1] + M[15], X = M[0] * q[0] + M[8] * q[1] + M[12], Y = M[1] * q[0] + M[9] * q[1] + M[13]; if (X < -v * 1.05) a++; if (X > v * 1.05) b++; if (Y < -v * 1.15) e++; if (Y > v * 1.05) d++; if (v < 0) o++; } return a < 5 && b < 5 && e < 5 && d < 5 && o < 5; };
    for (const q of GL.values()) { const s = q.z14 ? S14 : S14 * 4, [x, z] = q.z14 ? joy(q.x / N14, q.y / N14) : joy(q.x / 4096, q.y / 4096); q.X = x; q.Z = z; if (!kor(x, z, s)) continue; q.t = t; const u = Math.hypot(Math.max(0, Math.abs(CP[0] - x - s / 2) - s / 2), CP[1], Math.max(0, Math.abs(CP[2] - z - s / 2) - s / 2)); if (u > D * TM[1]) continue; q.u = u; (q.z14 ? T14 : T12).push(q); if (q.z14) { const y = (2 * Math.tan(V) * u / h) ** 2 * YIR; q.m = 0; while (q.m < MAY.length - 1 && MAY[q.m + 1] <= y) q.m++; } } T14.sort((a, b) => a.u - b.u);
    const FJ = F.map(f => { const [x, z] = joy(f.mx, f.my); return { x, z, f, r: f.n ? nr_ : nr_ * .55, k: f.n ? 1.4 : .7 }; });
    const lam = (x, z, s) => { const Q = FJ.map(f => [Math.hypot(f.x - x - s / 2, f.z - z - s / 2), f]).filter(q => q[0] < s * .71 + q[1].r * 4.5).sort((a, b) => a[0] - b[0]).slice(0, 6), A = new Float32Array(24), B = new Float32Array(18); Q.forEach(([, f], i) => { A.set([f.x, f.z, f.r, f.k], i * 4); B.set(f.f.k ? rgb.k : rgb.n, i * 3); }); return [A, B]; };
    for (const q of T14) q.L = lam(q.X, q.Z, S14); for (const q of T12) q.L = lam(q.X, q.Z, S14 * 4);
    const bilan = n => { const p = P[n]; g.useProgram(p.p); g.uniformMatrix4fv(p.u('M'), false, M); g.uniform3fv(p.u('cam'), CP); g.uniform1f(p.u('D'), D); g.uniform1f(p.u('BM'), BM); g.uniform1f(p.u('uz'), uz); g.uniform2f(p.u('tm'), ...TM); return p; }, plit = (p, q, s, jon) => { g.uniform4f(p.u('T'), q.X, q.Z, s, jon); { const u = sekin || !q.z14 ? 1 : Math.min(1, (t - q.tug) / 900); if (u < 1) kerak = 1; g.uniform1f(p.u('os'), 1 - (1 - u) ** 3); } g.uniform4fv(p.u('L'), q.L[0]); g.uniform3fv(p.u('LC'), q.L[1]); };
    let p = bilan('yuza'); const yuza = (q, s, v, Y, C) => { if (!v) return; plit(p, q, s, 0); g.uniform1f(p.u('Y'), Y); g.uniform3fv(p.u('C'), C); g.bindVertexArray(v[0].v); g.drawArrays(v[2] || g.TRIANGLES, 0, v[1]); }, YR = [.078, .055, .17], KV = [P.kv, 4, g.TRIANGLE_STRIP];
    g.disable(g.DEPTH_TEST); for (const q of T12) yuza(q, m1 * 4, KV, 0, YR); for (const q of T12) yuza(q, m1 * 4, q.suv, 0, [.075, .125, .3]); for (const q of T14) yuza(q, m1, KV, 0, YR); for (const q of T14) { yuza(q, m1, q.bog, 0, [.074, .085, .2]); yuza(q, m1, q.suv, 0, [.075, .125, .3]); }
    p = bilan('yol'); g.uniform1f(p.u('px'), px); g.uniform1f(p.u('us'), 0); g.uniform1f(p.u('vq'), sekin ? 0 : t / 1000 % 5000); const yolC = v => { g.bindVertexArray(v[0].v); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, v[1]); };
    for (const q of T12) { plit(p, q, m1 * 4, 0); q.k.forEach((v, i) => { if (v && !GL.has(`14/${q.x * 4 + i % 4}/${q.y * 4 + (i >> 2)}`)) yolC(v); }); } for (const q of T14) if (q.yol) { plit(p, q, m1, 1 + (q.x * 7 + q.y * 13) % 40); yolC(q.yol); }
    g.enable(g.DEPTH_TEST); g.clear(g.DEPTH_BUFFER_BIT); // Yaqini oldin, tom devordan oldin: orqada qolgani bo'yalmaydi
    p = bilan('tom'); for (const q of T14) if (q.tom && q.nt[q.m]) { plit(p, q, m1, 0); g.bindVertexArray(q.tom.v); g.drawArrays(g.TRIANGLES, 0, q.nt[q.m]); }
    p = bilan('dev'); for (const q of T14) if (q.dev) { const n = q.nd[D > 9000 ? Math.max(4, q.m) : q.m]; if (!n) continue; plit(p, q, m1, 0); g.bindVertexArray(q.dev.v); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n); }
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); if (uz > .05) { g.disable(g.DEPTH_TEST); p = bilan('yol'); g.uniform1f(p.u('px'), px); g.uniform1f(p.u('us'), uz * .95); g.blendEquation(g.MAX); for (const q of T14) if (q.yol) { plit(p, q, m1, 0); yolC(q.yol); } g.enable(g.DEPTH_TEST); g.blendEquation(g.FUNC_ADD); } p = bilan('ustun'); g.bindVertexArray(P.bosh.v); g.uniform2f(p.u('yn'), RT[0], RT[2]); for (const f of FJ) { const k = f.f.n ? 1 : .55; g.uniform4f(p.u('Q'), f.x, f.z, bal(f.f), Math.max(16, px * 17) * k * (f.f.n ? 1.5 : 1)); g.uniform3fv(p.u('C'), f.f.k ? [1, .42, .14] : f.f.n ? [.66, .55, 1] : [.4, .31, .8]); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); } g.depthMask(true); g.bindVertexArray(null);
  }
  // Ustun balandligi ekranda doim bir xil ko'rinadi: ochiq o'rin ko'p joyda balandroq
  const bal = f => 2 * Math.tan(V) * K.d / h * (f.n ? 46 + Math.min(8, f.n) * 6 : 26);

  // ── Plitka navbati: avval filiallar atrofi, keyin ko'rinib turgan qolgan joy ──
  function navbat(K_) {
    const J = K_?.d ? K_ : K, S14 = m1 * 1024, r = Math.max(2600, Math.min(9000, J.d * (rej === 'uy' ? .95 : 1.5))), x0 = O[0] * N14, y0 = O[1] * N14, T = [], cx = x0 + J.x / S14, cy = y0 + J.z / S14, n = Math.ceil(Math.max(r, J.d * .9) / S14) + 1, FT = F.map(f => [f.mx * N14, f.my * N14]);
    for (let x = Math.floor(cx - n); x <= cx + n; x++) for (let y = Math.floor(cy - n); y <= cy + n; y++) { const a = x + .5, b = y + .5, m = Math.hypot(a - cx, b - cy), f = Math.min(99, ...FT.map(q => Math.hypot(q[0] - a, q[1] - b))); T.push([J.d > 9000 ? f + m * .25 : m, x, y]); }
    T.sort((a, b) => a[0] - b[0]); NAV = T.slice(0, J.d > 9000 ? 170 : 130).map(q => [14, q[1], q[2]]); const k12 = new Set(); for (const [, x, y] of T) k12.add((x >> 2) + '/' + (y >> 2)); NAV.unshift(...[...k12].slice(0, 40).map(q => [12, ...q.split('/').map(Number)])); NAV = NAV.filter(q => !GL.has(q.join('/'))); yukla();
  }
  const TAYYOR = [];
  function yukla() { while (YUK.size < 10 && NAV.length) { const q = NAV.shift(), k = q.join('/'); if (GL.has(k) || YUK.has(k)) continue; YUK.add(k); if (q[0] === 14) { bolak(q[1], q[2], d => { YUK.delete(k); if (!d) qayta(); else if (d.iz === F.iz) TAYYOR.push([k, d]); else qayta(300); sorov(); yukla(); }); continue; } const b = () => { YUK.delete(k); const p = PLT.get(k); if (p?.d) TAYYOR.push([k, p]); sorov(); yukla(); }, p = plitka(...q, b); if (p.d) queueMicrotask(b); else if (p.x) { YUK.delete(k); qayta(); } else setTimeout(() => { if (YUK.delete(k)) { qayta(); yukla(); } }, 12000); } }
  let qy = 0; const qayta = (ms = 21000) => { qy ||= setTimeout(() => { qy = 0; if (ok && c.isConnected) navbat(); }, ms); };      // kelmagan bo'lak keyinroq yana so'raladi
  function qur() { const t = performance.now(); let n = 0; while (TAYYOR.length && performance.now() - t < (yurdi() ? 2 : 7)) { const [k, p] = TAYYOR.shift(); if (GL.has(k)) continue; GL.set(k, p.q ? yasa(p) : yasa12(p)); n++; } if (GL.size > PMAX) for (const [k, q] of [...GL].sort((a, b) => a[1].t - b[1].t).slice(0, GL.size - PMAX)) { tash(q); GL.delete(k); } return n; }

  // ── Sikl: kerak bo'lgandagina chizadi. Mashinalar chirog'i soniyasiga 24 kadr, bir daqiqa tegilmasa to'xtaydi ──
  const yurdi = () => !!(uchT || maq || otil) || performance.now() - oxHar < 90;
  let kerak = 0, qoplama = null; const sorov = () => { kerak = 1; kut ||= requestAnimationFrame(sikl); };
  function sikl(t) {
    kut = 0; if (!ok || !c.isConnected || !K) return; if (document.hidden) return; let q = 0; const dt = Math.min(50, Math.max(1, t - (sikl.t || t))); sikl.t = t;
    // G'ildirak va tugma: masofa maqsadga mayin yetib boradi; qo'yib yuborilgan xarita sekinlashib to'xtaydi
    if (maq) { const u = 1 - Math.exp(-dt / 85), k = Math.exp(maq.q * u); maq.q *= 1 - u; const d = K.d; yaqin(k, maq.x, maq.y); q = 1; if (Math.abs(maq.q) < .004 || d === K.d) { maq = null; navbat(); } }
    if (otil) { K.x = chekX(K.x + otil[0] * dt); K.z = chekX(K.z + otil[1] * dt); const u = Math.exp(-dt / 210); otil[0] *= u; otil[1] *= u; q = 1; if (Math.hypot(...otil) < K.d * 2e-5) { otil = null; navbat(); } }
    if (uchT) { const u = Math.min(1, (t - uchT.t) / uchT.d), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, A = uchT.a, B = uchT.b; for (const k of ['x', 'z', 'a', 'p']) K[k] = A[k] + (B[k] - A[k]) * e; K.d = Math.exp(Math.log(A.d) + (Math.log(B.d) - Math.log(A.d)) * e); q = 1; if (u >= 1) { const f = uchT.f; uchT = null; navbat(); f?.(); } }
    if (uchT || q) oxHar = t; if (TAYYOR.length && qur()) kerak = 1; const har = t - oxHar < 140, jon = !sekin && rej === 'uy' && !ogir && K.d < 6000 && t - tinch < 45000 && !document.querySelector('#ov:not([hidden])');
    if (q || kerak || har || !toliq || jon && t - oxirgi > 25) { const f = t - oxirgi; oxirgi = t; kerak = 0; kadr(har); qoplama?.(1); sifat(f, har); }
    if (uchT || maq || otil || har || !toliq || TAYYOR.length || jon || kerak) kut ||= requestAnimationFrame(sikl);
  }
  // Sifat darajasi: bitta kadr video kartada 11 ms dan oshmasin (soniyasiga 60 kadr). O'lchab bo'lmasa — kadrlar oralig'idan. Eng past darajada ham ulgurmasa — tekis xarita
  let ogir = false, nG = 0; const sifatG = ms => { gpu = nG++ ? gpu * .7 + ms * .3 : ms; if (nG < 4) return; if (gpu > 14 && dar < DAR.length - 2) { dar++; nG = 0; } else if (gpu < 5.5 && dar > 0) { dar--; nG = 0; } };
  function sifat(f, har) { if (!har || f > 400) return; olchov.push(f); if (olchov.length < 24) return; const o = olchov.sort((a, b) => a - b)[12]; olchov = []; if (o > 90 && dar === DAR.length - 1) { ok = false; S3.yop = 1; chiz(true); } else if (o > 24 && dar < DAR.length - 1 && !(tq && gpu && gpu < 8)) dar++; ogir = o > 40; }
  const chekX = v => Math.max(-4e4, Math.min(4e4, v)), yaqin = (k, x, y) => { matr(); const a = yer(x, y); K.d = Math.max(320, Math.min(Math.max(42000, S3.b?.d || 0), K.d / k)); K.p = egil(K.d); matr(); const b = yer(x, y); K.x = chekX(K.x + a[0] - b[0]); K.z = chekX(K.z + a[1] - b[1]); matr(); }, toxta = () => { uchT = maq = otil = tezl = null; };
  const uchir = (b, d, f) => { toxta(); tinch = performance.now(); if (sekin || !d) { K = { ...b }; uchT = null; navbat(); sorov(); f?.(); return; } uchT = { a: { ...K }, b, t: performance.now(), d, f }; navbat(b); sorov(); };
  for (const e of ['pointermove', 'keydown', 'wheel']) addEventListener(e, () => { const t = performance.now(), u = t - tinch > 60000; tinch = t; if (u && ok && c?.isConnected) sorov(); }, { passive: true }); document.addEventListener('visibilitychange', () => { if (!document.hidden && ok && c?.isConnected) sorov(); });

  const asos = (Q, orta) => { const iz = Q.map(f => f.id + f.mx + f.my).join(); if (!O || !orta && Math.hypot(...joy(Q[0].mx, Q[0].my)) > 60000) { O = [Q.reduce((s, f) => s + f.mx, 0) / Q.length, Q.reduce((s, f) => s + f.my, 0) / Q.length]; m1 = R / Math.cosh(Math.PI * (1 - 2 * O[1])) / N14 / 1024; } if (F.iz !== iz) { for (const [k, q] of GL) if (q.z14) { tash(q); GL.delete(k); } } F = Q; F.iz = iz; };
  const qoy = e => { if (c.parentNode !== e) e.prepend(c); w = e.clientWidth; h = e.clientHeight; };
  return {
    // Filiallar juda tarqoq bo'lsa (bir necha shahar), uylar ko'rinmaydi: tekis xarita qulay
    bor: Q => { if (!Q.length || boshla() === false) return false; const X = Q.map(f => MX(f.lng)), Y = Q.map(f => MY(f.lat)); return Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) / KM(41.3) < 38; },
    mumkin: () => ok !== false || S3.yop, almash() { try { if (localStorage.hrTekis) { delete localStorage.hrTekis; ok = c ? true : null; } else { localStorage.hrTekis = 1; ok = false; } } catch { ok = !ok; } S3.yop = ok === false; K = null; rej = ''; },
    uy(e, Q, chek, f) { asos(Q); const yangi = rej !== 'uy' || c.parentNode !== e; rej = 'uy'; sozla = null; qoy(e); qoplama = f; S3.b = sig(Q, chek); if (yangi) { const b = S3.b, oldin = S3.k && K.d < 2500; if (!oldin) K = { ...b, d: b.d * 1.35, p: Math.min(1.1, b.p + .16), a: b.a - .18 }; S3.k = 1; uchir({ ...b }, oldin ? 900 : 1500); } sorov(); },
    yangila(Q) { asos(Q); sorov(); },
    olcham(e, chek) { toxta(); qoy(e); S3.b = sig(F, chek); K = { ...S3.b }; matr(); navbat(); sorov(); },
    qayt: () => uchir({ ...S3.b }, 900), joyida: () => !S3.b || !!uchT || Math.hypot(K.x - S3.b.x, K.z - S3.b.z) < S3.b.d * .04 && Math.abs(Math.log(K.d / S3.b.d)) < .06 && Math.abs(K.a - S3.b.a) < .05,
    ekr: (x, y) => pr(...(q => [q[0], 0, q[1]])(joy(x, y))), ustun: f => { const [x, z] = joy(f.mx, f.my), a = pr(x, 0, z), b = pr(x, bal(f), z); return a[1] - b[1]; }, uzoq: (x, y) => { const [a, b] = joy(x, y); return Math.hypot(a - CP[0], CP[1], b - CP[2]) / K.d; },
    sur(a, b) { uchT = maq = otil = null; matr(); const p = yer(...a), q = yer(...b), t = performance.now(), X = chekX(K.x + p[0] - q[0]), Z = chekX(K.z + p[1] - q[1]), d = Math.max(6, t - (tezl?.t || t - 16)), u = d > 80 ? 1 : .35; tezl = { t, x: (tezl?.x || 0) * (1 - u) + (X - K.x) / d * u, z: (tezl?.z || 0) * (1 - u) + (Z - K.z) / d * u }; K.x = X; K.z = Z; matr(); oxHar = t; sorov(); clearTimeout(S3.n); S3.n = setTimeout(navbat, 120); },
    // Sichqoncha qo'yib yuborildi: harakatda bo'lsa, xarita ozgina sirpanib to'xtaydi
    qoyib() { const q = tezl; tezl = null; if (!q || sekin || performance.now() - q.t > 60) return; const s = Math.hypot(q.x, q.z), eng = K.d * .0022; if (s < K.d * 6e-5) return; const k = Math.min(1, eng / s); otil = [q.x * k, q.z * k]; sorov(); }, ushla() { toxta(); },
    bur(dx) { toxta(); K.a -= dx / 380; matr(); oxHar = performance.now(); sorov(); clearTimeout(S3.n); S3.n = setTimeout(navbat, 200); },
    katta(k, x, y) { uchT = otil = null; const q = (maq?.q || 0) + Math.log(k); if (sekin) { yaqin(k, x, y); clearTimeout(S3.n); S3.n = setTimeout(navbat, 120); } else maq = { q: Math.max(-2.2, Math.min(2.2, q)), x, y }; sorov(); },
    // Filial bosilsa, kamera o'sha mahallaga boradi, keyin sahifa ochiladi: tepasida shu mahalla turadi
    bor2(f, tugadi) { const [x, z] = joy(f.mx, f.my); uchir({ x, z, d: 1500, a: K.a, p: .5 }, 650, tugadi); },
    mahalla(e, f, { ox = .22, oy = 0, d = 620, p = .5 } = {}) { const q = { ...f, mx: MX(f.lng), my: MY(f.lat) }; if (!O) asos([q]); if (!F.length) F = [q]; if (!F.some(a => a.id === f.id)) F = [...F, q]; rej = 'fil'; qoplama = null; toxta(); qoy(e); sozla = [ox * 2, -oy * 2]; const [x, z] = joy(q.mx, q.my), a = K && K.d < 2500 ? K.a : -.12; K = { x, z, d, a, p }; e.classList.add('u3'); matr(); navbat(); sorov(); },
    soni: () => ({ plitka: GL.size, navbat: NAV.length + YUK.size + TAYYOR.length, d: K?.d, dar, toliq, gpu: +gpu.toFixed(1), uy: [...GL.values()].reduce((s, q) => s + (q.nt?.[0] || 0), 0) }), kadr,
  };
})();
