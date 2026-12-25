// Har bo'limning o'z ko'rinishi: Suhbatlar — osmon (osmon.js), So'rovlar — kartalar devori (devor.js), Natijalar — iplar (ip.js).
// Bu yerda umumiy qismi. WebGL ochilmasa yoki oyna tor bo'lsa, avvalgi sahifalar ishlaydi (suhbat.js, sorov.js, natija.js).
const sekin_ = matchMedia('(prefers-reduced-motion:reduce)').matches, tor_ = (x, a, b) => Math.max(a, Math.min(b, x)), sil = u => u * u * (3 - 2 * u);
const QOR = Object.fromEntries(['suhbatlar', 'sorovlar', 'natijalar'].map(k => [k, SAH[k]])), DN = { nom: '', kadr: null, raf: 0, t: 0, kir: 0, GL: {} };
const matn_ = (q, h) => { const e = typeof q === 'string' ? $(q) : q; if (e && e._h !== h) { e._h = h; e.innerHTML = h; } };
// Har dunyoning tuvali bitta va qayta ishlatiladi: bo'limga har kirganda yangi GPU xotira olinmaydi
function gl3(nom, qur, och) {
  if (nom in DN.GL) return DN.GL[nom]; const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); let g = null; try { g = c.getContext('webgl2', { antialias: true, alpha: false, premultipliedAlpha: true, powerPreference: 'high-performance', ...och }); } catch { } if (!g) return DN.GL[nom] = null;
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); delete DN.GL[nom]; if (DN.nom === nom) { DN.nom = ''; setTimeout(() => S && chiz(true), 300); } });
  try { return DN.GL[nom] = { c, g, ...qur(g) }; } catch (e) { console.error(e); return DN.GL[nom] = null; }
}
function dastur(g, v, f) { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const q = g.createShader(t); g.shaderSource(q, '#version 300 es\nprecision highp float;\n' + s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const U = {}; for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { const a = g.getActiveUniform(p, i).name.replace('[0]', ''); U[a] = g.getUniformLocation(p, a); } return { p, U }; }
const keng_ = () => innerWidth > 1000 && innerHeight > 560;
function dunyo(nom, yangi, W, ich, kadr) {
  if (yangi || DN.nom !== nom || !$('.dn')) { $('#sahifa').innerHTML = `<section class="dn ${nom}">${ich}</section>`; $('.dn').prepend(W.c); DN.kir = performance.now(); yangi = true; }
  DN.nom = nom; DN.kadr = kadr; DN.t = 0; DN.raf ||= requestAnimationFrame(dunyoS); return yangi;
}
function dunyoS(t) { DN.raf = 0; if (!DN.kadr || !S || !$('.dn')) { DN.kadr = null; return; } DN.raf = requestAnimationFrame(dunyoS); if (document.hidden) return; t = performance.now(); const d = DN.t ? Math.min(.05, (t - DN.t) / 1000) : .016; DN.t = t; DN.kadr(t, d); }
const olcham = (c, k = 1) => { const d = Math.min(2, Math.max(1, devicePixelRatio)) * k, w = c.clientWidth, h = c.clientHeight, a = Math.round(w * d), b = Math.round(h * d); if (c.width !== a || c.height !== b) { c.width = a; c.height = b; } return [w, h, a / w]; };
// Ushlab surish: sichqoncha, barmoq va klaviatura
function suril(e, qoy, qad) { if (e._s) return; e._s = 1; let b = 0; e.addEventListener('pointerdown', v => { if (v.button) return; b = 1; e.setPointerCapture(v.pointerId); e.classList.add('ush'); qoy(v.clientX, v.clientY); v.preventDefault(); e.focus({ preventScroll: true }); }); e.addEventListener('pointermove', v => b && qoy(v.clientX, v.clientY)); for (const t of ['pointerup', 'pointercancel']) e.addEventListener(t, () => { b = 0; e.classList.remove('ush'); }); e.addEventListener('keydown', v => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[v.key]; if (!k) return; v.preventDefault(); v.stopPropagation(); qad(k); }); }
