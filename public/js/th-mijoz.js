// ── MIJOZ: KIM YO'LDA · YUZMA-YUZ · VAQTGA TORTISH · MAOSHNI TORTING · KREDIT = ODAM (2026-12-25) ──────────
// miniapp.html bilan bitta doirada (t, esc, api, haptic, candRows, whoOf, photoOf, MQ, ivPrefs, ivSheet ... o'sha yerda).
// Rasm va oyna — js/th-dunyo.js (DN). Ko'rinish — css/th-dunyo.css. Amallar yangi emas: botdagi va kartadagi tugmalarning o'zi.
const MJ = (() => {
  const MIN = 6e4, SOAT = 36e5;
  const yuz = r => { const p = photoOf(r); return p ? `<img src="${esc(p)}" alt="" decoding="async" data-nozoom>` : whoOf(candOf(r)).avatar; };
  const nomi = r => { const w = whoOf(r.it); return w.open ? w.title : anonT(r.it) || w.title; };

  // ══ KIM YO'LDA ══ Mijoz faqat daqiqani ko'radi: nomzodning joyi va yo'nalishi yo'q (services/yol). Aylana — vaqt, joy emas
  const bugun = () => candRows().filter(r => r.k === 'sl' && r.it.iv && r.it.iv.at && ['scheduled', 'confirmed', 'done'].includes(r.it.iv.status) && r.it.iv.clientSaid !== 'noshow' && dayDiff(new Date(r.it.iv.at)) === 0)
    .sort((a, b) => new Date(a.it.iv.at) - new Date(b.it.iv.at));
  function holat(iv, now = Date.now()) {
    const at = +new Date(iv.at), e = iv.eta ? +new Date(iv.eta.at) : 0;
    if (iv.clientSaid === 'came') return { k: 'oldi', o: 4, t: t('yo.oldi') };
    if (iv.candSaid === 'went') return { k: 'keldi', o: 0, t: t('yo.keldi') };
    if (iv.onWay) {
      const m = e ? Math.ceil((e - now) / MIN) : null, kech = e > at + 5 * MIN;
      return m > 0 ? { k: 'yol', o: 1, m, kech, t: t(kech ? 'yo.kech' : 'yo.min', { n: m }) } : { k: 'yol', o: 1, m: e ? 0 : null, t: t(e ? 'yo.oz' : 'yo.yolda') };
    }
    const vaqt = hhmm(new Date(at));
    if (!iv.confirmed) return { k: 'yoq', o: 3, ogoh: true, t: t('yo.javobsiz', { t: vaqt }) };
    return at - now < 45 * MIN ? { k: 'yoq', o: 2, ogoh: true, t: t('yo.chiqmagan', { t: vaqt }) } : { k: 'yoq', o: 3, t: t('yo.kutilyapti', { t: vaqt }) };
  }
  // Karta faqat suhbatga 4 soat qolganda (nomzodda "Yo'lga chiqdim" shu payt ochiladi) yoki kimdir yo'lda/kelgan bo'lsa
  const faol = L => L.filter(r => { const iv = r.it.iv, d = new Date(iv.at) - Date.now(), h = holat(iv).k; return h !== 'oldi' && (h === 'yol' || h === 'keldi' ? d > -4 * SOAT : d < 4 * SOAT && d > -1.5 * SOAT); });
  const sarlavha = L => { const h = L.map(r => holat(r.it.iv).k), y = h.filter(k => k === 'yol').length, k = h.filter(x => x === 'keldi').length; return y ? t('yo.n', { n: y }) : k ? t('yo.kn', { n: k }) : t('yo.0'); };
  function yolKarta() {
    const L = faol(bugun()); if (!L.length) return '';
    const b = L.find(r => holat(r.it.iv).k === 'yoq') || L[0], O = L.slice().sort((x, y) => holat(x.it.iv).o - holat(y.it.iv).o).slice(0, 4);
    return `<button type="button" class="yk" data-yk><span class="yk-r"></span><span class="yk-t"><b>${esc(sarlavha(L))}</b><small>${esc([t('yo.bugunN', { n: L.length }), t('yo.kel', { t: hhmm(new Date(b.it.iv.at)) })].join(', '))}</small></span>
      <span class="yk-f">${O.map(r => { const h = holat(r.it.iv); return `<span class="yk-u ${h.k}"><i>${yuz(r)}</i><em>${esc(h.k === 'keldi' ? t('yo.keldiQ') : h.m > 0 ? t('yo.daq', { n: h.m }) : h.k === 'yol' ? t('yo.yoldaQ') : hhmm(new Date(r.it.iv.at)))}</em></span>`; }).join('')}</span></button>`;
  }
  function yolUla(root) { const b = root.querySelector('[data-yk]'); if (!b) return false; const L = faol(bugun()); DN.rasm(b.querySelector('.yk-r'), 'yol', (L[0] || {}).it && L[0].it.iv.geo); b.onclick = () => { haptic(); kimYolda(); }; return true; }
  // «Bugun» ochiq turganda faqat shu karta yangilanadi
  async function kartaYangi() { const k = document.querySelector('#tdBody [data-yk]'); if (!k || DN.ochiq() || !(await yangila()) || !k.isConnected) return; const h = document.createElement('div'); h.innerHTML = yolKarta(); if (!h.firstElementChild) { k.remove(); return; } k.replaceWith(h.firstElementChild); yolUla($('tdBody')); }
  // Holatlar yengil so'rov bilan yangilanadi: butun ro'yxat qayta yuklanmaydi
  let SONGI = 0;
  async function yangila() {
    if (document.hidden || Date.now() - SONGI < 40000) return false; SONGI = Date.now();
    try { const W = await api('/api/ma/way'); SL_ROWS.forEach(s => (s.items || []).forEach(i => { if (i.iv && W[i.iv.id]) i.iv = W[i.iv.id]; })); return true; } catch (e) { return false; }
  }
  const burchak = [20, 155, 75, 200, -20, 118, 48, 178, 0, 100];       // sarlavha (tepa chap) bo'sh qoladi
  function kimYolda() {
    let F = '', X = 0, SOATI = null;
    const el = DN.oyna('yo', `<div class="yo-m"><div class="yo-r"></div><div class="yo-a"></div><div class="yo-y"></div></div><div class="yo-h"><h2></h2><p></p><div class="yo-v"></div></div><div class="yo-p"></div>`);
    const q = s => el.querySelector(s); let rasmda = null;
    const chiz = () => {
      const H = bugun(), J = [...new Set(H.map(r => r.it.iv.placeName || r.it.iv.address || ''))];
      if (!J.includes(F)) F = ((faol(H)[0] || H[0] || { it: { iv: {} } }).it.iv.placeName) || J[0] || '';
      const L = H.filter(r => (r.it.iv.placeName || r.it.iv.address || '') === F), g = (L.find(r => r.it.iv.geo) || { it: { iv: {} } }).it.iv.geo, gk = g ? g.lat + ',' + g.lng : 'yo\'q';
      if (gk !== rasmda) { rasmda = gk; DN.rasm(q('.yo-r'), 'yol', g); }
      q('.yo-h h2').textContent = L.length ? sarlavha(L) : t('yo.bosh'); q('.yo-h p').textContent = J.length > 1 ? '' : F;
      q('.yo-v').innerHTML = J.length > 1 ? J.map((x, i) => `<button type="button" data-f="${i}" class="${x === F ? 'on' : ''}">${esc(x || t('yo.boshqa'))}</button>`).join('') : '';
      q('.yo-v').querySelectorAll('[data-f]').forEach(b => b.onclick = () => { haptic('sel'); F = J[+b.dataset.f]; chiz(); });
      // Aylanalar: 10, 20, 30 daqiqa
      const m = q('.yo-m'), w = m.clientWidth, h = m.clientHeight, cx = w / 2, cy = h * .58, R = Math.min(w * .44, h * .4);
      q('.yo-a').innerHTML = !L.length ? '' : [10, 20, 30].map(n => `<i style="left:${cx}px;top:${cy}px;width:${R * n / 15}px;height:${R * n / 15}px"></i><em style="left:${cx}px;top:${(cy + R * n / 30).toFixed(0)}px">${esc(t('yo.daq', { n }))}</em>`).join('');
      const Y = q('.yo-y'), kerak = new Set(); let yn = 0, kn = 0; const kl = L.filter(r => holat(r.it.iv).k === 'keldi').length;
      L.forEach(r => {
        const s = holat(r.it.iv); if (s.k !== 'yol' && s.k !== 'keldi') return; const id = r.it.iv.id; kerak.add(id);
        let x, y; if (s.k === 'keldi') { x = cx + (kn++ - (kl - 1) / 2) * 40; y = cy; } else { const a = burchak[yn++ % burchak.length] * Math.PI / 180, d = Math.max(kl ? 70 : 52, R * Math.min(s.m == null ? 30 : s.m, 32) / 30); x = Math.max(32, Math.min(w - 32, cx + Math.cos(a) * d)); y = cy + Math.sin(a) * d; }
        let u = Y.querySelector(`[data-u="${CSS.escape(id)}"]`); if (!u) { u = document.createElement('button'); u.type = 'button'; u.dataset.u = id; u.innerHTML = `<i>${yuz(r)}</i><em></em>`; Y.appendChild(u); }
        u.className = s.k + (x > w - 104 || x < cx - 20 && x > 108 ? ' chap' : ''); u.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`; u.lastChild.textContent = s.k === 'keldi' ? '' : s.m > 0 ? t('yo.daq', { n: s.m }) : t('yo.yoldaQ'); u.setAttribute('aria-label', nomi(r) + ', ' + s.t); u.onclick = () => ochil(r);
      });
      Y.querySelectorAll('[data-u]').forEach(u => { if (!kerak.has(u.dataset.u)) u.remove(); });
      const S = L.slice().sort((a, b) => { const A = holat(a.it.iv), B = holat(b.it.iv); return A.o - B.o || (A.m || 0) - (B.m || 0) || new Date(a.it.iv.at) - new Date(b.it.iv.at); });
      q('.yo-p').innerHTML = S.map((r, i) => { const s = holat(r.it.iv), tel = String((r.it.contact && r.it.contact.phone) || '').replace(/[^\d+]/g, '');
        return `<div class="yo-q"><button type="button" class="yo-k" data-i="${i}"><i>${yuz(r)}</i><span><b>${esc(nomi(r))}</b><small class="${s.k === 'keldi' ? 'ok' : s.ogoh || s.kech ? 'og' : ''}">${esc(s.t)}</small></span></button>${s.k === 'keldi' ? `<button type="button" class="yo-b a" data-ol="${i}">${esc(t('yo.kutib'))}</button>` : s.k !== 'oldi' && r.it.threadId ? `<button type="button" class="yo-b" data-yz="${i}">${esc(t('act.write'))}</button>` : s.k !== 'oldi' && tel ? `<a class="yo-b" href="tel:${esc(tel)}">${esc(t('act.call'))}</a>` : ''}</div>`; }).join('');
      q('.yo-p').querySelectorAll('[data-i]').forEach(b => b.onclick = () => ochil(S[+b.dataset.i]));
      q('.yo-p').querySelectorAll('[data-yz]').forEach(b => b.onclick = () => { haptic(); const c = S[+b.dataset.yz].it.candidateId; DN.yop(); openChatWith(c); });
      q('.yo-p').querySelectorAll('[data-ol]').forEach(b => b.onclick = async () => {
        if (b.disabled) return; b.disabled = true; haptic();
        try { await api('/api/ma/interviews/' + encodeURIComponent(S[+b.dataset.ol].it.iv.id) + '/outcome', { method: 'POST', body: JSON.stringify({ came: true }) }); await loadPeople(); X++; renderToday(); chiz(); }
        catch (e) { showMsg(e.message); b.disabled = false; }
      });
    };
    const ochil = r => { haptic(); showCand(r.key); };
    chiz(); SONGI = 0; const yur = async () => { if (!el.isConnected) { clearInterval(SOATI); return; } await yangila(); if (el.isConnected) chiz(); };
    SOATI = setInterval(yur, 15000); yur(); new ResizeObserver(() => { if (el.isConnected) chiz(); }).observe(q('.yo-m'));
  }

  // ══ YUZMA-YUZ ══ Kartalar ko'rinishining kartasi (mqDraw): bitta odam butun ekranda, ma'lumot pastda
  const tilT = l => { const m = /^\s*([^—–-]+?)\s*(?:[—–-].*)?$/.exec(String(l)); const s = (m ? m[1] : String(l)).trim(); return /^(узб|uzb|o.zb)/i.test(s) ? t('yz.uzb') : /^(рус|rus)/i.test(s) ? t('yz.rus') : /^(англ|ingl|engl)/i.test(s) ? t('yz.eng') : s; };
  function yuzma({ r, c, w, it, rz, study, start, dir, hint, tags }) {
    const js = ((rz && rz.workHistory) || []).filter(x => x && (x.position || x.company)).map(x => ({ n: x.company || x.position, mo: mqMonths(x.period), d: x.period || '' })), tot = js.reduce((a, j) => a + j.mo, 0);
    const taj = !rz ? '…' : !js.length ? t('mq.noExpH') : tot ? mqFmt(tot) + (js.some(j => /[–-]/.test(j.d)) ? '+' : '') : t('mq.noDur');
    const joylar = js.map(j => [j.n, j.mo ? mqFmt(j.mo) : ''].filter(Boolean).join(' ')).join(', ');
    const til = [...new Set(((rz && rz.languages && rz.languages.length ? rz.languages : c.languages) || []).map(tilT))].join(', ');
    const F = [[t('d.langs'), til], [t('mq.study'), study], [t('mq.salary'), rz && salNice(rz.salaryExpectation)], [t('mq.k.start'), rz && start], [t('d.shift'), rz && rz.shift ? shiftL(rz.shift) : '']].filter(x => x[1]);
    const joy = placeShort(c.location), yosh = c.age ? t('fact.age', { n: c.age }) : '';
    return `<div class="mq-card yz ${c.hasPhoto ? '' : 'rsiz'} ${hint ? 'hint' : dir}" id="mqCard">
      <span class="yz-r">${c.hasPhoto ? `<img decoding="async" draggable="false" src="${candPhoto(r.cid)}" alt="">` : w.avatar}</span>
      <div class="yz-c"><span>${esc(t('yz.ariza', { r: c.roleText || r.vac || w.sub || '' }))}</span>${isTop(r) ? `<span class="yz-top">${esc(t('td.best'))}</span>` : ''}${tags.map(x => `<span class="yz-g">${esc(x)}</span>`).join('')}</div>
      <button type="button" class="yz-z" id="mqRz">${esc(t('yz.rez'))}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button>
      <div class="yz-q">
        <h2>${esc(w.open ? String(w.title || '').trim() : [yosh, joy].filter(Boolean).join(', ') || w.title)}</h2>
        ${w.open && (yosh || joy) ? `<p>${esc([yosh, joy].filter(Boolean).join(', '))}</p>` : ''}
        ${ckHtml(it.checks, 2)}
        <div class="yz-f"><span class="k"><small>${esc(t('mq.exp'))}</small><b>${esc(taj)}</b>${joylar ? `<em>${esc(joylar)}</em>` : ''}</span>${F.map(([l, v]) => `<span><small>${esc(l)}</small><b>${esc(v)}</b></span>`).join('')}</div>
      </div></div>`;
  }

  // ══ VAQTGA TORTISH ══ Kartani bosib turganda oynalar chiqadi; ustiga qo'yib yuborilsa — taklif (nomzod shu oraliqdagi 3 vaqtdan tanlaydi)
  // Jonli raqam: vaqtni o'zi tanlagan 11 nomzoddan 8 tasi kelgan, tayyor vaqt berilgan 40 tadan 9 tasi — shuning uchun oyna, bitta soat emas
  const ORALIQ = [[10, 12], [12, 14], [14, 16], [16, 18], [17, 19], [18, 20]];
  function oynalar(P, self) {
    const dur = +P.dur || 20, busy = (P.busy || []).filter(b => b.candidateId !== self).map(b => +new Date(b.at)), O = [];
    const top = (kun, [a, b]) => {
      const T = m => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + kun); d.setMinutes(m); return d; }, S = [];
      for (let m = a * 60; m <= b * 60 && S.length < 3; m += dur) { const d = T(m); if (+d < Date.now() + 2 * SOAT || busy.some(x => Math.abs(x - d) < dur * MIN) || S.some(x => d - x < 60 * MIN)) continue; S.push(d); }
      return S.length >= 2 ? { kun, a, b, S } : null;
    };
    const bg = ORALIQ.map(o => top(0, o)).filter(Boolean)[0]; if (bg) O.push(bg);
    for (const k of [1, 1, 2, 2, 3]) { if (O.length >= 3) break; const o = [[10, 12], [14, 16], [17, 19], [12, 14]].map(x => top(k, x)).filter(Boolean).find(x => !O.some(y => y.kun === x.kun && y.a === x.a)); if (o) O.push(o); }
    return O;
  }
  const bosh = s => s.charAt(0).toUpperCase() + s.slice(1);
  const kunN = k => k === 0 ? t('td.dToday') : k === 1 ? t('td.dTom') : dShort(Date.now() + k * 864e5);
  let KUTYAPTI = null;                                       // qaytarish mumkin bo'lgan taklif
  function yubor() {
    const K = KUTYAPTI; if (!K) return; KUTYAPTI = null; clearTimeout(K.vaqt); if (K.el) K.el.remove();
    api(`/api/ma/applications/${encodeURIComponent(K.it.id)}/interview`, { method: 'POST', keepalive: true, body: JSON.stringify(K.body) })
      .then(() => { IVQ = null; if (!MQ) loadCands(); }, e => { showMsg(e.message); if (MQ) { MQ.done.delete(K.key); mqDraw(); } else loadCands(); if (e.data && e.data.noCredits) showPlans(); });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) yubor(); });
  window.addEventListener('pagehide', yubor);
  const tortsa = r => !!(r && r.it.instant && r.it.tg && !MANAGED);
  /** mqDrag chaqiradi: karta bosib turildi. @returns {{sur, qoy, tashla}} yoki null */
  function tort(card, r, x0, y0) {
    if (!tortsa(r)) return null;
    if (CREDITS != null && CREDITS < 1 && !(VIP && VIP.free)) { haptic(); showMsg(t('open.noCredit')); showPlans(); return null; }
    yubor(); haptic();
    const st = card.closest('.mq-st'), z = document.createElement('div'); z.className = 'vt'; z.innerHTML = `<h2>${esc(t('vt.qaysi'))}</h2><div class="vt-o"><p>${esc(t('common.loading'))}</p></div>`;
    st.appendChild(z); st.classList.add('vt-on'); requestAnimationFrame(() => z.classList.add('on'));
    const oddiy = () => { const b = st.querySelector('[data-inv]'); if (b) b.click(); };
    let O = [], tanlangan = -1, x = x0, y = y0, tugadi = false, tayyor = null;
    const w = card.clientWidth, r0 = st.getBoundingClientRect();      // karta barmoq OSTIDA osiladi — vaqt yozuvi ko'rinib tursin
    const joyla = () => { card.style.transformOrigin = '0 0'; card.style.transform = `translate(${(x - r0.left - w * .18).toFixed(0)}px,${(y - r0.top + 14).toFixed(0)}px) scale(.36) rotate(-4deg)`; };
    card.classList.add('vt-k'); joyla();
    const nishon = () => { const T = [...z.querySelectorAll('[data-o]')]; const n = T.findIndex(b => { const q = b.getBoundingClientRect(); return x > q.left - 6 && x < q.right + 6 && y > q.top - 26 && y < q.bottom + 20; }); if (n !== tanlangan) { tanlangan = n; if (n >= 0) haptic('sel'); T.forEach((b, i) => b.classList.toggle('on', i === n)); z.classList.toggle('tay', n >= 0 && !!O[n]);
      z.querySelector('h2').textContent = n >= 0 && O[n] ? `${bosh(kunN(O[n].kun))}, ${O[n].a}–${O[n].b}` : t('vt.qaysi'); const j = z.querySelector('.vt-j'); if (j) j.textContent = n >= 0 && O[n] ? t('vt.qoy') : t('vt.joy', { p: tayyor.joy }); } };
    Promise.all([ivPrefs(), api('/api/ma/interview-work?app=' + encodeURIComponent(r.it.id)).catch(() => null)]).then(([[P, PL], W]) => {
      if (tugadi) return; let pl = ''; try { const l = localStorage.getItem('th_iv_pl'); pl = (PL.find(p => p.id === l) || PL[0] || {}).id || ''; } catch (e) { pl = (PL[0] || {}).id || ''; }
      O = oynalar(P, r.cid); tayyor = { P, pl, joy: (PL.find(p => p.id === pl) || {}).name || P.address || '', W };
      z.querySelector('.vt-o').innerHTML = O.map((o, i) => `<span data-o="${i}"><small>${esc(bosh(kunN(o.kun)))}</small><b>${o.a}–${o.b}</b></span>`).join('') + `<span data-o="b" class="bq">${esc(t('vt.boshqa'))}</span>`;
      if (tayyor.joy) z.querySelector('h2').insertAdjacentHTML('afterend', `<p class="vt-j">${esc(t('vt.joy', { p: tayyor.joy }))}</p>`);
      nishon();
    }).catch(() => { if (!tugadi) z.querySelector('.vt-o').innerHTML = `<span data-o="b" class="bq">${esc(t('vt.boshqa'))}</span>`; });
    const yig = () => { tugadi = true; z.remove(); st.classList.remove('vt-on'); card.classList.remove('vt-k'); card.style.transformOrigin = ''; card.style.transform = ''; };
    return {
      sur(a, b) { x = a; y = b; joyla(); nishon(); },
      tashla: yig,
      qoy() {
        const o = O[tanlangan], bq = tanlangan >= 0 && !o; yig(); if (bq) { oddiy(); return; } if (!o) return;
        const work = tayyor.W && tayyor.W.ask ? tayyor.W.def : '';
        // Ish joyi noaniq yoki suhbat manzili yo'q — oddiy oyna so'raydi, taxmin qilinmaydi
        if ((tayyor.W && tayyor.W.ask && !work && !tayyor.W.many) || (!tayyor.pl && !tayyor.P.address)) { oddiy(); return; }
        const key = r.key, body = { mode: 'pick', slots: o.S.map(d => d.toISOString()), address: tayyor.P.address || '', place: tayyor.pl }; if (work) body.work = work;
        MQ.done.add(key); MQ.dirty = true; MQ.flip++; MQ.dir = 'up'; mqDraw();
        const el = document.createElement('div'); el.className = 'vt-q'; el.innerHTML = `<span><b>${esc(bosh(t('vt.chaq', { k: kunN(o.kun), a: o.a, b: o.b })))}</b><small>${esc(t('vt.tanlaydi', { l: o.S.map(hhmm).join(', ') }))}</small></span><button type="button">${esc(t('vt.qaytar'))}</button><i></i>`;
        document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
        KUTYAPTI = { key, it: r.it, body, el, vaqt: setTimeout(yubor, 5000) };
        el.querySelector('button').onclick = () => { if (!KUTYAPTI) return; clearTimeout(KUTYAPTI.vaqt); KUTYAPTI = null; el.remove(); haptic(); if (MQ) { MQ.done.delete(key); MQ.i = MQ.keys.indexOf(key); MQ.dir = 'down'; mqDraw(); } };
      }
    };
  }

  // ══ MAOSHNI TORTING ══ vacForm: sirg'itsangiz, shu maoshga rozi odamlar yonadi (services/market.want — kutgan maoshi yozilganlar)
  const ODAM = '<svg viewBox="0 0 20 26"><circle cx="10" cy="7" r="5.2"/><path d="M1 25c0-6.4 3.6-10 9-10s9 3.600 9 10z"/></svg>';
  function maosh(el, role, m, joriy, qoy) {
    const W = m.want.slice().sort((a, b) => a[0] - b[0]), N = W.reduce((s, x) => s + x[1], 0), hamma = W.flatMap(([v, n]) => Array(n).fill(v)), S = 5e5;
    const past = Math.max(1e6, Math.floor(Math.min(hamma[0], joriy || 1e9) / S) * S), tepa = Math.max(past + 4 * S, Math.ceil(hamma[Math.floor((N - 1) * .95)] / S) * S), k = Math.min(N, 48), har = i => hamma[Math.min(N - 1, Math.floor((i + .5) * N / k))];
    let x = joriy || Math.min(tepa, Math.max(past, m.median || past));
    el.innerHTML = `<div class="mtg"><p></p><div class="mtg-o" style="--n:${k > 24 ? 12 : Math.max(5, Math.ceil(k / 2))}">${Array.from({ length: k }, () => ODAM).join('')}</div>
      <div class="mtg-s"><i></i><b></b><input type="range" min="${past}" max="${tepa}" step="${S}" value="${Math.round(x / S) * S}" aria-label="${esc(t('vf.salT'))}"></div><small>${esc(t('mt.manba', { n: N }))}</small></div>`;
    const inp = el.querySelector('input'), O = [...el.querySelectorAll('.mtg-o svg')];
    const chiz = () => { const n = hamma.filter(v => v <= x).length; el.querySelector('p').innerHTML = `<b>${n}</b> ${esc(t(joriy || x !== m.median ? 'mt.rozi' : 'mt.roziO', { s: fmtMln(x), n: N, r: t('role.' + role).toLowerCase() }))}`; O.forEach((o, i) => o.classList.toggle('on', har(i) <= x)); const q = (Math.min(tepa, x) - past) / (tepa - past); el.querySelector('.mtg-s').style.setProperty('--q', q); el.querySelector('.mtg-s b').textContent = fmtMln(x); };
    inp.oninput = () => { const v = +inp.value; if (v === x) return; x = joriy = v; haptic('sel'); chiz(); qoy(v); };
    chiz();
  }

  // ══ KREDIT = ODAM ══ Hisob tarixi: har kredit kimga ketgani — surati bilan; qaytgani ham ko'rinadi
  function kreditlar(box, rows) {
    const by = new Map(); rows.slice().reverse().forEach(r => { if (!r.cand) return; const k = by.get(r.cand) || { id: r.cand, s: 0, at: r.createdAt }; k.s += r.delta; if (r.delta < 0) k.at = r.createdAt; by.set(r.cand, k); });
    const Q = candRows().filter(r => r.k === 'sl'), topq = id => Q.find(r => r.cid === id), O = [...by.values()].sort((a, b) => new Date(b.at) - new Date(a.at)), boshqa = rows.filter(r => !r.cand);
    const ol = O.filter(o => topq(o.id)), yq = O.length - ol.length; if (!ol.length) return false;
    const oq = ol.filter(o => o.s < 0).length, qt = ol.length - oq;
    box.innerHTML = `<div class="ko"><p><b>${esc(t('ko.t', { n: oq }))}</b>${qt ? `<span>${esc(t('ko.q', { n: qt }))}</span>` : ''}</p><div class="ko-g">${ol.slice(0, 60).map(o => { const r = topq(o.id), w = whoOf(r.it), h = r.it.state === 'hired' ? t('ko.ishda') : '';
      return `<button type="button" data-ko="${esc(r.key)}" class="${o.s >= 0 ? 'qt' : ''}"><i>${yuz(r)}${o.s >= 0 ? `<em>${esc(t('ko.qaytdi'))}</em>` : h ? `<em class="h">${esc(h)}</em>` : ''}</i><b>${esc(w.open ? w.title.split(/\s+/)[0] : w.title)}</b><small>${esc(dShort(o.at))}</small></button>`; }).join('')}</div>${yq ? `<small class="ko-y">${esc(t('ko.yana', { n: yq }))}</small>` : ''}</div>`
      + boshqa.map(r => `<div class="ac-row ac-h"><span class="ac-dl ${r.delta > 0 ? 'p' : 'm'}">${r.delta > 0 ? '+' : ''}${r.delta}</span><span class="ac-rt"><b>${esc(crReason(r.reason))}</b><small>${esc(dt(r.createdAt))}</small></span><span class="ac-hr"><span class="ac-after">${esc(t('ac.after', { n: r.balanceAfter }))}</span></span></div>`).join('');
    box.querySelectorAll('[data-ko]').forEach(b => b.onclick = () => { haptic(); showCand(b.dataset.ko); });
    return true;
  }
  return { yolKarta, yolUla, kartaYangi, kimYolda, yangila, holat, yuzma, tort, tortsa, oynalar, maosh, kreditlar, yubor };
})();
