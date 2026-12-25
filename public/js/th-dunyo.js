// ── DUNYO: tungi shahar, kun va yo'l (2026-12-25) — nomzod kabineti va mijoz ilovasi uchun umumiy ──
// Rasmlar tayyor (public/xarita): shahar 4x4 plitka, filiallar surati bino_<lat>_<lng>.webp va yol_... Telefon 3D chizmaydi.
// Surati yo'q yangi filialda — o'sha joyning tungi xaritasi. Rasmlar HR panelidagi 3D shahardan (js: public/hr/shahar.js) olingan.
// Hisob-kitob qismi server bilan bitta: services/yol minutes() ni shu yerdan oladi.
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.DN = m; })(typeof self !== 'undefined' ? self : this, function () {
  // Shahar xaritasi chegarasi Mercator birligida (0..1), bitta tomoni 26 km
  const X0 = 0.69197095028298, Y0 = 0.37336900562723246, S = 0.0008636549895957695, W = 2560, KM = W / 26;
  const xy = p => { const s = Math.sin(p.lat * Math.PI / 180); return [(p.lng / 360 + .5 - X0) / S * W, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) - Y0) / S * W]; };
  const ichida = p => { const [x, y] = xy(p); return x > 60 && y > 60 && x < W - 60 && y < W - 60; };
  const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  /** Taxminiy yo'l vaqti, daqiqa: to'g'ri chiziq x1.35; yaqin — piyoda, uzoq — transport kutish bilan */
  const min = d => { if (d == null || !(d >= 0)) return null; const y = d * 1.35, m = d <= 1.2 ? y / 4.8 * 60 : 10 + y / 21 * 60; return Math.max(5, Math.ceil(m / 5) * 5); };

  // ── Ish kuni: jadval matnidan ("6/1, 10:00–22:00 yoki 11:00–23:00"). Yozilmagani o'ylab topilmaydi ──
  function kun(s) {
    const t = String(s || ''), opts = [], re = /(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/g; let m;
    while ((m = re.exec(t)) && opts.length < 3) { const a = +m[1] * 60 + +m[2]; let b = +m[3] * 60 + +m[4]; if (+m[1] > 24 || +m[3] > 24 || +m[2] > 59 || +m[4] > 59) continue; if (b <= a) b += 1440; if (b - a >= 180 && b - a <= 1080) opts.push([a, b]); }
    const P = [...t.matchAll(/(?:^|[^\d:.\/])([1-7])\s*\/\s*([1-7])(?![\d\/])/g)].map(x => [+x[1], +x[2]]);
    const h = /(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?\s*(?:soat|час)/i.exec(t);
    const soat = opts.length ? null : h && +h[1] >= 3 && +h[1] <= 18 ? [+h[1], h[2] ? +h[2] : 0] : null;
    return opts.length || soat || P.length === 1 ? { opts, naqsh: P.length === 1 ? P[0] : null, soat } : null;
  }
  /** Bir kunda qancha (so'm): kunlik — o'zi; oylik — faqat ish kunlari ma'lum bo'lsa */
  function kunlik(v, naqsh) {
    if (v.salaryCurrency === 'usd') return null;
    let a = v.salaryFrom || v.salaryTo, b = v.salaryTo || v.salaryFrom; if (!a || b < 50000) return null;
    const oy = (v.salaryPeriod || 'month') === 'month';
    if (oy) { if (!naqsh || a < 1e6) return null; const k = 30.4 * naqsh[0] / (naqsh[0] + naqsh[1]); a /= k; b /= k; }
    const r = x => Math.round(x / 1e4) * 10;
    return { a: r(a), b: r(b), taxminan: oy };
  }
  // Osmon rangi — kun daqiqasi bo'yicha
  const OSM = [[0, 14, 10, 36], [270, 23, 18, 63], [360, 92, 63, 132], [420, 196, 102, 76], [510, 78, 112, 196], [720, 41, 88, 184], [960, 64, 100, 190], [1080, 190, 86, 62], [1160, 112, 50, 134], [1240, 36, 22, 79], [1440, 14, 10, 36]];
  function osmon(m) { m = ((m % 1440) + 1440) % 1440; let i = 0; while (OSM[i + 1][0] < m) i++; const a = OSM[i], b = OSM[i + 1], q = (m - a[0]) / (b[0] - a[0]); return `rgb(${[1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * q)).join()})`; }
  const soatT = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

  // ── Rasm: filial surati; bo'lmasa — tungi xarita ──
  const nom = (k, g) => `/xarita/${k}_${(+g.lat).toFixed(4)}_${(+g.lng).toFixed(4)}.webp`;
  function rasm(el, k, g) {
    el.classList.add('dy-r'); el.innerHTML = '';
    if (!g) return;
    const im = new Image(); im.alt = ''; im.decoding = 'async'; im.dataset.nozoom = '1';
    im.onerror = () => { im.remove(); if (!ichida(g)) return; el.classList.add('tek'); xarita(el, { lat: g.lat, lng: g.lng, km: k === 'yol' ? 5 : 3.2, oy: k === 'yol' ? 0 : -.07 }); el.insertAdjacentHTML('beforeend', '<i class="dy-ch"></i>'); };
    im.src = nom(k, g); el.appendChild(im);
  }
  // ── Xarita: tayyor rasmni suradi va kattalashtiradi (tekis, tepadan). set({lat,lng,km}) — km: el eniga sig'adigan masofa ──
  function xarita(el, o) {
    const b = document.createElement('div'); b.className = 'dy-x'; el.appendChild(b);
    const T = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const im = new Image(); im.alt = ''; im.dataset.nozoom = '1'; im.style.cssText = `left:${c * 640}px;top:${r * 640}px`; b.appendChild(im); T.push([im, r, c]); }
    const M = { el, k: 1, x: 0, y: 0, set(q) {
      Object.assign(o, q); const w = el.clientWidth || 360, h = el.clientHeight || 300, [cx, cy] = xy(o);
      M.k = w / (o.km * KM); M.x = w / 2 - cx * M.k; M.y = h * (.5 + (o.oy || 0)) - cy * M.k;
      b.style.transform = `translate(${M.x.toFixed(1)}px,${M.y.toFixed(1)}px) scale(${M.k.toFixed(4)})`;
      const a = 640 * M.k; T.forEach(([im, r, c]) => { const l = M.x + c * a, u = M.y + r * a; if (!im.src && l < w + 80 && u < h + 80 && l + a > -80 && u + a > -80) im.src = `/xarita/${r}${c}.webp`; });
      return M; },
      ekr(p) { const [x, y] = xy(p); return [M.x + x * M.k, M.y + y * M.k]; } };
    return M.set({});
  }
  // ── To'liq ekran oynasi (faqat brauzerda; t, esc, haptic, syncBack — sahifaniki). orqa() true qaytarsa — ichkaridagi bo'lak yopildi ──
  const ORQA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
  let OY = null;
  function oyna(cls, html, orqa) {
    yop(); const el = document.createElement('div'); el.className = 'dyo ' + cls; el.setAttribute('role', 'dialog');
    el.innerHTML = html + `<button type="button" class="dyo-x" aria-label="${esc(t('cb.back'))}">${ORQA}</button>`;
    document.body.appendChild(el); OY = { el, orqa }; el.querySelector('.dyo-x').onclick = qayt;
    document.body.classList.add('dyo-lock'); requestAnimationFrame(() => el.classList.add('on')); syncBack(); return el;
  }
  function yop() { if (!OY) return; const e = OY.el; OY = null; e.remove(); document.body.classList.remove('dyo-lock'); syncBack(); }
  function qayt() { if (!OY) return; haptic(); if (OY.orqa && OY.orqa()) return; yop(); }
  return { xy, ichida, km, min, kun, kunlik, osmon, soatT, rasm, xarita, nom, oyna, yop, qayt, ochiq: () => !!OY };
});
