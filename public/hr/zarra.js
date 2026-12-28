// ── ZARRA (2026-12-28) — AI rekruter sahnasi: nomzod noma'lum tumandan javoblari bilan yig'iladi ──
// WebGL2, kutubxonasiz. Har piksel — bitta zarra. Surati bor odam o'z suratidan, surati yo'q odam yuzsiz haykaldan yig'iladi.
// Rang ma'nosi: sovuq binafsha — hali noma'lum, o'z rangi — tanilgan.
const ZARRA = (() => {
  let gl, cv, G, KB, KAM = [0, 0, 9], xato = false;

  const kod = () => {
const pr = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(k); gl.shaderSource(x, '#version 300 es\nprecision highp float;precision highp int;\n' + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'vid'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const c = {}; return { p, u: n => n in c ? c[n] : c[n] = gl.getUniformLocation(p, n) }; };
const TV = `out vec2 q; void main(){ vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2); q=a; gl_Position=vec4(a*2.-1.,0.,1.); }`;
const PISH = `in vec2 q; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform vec4 S; uniform vec4 S2; uniform vec2 olm; // S: soch turi, jag' kengligi, yelka, soch hajmi; S2: soqol, burun, —, urug'
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float el(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/b; }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r; }
float mn(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; } float mx(float a,float b,float k){ return -mn(-a,-b,k); }
float yuz(vec3 p){ vec3 m=vec3(abs(p.x),p.yz); float d=el(p-vec3(0,.16,-.06),vec3(.435,.47,.50)); d=mn(d,el(p-vec3(0,-.20,.07),vec3(.300*S.y,.40,.375)),.24);
 d=mn(d,el(m-vec3(.215,-.12,.275),vec3(.115,.095,.115)),.17); d=mn(d,el(p-vec3(0,-.525,.285),vec3(.125*S.y,.085,.105)),.13);
 d=mn(d,cap(m,vec3(.06,.075,.425),vec3(.25,.085,.335),.035),.10); d=mx(d,-el(m-vec3(.160,-.015,.515),vec3(.105,.050,.115)),.11); d=mn(d,el(m-vec3(.158,-.040,.338),vec3(.078,.052,.076)),.045);
 d=mx(d,-cap(m,vec3(.100,-.082,.43),vec3(.215,-.080,.37),.002),.010);
 float b=cap(p,vec3(0,.05,.435),vec3(0,-.165,.555+.015*S2.y),.026); b=mn(b,el(p-vec3(0,-.19,.535),vec3(.050,.042,.055)),.05); b=mn(b,el(m-vec3(.044,-.205,.480),vec3(.032,.027,.042)),.035); d=mn(d,b,.075);
 d=mn(d,cap(m,vec3(0,-.345,.436),vec3(.085,-.358,.395),.018),.045); d=mn(d,cap(m,vec3(0,-.393,.428),vec3(.062,-.384,.40),.025),.045); d=mx(d,-cap(m,vec3(0,-.367,.466),vec3(.095,-.368,.405),.003),.012);
 float q2=el(vec3(m.x-.445,(p.yz-vec2(-.04,-.03))),vec3(.05,.115,.075)); d=mn(d,q2,.05); return d; }
float tana(vec3 p){ float d=cap(p,vec3(0,-.45,-.07),vec3(0,-1.02,-.13),.205*mix(1.,S.z,.9)); vec3 m=vec3(abs(p.x),p.yz); d=mn(d,cap(m,vec3(.10,-.94,-.12),vec3(.60*S.z,-1.14,-.13),.145),.26); d=mn(d,el(p-vec3(0,-1.60,-.10),vec3(.70*S.z,.58,.33)),.22); d=mn(d,el(m-vec3(.70*S.z,-1.36,-.12),vec3(.20,.24,.20)),.14); return d; }
float kiy(vec3 p){ float d=tana(p)-.028; float v=-1.02-.0*p.x+.10*smoothstep(0.,.34,abs(p.x))-.20*(1.-smoothstep(0.,.17,abs(p.x)))*step(0.,p.z); return mx(d,p.y-v,.03); }
float tol(vec3 p){ float a=mix(atan(p.x-.10,p.z+.05),p.x*2.0+p.z*1.1,smoothstep(-.12,-.55,p.y)); return .0017*sin(a*88.+p.y*7.+sin(p.y*4.+a*3.)*1.6)+.0013*sin(a*151.-p.y*5.)+.0065*sin(a*13.+p.y*1.8+sin(p.y*2.2)); }
float soch(vec3 p){ vec3 m=vec3(abs(p.x),p.yz); float hj=S.w,t=S.x,d;
 vec3 f=p-vec3(.0,-.105,.56); float yuzT=el(f+vec3(.0,.0,.0),vec3(.345,.53+.05*sin(p.x*3.+.6),.50));
 if(t<.5){ d=el(p-vec3(0,.205,-.075),vec3(.458,.487,.515)*hj); d=mn(d,el(p-vec3(.05+.0*p.x,.585,.13),vec3(.33,.135,.33)),.16); d=mx(d,-el(f+vec3(.02,.03,0.),vec3(.37,.53,.52)),.045); float chok=-.02-.42*smoothstep(-.05,-.30,p.z); d=mx(d,chok-p.y,.05); float yon=max(-(p.y-.30),0.); d+=yon*.055; }
 else { d=el(p-vec3(0,.19,-.085),vec3(.482,.515,.535)*hj);
  if(t<1.5){ d=mn(d,el(m-vec3(.375,-.16,-.06),vec3(.115,.44,.29)),.12); d=mn(d,el(p-vec3(0,-.16,-.28),vec3(.45,.46,.27)),.15); d=mx(d,-.56-p.y+.10*p.z,.06); }
  else if(t<2.5){ d=mn(d,el(m-vec3(.385,-.38,-.08),vec3(.120,.80,.27)),.12); d=mn(d,el(m-vec3(.355,-1.02,.09),vec3(.125,.66,.13)),.22); d=mn(d,el(p-vec3(0,-.45,-.30),vec3(.45,.85,.24)),.15); }
  else { d=el(p-vec3(0,.185,-.075),vec3(.452,.490,.515)*hj); d=mn(d,el(p-vec3(0,.76,-.20),vec3(.185,.165,.185)),.05); d=mx(d,-.03-.42*smoothstep(-.02,-.32,p.z)-p.y,.06); }
  d=mx(d,-yuzT,.05); }
 return d+tol(p); }
float soq(vec3 p){ vec3 m=vec3(abs(p.x),p.yz); float d=yuz(p)-.022; d=max(d,p.y+.235+.22*smoothstep(.12,.30,m.x)*-1.); d=max(d,-(el(p-vec3(0,-.365,.47),vec3(.105,.052,.12)))); d=max(d,-p.z+.02); return d+.004*sin(p.x*90.)*sin(p.y*80.); }
vec2 sah(vec3 p){ float a=mn(yuz(p),tana(p),.10),b=soch(p),c=kiy(p); vec2 r=vec2(a,1.); if(S2.x>.5){ float s=soq(p); if(s<r.x) r=vec2(s,2.); } if(b<r.x) r=vec2(b,2.); if(c<r.x) r=vec2(c,3.); return r; }
vec2 sah0(vec3 p){ float a=el(p-vec3(0,.10,-.02),vec3(.415,.55,.46)); a=mn(a,cap(p,vec3(0,-.42,-.05),vec3(0,-1.0,-.12),.17),.12); return vec2(mn(a,tana(p),.10),3.); }
void main(){ vec2 j=vec2(h2(gl_FragCoord.xy+S2.w),h2(gl_FragCoord.yx+3.7+S2.w))-.5; vec2 u=(gl_FragCoord.xy+j*.9)/olm; vec2 uu=vec2((u.x-.5)*2.04,-1.70+u.y*2.72); float ca=cos(S2.z),sa=sin(S2.z); vec3 rd=vec3(-sa,0.,-ca),p=vec3(uu.x*ca,uu.y,-uu.x*sa)-rd*1.4; float s=0.; vec2 r; bool ok=false;
 for(int i=0;i<150;i++){ r=sah0(p); if(r.x<.0012){ ok=true; break; } p+=rd*r.x*.62; if(dot(p,rd)>1.2) break; }
 if(!ok){ o0=vec4(0.); o1=vec4(0.); return; } vec2 e=vec2(.0035,-.0035); vec3 n=normalize(e.xyy*sah0(p+e.xyy).x+e.yyx*sah0(p+e.yyx).x+e.yxy*sah0(p+e.yxy).x+e.xxx*sah0(p+e.xxx).x);
 float ao=1.; for(int i=1;i<5;i++){ float d=.05*float(i); ao-=max(0.,(d-sah0(p+n*d).x))*1.5/float(i+1); } vec3 L=normalize(vec3(-.62*ca+.60*sa,.52,.62*sa+.60*ca)); float sh=1.,k=.03; for(int i=0;i<26;i++){ float d=sah0(p+n*.012+L*k).x; sh=min(sh,9.*d/k); k+=clamp(d,.02,.09); if(sh<.02||k>1.6) break; }
 o0=vec4(p,r.y); o1=vec4(n,floor(clamp(ao,0.,1.)*63.)+clamp(sh,0.,1.)*.98); }`;
const G0 = pr(TV, PISH), tekst = (w, h, f = gl.RGBA32F) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); const m = f === gl.RGBA32F ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, m], [gl.TEXTURE_MAG_FILTER, m], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
const fbo = (...T) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); T.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(T.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
gl.bindVertexArray(gl.createVertexArray());
// ── Zarra ──
const VZ = `in uint vid; uniform sampler2D A,B; uniform int w; uniform vec4 O1,O2; uniform vec3 bur; uniform float F,T,vaqt,nur,tum,olc,aks,urg; uniform vec2 ekr; uniform vec3 kam; out vec4 rang; out float yum;
float hs(float n){ return fract(sin(n)*43758.5453); } mat2 rt(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
vec3 oq(vec3 p){ return vec3(sin(p.y*1.7+p.z*1.3+vaqt*.45)+sin(p.z*2.9-vaqt*.3)*.5,sin(p.z*1.9+p.x*1.5-vaqt*.38)+sin(p.x*3.1+vaqt*.27)*.5,sin(p.x*1.6+p.y*1.8+vaqt*.41)+sin(p.y*2.7-vaqt*.33)*.5); }
void main(){ int vi=int(vid); ivec2 g=ivec2(vi%w,vi/w); vec4 a=texelFetch(A,g,0),b=texelFetch(B,g,0); gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; rang=vec4(0.); yum=0.; if(a.w<.5) return;
 float id=float(g.x)+float(g.y)*float(w),h1=hs(id*.013+1.),h3=hs(id*.017+2.),h4=hs(id*.019+3.),h5=hs(id*.023+4.); vec3 p=a.xyz,n=b.xyz; bool su=a.w>3.5; float ao=su?1.:min(floor(b.w)/63.,1.),sh=su?1.:fract(b.w)/.98; if(su) n=normalize(vec3(p.xy*.5,1.));
 float chet=su?smoothstep(-.01,.15,b.w+(h1-.5)*.13):smoothstep(-1.50,-.98,p.y+(h1-.5)*.36)*(1.-smoothstep(.72,1.0,abs(p.x)+(h4-.5)*.2)*step(p.y,-.9)); bool tarq=h3>chet; if(tarq&&h5>.30) return;
 float th=mix(h1,clamp((1.02-p.y)/2.72,0.,1.),.42); float k=clamp((F*1.32-th)/.32,0.,1.); k=k*k*(3.-2.*k); if(tarq) k*=.55;
 float rad=.10+h3*h3*1.25; vec3 q=p*vec3(1.05,.92,1.)+n*rad*.8+oq(p*1.1+h1*2.2)*.24*(.4+h4); q.xz=rt((h4-.3)*.9+vaqt*(.05+.10*h5))*q.xz; q.y+=(h5-.5)*.5;
 vec3 x=mix(q,p,k)+oq(p*2.+h1*6.)*(.0025+.010*urg); vec3 N=n; x.xz=rt(bur.x)*x.xz; N.xz=rt(bur.x)*N.xz; x.yz=rt(bur.y)*x.yz; N.yz=rt(bur.y)*N.yz;
 vec3 W1=O1.xyz+x*O1.w; float m=clamp(T*1.75-(h4*.45+.30*clamp((p.y+1.7)/2.72,0.,1.)),0.,1.); m=m*m*m*(m*(m*6.-15.)+10.); if(tarq&&h1>mix(1.,.16,m)){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; return; } vec3 y=p; y.xz=rt(bur.z)*y.xz; vec3 W2=O2.xyz+y*O2.w; if(T>0.){ N=mix(N,vec3(rt(bur.z)*n.xz,n.y).xzy,m); } float yo=sin(3.14159*m);
 vec3 W=mix(W1,W2,m)+oq(vec3(h1*3.,h3*3.,h4*3.)+m*2.)*yo*.34; W.y+=yo*.10; if(aks>.5) W.y=2.*O2.y-3.32*O2.w-W.y;
 vec3 c=W-kam; float z=-c.z; if(z<.1) return; gl_Position=vec4((c.x/z+kam.x/kam.z)*3.2*ekr.y/ekr.x,(c.y/z+kam.y/kam.z)*3.2,(z-1.)/60.*2.-1.,1.); gl_Position.w=1.;
 float sc=mix(O1.w,O2.w,m),px=ekr.y*.5*3.2/z; float bosq=px*sc*2.04/float(w); float zic=k*(1.-yo*.8); gl_PointSize=max(mix(bosq*(.9+h5*1.1),bosq*1.9,zic)*olc,1.);
 float al=a.w<1.5?1.:a.w<2.5?.40:.50; if(a.w<1.5){ float lab=(1.-smoothstep(.04,.10,abs(p.x)*.8))*(1.-smoothstep(.020,.045,abs(p.y+.367)))*step(.33,p.z); float mm=abs(p.x),e1=(mm-.158)/.078,e2=(mm-.165)/.125; float kip=smoothstep(.013,.005,abs(p.y+.066+.022*(1.-e1*e1)))*step(abs(e1),1.05)*step(.2,p.z); float qosh=smoothstep(.017+.006*(1.-e2),.006,abs(p.y-.082-.030*(1.-e2*e2)-.012*e2))*step(abs(e2),1.)*step(.15,p.z); al*=(1.-lab*.42)*(1.-kip*.72)*(1.-qosh*.62); }
 vec3 K=normalize(vec3(-.62,.52,.60)),R=normalize(vec3(.90,.22,-.22)),V=vec3(0,0,1); float d1=max(dot(N,K),0.)*mix(.12,1.,sh),dq=max(dot(N,vec3(-.3,.5,.8))*.5+.5,0.),rim=pow(max(1.-N.z,0.),2.4),r2=pow(max(dot(N,R),0.),1.4),sp=pow(max(dot(N,normalize(K+V)),0.),a.w<1.5?22.:a.w<2.5?14.:9.)*sh;
 float yq=al*(pow(d1,1.25)*.90+dq*.17*ao)+sp*(a.w<1.5?.16:a.w<2.5?.34:.10); yq*=.60+.46*h4; float ch2=(r2*1.0+rim*.28)*ao*(.45+al*.55);
 vec3 ili=mix(mix(vec3(.050,.018,.085),vec3(.60,.17,.12),smoothstep(0.,.36,yq)),vec3(1.02,.60,.34),smoothstep(.22,.98,yq))*(.40+yq*.50)+vec3(.42,.24,1.25)*ch2*.62;
 vec3 sov=mix(mix(vec3(.022,.012,.085),vec3(.16,.09,.52),smoothstep(0.,.36,yq)),vec3(.52,.44,1.12),smoothstep(.24,1.02,yq))*(.42+yq*.52)+vec3(.30,.22,1.15)*ch2*.60; float il=smoothstep(.15,.95,F); vec3 yor=mix(sov,ili,il);
 vec3 chang=mix(mix(vec3(.22,.14,.85),vec3(.55,.36,1.2),h5),vec3(1.4,.62,.30),clamp(il*.6+yo*.8+urg*.8,0.,1.))*(.30+h4*.8); float ko=pow(h5,18.)*2.4; chang*=1.+ko;
 if(su){ float l=dot(b.xyz,vec3(.3,.59,.11)),yk=smoothstep(.0,.75,l); vec3 so2=mix(vec3(.020,.012,.080),mix(vec3(.17,.10,.56),vec3(.60,.52,1.20),smoothstep(.30,1.,yk)),yk); yor=mix(so2,b.xyz*vec3(1.05,.99,.95),smoothstep(.30,.92,F)); }
 float Z=zic; vec3 cc=mix(chang*.62,yor,Z); float al2=smoothstep(.55,.95,Z); cc*=nur; cc=mix(cc,vec3(.040,.022,.105),tum); if(aks>.5){ float f=exp(-max(2.*O2.y-3.32*O2.w-W.y+ -(O2.y-1.66*O2.w)+0.,0.)*1.); cc*=.16; al2=1.; Z=1.; }
 if(tarq){ cc=chang*.42*nur*(1.-tum); al2=0.; } rang=vec4(cc,al2); yum=Z; }`;
const FZ = `in vec4 rang; in float yum; out vec4 o; void main(){ vec2 d=gl_PointCoord*2.-1.; float r=dot(d,d); if(r>1.) discard; float s=mix(exp(-r*2.6)*(1.-r),1.,smoothstep(.3,.9,yum)); o=vec4(rang.rgb*s,rang.a); }`;
const G1 = pr(VZ, FZ);
// ── Fon va yakuniy bezak ──
const FF = `in vec2 q; out vec4 o; uniform float vaqt,ilq,yer0,nis; uniform vec2 mar; 
float n3(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
void main(){ vec2 u=(q-mar)*vec2(nis,1.); float d=length(u*vec2(.82,1.)); vec3 c=mix(vec3(.0125,.0065,.036),vec3(.0040,.0024,.0125),smoothstep(.2,1.1,d)); vec3 g=mix(vec3(.085,.040,.30),vec3(.25,.075,.15),ilq); c+=g*exp(-d*d*6.5)*.50; float t=n3(q*vec2(3.2,2.2)+vaqt*.05)*.6+n3(q*vec2(7.,5.)-vaqt*.04)*.4; c*=.62+.72*t; 
 float yer=smoothstep(yer0+.008,.0,q.y); c=mix(c,vec3(.0065,.0036,.018),yer*.85); c+=vec3(.12,.06,.36)*exp(-pow((q.y-yer0)*62.,2.))*.20*smoothstep(1.,.2,abs(q.x-.5)*2.); o=vec4(c,1.); }`;
const FB = `in vec2 q; out vec4 o; uniform sampler2D A; uniform vec2 s; uniform float bir; void main(){ vec3 c=vec3(0.); float w=0.; for(int x=-2;x<=2;x++) for(int y=-2;y<=2;y++){ float k=exp(-float(x*x+y*y)*.32); vec3 a=texture(A,q+vec2(x,y)*s).rgb; if(bir>.5) a=max(a-.42,0.)*1.1+a*.10; c+=min(a,vec3(6.))*k; w+=k; } o=vec4(c/w,1.); }`;
const FY = `in vec2 q; out vec4 o; uniform sampler2D A,B1,B2,B3; uniform float vaqt; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec3 c=texture(A,q).rgb+texture(B1,q).rgb*.20+texture(B2,q).rgb*.26+texture(B3,q).rgb*.30; c*=1.05; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(max(c,0.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy+fract(vaqt)*91.)-.5)*.016; o=vec4(c,1.); }`;
const G2 = pr(TV, FF), G3 = pr(TV, FB), G4 = pr(TV, FY); let KB = null;

return { pr, G0, G1, G2, G3, G4, tekst, fbo }; };
  function och(c) { if (cv === c && gl && !gl.isContextLost()) return true; if (xato) return false; cv = c; gl = c.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) { xato = true; return false; } try { G = kod(); KB = null; } catch (e) { console.warn('ZARRA', e.message); xato = true; return false; } return true; }
  const royx = (w, I) => { const u = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, u); gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW); return { u, n: I.length, w }; };
  /** Surati yo'q odam: yuzsiz haykal. Hammaga bitta */
  let HAY = {};
  function haykal(w) { if (HAY[w] && HAY[w].gl === gl) return HAY[w]; const h = w / 3 * 4, a = G.tekst(w, h, gl.RGBA32F), b = G.tekst(w, h, gl.RGBA32F), f = G.fbo(a, b), g = G.G0; gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(g.p); gl.uniform4f(g.u('S'), 0, 1, 1, 1); gl.uniform4f(g.u('S2'), 0, 0, .3, 1); gl.uniform2f(g.u('olm'), w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); const X = new Float32Array(w * h * 4), I = []; gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, X); for (let i = 0; i < w * h; i++) if (X[i * 4 + 3] > .5) I.push(i); gl.deleteFramebuffer(f); return HAY[w] = { gl, a, b, ...royx(w, I), hay: 1, en: 2.04, bo: 2.72 }; }
  /** Surat -> zarralar. Surat kesilmaydi: butun holda sig'diriladi, faqat eng cheti zarraga eriydi */
  const tx = document.createElement('canvas'), LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
  function surat(im, w) {
    const h = w / 3 * 4, iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.min(w / iw, h / ih), W = Math.round(iw * k), H = Math.round(ih * k), x0 = (w - W) >> 1, y0 = (h - H) >> 1; tx.width = W; tx.height = H; const c = tx.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, W, H); const D = c.getImageData(0, 0, W, H).data, A = new Float32Array(w * h * 4), B = new Float32Array(w * h * 4), I = [], u = 2.04 / w;
    // Haddan yorug' surat (oq devor, chaqnash) nur bo'lib yaltirab ketmaydi, qorong'isi biroz ochiladi
    let yo = 0; for (let i = 0; i < D.length; i += 4) yo += LIN[D[i]] * .3 + LIN[D[i + 1]] * .59 + LIN[D[i + 2]] * .11; yo /= W * H; const ku = yo > .4 ? .4 / yo : yo < .05 ? Math.min(1.9, Math.sqrt(.05 / Math.max(yo, .004))) : 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, j = (h - 1 - y0 - y) * w + x0 + x, r = Math.min(1, LIN[D[i]] * ku), g = Math.min(1, LIN[D[i + 1]] * ku), b = Math.min(1, LIN[D[i + 2]] * ku), px = (x / W - .5) * 2, py = (y / H - .42) * 2, d = Math.max(0, 1 - px * px * .9 - py * py * .8); A[j * 4] = (x - W / 2) * u; A[j * 4 + 1] = -.34 + (H / 2 - y) * u; A[j * 4 + 2] = .30 * Math.sqrt(d) + .10 * Math.sqrt(r * .3 + g * .59 + b * .11); A[j * 4 + 3] = 4; B[j * 4] = r; B[j * 4 + 1] = g; B[j * 4 + 2] = b; B[j * 4 + 3] = Math.min(x, W - 1 - x, y, H - 1 - y) * u; I.push(j); }
    const t = X => { const q = G.tekst(w, h, gl.RGBA16F); gl.bindTexture(gl.TEXTURE_2D, q); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, X); return q; }; return { gl, a: t(A), b: t(B), ...royx(w, I), en: W * u, bo: H * u };
  }
  const ochir = o => { if (o && !o.hay && o.gl === gl) { gl.deleteTexture(o.a); gl.deleteTexture(o.b); gl.deleteBuffer(o.u); } };
  function kadrB() { const w = cv.width, h = cv.height, t = G.tekst; if (KB && KB.w === w && KB.h === h) return KB; if (KB) { gl.deleteTexture(KB.a); gl.deleteFramebuffer(KB.f); gl.deleteRenderbuffer(KB.z); for (const l of KB.L) { gl.deleteTexture(l.t); gl.deleteFramebuffer(l.f); } } const a = t(w, h, gl.RGBA16F), f = G.fbo(a), z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); const L = [4, 10, 26].map(k => { const W = Math.ceil(w / k), H = Math.ceil(h / k), q = t(W, H, gl.RGBA16F); return { t: q, f: G.fbo(q), W, H }; }); return KB = { w, h, a, f, z, L }; }
  function boshla(t, { ilq = 0, mar = [.56, .56], yer = .247, kam }) { if (kam) KAM = kam; const b = kadrB(), { G1, G2 } = G; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(G2.p); gl.uniform1f(G2.u('vaqt'), t); gl.uniform1f(G2.u('ilq'), ilq); gl.uniform1f(G2.u('yer0'), yer); gl.uniform1f(G2.u('nis'), b.w / b.h); gl.uniform2fv(G2.u('mar'), mar); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(G1.p); gl.uniform1f(G1.u('vaqt'), t); gl.uniform2f(G1.u('ekr'), b.w, b.h); gl.uniform3fv(G1.u('kam'), KAM); gl.uniform1i(G1.u('A'), 0); gl.uniform1i(G1.u('B'), 1); }
  function chiz(o, { p1, p2 = p1, bur = [0, 0, 0], F = 1, T = 0, nur = 1, tum = 0, olc = 1, urg = 0 }) { const u = G.G1.u; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, o.b); gl.uniform4fv(u('O1'), p1); gl.uniform4fv(u('O2'), p2); gl.uniform3fv(u('bur'), bur); for (const [k, v] of Object.entries({ F, T, nur, tum, olc, aks: 0, urg })) gl.uniform1f(u(k), v); gl.uniform1i(u('w'), o.w); gl.bindBuffer(gl.ARRAY_BUFFER, o.u); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_INT, 0, 0); gl.drawArrays(gl.POINTS, 0, o.n); gl.disableVertexAttribArray(0); }
  function tugat(t) { const b = KB, { G3, G4 } = G; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(G3.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(G3.u('A'), 0); let o = b.a; b.L.forEach((l, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.viewport(0, 0, l.W, l.H); gl.bindTexture(gl.TEXTURE_2D, o); gl.uniform2f(G3.u('s'), .8 / l.W, .8 / l.H); gl.uniform1f(G3.u('bir'), i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); o = l.t; }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, b.w, b.h); gl.useProgram(G4.p); [b.a, ...b.L.map(l => l.t)].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(G4.u(['A', 'B1', 'B2', 'B3'][i]), i); }); gl.uniform1f(G4.u('vaqt'), t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  return { och, haykal, surat, ochir, boshla, chiz, tugat, get xato() { return xato; } };
})();
