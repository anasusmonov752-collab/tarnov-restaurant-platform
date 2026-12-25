// ── NOMZOD: ARIZA KARTASI · YUBORILDI · BIRINCHI KUN · SUHBAT TEPASI (2026-12-25) ──
// profil.html bilan bitta doirada (t, esc, api, haptic, P, APPS, openSheet, showSheet, openChat ...). Ko'rinish: css/th-qadam.css
const I1 = (() => {
  const S = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = { ok: S('<path d="M20 6 9 17l-5-5"/>'), kiyim: S('<path d="m8 3-5 3 2 5 2-1v11h10V10l2 1 2-5-5-3c-.5 1.8-2 3-4 3S8.5 4.8 8 3Z"/>'), odam: S('<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.5 3.6-7 8-7s7.4 2.5 8 7"/>'), joy: S('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'), xat: S('<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.7A8 8 0 1 1 21 12Z"/>') };

  const bosh = x => x.charAt(0).toUpperCase() + x.slice(1);
  // ── O'z kartasi: restoran ro'yxatida qanday ko'rinsa, shunday ──
  function malumot() {
    const p = P || {}, ex = expText(p);
    return { rasm: p.hasPhoto ? photoUrl(p) : '', role: p.role, lav: bosh(p.role && p.role !== 'boshqa' ? t('role.' + p.role) : p.desiredPosition || ''), taj: ex ? (ex === t('cb.noExp') ? ex : bosh(t('cb.expSub', { x: ex }))) : p.workNone ? t('rc2.none') : '',
      yosh: p.age, joy: p.location, bel: [/^O'qimaydi/.test(p.education || '') ? t('qd.talabaE') : '', (p.languages || []).some(x => /^(rus|рус)/i.test(x)) ? t('qd.rus') : ''] };
  }
  const yoq = d => [d.rasm ? '' : 'photo', d.taj ? '' : 'taj', d.yosh ? '' : 'yosh', d.joy ? '' : 'joy'].filter(Boolean);
  const kartam = () => { const d = malumot(); return NK.karta(d, { yoq: yoq(d), uz: d.taj ? '' : d.yosh ? '' : t('cb.fill') }); };
  /** Kartadagi bo'sh joy bosildi — o'sha bo'lim ochiladi; qayt berilsa, yopilgach ariza oynasi qaytadi */
  let QAYT = null;
  const ula = (box, qayt) => box.querySelectorAll('[data-nk]').forEach(b => b.onclick = () => { haptic(); QAYT = null; openSheet({ photo: 'photo', taj: 'work' }[b.dataset.nk] || 'main'); QAYT = qayt || null; });
  const yopildi = () => { const f = QAYT; QAYT = null; if (f) setTimeout(f, 0); };

  // ── Yuborildi: karta restoranga yetib boradi, keyin odatda qachon javob bo'lishi ──
  function yuborildi(v) {
    const d = malumot(), kim = v.employer || '';
    return `<div class="af"><div class="af-y"><span class="af-m">${d.rasm ? `<img src="${esc(d.rasm)}" alt="">` : NK.YUZ}</span><i></i><span class="af-r">${thRoles.neon(v.role)}<u>${IC.ok}</u></span></div>
      <h3>${esc(t('qd.yetdi'))}</h3><p>${esc([v.title, kim].filter(Boolean).join(', '))}</p>
      <div class="af-j">${v.reply ? `<b>${esc(t('qd.jvKun', { n: v.reply }))}</b><span>${esc(t('qd.jvOdat'))}</span>` : `<span>${esc(t('qd.jvTg'))}</span>`}</div>
      <button class="btn" id="okJ">${esc(t('cb.otherJobs'))}</button><button class="btn2" id="okA">${esc(t('cb.tabA'))}</button></div>`;
  }

  // ── Birinchi kun ──
  const vaqt = s => (/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/.exec(s || '') || [''])[0].replace('.', ':');
  const kunSoz = b => !b.at ? t('qd.b1Kun') : b.n < 0 ? (b.n === -1 ? t('qd.indin') : dmyUz(b.at)) : b.n === 0 ? bosh(t('td.dTom')) : b.n === 1 ? bosh(t('td.dToday')) : t('qd.nKun', { n: b.n });
  const dmyUz = d => new Date(d).toLocaleDateString(LOC(), { day: 'numeric', month: 'long' });
  /** Ish o'rinlari tepasida va arizada */
  const karta = b => `<button type="button" class="sk bk1" data-b1="${esc(b.id)}"><span class="sk-r"></span><span class="sk-t"><small>${esc(b.n > 1 ? b.client : t('qd.b1'))}</small><time class="${b.at && b.n <= 1 && vaqt(b.time) ? '' : 'soz'}">${esc(b.at && b.n <= 1 && vaqt(b.time) ? vaqt(b.time) : kunSoz(b))}</time><b>${esc(b.at && b.n <= 1 && vaqt(b.time) ? kunSoz(b) + ', ' + b.client : b.n > 1 ? t('qd.b1Hafta') : b.client)}</b></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>`;
  const hammasi = () => APPS.filter(a => a.birinchi).map(a => a.birinchi);
  function kartaUla(box) {
    box.querySelectorAll('[data-b1]').forEach(e => { const b = hammasi().find(x => x.id === e.dataset.b1); if (!b) return; if (b.geo) DN.rasm(e.querySelector('.sk-r'), 'bino', b.geo); e.onclick = x => { x.stopPropagation(); haptic(); och(b); }; });
  }
  const KALIT = b => 'th_b1_' + b.id;
  const olingan = b => { try { return JSON.parse(localStorage.getItem(KALIT(b)) || '[]'); } catch (e) { return []; } };
  function och(b) {
    const v = vaqt(b.time), chiqdi = b.at && b.n >= 1, q = (ic, s, m) => m ? `<div class="b1-q"><i>${ic}</i><span><small>${esc(s)}</small><b>${esc(m)}</b></span></div>` : '';
    const el = DN.oyna('b1', `<div class="b1-a"><div class="b1-r"></div><div class="b1-h"><p>${esc(b.client)}</p><h2>${esc(kunSoz(b))}</h2>${v ? `<time>${esc(v)}</time>` : b.time ? `<span>${esc(b.time)}</span>` : ''}</div>
        <div class="b1-p">
          ${!b.at ? `<div class="b1-s"><b>${esc(t('qd.kunYoq'))}</b><button type="button" data-sora>${esc(t('qd.kunSora'))}</button></div>` : ''}
          ${b.bring.length ? `<h3>${esc(t('qd.olib'))}</h3><div class="b1-o">${b.bring.map((x, i) => `<button type="button" data-o="${i}"><i>${IC.ok}</i><span>${esc(bosh(x))}</span></button>`).join('')}</div>` : ''}
          ${q(IC.kiyim, t('ob.dress'), b.dress)}${q(IC.odam, t('ob.contact'), b.contact)}${q(IC.joy, t('ob.addr'), b.address)}${b.note ? `<p class="b1-n">${esc(b.note)}</p>` : ''}
        </div></div>
      <div class="b1-f">${chiqdi && !b.ok && !b.muammo ? `<p>${esc(t(b.n === 1 ? 'qd.bugunQ' : 'qd.qandayQ'))}</p><div><button type="button" class="dy-b" data-ok="1">${esc(t('qd.yaxshi'))}</button><button type="button" class="b1-m" data-ok="0">${esc(t('qd.muammo'))}</button></div>`
        : b.muammo && !b.ok ? `<p>${esc(t('qd.muammoOk'))}</p><button type="button" class="dy-b" data-hr>${esc(t('cb.aWriteHr'))}</button>`
        : !chiqdi && (b.geo || b.address) ? `<button type="button" class="dy-b" data-yol>${esc(t('yl.yolk'))}</button><button type="button" class="b1-m" data-yoz>${esc(t('qd.restYoz'))}</button>`
        : `<button type="button" class="dy-b" data-yoz>${esc(t('qd.restYoz'))}</button>`}</div>`);
    if (b.geo) DN.rasm(el.querySelector('.b1-r'), 'bino', b.geo); else el.classList.add('rasmsiz');
    const O = new Set(olingan(b));
    el.querySelectorAll('[data-o]').forEach(x => { const i = +x.dataset.o, c = () => { x.classList.toggle('on', O.has(i)); x.setAttribute('aria-pressed', O.has(i)); }; c(); x.onclick = () => { haptic(); O.has(i) ? O.delete(i) : O.add(i); c(); try { localStorage.setItem(KALIT(b), JSON.stringify([...O])); } catch (e) {} }; });
    const yoz = matn => { DN.yop(); OPEN_CHAT = b.clientId; YOZ = matn || ''; pickTab('tM'); };
    const on = (s, f) => { const x = el.querySelector(s); if (x) x.onclick = () => { haptic(); f(x); }; };
    on('[data-yoz]', () => yoz()); on('[data-sora]', () => yoz(t('qd.kunXat'))); on('[data-hr]', () => { DN.yop(); openSupport(); });
    on('[data-yol]', () => openOut(b.geo ? thMap.links(b.geo).yandex : 'https://yandex.uz/maps/?text=' + encodeURIComponent(b.address)));
    el.querySelectorAll('[data-ok]').forEach(x => x.onclick = async () => {
      haptic(); el.querySelectorAll('[data-ok]').forEach(z => z.disabled = true); const ok = x.dataset.ok === '1';
      try { await api('/api/cand/hires/' + encodeURIComponent(b.id), { method: 'POST', body: JSON.stringify({ ok }) }); b[ok ? 'ok' : 'muammo'] = true; toast(t(ok ? 'qd.yaxshiOk' : 'qd.muammoOk')); och(b); }
      catch (e) { el.querySelectorAll('[data-ok]').forEach(z => z.disabled = false); toast(e && e.status ? e.message : t('cb.err')); }
    });
  }

  // ── Suhbat (yozishma): tepada qachon va qayerda, pastda tayyor savollar ──
  let YOZ = '';
  const boshi = c => c.iv ? `<button type="button" class="ct" data-ct="iv"><time>${esc(hm(c.iv.at))}</time><span><b>${esc(bosh(ivWhen(c.iv.at).replace(/[,\s]*\d{1,2}:\d{2}.*$/, '')))}</b><small>${esc([t('qd.suhbat'), c.iv.joy].filter(Boolean).join(', '))}</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>`
    : c.ish ? `<button type="button" class="ct" data-ct="ish"><span><b>${esc(t('qd.b1'))}</b><small>${esc(t('qd.b1Sub'))}</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>` : '';
  const savollar = c => c.pinned ? ['qd.s.ariza', 'qd.s.ozgar', 'qd.s.boshqa'] : c.iv ? ['qd.s.manzil', 'qd.s.kech', 'qd.s.kiyim', 'qd.s.hujjat'] : c.ish ? ['qd.s.qachon', 'qd.s.olib', 'qd.s.smena'] : ['qd.s.manzil', 'qd.s.maosh', 'qd.s.smena'];
  function suhbat(c) {
    const T = document.getElementById('cvTop'), Q = document.getElementById('cvQ'); if (!T || !Q) return;
    T.innerHTML = boshi(c); const b = T.querySelector('[data-ct]');
    if (b) b.onclick = async () => { haptic(); if (b.dataset.ct === 'iv') return openInvite(c.iv.id); if (!hammasi().length) { try { APPS = await api('/api/cand/applications'); } catch (e) { return; } } const x = hammasi().find(y => y.clientId === c.clientId); if (x) och(x); };
    const inp = document.getElementById('cvIn');
    Q.innerHTML = savollar(c).map(k => `<button type="button">${esc(t(k))}</button>`).join('');
    Q.querySelectorAll('button').forEach(x => x.onclick = () => { haptic(); inp.value = x.textContent; inp.focus(); Q.hidden = true; });
    Q.hidden = false; inp.oninput = () => { Q.hidden = !!inp.value.trim(); }; inp.value = '';
    if (YOZ) { inp.value = YOZ; YOZ = ''; Q.hidden = true; }
  }
  /** Ro'yxatdagi qator ostida: yaqin suhbat yoki ish */
  const belgi = c => c.iv ? `<div class="ch-k"><b>${esc(bosh(ivWhen(c.iv.at)))}</b></div>` : c.ish ? `<div class="ch-k ish"><b>${esc(t('qd.ishda'))}</b></div>` : '';
  return { malumot, yoq, kartam, ula, yopildi, yuborildi, karta, kartaUla, hammasi, och, suhbat, belgi };
})();
