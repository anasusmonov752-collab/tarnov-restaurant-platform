// ── LAYLO KO'RINISHI (2026-12-30, Anas tasdiqlagan): ichida rang oqadigan tirik opal, ikki ko'zi bor ──
// Kayfiyati ishdan kelib chiqadi: tinglaydi, o'qiyapti (ko'zi pastda), xursand (tilla), xavotirda (ko'k). Nomzodlar atrofida halqada aylanadi.
// Kutubxonasiz WebGL2. Sekin kompyuterda aniqligi o'zi pasayadi, WebGL bo'lmasa tayyor rasmi turadi, ekran ko'rinmasa to'xtaydi.
const OPAL = (() => {
  // kl: kulgi, qv: ko'z qiyaligi (xavotir), oc: ko'z ochiqligi, eg: yonga egilish, sq: cho'kish, gx/gy: nigoh, is: iliqlik, nr: nur, kt: ko'z kattaligi
  const KAYF = {
    tingla:  { oc:1.00, kl:0,   qv:0, eg:-.10, sq:0,    gx:-.34, gy:.02,  is:.66, nr:1.0,  kt:1.08 },
    oqi:     { oc:.60,  kl:0,   qv:0, eg:.03,  sq:.02,  gx:-.36, gy:-.34, is:.30, nr:.90,  kt:1.0 },
    xursand: { oc:1.0,  kl:.92, qv:0, eg:-.15, sq:-.05, gx:-.22, gy:.10,  is:1.0, nr:1.25, kt:1.12 },
    xavotir: { oc:.92,  kl:0,   qv:1, eg:.15,  sq:.08,  gx:-.34, gy:-.05, is:.0,  nr:.80,  kt:1.02 }
  };
  const VS = `#version 300 es
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
  const FS = `#version 300 es
  precision highp float; out vec4 O; uniform vec2 R; uniform float T,oc,kl,qv,eg,sq,gx,gy,is,nr,kt,yum;
  float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
  mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  vec3 ich(vec3 p){p.xy=r2(-eg)*p.xy;float s=1.-sq;p.y=(p.y+sq*.35)/s;p.xz*=sqrt(s);return p;}
  float M(vec3 p){p=ich(p);float w=.022*sin(p.x*1.7+T*.9)*sin(p.y*1.5-T*.7)+.018*sin(p.z*1.6+p.x*1.2+T*.8)+.014*sin(p.y*2.+T*1.1);
    p.y*=p.y<0.?1.03:.99; return length(p*vec3(.965,1.03,1.))-1.-w;}
  vec3 N(vec3 p){vec2 e=vec2(.004,0);return normalize(vec3(M(p+e.xyy)-M(p-e.xyy),M(p+e.yxy)-M(p-e.yxy),M(p+e.yyx)-M(p-e.yyx)));}
  vec3 pal(float t){ t=clamp(t,0.,1.); vec3 il=mix(mix(mix(vec3(.05,.20,1.),vec3(.98,.26,.34),smoothstep(.10,.44,t)),vec3(1.,.50,.18),smoothstep(.38,.66,t)),vec3(1.,.80,.36),smoothstep(.60,.95,t));
    vec3 sv=mix(mix(vec3(.02,.09,.62),vec3(.06,.30,1.),smoothstep(0.,.45,t)),vec3(.40,.78,1.),smoothstep(.45,1.,t)); return mix(sv,il,is); }
  // silliq oqim: chiziqsiz, sinuslar bilan buralgan soha
  vec3 oqim(vec3 q,float k){ q.xz=r2(T*.13+k)*q.xz; for(int i=0;i<3;i++){float f=1.35+float(i)*.75; q+=.42/f*1.5*sin(q.yzx*f+vec3(T*.31,-T*.23,T*.27)+k*2.1);} return q; }
  vec3 muh(vec3 d){ // atrofdagi yumshoq yorug'lik panellari
    float a=smoothstep(.80,.97,dot(d,normalize(vec3(-.55,.78,.42)))); float b=smoothstep(.90,.985,dot(d,normalize(vec3(.92,.18,.32)))); float t=smoothstep(-.4,1.,d.y);
    return vec3(1.)*a*1.25+vec3(.75,.82,1.)*b*.7+mix(vec3(.05,.08,.35),vec3(.42,.52,1.),t)*.38; }
  vec2 koz(vec2 q,float sd){ q=r2(sd*(qv*.36))*q; float w=mix(.072,.112,kl)*kt*(1.+.12*qv),hh=max(mix(.180,.128,kl)*oc*kt*(1.-.26*qv),w*.62);
    vec2 d=abs(q)-vec2(w,hh)+min(w,hh); float cap=length(max(d,0.))+min(max(d.x,d.y),0.)-min(w,hh);
    vec2 z=q-vec2(0.,.062*kl*kt); float hz=max(hh-.062*kl*kt,w*.8),rz=min(w,hz); vec2 dz=abs(z)-vec2(w,hz)+rz; float nurM=length(max(dz,0.))+min(max(dz.x,dz.y),0.)-rz;
    float yo=.200*kt-length(q-vec2(0.,mix(-.60,-.225,kl)*kt)); float k=mix(.02,.075,kl),hx=clamp(.5+.5*(cap-yo)/k,0.,1.); return vec2(mix(yo,cap,hx)+k*hx*(1.-hx),nurM); }
  void main(){ vec2 uv=(gl_FragCoord.xy*2.-R)/R.y*1.62; uv.y-=.02; vec3 ro=vec3(0,0,6.2),rd=normalize(vec3(uv,-6.2));
    float t=4.2,md=9.; bool hit=false; vec3 p; for(int i=0;i<56;i++){p=ro+rd*t;float d=M(p);md=min(md,d);if(d<.0012){hit=true;break;}t+=d*.85;if(t>8.4)break;}
    float px=3.24/R.y; vec3 nurR=mix(vec3(.16,.42,1.),vec3(1.,.56,.34),is); float hal=exp(-max(md,0.)*3.4)*.42+exp(-max(md,0.)*1.15)*.20; hal*=nr*smoothstep(1.60,1.02,length(uv));
    vec3 col=nurR*hal; float al=hal*.16;
    float cvr=hit?1.:smoothstep(px*1.4,0.,md); if(!hit&&cvr>0.){p=ro+rd*(t);} 
    if(cvr>0.){ if(!hit){float tt=4.2,bt=t,bd=9.;for(int i=0;i<30;i++){vec3 q=ro+rd*tt;float d=M(q);if(d<bd){bd=d;bt=tt;}tt+=max(d*.85,.01);if(tt>8.)break;}p=ro+rd*bt;}
      vec3 n=N(p),v=-rd; float nv=clamp(dot(n,v),0.,1.),fr=pow(1.-nv,3.); vec3 rf=refract(rd,n,1./1.30); vec3 w=ich(p); 
      // tub: chuqur tun, chetlari yorug'
      vec3 tub=mix(vec3(.012,.040,.26),vec3(.030,.050,.42),is); vec3 c=tub*(.8+.4*nv);
      for(int k=0;k<4;k++){ float fk=float(k); vec3 q=ich(p+rf*(.05+fk*.34)); vec3 z=oqim(q*(1.05+.10*fk),fk*1.7); float a=.5+.5*sin(z.x*1.9+z.y*1.4+fk), b=.5+.5*sin(z.y*2.1-z.z*1.6+fk*2.3+T*.2);
        float parda=(.16+.84*pow(a,2.2))*(.45+.55*b); float chet=smoothstep(.15,1.02,length(q)); float yuz=1.-.86*exp(-dot((q.xy-vec2(gx,gy)*.5)*vec2(1.25,1.75),(q.xy-vec2(gx,gy)*.5)*vec2(1.25,1.75))*1.75)*step(0.,p.z);
        c+=pal(.42+.13*kl+.46*q.y+.30*q.x+.42*(b-.5))*parda*yuz*(.10+.92*chet*chet)*(.80-.13*fk)*nr; }
      c+=pal(.48+.14*kl+.50*w.y+.26*w.x)*pow(1.-nv,1.9)*.95*nr;                                          // chetidagi ichki nur
      c+=mix(vec3(.10,.40,1.),vec3(.24,.42,1.),is)*pow(max(dot(n,normalize(vec3(-.35,-.85,.25))),0.),3.)*.50;                       // pastdan o'tgan iliq nur
      vec3 ir=.5+.5*cos(6.283*(vec3(.0,.33,.67)+nv*1.1+n.y*.2)); c+=ir*pow(1.-nv,2.4)*.07;
      vec3 rr=reflect(rd,n); vec2 ld=vec2(dot(rr,normalize(vec3(1.,.35,0.))),dot(rr,normalize(vec3(-.25,.80,.55))));  // katta yumshoq oyna aksi
      float oy=smoothstep(.80,1.,dot(rr,normalize(vec3(-.42,.86,.30))))*smoothstep(.62,.30,nv+.0); c+=vec3(1.)*oy*.85; float o2=smoothstep(.975,.998,dot(rr,normalize(vec3(-.62,.76,.20)))); c+=vec3(1.)*o2*.35; c+=mix(vec3(.45,.68,1.),vec3(1.,.86,.72),is*smoothstep(-.5,.5,w.y+.4*w.x))*pow(1.-nv,4.2)*.75;
      vec3 e3=ich(p); vec2 e=e3.xy-vec2(gx,gy)*.55; float per=1.-.28*abs(gx); vec2 k1=koz(vec2(e.x+.250*per,e.y),-1.),k2=koz(vec2(e.x-.250*per,e.y),1.); float dk=min(k1.x,k2.x),dg=min(k1.y,k2.y); float ich2=smoothstep(px*1.3,-px*1.3,dk);
      if(e3.z>0.){ float g=max(dg,0.); c+=mix(vec3(.45,.65,1.),vec3(1.,.80,.62),is)*(exp(-g*24.)*.42+exp(-g*8.)*.12); c=mix(c,mix(vec3(1.),vec3(1.,.95,.90),smoothstep(.12,-.16,e.y)),ich2);}
      float mx=max(max(c.r,c.g),c.b); c=mix(c,mix(c/max(mx,1.),vec3(1.),smoothstep(1.,3.2,mx)*.5),step(1.,mx)); col=mix(col,c,cvr); al=mix(al,1.,cvr); }
    O=vec4(min(col,vec3(1.)),al); }`;
  const kam = matchMedia('(prefers-reduced-motion:reduce)'), TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, cl = x => Math.min(1, Math.max(0, x)), ez = k => { k = cl(k); return k * k * (3 - 2 * k); }, KQ = ['oc', 'kl', 'qv', 'eg', 'sq', 'gx', 'gy', 'is', 'nr', 'kt'];
  const cv = document.createElement('canvas'); cv.className = 'o-gl'; cv.setAttribute('aria-hidden', 'true');
  let gl = null, L = null, holati = 0, ras = null;      // holati: 0 — hali sinalmagan, 1 — chizyapti, 2 — WebGL yo'q, tayyor rasm turadi
  function tayyorla() {
    if (holati) return; try {
      gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) throw 0;
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr) || 'shader');
      gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray()); L = Object.fromEntries(['R', 'T', ...KQ].map(n => [n, gl.getUniformLocation(pr, n)])); holati = 1;
      const d = gl.getExtension('WEBGL_debug_renderer_info'); if (d && /swiftshader|basic render|llvmpipe|software/i.test(gl.getParameter(d.UNMASKED_RENDERER_WEBGL))) { sift = .4; sekin = 1; }      // videokarta yo'q: protsessor chizadi
    } catch (e) { holati = 2; }
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); holati = 3; }); cv.addEventListener('webglcontextrestored', () => { holati = 0; tayyorla(); });

  let sec = null, H1 = null, H2 = null, Q_ = null, IL = null, R0 = 100, sift = 1, sek = 0, sekin = 0, rf = 0, oxR = 0, oxC = 0, faol = 0, yozK = 0, sich = null, ovD = 0, ovM = 0;
  const M_ = { cx: 0, cy: 0, r: 100, kayf: 'tingla', nr: 1, hal: null }, H_ = { cx: 0, cy: 0, r: 0, hx: 0, hy: 0, rx: 0, ry: 0, hon: 0, nr: 1, yoy: 0, ...KAYF.tingla }, OD = new Map(); let kT = -9e9, sT = -9e9, ypT = 0, ypN = 2600, birinchi = true, burch = 0, tezB = 0, qar = [0, 0], halK = '';
  const uyg = ms => { faol = Math.max(faol, performance.now() + (ms || 1600)); if (!rf && sec?.isConnected) { oxR = 0; rf = requestAnimationFrame(kadr); } };
  /** Sahnani bo'limga o'rnatadi. Tuval bitta: bo'lim qayta chizilsa ham o'sha */
  function yarat(s) {
    tayyorla(); sec = s; const f = document.createElement('div'); f.className = 'o-sah'; f.innerHTML = `<div class="o-iliq"></div><svg class="o-hal"><path/><path/></svg><div class="o-od-j"></div><svg class="o-hal old"><path/><path/></svg>`; s.prepend(f);
    if (holati === 2) { ras = document.createElement('div'); ras.className = 'o-gl o-ras'; ras.innerHTML = Object.keys(KAYF).map(k => `<img src="/hr/opal-${k}.webp" alt="" data-k="${k}">`).join(''); f.children[2].before(ras); } else f.children[2].before(cv);
    IL = f.querySelector('.o-iliq'); [H1, H2] = f.querySelectorAll('.o-hal'); Q_ = f.querySelector('.o-od-j'); OD.clear(); halK = ''; birinchi = true; uyg(2500);
  }
  /** m: { cx, cy, r, rB (eng katta radiusi), kayf, nr, hal: { cx, cy, rx, ry, yoy, w } | null, Q: [{ id, h, nom, ok }], old: [id] }. Q — halqadagilar, old — hozir oldinda turganlar */
  function qoy(m) {
    if (!sec) return; const k0 = M_.kayf; Object.assign(M_, m); if (k0 !== M_.kayf) { kT = performance.now(); if (M_.kayf === 'xursand') sT = kT; } R0 = Math.max(20, m.rB || M_.r); olch(); odamQ(M_.hal ? m.Q || [] : [], new Set(m.old || []));
    if (birinchi) { birinchi = false; for (const k of ['cx', 'cy', 'r', 'nr']) H_[k] = M_[k]; if (M_.hal) Object.assign(H_, { hx: M_.hal.cx, hy: M_.hal.cy, rx: M_.hal.rx, ry: M_.hal.ry, yoy: M_.hal.yoy ? 1 : 0 }); Object.assign(H_, KAYF[M_.kayf]); kT = -9e9; }
    IL.style.setProperty('--ox', M_.cx + 'px'); IL.style.setProperty('--oy', M_.cy + 'px'); if (ras) for (const i of ras.children) i.classList.toggle('on', i.dataset.k === M_.kayf); uyg(2200);
  }
  function olch() { const k = Math.round(R0 * 3.24), p = Math.max(64, Math.round(k * Math.min(2, devicePixelRatio || 1) * sift)), e = ras || cv; if (e._k !== k) { e._k = k; e.style.width = e.style.height = k + 'px'; } if (!ras && cv.width !== p) cv.width = cv.height = p; }
  function odamQ(Q, old) {
    const bor = new Set(Q.map(x => x.id)); for (const [id, p] of OD) if (!bor.has(id)) { p.bor = 0; } const N = Math.max(Q.length, 7);
    Q.forEach((x, i) => { let p = OD.get(x.id); if (!p) { const e = document.createElement('button'); e.type = 'button'; e.className = 'o-od'; e.dataset.o = `aiOd:${x.id}`; p = { e, o: 0, f: i / N, h: '', y: 0 }; OD.set(x.id, p); Q_.append(e); } if (p.h !== x.h) { p.h = x.h; p.e.innerHTML = x.h; p.e.setAttribute('aria-label', x.nom); p.e.title = x.nom; } p.bor = 1; p.t = i / N; p.old = old.has(x.id) ? 1 : 0; p.ok = x.ok || 0; });
  }
  /** Halqadagi odamning ekrandagi joyi: oldinga chiqadigan surat shu yerdan uchib keladi */
  const joyi = id => { const p = OD.get(id); return p && p.x && p.o > .2 ? { x: p.x, y: p.y, w: p.w } : null; };
  // Nigoh: HR yozayotgan bo'lsa yozuv qatoriga, bo'lmasa sichqoncha tomonga ozgina qaraydi
  addEventListener('pointermove', e => { if (sec?.isConnected) sich = [e.clientX, e.clientY]; }, { passive: true });

  function kadr(T) {
    rf = 0; if (!sec?.isConnected || !S) { sec = null; ras = null; return; } rf = requestAnimationFrame(kadr); const dR = oxR ? T - oxR : 16; oxR = T; const tin = kam.matches, tez = T < faol && !tin, ora = sekin ? 95 : tez ? 0 : tin ? 400 : 30; if (T - oxC < ora) return; const dt = Math.min(120, T - oxC); oxC = T;
    if (dR > 42 && dR < 260) { if (++sek > 26) { sek = 0; if (sift > .42) { sift = Math.max(.4, sift * .78); olch(); } else sekin = 1; } } else sek = Math.max(0, sek - .4);
    const q = tin ? 1 : 1 - Math.exp(-dt / 210), t = tin ? 9 : T / 1000 % 3600; for (const k of ['cx', 'cy', 'r', 'nr']) H_[k] += (M_[k] - H_[k]) * q; const h = M_.hal; if (h) { for (const [a, b] of [['hx', 'cx'], ['hy', 'cy'], ['rx', 'rx'], ['ry', 'ry']]) H_[a] += (h[b] - H_[a]) * q; H_.yoy += ((h.yoy ? 1 : 0) - H_.yoy) * q; } H_.hon += ((h ? 1 : 0) - H_.hon) * q;
    const B = KAYF[M_.kayf], K = {}, u = (T - kT) / 1000, us = (T - sT) / 1000; for (const k of KQ) K[k] = H_[k] += (B[k] - H_[k]) * (tin ? 1 : 1 - Math.exp(-dt / 170));
    let hop = 0; if (!tin) {
      K.sq += .075 * Math.exp(-u * 3.2) * Math.sin(u * 11); for (const [b, a] of [[.2, 26], [.8, 13]]) if (us > b && us < b + .55) hop += Math.sin((us - b) / .55 * Math.PI) * a; K.eg += .03 * Math.sin(t * .9) + (us < 4 ? .1 * Math.sin(Math.max(0, us - .2) * 6.2) * Math.exp(-us * 1.5) : 0);
      if (M_.kayf === 'oqi') K.gx += .28 + .5 * Math.sin(t * 3.1); else { const nx = yozK ? -.16 : sich ? Math.max(-.2, Math.min(.42, (sich[0] - H_.cx) / innerWidth * .7 + .18)) : 0, ny = yozK ? -.34 : sich ? Math.max(-.26, Math.min(.2, (H_.cy - sich[1]) / innerHeight * .5)) : 0; qar[0] += (nx - qar[0]) * q * .7; qar[1] += (ny - qar[1]) * q * .7; K.gx += qar[0]; K.gy += qar[1]; }
      if (T > ypT + ypN) { ypT = T; ypN = 2200 + Math.random() * 3600; } const y = Math.abs(T - ypT - 110) / 110; if (y < 1) K.oc *= 1 - .93 * (1 - y);
    }
    ovD += (ovM - ovD) * (tin ? 0 : 1 - Math.exp(-dt / 70)); K.sq += -.055 * ovD; K.kt *= 1 + .06 * ovD; K.nr *= H_.nr * (1 + .16 * ovD); const s = H_.r / R0 * (1 + .055 * ovD), yarim = R0 * 1.62, y = H_.cy + (tin ? 0 : Math.sin(t * 1.25) * 5 * s) - hop * s + (K.sq > 0 ? K.sq * 60 * s : 0); (ras || cv).style.transform = `translate(${H_.cx - yarim}px,${y - yarim}px) scale(${s})`; (ras || cv).style.opacity = H_.r < 3 ? 0 : 1; IL.style.opacity = (K.is * .95 * Math.min(1, H_.r / 40)).toFixed(2);
    if (holati === 1 && H_.r > 3) { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(L.R, cv.width, cv.height); gl.uniform1f(L.T, t); for (const n of KQ) gl.uniform1f(L[n], K[n]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    halqa(K.is); tezB += ((M_.kayf === 'oqi' ? 1 : 0) - tezB) * q; burch += dt / 1000 * (tin ? 0 : .085 + .75 * tezB); odamlar(dt, q);
  }
  function halqa(il) {
    const { hx, hy, rx, ry, hon } = H_, k = [hx, hy, rx, ry].map(x => Math.round(x * 2)).join(); if (k !== halK) { halK = k; H1.innerHTML = H2.innerHTML = ''; for (const [e, y] of [[H1, 1], [H2, 0]]) e.innerHTML = ['#5E93FF', '#FFD071'].map((c, i) => `<linearGradient id="oh${y}${i}" gradientUnits="userSpaceOnUse" x1="${hx - rx}" x2="${hx + rx}" y1="0" y2="0"><stop stop-color="${c}" stop-opacity=".08"/><stop offset=".5" stop-color="${c}" stop-opacity="${y ? .5 : .95}"/><stop offset="1" stop-color="${c}" stop-opacity=".08"/></linearGradient><g fill="none" stroke="url(#oh${y}${i})">${[[13, .12], [5, .22], [1.7, 1]].map(([w, o]) => `<path stroke-width="${w}" opacity="${o}" d="M${hx - rx} ${hy}A${rx} ${ry} 0 0 ${y} ${hx + rx} ${hy}"/>`).join('')}</g>`).join(''); }
    for (const e of [H1, H2]) { const G = e.querySelectorAll('g'); if (!G[1]) continue; G[0].style.opacity = (hon * (1 - il * .75)).toFixed(2); G[1].style.opacity = (hon * il).toFixed(2); }
  }
  function odamlar(dt, q) {
    const { hx, hy, rx, ry, yoy, hon } = H_, w0 = M_.hal?.w || 46; for (const [id, p] of OD) {
      const m = p.bor && !p.old ? 1 : 0; p.o += (m - p.o) * Math.min(1, q * 1.3); if (!p.bor && p.o < .02) { p.e.remove(); OD.delete(id); continue; } p.f += (p.t - p.f) * q * .5;
      const a0 = p.f * TAU + burch, a = a0 + .17 * Math.sin(2 * a0), b = (Math.sin(a) + 1) / 2, a2 = Math.PI * (1.1 + .8 * ((p.f + burch / TAU * .5) % 1)), k = ez(yoy), yn = 1 - ez((Math.abs(((p.f + burch / TAU * .5) % 1) - .5) - .42) / .08);
      const x = mix(hx + rx * Math.cos(a), hx + rx * Math.cos(a2), k), y = mix(hy + ry * Math.sin(a) - w0 * .62 * (.4 + .6 * b), hy + ry * Math.sin(a2) - w0 * .55, k), w = w0 * mix(.7 + .75 * b, .62 + .22 * (1 - Math.abs(Math.cos(a2))), k), o = p.o * hon * mix(.5 + .5 * b, .72 * yn, k), old = k < .5 && b > .5;
      p.x = x; p.y = y; p.w = w; const s = w / 72 * (.6 + .4 * p.o); p.e.style.transform = `translate(${(x - 36 * s).toFixed(1)}px,${(y - 48 * s).toFixed(1)}px) scale(${s.toFixed(4)})`; p.e.style.opacity = o.toFixed(2); p.e.style.visibility = o < .03 ? 'hidden' : ''; const zi = old ? 30 + Math.round(b * 9) : 5; if (p.z !== zi) { p.z = zi; p.e.style.zIndex = zi; }
    }
  }
  addEventListener('visibilitychange', () => { oxR = 0; if (!document.hidden) uyg(600); }); kam.addEventListener?.('change', () => uyg());
  return { yarat, qoy, joyi, sakra: () => { sT = performance.now(); uyg(2600); }, yozyapti: x => { yozK = x ? 1 : 0; uyg(900); }, uyg, ovoz: x => { ovM = x; if (x) uyg(500); }, tinch: () => kam.matches, KAYF, get sift() { return sekin ? 0 : sift; }, get holati() { return holati; } };
})();
