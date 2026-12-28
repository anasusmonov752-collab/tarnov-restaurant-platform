// ── ODAM SAHNASI: har nomzod nur zarralaridan yig'iladi (dvigateli zarra.js). AI u haqda nechta narsani aniqlagan bo'lsa, shuncha tiniq ──
// Tuval bitta va bo'limning hamma ekranida o'sha: odam joydan joyga o'tadi, yo'qolib paydo bo'lmaydi. Vaqt tanlaganda zarra bo'lib o'sha soatga uchadi.
const ODAM = (() => {
  const PN = 3.2 / 18, P = new Map(), K = new Map(), kam = matchMedia('(prefers-reduced-motion:reduce)');
  let cv = null, raf = 0, bor_ = null, kir = 0, ilq = .3, ilqN = .3, mar = [.56, .6], yer = .247, hov = 0, hovN = 0, sift = 1, sek = 0, oxK = 0, navb = [];
  const M_ = [0, 0], S_ = [0, 0], cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), yum = k => { k = cl(k); return k * k * k * (k * (k * 6 - 15) + 10); }, mix = (a, b, k) => a + (b - a) * k;
  const joy = o => { const W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight, k = (9 - o.z) / 9, u = H * PN; return [(o.x - W / 2) / u * k, (H / 2 - o.y) / u * k, o.z, o.s * k]; };
  const bormi = () => { if (bor_ == null) { cv = document.createElement('canvas'); cv.id = 'odamT'; cv.setAttribute('aria-hidden', 'true'); bor_ = ZARRA.och(cv); if (bor_) { ZARRA.haykal(540); ZARRA.haykal(270); }      // kadr chizilayotganda yasalmasin: dastur almashib ketadi
    if (bor_) cv.addEventListener('webglcontextlost', e => { e.preventDefault(); bor_ = null; K.clear(); P.clear(); cv.remove(); setTimeout(() => S && chiz(true), 400); }); } return bor_; };
  // Surat bir marta yuklanadi va zarraga aylanadi: kadrda bittadan, ekran qotmasin
  function surat(a, w) {
    const n = odm(a) || {}; if (!n.rasm || !RT) return ZARRA.haykal(w); const k = `${n.id}:${w}`, x = K.get(k); if (x) { x.t = performance.now(); return x.o; }
    const y = { o: null, t: performance.now() }; K.set(k, y); const im = new Image(); im.onload = () => navb.push(() => { y.o = ZARRA.surat(im, w); }); im.onerror = () => { y.o = ZARRA.haykal(w); }; im.src = `/api/ma/candidates/${encodeURIComponent(n.id)}/photo?t=${encodeURIComponent(RT)}`; return null;
  }
  const tex = (p, w) => surat(p.a, w) || K.get(`${odm(p.a)?.id}:${w === 540 ? 270 : 540}`)?.o || null;
  function tozala() { if (K.size < 34) return; const T = new Set([...P.values()].map(p => String(odm(p.a)?.id))); for (const [k, x] of [...K].sort((a, b) => a[1].t - b[1].t)) { if (K.size < 26) break; if (T.has(k.split(':')[0]) || !x.o) continue; ZARRA.ochir(x.o); K.delete(k); } }
  /** Kim qayerda turadi. Q: [{ a, rol: 'hero'|'orqa'|'joy', x, y, z, s, F, nur, tum }] (x, y — ekrandagi piksel) */
  function qoy(Q, { issiq = .3, markaz, yangi, pol = .247 } = {}) {
    if (!bormi()) return false; const t = performance.now(), B = new Set(); ilqN = issiq; yer = pol; if (markaz) mar = markaz; if (yangi) kir = t; Q.forEach((q, i) => {
      const id = q.a.id, to = [...joy(q), q.F, q.nur ?? 1, q.tum ?? 0]; B.add(id); let p = P.get(id);
      if (!p) { P.set(id, p = { a: q.a, v: [to[0], to[1], to[2], to[3], 0, 0, to[6]], to, rol: q.rol, bosh: i * 1.7 }); p.dan = [...p.v]; p.t0 = t + (yangi ? 260 + i * 90 : 0); p.d = 1700; return; }
      p.a = q.a; p.ket = 0; if (p.to.every((v, j) => Math.abs(v - to[j]) < .002)) { p.rol = q.rol; return; }
      if (q.rol === 'joy' && p.rol === 'hero' && !kam.matches) p.uch = { p1: p.v.slice(0, 4), t0: t, F: p.v[4] }; else if (q.rol !== 'joy') p.uch = null;
      p.dan = [...p.v]; p.to = to; p.t0 = t; p.d = p.uch ? 2500 : q.rol === 'hero' || p.rol === 'hero' ? 1500 : 1100; p.rol = q.rol;
    });
    for (const [id, p] of P) if (!B.has(id) && !p.ket) { p.ket = 1; p.uch = null; p.dan = [...p.v]; p.to = [p.v[0], p.v[1], p.v[2] - .6, p.v[3], 0, 0, 1]; p.t0 = t; p.d = 900; }
    tozala(); raf ||= requestAnimationFrame(kadr); return true;
  }
  const uyda = () => cv && cv.isConnected && st.yol[0] === 'ai';
  function kadr(T) {
    raf = 0; if (!uyda()) return; raf = requestAnimationFrame(kadr); if (document.hidden) return; T = performance.now(); const dt = oxK ? T - oxK : 16; oxK = T;
    if (dt > 30 && dt < 200) { if (++sek > 70 && sift > .6) { sift -= .15; sek = 0; } } else sek = Math.max(0, sek - .5);
    const W = cv.clientWidth, H = cv.clientHeight; if (!W) return; const w = Math.round(Math.min(1920, W * Math.min(devicePixelRatio || 1, 2)) * sift), h = Math.round(w * H / W); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } if (navb.length) try { navb.shift()(); } catch (e) { console.warn(e); }
    const t = kam.matches ? 3 : T / 1000, q = kam.matches ? 1 : 1 - Math.exp(-dt / 260), sil = kam.matches ? 0 : 1; ilq += (ilqN - ilq) * q * .6; hov += (hovN - hov) * q; S_[0] += (M_[0] - S_[0]) * q * .5; S_[1] += (M_[1] - S_[1]) * q * .5;
    ZARRA.boshla(t, { ilq, mar, yer, kam: [sil * (Math.sin(t * .23) * .08 + S_[0] * .36), sil * (Math.sin(t * .19) * .04 - S_[1] * .24), mix(sil ? 7.1 : 9, 9, yum((T - kir) / 2400))] });
    const R = [...P.entries()]; for (const [id, p] of R) { const k = kam.matches ? 1 : yum((T - p.t0) / p.d); p.v = p.to.map((v, j) => mix(p.dan[j], v, k)); if (p.ket && k >= 1) P.delete(id); }
    R.sort((a, b) => a[1].v[2] - b[1].v[2]); for (const [, p] of R) {
      const u = p.uch && (T - p.uch.t0) / 2500; if (u >= 1) p.uch = null; const kat = p.rol === 'hero' || p.uch, o = tex(p, kat ? 540 : 270); if (!o) { p.t0 = T; p.dan = [...p.v.slice(0, 4), 0, 0, p.v[6]]; continue; }
      const [x, y, z, s, F, nur, tum] = p.v, su = !o.hay, b = sil * Math.sin(t * (kat ? .32 : .27) + p.bosh) * (su ? .11 : .17), F2 = p.rol === 'hero' ? cl(F + hov * (1 - F)) : F, n2 = nur * (su ? .9 : 1);
      if (p.uch) ZARRA.chiz(o, { p1: p.uch.p1, p2: p.to.slice(0, 4), bur: [b, 0, b * .6], F: Math.max(p.uch.F, .9), T: u, nur: mix(1, p.to[5], u) * (su ? .9 : 1) }); else if (nur > .01) ZARRA.chiz(o, { p1: [x, y, z, s], bur: [b, p.rol === 'hero' ? sil * Math.sin(t * .41) * .02 : 0, 0], F: F2, nur: n2, tum, olc: kat || s < .6 ? 1 : 1.25 });
    }
    ZARRA.tugat(t);
  }
  addEventListener('pointermove', e => { if (!uyda() || e.pointerType === 'touch') return; M_[0] = e.clientX / innerWidth - .5; M_[1] = e.clientY / innerHeight - .5; }, { passive: true });
  return { qoy, bormi, yarat: () => (bormi() ? cv : null), ustida: v => { hovN = v ? 1 : 0; }, uchyapti: id => !!P.get(id)?.uch, get soni() { return P.size; } };
})();
