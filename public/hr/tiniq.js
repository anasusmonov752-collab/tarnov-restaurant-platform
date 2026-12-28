// ── TINIQ OYNA (2026-12-28): AI rekruterning birinchi ekrani ──
// Haqiqat: ariza bergan odam — notanish. AI gaplashgan sari u tanilib boradi. Shuning uchun har nomzod yo'l-yo'l shisha ortida turadi:
// nechta savolga javob bergan bo'lsa, shishasi shuncha tiniq. Talabga mos odam butunlay ochiq.
// Bitta WebGL2 chizuvchi: shisha sinishi, xiralik, yorug'lik va poldagi aks.
const TINIQ = (() => {
  const VS = `#version 300 es
  layout(location=0) in vec4 r; layout(location=1) in vec4 p; layout(location=2) in vec4 s; uniform vec2 uR; uniform float uM,uF; out vec2 q; flat out vec2 z; flat out vec4 P; flat out vec4 Q; out float yd;
  void main(){ vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1); z=r.zw; P=p; Q=s; vec2 o; if(uM<.5){ q=mix(vec2(-1.),r.zw+1.,k); o=r.xy+q; yd=0.; } else { yd=k.y*uF; q=vec2(mix(-1.,r.z+1.,k.x),r.w-yd); o=vec2(r.x+q.x,r.y+r.w+3.+yd); } gl_Position=vec4(o/uR*2.-1.,0,1); gl_Position.y*=-1.; }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DArray; uniform sampler2DArray uT; uniform float uM,uF,uV,uL,uB,uH; uniform vec3 uK; in vec2 q; flat in vec2 z; flat in vec4 P; flat in vec4 Q; in float yd; out vec4 o;
  vec3 ol(vec2 u,float l){ return textureLod(uT,vec3(clamp(u,.004,.996),P.y),l+uB).rgb; }
  void main(){
    vec2 h=z*.5, d=abs(q-h)-h+min(5.,z.x*.3); float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-min(5.,z.x*.3), a=uM<.5?clamp(.5-sd,0.,1.):clamp(min(q.x,z.x-q.x)+.5,0.,1.); if(a<=0.) discard;
    float m=1.-P.x; vec2 w=q-uK.xy; m*=1.-.72*uK.z*exp(-dot(w,w)/5200.);
    if(Q.x>.5){ float b=fract(uV*.13+Q.y), y=q.y/z.y; m*=1.-.6*smoothstep(.22,0.,abs(y-b*1.5+.25)); }          // AI shu odam bilan gaplashyapti: tiniqlik to'lqini o'tadi
    float am=smoothstep(.02,.7,m), rb=11., l=fract((q.x-h.x)/rb)-.5, pw=uH*.75; vec2 u=vec2((q.x-h.x+l*am*uH*.2)/pw+.5,.5+(q.y-h.y)/uH*(uH/z.y));
    float bl=m*4.4+(uM>.5?1.6+yd/uF*2.:0.), t=exp2(bl)*1.1; vec3 c=vec3(0); if(bl<.12) c=ol(u,0.); else { vec2 e=vec2(t/384.,t/512.); float g=0.; for(int i=0;i<9;i++){ vec2 k=vec2(i%3-1,i/3-1); float n=exp(-.7*dot(k,k)); c+=ol(u+k*e,bl)*n; g+=n; } c/=g; }
    float Y=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(Y),P.w*.75); c=mix(c,vec3(.93,.95,.97),m*m*.5+P.w*.22*m);
    c*=mix(1.,.8+.3*(1.-4.*l*l),am*.8); c+=(smoothstep(.13,0.,abs(l+.3))*.3-smoothstep(.42,.5,abs(l))*.16)*am;
    float f=(q.x+Q.z)*.62+q.y*.5-uL; c+=(smoothstep(90.,0.,abs(f))*.11+smoothstep(26.,0.,abs(f-150.))*.1)*(.25+.75*am);                    // derazadan tushgan yorug'lik
    c=mix(c,vec3(1),smoothstep(2.2,.4,q.x)*.75+smoothstep(2.2,.4,q.y)*.6); c*=1.-.3*smoothstep(3.,.3,z.x-q.x);
    c=mix(c,vec3(1),Q.w*.1*am);
    if(uM>.5) a*=.3*pow(1.-yd/uF,1.7); o=vec4(clamp(c,0.,1.)*a,a);
  }`;
  let cv, gl, pr, U, buf, T = null, TW = 384, TH = 512, qat = new Map(), nis = new Map(), bosh = 0, sig = '', E = [], raf = 0, eski = 0, mx = -1, my = -1, kz = 0, jon = false, yor = 0, boshV = 0, api = {};
  const sil = matchMedia('(prefers-reduced-motion: reduce)'), DPR = () => Math.min(2, devicePixelRatio || 1);
  function tay() {
    if (gl) return true; cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return false;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; }; pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    U = Object.fromEntries(['uR', 'uM', 'uF', 'uV', 'uL', 'uB', 'uH', 'uK', 'uT'].map(k => [k, gl.getUniformLocation(pr, k)])); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    cv.addEventListener('webglcontextlost', () => { gl = null; T = null; sig = ''; qat.clear(); }); return true;
  }
  // Suratlar bitta qatlamli teksturaga: 3:4, yuz tepada
  function rasmlar(R) {
    const s = R.map(x => x.k).join('|'); if (s === sig && T) return; sig = s; if (T) gl.deleteTexture(T); const n = Math.max(1, R.length); TW = n > 70 ? 192 : 384; TH = TW / 3 * 4; T = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(TH)) + 1, gl.RGBA8, TW, TH, n); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    { const o = new Uint8Array(TW * TH * 4).fill(255); for (let i = 0; i < o.length; i += 4) { const y = i / o.length; o[i] = 226 - y * 26; o[i + 1] = 231 - y * 24; o[i + 2] = 237 - y * 20; } for (let i = 0; i < n; i++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TW, TH, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }      // surat kelguncha — och shisha, qora emas
    qat = new Map(R.map((x, i) => [x.k, i])); const t0 = T, c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d', { willReadFrequently: true }); let mt = 0; const mip = () => { clearTimeout(mt); mt = setTimeout(() => { if (T !== t0 || !gl) return; gl.bindTexture(gl.TEXTURE_2D_ARRAY, T); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); yur(); }, 40); };
    R.forEach((x, i) => { const im = new Image(), zax = x.zax; im.onload = () => { if (T !== t0 || !gl) return; const W = im.naturalWidth || 300, H = im.naturalHeight || 300; nis.set(x.k, W / H); const k = Math.max(TW / W, TH / H); g.drawImage(im, (TW - W * k) / 2, (TH - H * k) * .2, W * k, H * k); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TW, TH, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); mip(); }; im.onerror = () => { if (zax && im.src !== zax) im.src = zax; }; im.src = x.url; });
  }
  const yum = (a, b, dt, v) => Math.abs(b - a) < .0008 ? b : a + (b - a) * (1 - Math.exp(-dt / v));
  /** Kengliklar: tiniq odam keng, notanish — ingichka; ko'rsatilgani va ochilgani suriladi */
  function maqsad(W, H, g) {
    const och = E.find(e => e.och), pw = H * .75, n = E.length; let bosh1 = W - g * (n - 1); if (och) { och.W = Math.min(W * .83 - och.ich, (H + 9) * Math.max(.5, nis.get(och.k) || .75));      // oyna suratning o'z shaklida: hech bir cheti kesilmaydi
       bosh1 -= och.W + och.ich + g; }
    const Q = E.filter(e => e !== och), us = Q.findIndex(e => e.us); Q.forEach((e, i) => { const y = us < 0 ? 9 : Math.abs(i - us); e.og = och ? (e.yon ? 4 : e.mos ? 1.6 : 1) : e.mos ? 11 : e.c > .7 ? 1.25 : 1; e.min = Math.min(4, bosh1 * .28 / n); e.eng = och ? 64 : pw; e.qo = y === 0 ? Math.min(och ? 120 : 190, pw, bosh1 * .35) : y === 1 ? Math.min(58, bosh1 * .11) : y === 2 ? Math.min(30, bosh1 * .06) : 0; });
    let qol = bosh1, F = Q.slice(); for (const e of Q) e.W = 0; for (let k = 0; k < 6 && F.length; k++) { const s = F.reduce((a, e) => a + e.og, 0), b = F.map(e => [e, qol * e.og / s]).filter(([e, w]) => w > e.eng || w < Math.max(e.min, e.qo)); if (!b.length) { for (const e of F) e.W = qol * e.og / s; break; } for (const [e, w] of b) { e.W = w > e.eng ? e.eng : Math.max(e.min, e.qo); qol -= e.W; } F = F.filter(e => !e.W); }
  }
  function kadr(v) {
    raf = 0; if (!cv?.isConnected || !gl || document.hidden) return; const dt = Math.min(60, v - eski || 16); eski = v; const K = cv.parentElement, W = K.clientWidth, H = K.clientHeight, D = DPR(), FL = parseFloat(getComputedStyle(K).getPropertyValue('--pol')) || 70, cw = Math.round((W + 40) * D), ch = Math.round((H + FL + 24) * D); if (!W || !H) return; if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; cv.style.cssText = `left:-20px;top:-20px;width:${W + 40}px;height:${H + FL + 24}px`; }
    const p = boshV ? Math.min(1, (v - boshV) / 2600) : 1, oc = E.find(e => e.och), g = Math.min(E.length > 26 ? 3 : 5, (oc ? W * .16 : W) / E.length * .4); maqsad(W, H, g); let tin = p === 1, x = 0; if (p === 1) boshV = 0; const I = new Float32Array(E.length * 12), kech = p < 1 ? W / E.length - g : 0;
    E.forEach((e, i) => {
      const t = p < 1 ? Math.min(1, Math.max(0, (p - e.nav * .62) / .34)) : 1, tt = t * t * (3 - 2 * t), Wm = p < 1 ? Math.min(kech, H * .75) + (e.W - Math.min(kech, H * .75)) * tt : e.W, cm = e.och ? 1 : (e.us ? Math.max(e.c, Math.min(1, e.c + .3)) : e.c) * tt; e.w = e.w == null || p < 1 ? Wm : yum(e.w, Wm, dt, 95); e.v = e.v == null ? 0 : yum(e.v, cm, dt, 130); e.u = yum(e.u || 0, e.us || e.och ? 1 : 0, dt, 90); if (Math.abs(e.w - Wm) > .1 || Math.abs(e.v - cm) > .004 || Math.abs(e.u - (e.us || e.och ? 1 : 0)) > .01) tin = false;
      e.x = x; const ko = 5 * e.v + 4 * e.u; I.set([x + 20, 20 - ko, e.w, H + ko, e.v, qat.get(e.k) ?? 0, 0, e.jim ? 1 : 0, e.gap ? 1 : 0, (i * .37) % 1, x, e.u], i * 12); x += e.w + g + (e.och ? Math.max(0, e.ich * (e.w / e.W)) + g : 0);
    });
    kz = yum(kz, mx >= 0 && !E.some(e => e.och) ? 1 : 0, dt, 120); yor = yum(yor, (mx < 0 ? W * .5 : mx) * .5 + W * .22, dt, 420); if (kz > .01 && kz < .99) tin = false;
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(pr); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, I, gl.DYNAMIC_DRAW); gl.uniform2f(U.uR, W + 40, H + FL + 24); gl.uniform1f(U.uF, FL); gl.uniform1f(U.uV, v / 1000); gl.uniform1f(U.uL, yor); gl.uniform1f(U.uB, Math.max(0, Math.log2(TH / (H * D)))); gl.uniform1f(U.uH, H);
    const us = E.find(e => e.us); gl.uniform3f(U.uK, us ? mx - us.x : -999, my, kz); for (const m of [1, 0]) { gl.uniform1f(U.uM, m); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, E.length); }
    api.har?.(E, { W, H, p }); jon = !sil.matches && E.some(e => e.gap); if (!tin) yur(); else if (jon) setTimeout(yur, 33);
  }
  const yur = () => { raf ||= requestAnimationFrame(kadr); };
  /** qo'y(joy, odamlar, har): odam = { k, url, zax, c: 0..1, mos, gap, jim, och, ich, nav } */
  function qoy(joy, Q, o = {}) {
    if (!tay()) return false; const M = new Map(E.map(e => [e.k, e])); E = Q.map(x => { const e = M.get(x.k) || {}; return Object.assign(e, { us: false }, x); }); rasmlar(Q.slice().sort((a, b) => a.k < b.k ? -1 : 1)); joy.prepend(cv); api = o; if (o.oyna && !sil.matches) { boshV = performance.now(); E.forEach(e => { e.v = 0; e.w = null; }); } else if (sil.matches) E.forEach(e => { e.w = null; e.v = e.c; });
    if (!joy._t) { joy._t = 1; joy.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = joy.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; const h = qaysi(mx, my), u = E.find(x => x.us); if (h !== u) { if (u) u.us = false; if (h && !h.och) h.us = true; } joy.style.cursor = h && !h.och ? 'pointer' : ''; yur(); }); joy.addEventListener('pointerleave', () => { mx = my = -1; E.forEach(e => e.us = false); yur(); }); joy.addEventListener('click', e => { if (e.target !== joy && e.target !== cv) return; const r = joy.getBoundingClientRect(), h = qaysi(e.clientX - r.left, e.clientY - r.top); if (h && !h.och) api.bos?.(h.k); }); }
    eski = performance.now(); yur(); return true;
  }
  const qaysi = (x, y) => y < 0 || y > cv.parentElement.clientHeight ? null : E.find(e => x >= e.x - 2 && x < e.x + e.w + 3) || null;
  document.addEventListener('visibilitychange', yur); addEventListener('resize', yur);
  return { qoy, yur, korsat: k => { E.forEach(e => e.us = e.k === k); yur(); }, get E() { return E; } };
})();
