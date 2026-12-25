// Javob: har holatda nima qilsa bo'lishi va tanlovlar (vaqt, sabab, kun, savol). Hammasi rezyume betining pastida: ustiga oyna ochilmaydi.
// Bosib bo'lmaydigan tugma chiqmaydi: o'rniga sababi va undan chiqish yo'li turadi (qoidasi serverda: a.chq, a.qol, a.bq, a.kt, a.kunO — services/hr).
st.jq = null;                                                              // { k: tanlov turi, id, kun, t, dan }
const n_tg = a => odm(a).tg && !['rad', 'chiqdi', 'olindi'].includes(a.b);
const kochZ = a => a.b === 'yangi' && a.ap ? L(S.zakaz).filter(x => x.holat === 'ochiq' && oz(x) && x.id !== a.z && !S.ariza[`${x.id}~${a.n}`]) : [];
const OLMS = { kelmadi: 'Ishga kelmadi', nomzod: 'O‘zi voz kechdi', exp: 'Tajribasi yetmaydi', other: 'Boshqa sabab' };

/** [savoli, tugmalar, kichik yozuvlar]. Tugma: [nomi, amal, turi, ostidagi yozuv] */
function yurQ(a, z) {
  const id = a.id, yn = a.b === 'yangi', ochiq = z.holat === 'ochiq', joy = M.sanoq(S, z).qoldi > 0, J = (t, k, s = 'och', o) => [t, `jq:${k}:${id}`, s, o], bor_ = Q => Q.filter(Boolean);
  const sv = ochiq && n_tg(a) ? [J('Savol berish', 'savol')] : [], orin = ['Yana 1 o‘rin qo‘shish', `orin:${z.id}`, 'o'], rad = yn && id[0] === 'n' ? [radN(id), `yash:${id}`, 'och'] : J(yn ? radN(id) : 'To‘g‘ri kelmadi', 'rad'), olm = a.bq && J('Ishga olinmadi', 'olm');
  if (a.b === 'rad') return ['', a.qayt && ochiq ? [['Yangilarga qaytarish', `radQ:${id}`, 'och']] : [], []];
  if (a.b === 'chiqdi') return ['', bor_([a.kt && ['Ishdan ketdi', `ketdi:${id}`, 'och'], olm]), []];
  if (a.b === 'olindi') return farq(a.chiqish) > 0 ? [`${bos(kunT(a.chiqish))} ishga chiqadi`, bor_([a.kunO && J('Kunini o‘zgartirish', 'kun'), olm]), []] : ['Ishga chiqdimi?', bor_([['Chiqdi', `chiqdi:1:${id}`, 'o'], a.bq && ['Chiqmadi', `chiqdi:0:${id}`, 'och']]), bor_([a.kunO && J('Boshqa kuni chiqadi', 'kun'), olm])];
  if (a.b === 'suhbat') {
    if (a.iv.h === 'keldi') return joy ? ['', [J('Ishga olish', 'ol', 'o'), rad], sv] : ['Hamma o‘rin to‘ldi', [orin, rad], sv]; if (keldiK(a)) return ['Suhbatga keldimi?', [['Keldi', `natija:1:${id}`, 'o'], ['Kelmadi', `natija:0:${id}`, 'och']], sv];
    const vq = ochiq && (!a.chq || a.qol), sr = M.sorasa(S, a) && ['Yana so‘rash', `sora1:${id}`, 'o'];
    return ['', bor_([sr, vq && J('Vaqtni o‘zgartirish', 'vaqt'), !sr && rad]), bor_([...sv, sr && rad, a.iv.id && ['Suhbatni bekor qilish', `ivBek:${id}`]])];
  }
  if (z.holat === 'toxtagan') return ['Qidiruv to‘xtatilgan', [['Davom ettirish', `zDavom:${z.id}`, 'o'], rad], []]; if (!ochiq) return ['So‘rov yopilgan', yn ? [] : [rad], []];
  if (a.chq && !a.qol) return [`${M.CHQ[a.chq]}, chaqirib bo‘lmaydi`, [rad], []]; if (!joy) return ['Hamma o‘rin to‘ldi', [orin, rad], sv];
  if (a.chq) return ['Telegramda emas', [J('Vaqt tanlash', 'vaqt', 'o', 'TalentHub qo‘ng‘iroq qiladi'), rad], []];
  const T = tezV(z, a), nom = a.b === 'qayta' ? 'Qayta chaqirish' : 'Suhbatga chaqirish'; return ['', [T.length ? [nom, `chaqir1:${id}:${T[0]}`, 'o', bos(qachon(T[0]))] : J('Vaqt tanlash', 'vaqt', 'o'), rad], [...(T.length ? [J('Boshqa vaqt', 'vaqt')] : []), ...sv, ...(kochZ(a).length ? [J('Boshqa ishga o‘tkazish', 'koch')] : [])]];
}

// ── Tanlovlar ──
const joyQa = (a, z, ozg) => { const V = joyV(z), v = V.find(x => x[0] === joyI(z, a)); return v ? `Manzil: ${esc(v[1])}${V.length > 1 && ozg ? `<button type="button" data-o="jq:joy:${a.id}">O‘zgartirish</button>` : ''}` : '<span class="yq">Suhbat manzili yozilmagan. Avval filial qo‘shing.</span>'; };
const krS = a => M.tolov(S, a) ? '1 kredit yechiladi, kelmasa yoki olinmasa qaytadi' : '';
// Yaqin olti ish kuni va ularning bo'sh soatlari: band soat ham, o'tib ketgani ham chiqmaydi
const JSOAT = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18], jSoat = (z, a, kun) => JSOAT.map(s => kun + s * M.SOAT).filter(t => t >= S.hozir + M.SOAT && !M.band(S, z.f, t, a) && !M.band(S, joyI(z, a), t, a));
const HAFTA_ = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'], jKun = k => ({ 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || HAFTA_[M.hk(k)]), jQis = k => ({ 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Juma', 'Shan'][M.hk(k)]);
function vaqtP(a, z) {
  const q = st.jq, K = []; for (let k = 0; K.length < 6 && k < 21; k++) { const t = M.kunB(S.hozir) + k * M.KUN; if (M.hk(t) && jSoat(z, a, t).length) K.push(t); }
  const hoz = a.b === 'suhbat' && a.iv.at > S.hozir ? a.iv.at : 0; if (!K.includes(q.kun)) q.kun = K.includes(M.kunB(hoz || 0)) ? M.kunB(hoz) : M.kunB(tezV(z, a)[0] || K[0]); if (!K.includes(q.kun)) q.kun = K[0]; const Q = jSoat(z, a, q.kun); if (!Q.includes(q.t)) q.t = hoz ? 0 : tezV(z, a).find(t => Q.includes(t)) || Q[0];
  return [`Suhbat qachon?`, `<div class="jvk" role="group" aria-label="Kun">${K.map(k => `<button type="button" data-o="jqK:${k}" class="${k === q.kun ? 'on' : ''}" aria-pressed="${k === q.kun}" aria-label="${jKun(k)}, ${M.sana(k)}"><b>${jQis(k)}</b><small>${M.sana(k).slice(0, M.sana(k).indexOf('-') + 4)}</small></button>`).join('')}</div><div class="jvc s" role="group" aria-label="Soat">${Q.map(t => `<button type="button" data-o="jqT:${t}" class="${t === q.t ? 'on' : ''}" aria-pressed="${t === q.t}">${M.soatT(t)}</button>`).join('')}</div><p>${joyQa(a, z, true)}${krS(a) ? `<span>${krS(a)}</span>` : a.chq ? '<span>Nomzod Telegramda emas: vaqtni unga TalentHub qo‘ng‘iroq qilib aytadi</span>' : ''}</p>
<button type="button" class="b o" data-o="chaqirT:${a.id}:${q.t}" ${q.t ? '' : 'disabled'}>${q.t ? `${hoz ? 'O‘zgartirish' : 'Chaqirish'}: ${kich(jKun(q.kun))}${farq(q.kun) > 1 ? `, ${M.sana(q.kun)}` : ''}, soat ${M.soatT(q.t)}` : 'Soatni tanlang'}</button>`];
}
const chQ = (Q, k = '') => `<div class="jvc ${k}">${Q.map(([t, o, s]) => `<button type="button" data-o="${o}">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</button>`).join('')}</div>`, kun3 = (id, o) => chQ([0, 1, 2].map(k => [bos(kunT(M.kunB(S.hozir) + k * M.KUN)), `${o}:${id}:${k}`]));
const TANL = {
  vaqt: vaqtP,
  joy: (a, z) => ['Suhbat qayerda bo‘ladi?', chQ(joyV(z).map(([v, t, m]) => [t, `joyT:${a.id}:${v}`, m]))],
  rad: a => { const n = a.b === 'yangi' ? radY(a).length : 0; return ['Nega to‘g‘ri kelmadi?', `${chQ((a.sl ? ['exp', 'req', 'salary', 'other'] : ['exp', 'req', 'sched', 'salary', 'other']).map(k => [M.RAD[k], `radT:${a.id}:${k}`]))}${n ? `<button type="button" class="tk" data-o="radH" role="checkbox" aria-checked="${!!st.radH}"><i>${st.radH ? IC.ok : ''}</i>Boshqa ${n} ishidan ham rad etilsin</button>` : ''}<p>Nomzodga xushmuomala javob boradi${a.kr && !S.bepul ? '. Kredit hisobingizga qaytadi' : ''}</p>`]; },
  ol: a => { const c = CHIQ[a.bot?.chiq || odm(a).chiq]; return ['Qachon ishga chiqadi?', `${kun3(a.id, 'olT')}<p>${c ? `O‘zi aytgan: ${kich(c)}` : 'Qachon chiqishini aytmagan'}</p>`]; },
  kun: a => ['Qaysi kuni ishga chiqadi?', `${kun3(a.id, 'kunT_')}<p>Nomzodga yangi kun aytiladi</p>`],
  olm: a => ['Aslida nima bo‘ldi?', `${chQ(Object.entries(OLMS).map(([k, t]) => [t, `olmT:${a.id}:${k}`]))}<p>O‘rin yana bo‘shaydi${a.kr && !S.bepul ? S.hozir - a.chiqish <= 3 * M.KUN ? '. Kredit hisobingizga qaytadi' : '. Kreditni TalentHub tekshirib qaytaradi' : ''}</p>`],
  savol: a => ['Nima so‘raymiz?', chQ(['last', 'left', 'long', 'start', 'rus'].map(k => [M.SAVOL[k], `savolT:${a.id}:${k}`]), 'u')],
  koch: a => ['Qaysi ishga o‘tkazamiz?', `${chQ(kochZ(a).map(x => [lavN(x), `kochT:${a.id}:${x.id}`, joyN(x)]))}<p>Nomzodga bot yangi ish haqida yozadi</p>`],
};

function javobQ(a, z) {
  const id = a.id; if (st.jq?.id === id) { const [t, h] = TANL[st.jq.k](a, z); return `<div class="jvf jvt" data-a="${id}"><header><h4>${t}</h4><button type="button" data-o="jq:">Ortga</button></header>${h}</div>`; }
  const [sav, B, H] = yurQ(a, z), chq = B.some(b => b[1].startsWith('chaqir1')); if (!sav && !B.length && !H.length) return '';
  return `<div class="jvf" data-a="${id}">${sav ? `<h4>${esc(sav)}</h4>` : ''}${B.length ? `<div class="jvb ${B.some(b => b[2] === 'o') ? '' : 'tn'}">${B.map(([t, o, s, k]) => `<button type="button" class="b ${s}" data-o="${o}">${k ? `<b>${t}</b><small>${k}</small>` : t}</button>`).join('')}</div>` : ''}${chq ? `<p>${joyQa(a, z, true)}${krS(a) ? `<span>${krS(a)}</span>` : ''}</p>` : ''}${H.length ? `<nav>${H.map(([t, o]) => `<button type="button" data-o="${o}">${t}</button>`).join('')}</nav>` : ''}</div>`;
}
// Faqat pastki bo'lak qayta chiziladi: rezyume joyidan siljimaydi. Rezyume ochiq bo'lmasa (kartalar, xarita), avval u ochiladi
function jqCh(fok) { const id = st.jq?.id || st.jqO, a = arz(id); st.jqO = id; if (!a) return; varaqT(); const E_ = $$('.jvf').filter(e => e.dataset.a === id && !e.closest('.lv')); if (!E_.length) return rezyume(id); for (const e of E_) e.outerHTML = javobQ(a, zk(a)); if (fok) { const e = $$('.jvf').find(e => e.dataset.a === id); (e?.querySelector('.jvc .on') || e?.querySelector('.jvc button,.b'))?.focus({ preventScroll: true }); } }
const jqO = (k, id, e) => { yopP(); if (k === 'vaqt' && M.tolov(S, arz(id)) && S.kredit < 1) return O_.kredit('yoq', e); st.radH = false; st.jq = { k, id, dan: k === 'joy' ? st.jq : null }; jqCh(true); };
Object.assign(O_, {
  jq: (q, e) => { if (q) { const i = q.indexOf(':'); return jqO(q.slice(0, i), q.slice(i + 1), e); } const d = st.jq?.dan; st.jqO = st.jq?.id; st.jq = d || null; jqCh(true); },
  jqK: k => { st.jq.kun = +k; st.jq.t = 0; const a = arz(st.jq.id), z = zk(a); if (a.b === 'suhbat') st.jq.t = jSoat(z, a, +k)[0]; jqCh(); $('.jvk .on')?.focus({ preventScroll: true }); }, jqT: t => { st.jq.t = +t; jqCh(true); },
  joyT: q => { const i = q.lastIndexOf(':'), id = q.slice(0, i); st.joyZ[zk(arz(id)).id] = q.slice(i + 1); O_.jq(''); }, radH: () => { st.radH = !st.radH; jqCh(); },
  // Boshqa sahifalardagi tugmalar ham shu tanlovga olib keladi
  chaqir: (id, e) => { const a = arz(id), z = zk(a); if (z.holat !== 'ochiq' || a.chq && !a.qol || !M.sanoq(S, z).qoldi) return rezyume(id); jqO('vaqt', id, e); }, ol: id => jqO('ol', id), rad: id => id[0] === 'n' ? O_.yash(id) : jqO('rad', id), savol: id => jqO('savol', id),
  yash: id => { const a = arz(id); if (st.ochiq) yopO(); qil('yashir', { z: a.z, n: a.n }, 'Bu so‘rovda boshqa ko‘rinmaydi', Y.yashir(a.z, a.n)); },
  orin: id => { const z = S.zakaz[id], s = z.soni + 1; qil('zSoni', { z: id, soni: s }, `Endi ${s} ta odam kerak`, Y.z(id, { soni: s })); },
  chiqdi: q => { const [h, id] = q.split(':'), a = S.ariza[id], ha = h === '1'; if (st.ochiq) yopO(); qil('chiqdi', { a: id, ha }, ha ? `${ismQ(a)} ishga chiqdi` : `${ismQ(a)} chiqmadi, o‘rin yana bo‘sh`, Y.ish(a.z, a.n, ha ? { ha } : { ha, reason: 'no_show' })); },
  olmT: q => { const [id, k] = q.split(':'), a = S.ariza[id]; if (st.ochiq) yopO(); qil('chiqdi', { a: id, ha: false, sabab: k }, `${ismQ(a)} ishga olinmadi, o‘rin yana bo‘sh`, Y.ish(a.z, a.n, { ha: false, reason: SLR[k] || 'other' })); },
  ketdi: id => { const a = S.ariza[id]; if (st.ochiq) yopO(); qil('ketdi', { a: id }, `${ismQ(a)} ishdan ketdi, o‘rin yana bo‘sh`, Y.ish(a.z, a.n, { ketdi: true })); },
  kunT_: q => { const [id, k] = q.split(':'), a = S.ariza[id]; if (st.ochiq) yopO(); qil('kun', { a: id, kun: +k }, `${ismQ(a)} ${kunT(M.kunB(S.hozir) + k * M.KUN)} ishga chiqadi`, Y.ish(a.z, a.n, { d: +k })); },
});
addEventListener('keydown', e => { if (e.key === 'Escape' && st.jq && $('.jvt') && $('#pop').hidden) { e.stopImmediatePropagation(); O_.jq(''); } }, true);
