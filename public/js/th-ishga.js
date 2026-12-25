// ── RESTORAN: O'RINLAR · ISHGA OLASIZMI? · BIRINCHI HAFTA · SHARTLAR HISOBI · YOZISHMA TEPASI (2026-12-25) ──
// miniapp.html bilan bitta doirada (t, esc, api, haptic, VACS, SL_ROWS, candRows, whoOf, photoOf, openSheet ...). Ko'rinish: css/th-qadam.css
const BH = (() => {
  const S = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const OK = S('<path d="M20 6 9 17l-5-5"/>'), ONG = S('<path d="m9 6 6 6-6 6"/>'), PLUS = S('<path d="M12 5v14M5 12h14"/>');
  const YUZ = '<svg class="or-y" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><circle cx="20" cy="15" r="7"/><path d="M6 40c0-9 6-14 14-14s14 5 14 14z"/></svg>';
  const bosh = s => s.charAt(0).toUpperCase() + s.slice(1);
  const yuz = (r, cls) => { const p = photoOf(r); return `<span class="or ${cls}">${p ? `<img loading="lazy" decoding="async" src="${esc(p)}" alt="" data-nozoom>` : YUZ}</span>`; };
  const vacOf = r => r.k === 'ap' ? r.it.vacancyId : (SL_ROWS.find(s => s.id === r.it.shortlistId) || {}).vacancyId || '';
  const ketgan = r => r.it.pl && r.it.pl.status === 'left';

  // ── O'rinlar: nechta odam kerak bo'lsa — shuncha joy; ishga olingan va suhbatdagilar o'z yuzi bilan o'tiradi ──
  function orinlar(v, katta) {
    const R = candRows().filter(r => vacOf(r) === v.id), ish = R.filter(r => r.seg === 'hired' && !ketgan(r)), iv = R.filter(r => r.seg === 'iv');
    const N = Math.max(1, +v.headcount || 1), bor = Math.max(ish.length, PEOPLE_AT ? 0 : (v.funnel || {}).hired || 0), bosh_ = Math.max(0, N - bor), max = katta ? 10 : 6;
    const joy = [...ish.map(r => yuz(r, 'ol')), ...(PEOPLE_AT ? [] : Array(bor).fill(`<span class="or ol">${YUZ}</span>`)), ...iv.slice(0, bosh_).map(r => yuz(r, 'iv')), ...Array(Math.max(0, bosh_ - iv.length)).fill('<span class="or bo"></span>')];
    const ort = joy.length - max;
    const gap = [bosh_ ? t('bh.bosh', { n: bosh_ }) : t('bh.toldi'), iv.length ? t('bh.suh', { n: iv.length }) : ''].filter(Boolean).join(', ');
    return `<div class="ors${katta ? ' kt' : ''}"><div class="ors-q">${joy.slice(0, ort > 0 ? max - 1 : max).join('')}${ort > 0 ? `<span class="or son">+${ort + 1}</span>` : ''}</div><b class="${bosh_ ? '' : 'or-t'}">${esc(bosh(gap))}${katta && !bosh_ && v.status === 'open' ? `<small>${esc(t('bh.yopD'))}</small>` : ''}${!katta && bosh_ && (v.funnel || {}).mos ? `<small>${esc(t('bh.bazada', { n: v.funnel.mos }))}</small>` : ''}</b></div>`;
  }

  // ── Ishga olasizmi? Suratni kunga torting yoki kunni bosing; 5 soniya qaytarish mumkin ──
  const KUN = d => bosh(d === 0 ? t('td.dToday') : d === 1 ? t('td.dTom') : t('qd.indin'));
  let KUT = null;
  function yubor() {
    const K = KUT; if (!K) return; KUT = null; clearTimeout(K.vaqt); K.el.remove();
    api(`/api/ma/shortlists/${encodeURIComponent(K.it.shortlistId)}/items/${encodeURIComponent(K.it.candidateId)}`, { method: 'POST', keepalive: true, body: JSON.stringify({ state: 'hired', start: K.d }) })
      .then(() => { loadMe(); K.refresh(); if (!document.hidden) birinchiKunSora(); }, e => { showMsg(e.message); K.refresh(); });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) yubor(); });
  window.addEventListener('pagehide', yubor);
  /** Ishga olingach bir marta: nomzodga nima kiyish, nima olib kelishni aytib qo'yish (Client.onboard bo'sh bo'lsa) */
  async function birinchiKunSora() {
    try { if (localStorage.getItem('th_bk_s')) return; const o = await api('/api/ma/onboard'); if (o.time || o.dress || o.bring || o.contact) return; localStorage.setItem('th_bk_s', '1'); } catch (e) { return; }
    if ($('sheet').classList.contains('on') || DN.ochiq()) return;
    openSheet(t('bh.bkT'), `<p class="hint" style="margin:0 0 16px">${esc(t('bh.bkD'))}</p><button class="btn" id="bhBk" style="width:100%">${esc(t('bh.bkB'))}</button>`);
    $('bhBk').onclick = () => { haptic(); showOnboard(); };
  }
  function qaror(r, refresh) {
    if (!r) return; yubor();
    const c = candOf(r), w = whoOf(c), it = r.it, ph = photoOf(r), at = (it.iv && it.iv.at) || it.interviewAt, keldi = at && new Date(at) < new Date();
    const fakt = [expTxt(c.experienceYears, c.experienceMonths), c.age ? t('fact.age', { n: c.age }) : '', placeShort(c.location)].filter(Boolean).join(', ');
    const el = DN.oyna('qr', `<div class="qr-h"><h2>${esc(t('bh.olasiz'))}</h2><p>${esc(keldi ? t('bh.suhbatda', { k: bosh(dayWord(at)) }) : r.vac)}</p></div>
      <div class="qr-m"><div class="qr-k" role="img" aria-label="${esc(w.title)}"><span class="qr-r">${ph ? `<img src="${esc(ph)}" alt="" draggable="false" data-nozoom>` : YUZ}</span><b>${esc(w.title)}</b><small>${esc(fakt)}</small></div></div>
      <div class="qr-p"><p>${esc(t('bh.qachon'))}</p><div class="qr-o">${[0, 1, 2].map(d => `<button type="button" data-d="${d}"><b>${esc(KUN(d))}</b><small>${esc(dShort(Date.now() + d * 864e5))}</small></button>`).join('')}</div>
      <button type="button" class="qr-n">${esc(t('bh.olmayman'))}</button></div>`);
    const k = el.querySelector('.qr-k'), B = [...el.querySelectorAll('[data-d]')]; let s = null, n = -1;
    const nish = (x, y) => { const m = B.findIndex(b => { const q = b.getBoundingClientRect(); return x > q.left - 4 && x < q.right + 4 && y > q.top - 46 && y < q.bottom + 30; }); if (m !== n) { n = m; if (m >= 0) haptic('sel'); B.forEach((b, i) => b.classList.toggle('on', i === m)); } };
    k.onpointerdown = e => { s = { x: e.clientX, y: e.clientY, id: e.pointerId }; k.setPointerCapture(e.pointerId); k.classList.add('ush'); };
    k.onpointermove = e => { if (!s) return; const a = e.clientX - s.x, b = e.clientY - s.y, q = Math.min(1, Math.max(0, b / 190)); k.style.transform = `translate(${a}px,${b}px) scale(${(1 - q * .52).toFixed(3)}) rotate(${(a / 26).toFixed(1)}deg)`; nish(e.clientX, e.clientY); };
    const qoy = e => { if (!s) return; s = null; k.classList.remove('ush'); if (n >= 0 && e.type === 'pointerup') ol(n); else { k.style.transform = ''; nish(-99, -99); } };
    k.onpointerup = qoy; k.onpointercancel = qoy;
    function ol(d) {
      haptic(); try { TG && TG.HapticFeedback && TG.HapticFeedback.notificationOccurred('success'); } catch (e) {}
      DN.yop(); if ($('cx').classList.contains('on')) closeCand();
      const q = document.createElement('div'); q.className = 'vt-q';
      q.innerHTML = `<span><b>${esc(t('bh.olindi', { i: w.title }))}</b><small>${esc(t('bh.chiqadi', { k: KUN(d) }))}</small></span><button type="button">${esc(t('vt.qaytar'))}</button><i></i>`;
      document.body.appendChild(q); requestAnimationFrame(() => q.classList.add('on'));
      KUT = { it, d, refresh, el: q, vaqt: setTimeout(yubor, 5000) };
      q.querySelector('button').onclick = () => { if (!KUT) return; clearTimeout(KUT.vaqt); KUT = null; q.remove(); haptic(); };
    }
    B.forEach((b, i) => b.onclick = () => ol(i));
    el.querySelector('.qr-n').onclick = () => { haptic(); DN.yop(); nfSheet(it, () => { if ($('cx').classList.contains('on')) closeCand(); refresh(); }); };
  }

  // ── Birinchi hafta: yangi odam yetti kun ichida qoladimi ──
  const haftada = r => r.seg === 'hired' && r.it.pl && r.it.pl.status === 'active' && r.it.pl.kun <= 7;
  // Savol: chiqish kunida, keyin oxirgi javobdan uch kun o'tsa
  const sora = p => p.kun >= 1 && (!p.ok || Date.now() - new Date(p.ok) > 3 * 864e5);
  function haftaK(r) {
    const c = candOf(r), w = whoOf(c), p = r.it.pl, q = sora(p), ph = photoOf(r);
    const hol = p.muammo ? t('bh.muammo') : p.kun < 1 ? t('bh.chiqadi', { k: p.kun === 0 ? KUN(1) : dShort(p.at) }) : q ? t(p.kun === 1 ? 'bh.chiqdimi' : 'bh.ishdami') : t('bh.nkun', { n: p.kun });
    return `<div class="hf${p.muammo ? ' mu' : ''}"><button type="button" class="hf-h" data-cx="${esc(r.key)}"><span class="hf-r">${ph ? `<img src="${esc(ph)}" alt="" data-nozoom>` : YUZ}</span><span class="hf-t"><b>${esc(w.title)}</b><small>${esc(r.vac)}</small></span>${ONG}</button>
      <div class="hf-7" role="img" aria-label="${esc(p.kun < 1 ? hol : t('bh.nkun', { n: p.kun }))}">${Array.from({ length: 7 }, (_, i) => `<i class="${i + 1 < p.kun || (i + 1 === p.kun && !q) ? 'ot' : i + 1 === p.kun ? 'bu' : ''}"></i>`).join('')}</div>
      <p>${esc(hol)}</p>
      <div class="hf-a">${q ? `<button type="button" class="ha" data-hf="ha" data-k="${esc(r.key)}">${esc(t(p.kun === 1 ? 'bh.chiqdi' : 'bh.ishda'))}</button>` : ''}${p.muammo && r.it.threadId ? `<button type="button" class="ha" data-wch="${esc(r.cid)}">${esc(t('act.write'))}</button>` : ''}<button type="button" data-hf="yoq" data-k="${esc(r.key)}">${esc(t(p.kun < 1 ? 'bh.ozgar' : p.kun === 1 && q ? 'bh.chiqmadi' : 'bh.ketdi'))}</button></div></div>`;
  }
  const hafta = rows => { const L = rows.filter(haftada).sort((a, b) => sora(b.it.pl) - sora(a.it.pl) || a.it.pl.kun - b.it.pl.kun); return L.length ? `<div class="hfs">${L.map(haftaK).join('')}</div>` : ''; };
  const ayt = (r, body) => api(`/api/ma/hires/${encodeURIComponent(r.it.shortlistId)}/${encodeURIComponent(r.it.candidateId)}`, { method: 'POST', body: JSON.stringify(body) });
  function haftaUla(root, refresh) {
    root.querySelectorAll('[data-hf]').forEach(b => b.onclick = async e => {
      e.stopPropagation(); haptic(); const r = ROW_BY[b.dataset.k]; if (!r) return;
      if (b.dataset.hf === 'yoq') return yoqS(r, refresh);
      b.disabled = true; try { await ayt(r, { ha: true }); r.it.pl.ok = new Date().toISOString(); renderCab(); refresh(); } catch (x) { showMsg(x.message); b.disabled = false; }
    });
  }
  function yoqS(r, refresh) {
    const p = r.it.pl, O = [];
    if (p.kunOz && !p.ok) [1, 2].forEach(d => O.push([{ d }, t('bh.kunda', { k: KUN(d) })]));
    if (p.kun >= 1 && !p.ok) O.push([{ ha: false, reason: 'no_show' }, t('bh.umuman')]);
    if (p.kun >= 1) O.push([{ ketdi: true }, t('bh.ishlab')]);
    if (p.kun < 1) O.push([{ ha: false, reason: 'cand_refused' }, t('bh.voz')]);
    openSheet(t('bh.nima', { i: whoOf(candOf(r)).title }), `<div class="rj-l">${O.map(([, l], i) => `<button type="button" class="rj-o" data-yq="${i}"><i></i><span>${esc(l)}</span></button>`).join('')}</div>`);
    $('shB').querySelectorAll('[data-yq]').forEach(b => b.onclick = async () => {
      $('shB').querySelectorAll('[data-yq]').forEach(x => x.disabled = true); const body = O[+b.dataset.yq][0];
      try { await ayt(r, body); closeSheet(); haptic(); await refresh(); if (body.d === undefined) ornigaS(r); else showMsg(t('bh.kunOk')); }
      catch (e) { showMsg(e.message); $('shB').querySelectorAll('[data-yq]').forEach(x => x.disabled = false); }
    });
  }
  /** Ketdi — o'rniga kim: shu vakansiyada suhbatdan o'tgan yoki kutayotganlar, yuzi bilan */
  function ornigaS(r) {
    const v = vacOf(r), T = { iv: 0, work: 1, new: 2 }, L = candRows().filter(x => x.cid !== r.cid && vacOf(x) === v && x.seg in T).sort((a, b) => T[a.seg] - T[b.seg] || byScore(a, b)).slice(0, 6);
    openSheet(t('bh.orniga'), L.length ? `<div class="og">${L.map(x => { const c = candOf(x), w = whoOf(c), ph = photoOf(x); return `<button type="button" data-og="${esc(x.key)}"><span class="hf-r">${ph ? `<img src="${esc(ph)}" alt="" data-nozoom>` : YUZ}</span><b>${esc(w.open ? w.title : expTxt(c.experienceYears, c.experienceMonths) || t('rc2.none'))}</b><small>${esc(t('cd.' + x.seg))}</small></button>`; }).join('')}</div>`
      : `<p class="hint" style="margin:0 0 16px">${esc(t('bh.ogYoq'))}</p><button class="btn" id="ogB" style="width:100%">${esc(t('bh.bazadan'))}</button>`);
    $('shB').querySelectorAll('[data-og]').forEach(b => b.onclick = () => { haptic(); closeSheet(); showCand(b.dataset.og); });
    if ($('ogB')) $('ogB').onclick = () => { haptic(); closeSheet(); if (VACS.some(x => x.id === v && x.status === 'open')) startMatches(v, document.createElement('button')); else { CD_MODE = 'base'; pickTab('tAP'); } };
  }

  // ── Vakansiya formasi: shu shartlarda necha kishi qoladi ──
  let VAQT = null, RUN = 0;
  function hisob(el, q, bosildi) {
    clearTimeout(VAQT); if (!q.role || q.role === 'boshqa') { RUN++; el.innerHTML = ''; return; }
    VAQT = setTimeout(async () => {
      const men = ++RUN; let d; try { d = await api('/api/ma/vacancies/count', { method: 'POST', body: JSON.stringify(q) }); } catch (e) { return; }
      if (men !== RUN || !el.isConnected) return;
      el.innerHTML = d.n == null ? '' : `<div class="hs"><span><b>${d.n}</b> ${esc(t('bh.mos', { n: d.n }))}</span>${d.kes ? `<button type="button" data-kes="${d.kes.k}">${esc(t('bh.kes.' + d.kes.k))}<b>+${d.kes.n}</b></button>` : ''}</div>`;
      const b = el.querySelector('[data-kes]'); if (b) b.onclick = () => { haptic('sel'); bosildi(b.dataset.kes); };
    }, 300);
  }
  /** 3-qadam: maydonlar yopiq qator; bosilsa ochiladi, to'ldirilgani matni bilan turadi */
  function qatorlar(box) {
    box.querySelectorAll('.qs').forEach(q => {
      const i = q.querySelector('input,textarea'), h = q.querySelector('.qs-h'), v = q.querySelector('.qs-v');
      const c = () => { const x = i.value.trim().replace(/\n+/g, ', '); v.textContent = x; q.classList.toggle('bor', !!x); }; c(); i.addEventListener('input', c);
      h.onclick = () => { haptic('sel'); const on = q.classList.toggle('on'); h.setAttribute('aria-expanded', on); if (on) i.focus(); };
    });
  }
  const qator = (id, nom, ich) => `<div class="qs"><button type="button" class="qs-h" aria-expanded="false"><span><b>${esc(nom)}</b><small class="qs-v"></small></span><i>${PLUS}</i></button><div class="qs-b">${ich}</div></div>`;

  // ── Yozishma ──
  const savollar = c => c.pinned ? ['bh.s.top', 'bh.s.tolov', 'bh.s.yordam'] : c.iv ? ['bh.s.kut', 'bh.s.yetdi', 'bh.s.kech', 'bh.s.hujjat'] : c.ish ? ['bh.s.ertaga', 'bh.s.savol', 'bh.s.yaxshi'] : ['bh.s.qachon', 'bh.s.hali', 'bh.s.rahmat'];
  function suhbat(c) {
    const T = $('cvTop'), Q = $('cvQ'), inp = $('cvIn');
    T.innerHTML = c.iv ? `<button type="button" class="ct"><time>${esc(hhmm(new Date(c.iv.at)))}</time><span><b>${esc(bosh(dayWord(c.iv.at)))}</b><small>${esc([t('qd.suhbat'), c.iv.joy].filter(Boolean).join(', '))}</small></span>${ONG}</button>`
      : c.ish ? `<button type="button" class="ct"><span><b>${esc(t('bh.ishgaOl'))}</b><small>${esc(t('bh.hafta'))}</small></span>${ONG}</button>` : '';
    const b = T.querySelector('.ct'); if (b) b.onclick = () => { haptic(); showResume(c.candidateId); };
    Q.innerHTML = savollar(c).map(k => `<button type="button">${esc(t(k))}</button>`).join(''); Q.hidden = false; inp.value = '';
    Q.querySelectorAll('button').forEach(x => x.onclick = () => { haptic(); inp.value = x.textContent; inp.focus(); Q.hidden = true; });
    inp.oninput = () => { Q.hidden = !!inp.value.trim(); };
  }
  const javobsiz = c => !c.pinned && c.lastMsgFrom === 'candidate';
  const belgi = c => c.iv ? `<div class="ch-k"><b>${esc(bosh(dayWord(c.iv.at)) + ', ' + hhmm(new Date(c.iv.at)))}</b></div>` : c.ish ? `<div class="ch-k ish"><b>${esc(t('bh.ishgaOl'))}</b></div>` : '';

  // ── Bo'sh ekran: sababi va keyingi ish ──
  function boshE(seg, cnt) {
    const ochiq = VACS.filter(v => v.status === 'open').length, kut = cnt.new || 0, ish = cnt.work || 0;
    const X = seg === 'new' ? (!ochiq && VACS.length + 1 && VAC_BOR ? ['bh.e.vacT', 'bh.e.vacD', 'vac', 'bh.e.vacB'] : ['bh.e.newT', 'bh.e.newD', 'base', 'bh.bazadan'])
      : seg === 'rw' ? ['bh.e.rwT', '', '', ''] : seg === 'arch' ? ['bh.e.arT', '', '', '']
      : [seg === 'iv' ? 'bh.e.ivT' : seg === 'hired' ? 'bh.e.hiT' : 'bh.e.woT', kut ? 'bh.e.kut' : ish && seg !== 'work' ? 'bh.e.ish' : '', kut ? 'new' : ish && seg !== 'work' ? 'work' : '', 'bh.e.kor'];
    return `<div class="ch-bosh"><b>${esc(t(X[0]))}</b>${X[1] ? `<p>${esc(t(X[1], { n: kut || ish }))}</p>` : ''}${X[2] ? `<button type="button" class="btn" data-bosh="${X[2]}">${esc(t(X[3]))}</button>` : ''}</div>`;
  }
  let VAC_BOR = false;                                       // vakansiyalar o'qilganmi («vakansiya oching» taxmin bilan aytilmasin)
  const vacKeldi = () => { VAC_BOR = true; };
  function boshUla(root) { const b = root.querySelector('[data-bosh]'); if (b) b.onclick = () => { haptic(); const k = b.dataset.bosh; if (k === 'vac') { pickTab('tVC'); vacForm(null); } else if (k === 'base') { CD_MODE = 'base'; renderCands(); } else { CD_SEG = k; renderCands(); } }; }
  /** Joylar to'lgan, e'lon ochiq — bitta bosishda yopish (yopilmasa odamlar bekorga ariza beradi) */
  const tolgan = v => v.status === 'open' && candRows().filter(r => vacOf(r) === v.id && r.seg === 'hired' && !ketgan(r)).length >= Math.max(1, +v.headcount || 1);
  return { tolgan, orinlar, qaror, hafta, haftada, haftaUla, hisob, qator, qatorlar, suhbat, javobsiz, belgi, boshE, boshUla, vacKeldi, vacOf };
})();
