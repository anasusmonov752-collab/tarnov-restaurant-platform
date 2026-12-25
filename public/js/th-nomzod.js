// ── NOMZOD: UYINGIZDAN · BIR KUNINGIZ · SHU BINO · JAVOB VAQTI (2026-12-25) ──────────
// profil.html bilan bitta doirada ishlaydi (t, esc, api, haptic, JOBS, P, INVITE, showJob, pickHome, openInvite ... o'sha yerda).
// Xarita, jadval va osmon — js/th-dunyo.js (DN). Ko'rinish — css/th-dunyo.css. Hech narsa o'ylab topilmaydi: ma'lumot yo'q bo'lsa bo'lak chiqmaydi.
const NZ = (() => {
  const kmT = n => String(Math.round(n * 10) / 10).replace('.', ',');
  const QAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>';
  const { oyna, yop, qayt } = DN;               // to'liq ekran oynasi — js/th-dunyo.js

  // ══ UYINGIZDAN: uy atrofidagi doira va ichidagi ishlar ══
  const MAX = 15;
  const yaqin = () => (P && P.home && DN.ichida(P.home) ? JOBS.map((v, i) => ({ v, i, km: +v.km || 0 })).filter(x => x.v.pt && x.km > 0).sort((a, b) => a.km - b.km) : []);
  const boshR = L => [3, 5, 8, 11, MAX].find(r => L.filter(x => x.km <= r).length >= 3) || Math.min(MAX, Math.max(2, Math.ceil(L[0].km)));
  function uyKarta() {
    if (!P || !window.thMap || !JOBS.some(v => v.pt)) return '';
    if (!P.home) return `<button type="button" class="uk" data-uk="yo'q"><span class="uk-x"></span><span class="uk-t"><b>${esc(t('yl.uyT'))}</b><small>${esc(t('yl.uyYoq'))}</small></span><em>${esc(t('mp.set'))}</em></button>`;
    const L = yaqin(); if (!L.length || L[0].km > MAX) return '';
    const r = boshR(L);
    return `<button type="button" class="uk" data-uk="1"><span class="uk-x"></span><span class="uk-t"><b>${esc(t('yl.uyT'))}</b><small>${esc(t('yl.uyN', { n: L.filter(x => x.km <= r).length, r }))}</small></span>${QAL}</button>`;
  }
  function uyUla(box) {
    const b = box.querySelector('[data-uk]'); if (!b) return;
    const bor = b.dataset.uk === '1', h = bor ? P.home : { lat: 41.311, lng: 69.262 }, x = b.querySelector('.uk-x');
    const M = DN.xarita(x, { lat: h.lat, lng: h.lng, km: 11, oy: bor ? -.2 : 0 }); M.set({ lng: h.lng - (bor ? .036 : 0) });
    const L = bor ? yaqin().slice(0, 9) : [];
    if (bor) { const [a, c] = M.ekr(P.home); x.insertAdjacentHTML('beforeend', L.map(j => M.ekr(j.v.pt)).filter(([m]) => m > x.clientWidth * .52).map(([m, n]) => `<i style="left:${m}px;top:${n}px"></i>`).join('') + `<u style="left:${a}px;top:${c}px"></u>`); }
    b.onclick = () => { haptic(); bor ? uyingizdan() : pickHome(null, () => { if (yaqin().length) uyingizdan(); }); };
  }
  function uyingizdan() {
    const L = yaqin(); if (!L.length) return;
    let R = boshR(L), rasm = null, royxat = null;
    const el = oyna('uy', `<div class="uy-m"><div class="uy-d"></div><div class="uy-y"></div><button type="button" class="uy-u">${esc(t('yl.uyim'))}</button></div>
      <div class="uy-h"><h2></h2><p></p></div>
      <div class="uy-f"><label class="uy-s"><span>${esc(t('mp.kmS', { n: 2 }))}</span><span class="uy-l"><i></i><b></b><input type="range" min="2" max="${MAX}" step="1" value="${R}" aria-label="${esc(t('yl.uyT'))}"></span><span>${esc(t('mp.kmS', { n: MAX }))}</span></label><button type="button" class="dy-b"></button></div>
      <div class="uy-r"><div class="uy-rh"></div><div class="uy-rl"></div></div>`, () => { if (!royxat) return false; och(null); return true; });
    const q = s => el.querySelector(s), m = q('.uy-m'), M = DN.xarita(m, { lat: P.home.lat, lng: P.home.lng, km: 20, oy: -.02 });
    m.insertBefore(m.lastChild, m.firstChild);
    // Doira kattalashadi va xarita uzoqlashadi — ikkalasi birga
    const chiz = () => {
      const w = m.clientWidth, h = m.clientHeight, r = w * (.31 + .15 * (R - 2) / (MAX - 2));
      M.set({ km: R * w / r }); const [cx, cy] = M.ekr(P.home);
      Object.assign(q('.uy-d').style, { width: r * 2 + 'px', height: r * 2 + 'px', left: cx + 'px', top: cy + 'px' });
      Object.assign(q('.uy-u').style, { left: cx + 'px', top: cy + 'px' });
      const ich = L.filter(x => x.km <= R), tepa = q('.uy-h').offsetTop + 92, past = h - q('.uy-f').offsetHeight - 12;
      // Yorliqlar: bir-birini va "Uyim" ni bosmaydi; joy qolmasa — eng yaqin yorliqqa qo'shilib, soni ko'rinadi
      const Q = [], U = [cx - 42, cy - 24, cx + 42, cy + 24], ur = (a, b) => a[0] < b[2] + 5 && a[2] > b[0] - 5 && a[1] < b[3] + 5 && a[3] > b[1] - 5;
      ich.forEach(x => {
        const [px, py] = M.ekr(x.v.pt), s = salBig(x.v), W = Math.min(190, Math.max(jobName(x.v)[0].length * 8.6, (s[2] ? 0 : s[0].length * 8.2) + 58) + 26), H = 50;
        const o = Q.find(g => Math.hypot(g.px - px, g.py - py) < 14);
        if (o) { o.L.push(x); return; }
        const jy = [[-W / 2, -H - 9], [-W / 2, 9], [9, -H / 2], [-W - 9, -H / 2]].map(([a, b]) => { const l = Math.max(10, Math.min(w - W - 10, px + a)), u = py + b; return [l, u, l + W, u + H]; })
          .find(b => b[1] > tepa && b[3] < past && !ur(b, U) && !Q.some(g => ur(b, g.b)));
        if (jy) Q.push({ px, py, b: jy, L: [x] });
        else if (Q.length) Q.sort((a, b) => Math.hypot(a.px - px, a.py - py) - Math.hypot(b.px - px, b.py - py))[0].L.push(x);
      });
      q('.uy-y').innerHTML = L.filter(x => x.km <= R * 1.7).map(x => { const [a, b] = M.ekr(x.v.pt); return `<i class="${x.km <= R ? 'on' : ''}" style="left:${a.toFixed(1)}px;top:${b.toFixed(1)}px"></i>`; }).join('')
        + Q.map((g, n) => { const x = g.L[0], s = salBig(x.v); return `<button type="button" data-g="${n}" style="left:${g.b[0].toFixed(1)}px;top:${g.b[1].toFixed(1)}px;width:${(g.b[2] - g.b[0]).toFixed(1)}px"><b>${esc(g.L.length > 1 ? t('cb.nJobs', { n: g.L.length }) : jobName(x.v)[0])}</b><small>${g.L.length > 1 ? '' : s[2] ? '' : `<em>${esc(s[0])}</em> `}${esc(t('mp.kmS', { n: kmT(x.km) }))}</small></button>`; }).join('');
      q('.uy-y').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const g = Q[+b.dataset.g]; haptic(); g.L.length > 1 ? och(g.L) : showJob(g.L[0].v); });
      const n = ich.length, keyin = L.find(x => x.km > R), f = q('.dy-b');
      q('.uy-h h2').textContent = n ? t('cb.nJobs', { n }) : t('yl.uy0'); q('.uy-h p').textContent = t('yl.uyIch', { r: R });
      q('.uy-l b').textContent = t('mp.kmS', { n: R }); q('.uy-l').style.setProperty('--q', (R - 2) / (MAX - 2)); q('input').value = R;
      f.textContent = n ? t(n === 1 ? 'yl.uyKor1' : 'yl.uyKor', { n }) : t('yl.uyKeng', { r: Math.ceil(keyin ? keyin.km : MAX) });
      f.onclick = () => { haptic(); if (n) och(ich); else { R = Math.min(MAX, Math.ceil(keyin.km)); chiz(); } };
    };
    // Ro'yxat — yaqinidan uzog'iga
    function och(X) {
      royxat = X; el.classList.toggle('rx', !!X); if (!X) return;
      q('.uy-rh').textContent = t('cb.nJobs', { n: X.length });
      q('.uy-rl').innerHTML = X.map(x => { const [a] = jobName(x.v), s = salBig(x.v); return `<button type="button" data-i="${x.i}">${thRoles.neon(x.v.role)}<span class="uy-n"><b>${esc(a)}</b><small>${esc([x.v.employer || placeOf(x.v), jobTime(x.v)].filter(Boolean)[0] || '')}</small></span><span class="uy-o"><b>${esc(s[2] ? '' : s[0])}</b><small>${esc(t('mp.kmS', { n: kmT(x.km) }))}</small></span></button>`; }).join('');
      q('.uy-rl').scrollTop = 0; q('.uy-rl').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { haptic(); showJob(JOBS[+b.dataset.i]); });
    }
    q('input').oninput = e => { const r = +e.target.value; if (r === R) return; R = r; haptic(); cancelAnimationFrame(rasm); rasm = requestAnimationFrame(chiz); };
    q('.uy-u').onclick = () => pickHome(null, () => { if (DN.ochiq() && el.isConnected) { yaqin().length ? uyingizdan() : yop(); } });
    m.onclick = e => { if (royxat && !e.target.closest('button')) och(null); };
    chiz(); new ResizeObserver(() => { if (el.isConnected) chiz(); }).observe(m);
  }

  // ══ BIR KUNINGIZ: ish kuni osmon rangida ══
  const kunOf = v => { const k = DN.kun(v.schedule); return k && (k.opts.length || k.soat) ? k : null; };
  const lab = o => `${DN.soatT(o[0])}–${DN.soatT(o[1])}`;
  const soatN = m => String(Math.round(m / 30) / 2).replace('.', ',');
  const osm = (a, b, yon) => { const n = 14, S = []; for (let i = 0; i <= n; i++) S.push(`${DN.osmon(a + (b - a) * i / n)} ${(i / n * 100).toFixed(1)}%`); return `linear-gradient(${yon},${S.join(',')})`; };
  function kunKarta(v) {
    const k = kunOf(v); if (!k) return ''; const o = k.opts[0];
    const a = o ? o[0] - 90 : 360, b = o ? o[1] + 90 : 1380, p = x => ((x - a) / (b - a) * 100).toFixed(1) + '%';
    return `<button type="button" class="kk" data-kun style="background:${osm(a, b, '90deg')}"><span class="kk-t"><b>${esc(t('yl.kun'))}</b><small>${esc(o ? t('yl.kunS', { n: soatN(o[1] - o[0]) }) : t('yl.kunS', { n: k.soat[1] ? k.soat.join('–') : k.soat[0] }))}</small></span>${QAL}
      ${o ? `<span class="kk-c"><i style="left:${p(o[0])};right:${(100 - parseFloat(p(o[1]))).toFixed(1)}%"></i><em style="left:${p(o[0])}">${DN.soatT(o[0])}</em><em class="o" style="right:${(100 - parseFloat(p(o[1]))).toFixed(1)}%">${DN.soatT(o[1])}</em></span>` : ''}</button>`;
  }
  function birKun(v) {
    const k = kunOf(v); if (!k) return; let z = 0;
    const el = oyna('kn', '<div class="kn-s"><div class="kn-i"></div></div><div class="kn-f"><button type="button" class="dy-b"></button></div>');
    const f = el.querySelector('.dy-b'); f.disabled = !!v.applied; f.textContent = t(v.applied ? 'cb.applied' : 'cb.apply'); f.onclick = () => { haptic(); openApply(v); };
    const chiz = () => {
      const o = k.opts[z], S = el.querySelector('.kn-s'), I = el.querySelector('.kn-i'), pul = DN.kunlik(v, k.naqsh), sal = salBig(v);
      const uy = o && +v.km ? DN.min(+v.km) + 10 : 0, H = Math.max(S.clientHeight - 88, 580), T = 164 + (k.opts.length > 1 ? 50 : 0), B = k.naqsh ? 92 : 34;
      const q = o ? [o[0] - uy, o[1] + (uy ? uy - 10 : 0)] : [480, 1200], g = uy ? 56 : 0;      // yo'l qatorlari yozuvi bir-biriga tushmasin
      const y1 = T + g, y2 = H - B - 24 - g, yy = m => m <= o[0] ? T + (uy ? (m - q[0]) / uy * g : 0) : m >= o[1] ? y2 + (uy ? (m - o[1]) / (q[1] - o[1]) * g : 0) : y1 + (m - o[0]) / (o[1] - o[0]) * (y2 - y1);
      // Osmon: har balandlikdagi rang o'sha soatniki
      const st = o ? [[0, o[0] - uy - 70], [yy(o[0]), o[0]], ...[.2, .4, .6, .8].map(p => [y1 + p * (y2 - y1), o[0] + p * (o[1] - o[0])]), [y2, o[1]], [H, o[1] + uy + 90]] : [[0, 420], [H * .5, 780], [H, 1330]];
      const G = []; st.forEach(([y, m], i) => { G.push(`${DN.osmon(m)} ${y.toFixed(0)}px`); const n = st[i + 1]; if (n) for (let j = 1; j < 5; j++) G.push(`${DN.osmon(m + (n[1] - m) * j / 5)} ${(y + (n[0] - y) * j / 5).toFixed(0)}px`); });
      el.style.setProperty('--ox', DN.osmon(st[st.length - 1][1])); I.style.height = H + 'px'; I.style.background = `linear-gradient(180deg,${G.join(',')})`;
      const qator = (m, n, s, kl = '') => `<div class="kn-q ${kl}" style="top:${yy(m).toFixed(0)}px"><time>${DN.soatT(Math.round(m / 5) * 5)}</time><i></i><span>${esc(n)}${s ? `<small>${esc(s)}</small>` : ''}</span></div>`;
      const yor = m => { const h = ((m % 1440) + 1440) % 1440; return h > 330 && h < 1140 ? 'kun' : 'tun'; };
      const ort = (y1 + y2) / 2;
      I.innerHTML = `<div class="kn-h"><h2>${esc(jobName(v)[0])}</h2><p>${esc([sal[2] ? '' : sal[0] + ' ' + sal[1], branchesOf(v) || v.where || placeOnly(v)].filter(Boolean).join(', '))}</p>
          ${k.opts.length > 1 ? `<div class="kn-v">${k.opts.map((x, i) => `<button type="button" data-z="${i}" class="${i === z ? 'on' : ''}">${lab(x)}</button>`).join('')}</div>` : ''}</div>
        ${o ? `<b class="kn-n ${yor(o[0])}" style="top:${(T - 26).toFixed(0)}px"></b>${yor(o[1]) === 'tun' && yor(o[0]) === 'kun' ? `<b class="kn-n tun k" style="top:${(y2 - 26).toFixed(0)}px"></b>` : ''}
        <div class="kn-l" style="top:${yy(q[0]).toFixed(0)}px;height:${(yy(q[1]) - yy(q[0])).toFixed(0)}px"></div><div class="kn-l q" style="top:${y1.toFixed(0)}px;height:${(y2 - y1).toFixed(0)}px"></div>
        ${uy ? qator(q[0], t('yl.uydan'), t('mp.km', { n: v.km })) : ''}${qator(o[0], t('yl.bosh'), '')}${qator(o[1], t('yl.tugash'), '')}${uy ? qator(q[1], t('yl.uyda'), t('yl.tax')) : ''}` : ''}
        <div class="kn-o ${o ? '' : 'y'}" style="top:${ort.toFixed(0)}px"><h3>${esc(t('yl.soat', { n: o ? soatN(o[1] - o[0]) : k.soat[1] ? k.soat.join('–') : k.soat[0] }))}</h3><p>${esc(t('yl.ishda'))}</p>
          ${pul ? `<h4>${esc(t('yl.ming', { n: pul.a === pul.b ? pul.a : pul.a + '–' + pul.b }))}</h4><p>${esc(t(pul.taxminan ? 'yl.kunT' : v.salaryPeriod === 'shift' ? 'yl.smena' : 'yl.kunP'))}</p>` : ''}</div>
        ${k.naqsh ? `<div class="kn-w"><div>${Array.from({ length: k.naqsh[0] + k.naqsh[1] }, (_, i) => `<i class="${i < k.naqsh[0] ? '' : 'd'}"></i>`).join('')}</div><p>${esc(t('yl.hafta', { a: k.naqsh[0], b: k.naqsh[1] }))}</p></div>` : ''}`;
      I.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { if (+b.dataset.z === z) return; z = +b.dataset.z; haptic(); chiz(); });
    };
    chiz(); let w = el.clientHeight; new ResizeObserver(() => { if (el.isConnected && el.clientHeight !== w) { w = el.clientHeight; chiz(); } }).observe(el);
  }

  // ══ SHU BINO: suhbat kuni ══ #vp ichida (openInvite). Holat vaqtga qarab o'zi almashadi
  const SOAT = 36e5, MIN = 6e4;
  const bugunmi = d => !!(d && d.at && d.status !== 'offered' && (d.confirmed || d.onWay || d.arrived) && sameDay(new Date(d.at), new Date()) && Date.now() - new Date(d.at) < 4 * SOAT);
  function holat(d, now = Date.now()) {
    const at = +new Date(d.at), qol = at - now, w = d.way, e = d.eta ? +new Date(d.eta.at) : 0, l = w ? +new Date(w.leave) : 0;
    const uz = w ? t('yl.uz', { k: kmT(w.km), n: w.min }) : '';
    if (d.arrived) return { t: t('yl.keldiT'), s: t('cb.aArrivedSt') };
    if (d.onWay) {
      const m = e ? Math.ceil((e - now) / MIN) : 0;
      if (m > 0) return { t: t('yl.qoldi', { n: m }), s: e > at + 5 * MIN ? t('yl.kech', { t: hm(e) }) : t('yl.korish'), kech: e > at + 5 * MIN, ar: qol <= SOAT, gps: !!d.geo };
      if (e && qol > SOAT) return { t: t('yl.erta'), s: t('yl.ertaS', { t: hm(at - SOAT) }), gps: false };      // server ham "Yetib keldim" ni 1 soat qolganda qabul qiladi
      return { t: t(e ? 'yl.yaqin' : 'yl.yolda'), s: t('yl.korish'), ar: qol <= SOAT, gps: !!d.geo };
    }
    if (qol <= 0) return { t: t('yl.boshl'), s: t('yl.boshlS'), ar: true };
    const b = { w: qol <= 4 * SOAT, ar2: qol <= 45 * MIN };
    if (l && now < l) return { t: t('yl.chiq', { t: hm(l) }), s: uz, ...b };
    if (l) return { t: t('yl.hozir'), s: now + w.min * MIN > at ? t('yl.hozirK', { t: hm(now + w.min * MIN) }) : uz, ...b };
    const s = Math.floor(qol / SOAT), m = Math.floor(qol % SOAT / MIN);
    return { t: t(s ? 'yl.kutS' : 'yl.kutM', { s, m }), s: '', uy: !!d.geo && P && !P.home && !!window.thMap, ...b };
  }
  const holatHtml = (h, d) => `<h2>${esc(h.t)}</h2>${h.s ? `<p class="${h.kech ? 'kech' : ''}">${esc(h.s)}</p>` : ''}${h.uy ? `<button type="button" class="sb-g" data-sbuy>${VP_IC.pin}${esc(t('yl.uyAyt'))}</button>` : ''}${h.gps ? `<button type="button" class="sb-g" data-sbgps>${VP_IC.pin}${esc(t('yl.aniq'))}</button><small>${esc(t('yl.maxfiy'))}</small>` : ''}`;
  function binoHtml(d) {
    const joy = [d.placeName, d.address].filter((x, i, a) => x && a.indexOf(x) === i);
    return `<div class="sb"><div class="sb-r">${d.geo ? `<span class="sb-y">${esc(t('yl.shuyer'))}</span>` : ''}<div class="sb-h"><p>${esc(t('yl.bugun'))}</p><time>${esc(hm(d.at))}</time></div></div>
      <div class="sb-p"><div class="sb-x"></div>
        <div class="sb-j"><span><b>${esc(d.waits ? t('yl.kutadi', { n: d.waits }) : d.client)}</b><small>${esc(joy.join(', '))}</small></span>${d.geo || d.map ? `<button type="button" data-sbyol>${esc(t('yl.yolk'))}</button>` : ''}</div></div></div>`;
  }
  let SOATI = null;
  function binoUla(d) {
    const B = $('vpBody'), r = B.querySelector('.sb-r'), im = document.createElement('div'); im.className = 'sb-im'; r.prepend(im); DN.rasm(im, 'bino', d.geo);
    const y = B.querySelector('[data-sbyol]'); if (y) y.onclick = () => { haptic(); openOut(d.geo ? thMap.links(d.geo).yandex : d.map); };
    let eski = '';
    const yangila = () => {
      if (INVITE !== d || !B.querySelector('.sb-x')) { clearInterval(SOATI); return; }
      const h = holat(d), k = JSON.stringify(h); if (k === eski) return; eski = k;
      const x = B.querySelector('.sb-x'); x.innerHTML = holatHtml(h, d); if (!d._nega) binoFoot(d, h);
      const g = x.querySelector('[data-sbgps]'); if (g) g.onclick = () => aniqla(d, g);
      const u = x.querySelector('[data-sbuy]'); if (u) u.onclick = () => pickHome(null, () => openInvite(d.id));
    };
    clearInterval(SOATI); SOATI = setInterval(yangila, 15000); yangila(); d._yangila = () => { eski = ''; yangila(); };
  }
  function binoFoot(d, h = holat(d)) {
    const f = $('vpIv'), tx = (op, k) => `<button class="iv-t" data-op="${op}">${esc(t(k))}</button>`;
    f.innerHTML = d.arrived ? `<button class="btn" data-ivq2>${esc(t('cb.aWriteHr'))}</button>`
      : (h.kech ? `<button class="btn" data-ivq2>${esc(t('yl.kechYoz'))}</button>` : h.ar ? `<button class="btn" data-op="ar">${esc(t('cb.aArrived'))}</button>` : h.w ? `<button class="btn" data-op="w">${esc(t('cb.aOnWay'))}</button>` : '')
        + `<div class="iv-r">${h.ar2 || (h.kech && h.ar) ? tx('ar', 'cb.aArrived') : ''}<button class="iv-t no" data-no>${esc(t('cb.aIvNo'))}</button></div>`;
    f.querySelectorAll('[data-op]').forEach(b => b.onclick = () => inviteAct(b.dataset.op, b));
    const n = f.querySelector('[data-no]'); if (n) n.onclick = () => { haptic(); d._nega = true; inviteFoot('why'); };
    const c = f.querySelector('[data-ivq2]'); if (c) c.onclick = () => yozish(d);
  }
  const yozish = d => { haptic(); const c = d.clientId; closeJob(); OPEN_CHAT = c; pickTab('tM'); };
  async function aniqla(d, b) {
    if (b.disabled) return; haptic(); const tx = b.innerHTML; b.disabled = true; b.textContent = t('yl.aniqq');
    try {
      // Ba'zi Telegram ilovalarida ruxsat oynasi javobsiz qoladi — tugma abadiy kutmasin
      const p = await Promise.race([thMap.locate(), new Promise((_, r) => setTimeout(() => r(new Error('vaqt')), 40000))]);
      const r = await api('/api/cand/interviews/' + encodeURIComponent(d.id) + '/loc', { method: 'POST', body: JSON.stringify({ lat: p.lat, lng: p.lng }) });
      d.eta = r.eta; toast(t(r.near ? 'yl.yaqin' : 'yl.yangil')); d._yangila();
    } catch (e) { b.disabled = false; b.innerHTML = tx; toast(e && e.status ? e.message : t('yl.gpsYoq')); if (e && e.status === 409) openInvite(d.id); }
  }
  const ulash = d => { const g = d.geo ? thMap.links(d.geo).google : d.map || '', u = 'https://t.me/share/url?url=' + encodeURIComponent(g) + '&text=' + encodeURIComponent(t('yl.ulashT', { w: ivWhen(d.at), c: d.client, a: d.placeName || d.address || '' })); try { TG && TG.openTelegramLink ? TG.openTelegramLink(u) : window.open(u, '_blank'); } catch (e) { location.href = u; } };

  // Suhbat kuni kartasi — Ish o'rinlari tepasida va Arizalarim ichida: vaqt, qachon chiqish, bino
  const suhbatKarta = iv => { const h = holat(iv); return `<button type="button" class="sk" data-sk="${esc(iv.id)}"><span class="sk-r"></span><span class="sk-t"><small>${esc(t('yl.bugun'))}</small><time>${esc(hm(iv.at))}</time><b>${esc(h.t)}</b></span>${QAL}</button>`; };
  function skUla(box, L) { box.querySelectorAll('[data-sk]').forEach(b => { const iv = L.find(x => x.id === b.dataset.sk); if (iv) DN.rasm(b.querySelector('.sk-r'), 'bino', iv.geo); b.onclick = e => { e.stopPropagation(); haptic(); openInvite(b.dataset.sk); }; }); }
  const bugungi = () => APPS.filter(a => !a.final && bugunmi(a.interview)).map(a => a.interview).sort((a, b) => new Date(a.at) - new Date(b.at));

  // ══ JAVOB VAQTI: yuborildi -> ko'rildi -> odatda qachon javob bo'ladi (haqiqiy kunlar o'qi) ══
  function javob(a) {
    if (!a.reply || a.decided || a.final || (a.interview && a.interview.at) || a.screen) return '';
    const S = (a.steps || []).filter(x => x.at), b = S.find(x => x.key === 'sent'), k = S.find(x => x.key === 'reviewed'); if (!b) return '';
    const D = 864e5, t0 = +new Date(b.at), t1 = t0 + a.reply * D, n = Date.now(), oxir = Math.max(t1, n), p = x => (Math.min(1, Math.max(0, (x - t0) / (oxir - t0))) * 100).toFixed(1);
    const o = n > t1 + D / 2;
    return `<div class="jv"><p>${esc(o ? t('yl.jvO', { n: a.reply }) : t('yl.jv', { n: a.reply }))}</p>
      <div class="jv-c"><i style="width:${p(n)}%"></i><u style="left:0"></u>${k ? `<u style="left:${p(+new Date(k.at))}%"></u>` : ''}<u class="h" style="left:${p(n)}%"></u>${o ? '' : '<u class="j" style="left:100%"></u>'}</div>
      <div class="jv-l"><span>${esc(t('cb.h.sent'))}<b>${esc(dmy(t0))}</b></span>${k ? `<span>${esc(t('cb.h.reviewed'))}<b>${esc(hAt(k.at))}</b></span>` : ''}<span>${esc(t(o ? 'yl.bugunK' : 'yl.jvK'))}<b>${esc(dmy(o ? n : t1))}</b></span></div></div>`;
  }
  return { ochiq: DN.ochiq, qayt, yop, uyKarta, uyUla, uyingizdan, kunKarta, birKun, bugunmi, binoHtml, binoUla, binoFoot, ulash, suhbatKarta, skUla, bugungi, javob, holat };
})();
