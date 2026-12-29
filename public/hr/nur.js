// ── LAYLO NURI (2026-12-29): AI rekruterning ko'rinishi. Nurdan odamlarga ip boradi: iliq ip — sizni kutayotgan yoki suhbatga keladigan odam ──
// WebGL2, kutubxonasiz. Tuval bitta va bo'limning hamma ekranida o'sha. Videokarta yetishmasa, ekran nursiz ham to'liq ishlaydi (.oddiy).
const NUR = (() => {
const N=14,TOLA=130,SEG=72,BT=170,kam=matchMedia('(prefers-reduced-motion:reduce)');let gl,p1,p2,p3,fb,ms,rb,tx,w=0,h=0,u1,u2,u3;
const HS = `float hs(float n){return fract(sin(n*127.1+3.7)*43758.5453);}`;
const V1=`#version 300 es
precision highp float;uniform vec2 res,c;uniform float R,t;uniform vec4 TA[14],TB[14];uniform vec3 TC[14];uniform float on[14],il[14],su[14];uniform int tur;out vec4 q;${HS}
vec3 P(float a,float k,float v,float rr){float f=(k-.5)*3.0945,cs=cos(f),L=a+.7*f+v*.34*(1.+.35*sin(2.*f+a))+t*.11,r=rr*(1.+.09*sin(3.*f+a*2.+t*.8)+.05*sin(2.*L-t*.55));vec3 p=vec3(cs*cos(L)*r,sin(f)*r*1.02,cs*sin(L)*r);float y1=p.y*.8525-p.z*.5227,z1=p.y*.5227+p.z*.8525;float ti=.5+.05*sin(t*.37);float x2=p.x*cos(ti)-y1*sin(ti),y2=p.x*sin(ti)+y1*cos(ti),w=3.4/(3.4-z1);return vec3(c.x+x2*R*w,c.y-y2*R*w,z1);}
void main(){float k=float((gl_VertexID+1)/2)/${SEG}.;vec2 s;int id=gl_InstanceID;
if(tur==0){int pi=id/${TOLA};float p=float(pi),j=float(id-pi*${TOLA}),u=(j/${TOLA-1}.-.5)*2.,h1=hs(float(id)),e=abs(u),a=p/14.*6.28318+.3*sin(p*2.1),rr=.86+.2*abs(sin(p*1.9+.4)),kk=clamp(.5+.5*sin(p*1.3),0.,1.),o=on[pi];
float kq=min(k,o);vec3 m=P(a,kq,u*(.6+.05*h1),rr);float z=(m.z+1.)*.5,al=(.020+.080*z*z)*(.4+1.5*pow(e,5.)+.3*h1),uch=smoothstep(.16,0.,abs(o-k))*(1.-smoothstep(.93,1.,o));
vec3 cl=vec3(120.+95.*kk,92.+50.*h1+62.*z*(1.-kk),255.-55.*kk*z)/255.,iq=vec3(1.,.62+.16*h1,.38+.2*h1);cl=mix(cl,iq,il[pi]);al*=mix(1.12,2.,il[pi])*mix(1.,.16,su[pi])*(k<=o?1.:0.)*step(.001,o)*(1.+3.*uch);al*=smoothstep(0.,.10,k)*smoothstep(1.,.90,k);s=m.xy;q=vec4(cl*al,1.);}
else{int pi=id/${BT};float j=float(id-pi*${BT}),m=j/${BT-1}.-.5,e=abs(m)*2.,h1=hs(j+900.+float(pi)*31.),gr=TA[pi].z,K=min(k,gr),by=TC[pi].x,up=TC[pi].y;vec2 a0=c+vec2(R*.25,up*R*.1),a1=TA[pi].xy;float d=a1.x-a0.x,wv=sin(t*1.1+m*2.+float(pi))*R*.05,ing=TC[pi].z;vec2 b0=a0+vec2(0.,m*R*.5*ing),b1=vec2(a0.x+d*.5,a0.y+up*R*.95+m*R*.35*ing+wv),b2=a1+TB[pi].xy-vec2(0.,m*R*.25*ing+wv*.5),b3=a1+TB[pi].zw*m;float n=1.-K;s=n*n*n*b0+3.*n*n*K*b1+3.*n*K*K*b2+K*K*K*b3;
vec3 cl=mix(mix(vec3(.60,.42,1.),vec3(.86,.78,1.),K),mix(vec3(1.,.66,.46),vec3(1.,.87,.75),K),by);float al=smoothstep(0.,.3,K)*(.16+.36*pow(e,4.))*(.6+.6*h1)*TA[pi].w*(k<=gr?1.:0.);q=vec4(cl*al,1.);}
gl_Position=vec4(s.x/res.x*2.-1.,1.-s.y/res.y*2.,0.,1.);}`;
const F1=`#version 300 es
precision highp float;in vec4 q;out vec4 o;void main(){o=q;}`;
const V2=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const V3=`#version 300 es
precision highp float;uniform vec2 res,c;uniform float R,t,dp;out vec4 q;${HS}void main(){float n=float(gl_VertexID),a=hs(n)*6.283+t*(.02+.03*hs(n+7.)),d=R*(1.02+pow(hs(n+31.),2.6)*1.1+.02*sin(t+n)),z=hs(n+53.);vec2 s=c+vec2(cos(a),sin(a))*d;q=vec4(vec3(.67+.23*z,.51+.2*z,1.)*(.55*z*max(0.,1.-(d/R-1.)/1.1)*(.6+.4*sin(t*1.3+n))),1.);gl_Position=vec4(s.x/res.x*2.-1.,1.-s.y/res.y*2.,0.,1.);gl_PointSize=(1.+z)*dp;}`;
const F2=`#version 300 es
precision highp float;uniform sampler2D tx;uniform vec2 res,c;uniform float dp,R,yu,iq,t;uniform vec4 fo;out vec4 o;uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return(w>>22u)^w;}
void main(){vec2 px=vec2(gl_FragCoord.x,res.y*dp-gl_FragCoord.y)/dp;float d=length(px-c);vec3 b=mix(vec3(.173,.082,.322),vec3(.055,.031,.114),smoothstep(0.,res.x*.62,d));
b+=vec3(.47,.27,.92)*.30*pow(max(0.,1.-d/(R*2.1)),2.);vec3 h=mix(vec3(.62,.45,1.),vec3(1.,.55,.30),iq),h2=mix(vec3(.86,.80,1.),vec3(1.,.82,.58),iq);b+=h*.62*yu*pow(max(0.,1.-d/(R*1.05)),2.);b+=h2*1.05*yu*pow(max(0.,1.-d/(R*.40)),2.6);
b+=vec3(1.,.60,.42)*.26*fo.w*pow(max(0.,1.-length((px-fo.xy)/vec2(1.,1.05))/fo.z),2.);b+=texelFetch(tx,ivec2(gl_FragCoord.xy),0).rgb;b=b/(1.+max(vec3(0.),b-.72)*.75);o=vec4(b+(float(pcg(uint(gl_FragCoord.x)+pcg(uint(gl_FragCoord.y)+pcg(uint(t*60.)))))/4294967295.-.5)*1.6/255.,1.);}`;
const pr = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; };
const un = p => { const K = {}; return n => K[n] ??= gl.getUniformLocation(p, n); };
function och(cv) {
  try { gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false; p1 = pr(V1, F1); p2 = pr(V2, F2); p3 = pr(V3, F1); u1 = un(p1); u2 = un(p2); u3 = un(p3); gl.bindVertexArray(gl.createVertexArray()); w = h = 0; fb = null; return true; } catch (e) { console.warn(e); return false; }
}
function olcham(a, b) {
  if (fb) { gl.deleteFramebuffer(ms); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); gl.deleteTexture(tx); }
  w = cv.width = a; h = cv.height = b; ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
  fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
}
/** o: { cx, cy, R, t, on[14], il[14], su[14], TA[56], TB[56], TC[42], ip, yu, iq, fo[4] } (piksel — CSS o'lchamida) */
function chizN(o) {
  const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; const d = Math.min(devicePixelRatio || 1, 1.5, 2200 / W) * sift, a = Math.round(W * d), b = Math.round(H * d); if (a !== w || b !== h) olcham(a, b);
  gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  const S_ = (u, p) => { gl.useProgram(p); gl.uniform2f(u('res'), W, H); gl.uniform2f(u('c'), o.cx, o.cy); gl.uniform1f(u('R'), o.R); gl.uniform1f(u('t'), o.t); };
  S_(u1, p1); gl.uniform1fv(u1('on'), o.on); gl.uniform1fv(u1('il'), o.il); gl.uniform1fv(u1('su'), o.su); gl.uniform1i(u1('tur'), 0); gl.drawArraysInstanced(gl.LINES, 0, SEG * 2, N * TOLA);
  if (o.ip) { gl.uniform1i(u1('tur'), 1); gl.uniform4fv(u1('TA'), o.TA); gl.uniform4fv(u1('TB'), o.TB); gl.uniform3fv(u1('TC'), o.TC); gl.drawArraysInstanced(gl.LINES, 0, SEG * 2, BT * o.ip); }
  S_(u3, p3); gl.uniform1f(u3('dp'), d); gl.drawArrays(gl.POINTS, 0, 900);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND);
  S_(u2, p2); gl.uniform1f(u2('dp'), d); gl.uniform1f(u2('yu'), o.yu); gl.uniform1f(u2('iq'), o.iq); gl.uniform4f(u2('fo'), ...o.fo); gl.drawArrays(gl.TRIANGLES, 0, 3);
}

let cv = null, bor_ = null, raf = 0, sift = 1, sek = 0, oxK = 0, toq = 0, M_ = null, H_ = null, gt = 0, hik = null, qoz = 0;
const TA = new Float32Array(56), TB = new Float32Array(56), TC = new Float32Array(42), IT = [9, 2, 11, 5, 13, 0, 7, 4, 12, 3, 8, 1, 10, 6], cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ch = k => 1 - Math.pow(1 - cl(k), 4);
const bormi = () => { if (bor_ == null) { cv = document.createElement('canvas'); cv.id = 'nurT'; cv.setAttribute('aria-hidden', 'true'); bor_ = och(cv); if (bor_) cv.addEventListener('webglcontextlost', e => { e.preventDefault(); bor_ = null; H_ = null; cv.remove(); setTimeout(() => S && chiz(true), 400); }); } return bor_; };
/** Bitta ipni yozish. tur: 'yon' — suratning chap yonidan (asosiy odam), 'tepa' — suratning tepasidan */
function ip(i, q, gr, cx, R, HH) { const yon = q.tur === 'yon'; TA.set([yon ? q.x + 3 : q.x + q.w / 2, yon ? q.y + q.h / 2 : q.y - 2, gr, yon ? 1 : .24], i * 4); TB.set(yon ? [-(q.x + 3 - cx) * .45, R * .35, 0, q.h * .86] : [0, -HH * .055, q.w * .62, 0], i * 4); TC.set([q.il ? 1 : 0, yon ? -1 : -.78, yon ? 1 : .22], i * 3); }
/** Turg'un ekran: { cx, cy, R, on: 0..1, yu, iq, il: nechta iliq tasma, ip: [{x,y,w,h,tur,il}], k: kalit (o'zgarsa iplar qaytadan o'sadi), fo } */
function qoy(m) { if (!bormi()) return false; if (!M_ || M_.k !== m.k) gt = performance.now() + (M_ ? 120 : 500); M_ = m; H_ ||= { cx: m.cx, cy: m.cy, R: m.R, on: new Float32Array(14).fill(0), il: new Float32Array(14), su: new Float32Array(14), yu: 0, iq: 0, fo: [0, 0, 300, 0] }; raf ||= requestAnimationFrame(kadr); return true; }
const uyda = () => cv && cv.isConnected && st.yol[0] === 'ai';
function kadr() {
  raf = 0; if (!uyda()) { hik = null; oxK = 0; return; } raf = requestAnimationFrame(kadr); if (document.hidden) { oxK = 0; return; } const T = performance.now(), dt = oxK ? T - oxK : 16;
  // Tinch turganda sekundiga 30 kadr yetadi: noutbuk qizimasin
  if (!hik && T - gt > 2200 && T - qoz > 700 && dt < 28) return; oxK = T; if (dt > 45 && dt < 250) { if (++sek > 40 && sift > .5) { sift -= .17; sek = 0; } } else sek = Math.max(0, sek - .5);
  const t = kam.matches ? 9 : T / 1000 % 4000, q = kam.matches ? 1 : 1 - Math.exp(-dt / 240), h_ = H_, m = M_; if (hik) { const x = hik.f((T - hik.t0) / 1000); if (x) { Object.assign(h_, { cx: x.cx, cy: x.cy, R: x.R, yu: x.yu, iq: x.iq, fo: x.fo }); h_.on.fill(1); h_.il.set(x.il); return chizN({ ...h_, t, TA, TB, TC, ip: x.ip }); } hik = null; gt = T - 5000; }
  for (const k of ['cx', 'cy', 'R', 'yu', 'iq']) h_[k] += (m[k] - h_[k]) * q; for (let i = 0; i < 14; i++) { const on = cl((m.on ?? 1) * 14 - i); h_.on[i] += (on - h_.on[i]) * q * .6; h_.il[IT[i]] += ((i < (m.il || 0) ? 1 : 0) - h_.il[IT[i]]) * q; } if (m.fo) for (let i = 0; i < 4; i++) h_.fo[i] += (m.fo[i] - h_.fo[i]) * q; else h_.fo[3] += -h_.fo[3] * q;
  const gr = kam.matches ? 1 : ch((T - gt) / 1100), Q = (m.ip || []).slice(0, 14); Q.forEach((x, i) => ip(i, x, gr, h_.cx, h_.R, cv.clientHeight)); chizN({ ...h_, t, TA, TB, TC, ip: gr > 0 ? Q.length : 0 });
}
return { qoy, bormi, yarat: () => (bormi() ? cv : null), qimir: () => { qoz = performance.now(); }, hikoya: f => { hik = f ? { f, t0: performance.now() } : null; }, TA, TB, TC, IT, tinch: () => kam.matches, get bor() { return !!bor_; } };
})();
