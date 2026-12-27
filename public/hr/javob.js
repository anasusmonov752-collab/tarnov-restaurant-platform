// Javob: har holatda nima qilsa bo'lishi va tanlovlar (vaqt, sabab, kun, savol). Hammasi rezyume betining pastida: ustiga oyna ochilmaydi.
// Bosib bo'lmaydigan tugma chiqmaydi: o'rniga sababi va undan chiqish yo'li turadi (qoidasi serverda: a.chq, a.qol, a.bq, a.kt, a.kunO — services/hr).
st.jq = null;                                                              // { k: tanlov turi, id, kun, t, dan }
const sqzQ = a => S.saq?.[a.n] && ['yangi', 'rad', 'qayta'].includes(a.b) ? L(S.zakaz).filter(x => x.holat === 'ochiq' && oz(x) && x.id !== a.z && M.sanoq(S, x).qoldi && !(S.ariza[`${x.id}~${a.n}`] && S.ariza[`${x.id}~${a.n}`].b !== 'yangi')) : [];
const kochZ = a => a.b === 'yangi' && a.ap ? L(S.zakaz).filter(x => x.holat === 'ochiq' && oz(x) && x.id !== a.z && !S.ariza[`${x.id}~${a.n}`]) : [];
const OLMS = { kelmadi: 'Ishga kelmadi', nomzod: 'O‘zi voz kechdi', exp: 'Tajribasi yetmaydi', other: 'Boshqa sabab' };

/** [savoli, tugmalar, kichik yozuvlar]. Tugma: [nomi, amal, turi, ostidagi yozuv] */
function yurQ(a, z) {
  const id = a.id, yn = a.b === 'yangi', ochiq = z.holat === 'ochiq', joy = M.sanoq(S, z).qoldi > 0, J = (t, k, s = 'och', o) => [t, `jq:${k}:${id}`, s, o], bor_ = Q => Q.filter(Boolean);
  const sq = sqzQ(a).length && !kochZ(a).length ? [J('Boshqa ishga chaqirish', 'sqz')] : [], sv = sq, orin = ['Yana 1 o‘rin qo‘shish', `orin:${z.id}`, 'o'], rad = yn && id[0] === 'n' && st.yol[0] === 'saqlangan' ? ['Saqlanganlardan olish', `sev:${id}`, 'och'] : yn && id[0] === 'n' ? [radN(id), `yash:${id}`, 'och'] : J(yn ? radN(id) : 'To‘g‘ri kelmadi', 'rad'), olm = a.bq && J('Ishga olinmadi', 'olm');
  if (a.b === 'rad') return ['', a.qayt && ochiq ? [['Yangilarga qaytarish', `radQ:${id}`, 'och']] : [], sq];
  if (a.b === 'chiqdi') return ['', bor_([a.kt && ['Ishdan ketdi', `ketdi:${id}`, 'och'], olm]), []];
  if (a.b === 'olindi') return farq(a.chiqish) > 0 ? [`${bos(kunT(a.chiqish))} ishga chiqadi`, bor_([a.kunO && J('Kunini o‘zgartirish', 'kun'), olm]), []] : ['Ishga chiqdimi?', bor_([['Chiqdi', `chiqdi:1:${id}`, 'o'], a.bq && ['Chiqmadi', `chiqdi:0:${id}`, 'och']]), bor_([a.kunO && J('Boshqa kuni chiqadi', 'kun'), olm])];
  if (a.b === 'suhbat') {
    if (a.iv.h === 'keldi') return joy ? ['', [J('Ishga olish', 'ol', 'o'), rad], sv] : ['Hamma o‘rin to‘ldi', [orin, rad], sv]; if (keldiK(a)) return ['Suhbatga keldimi?', [['Keldi', `natija:1:${id}`, 'o'], ['Kelmadi', `natija:0:${id}`, 'och']], sv];
    const vq = ochiq && (!a.chq || a.qol), sr = M.sorasa(S, a) && ['Yana so‘rash', `sora1:${id}`, 'o'];
    return ['', bor_([sr, vq && J('Vaqtni o‘zgartirish', 'vaqt'), !sr && rad]), bor_([...sv, sr && rad, a.iv.id && ['Suhbatni bekor qilish', `ivBek:${id}`]])];
  }
  if (z.holat === 'toxtagan') return ['Qidiruv to‘xtatilgan', [['Davom ettirish', `zDavom:${z.id}`, 'o'], rad], sq]; if (!ochiq) return ['So‘rov yopilgan', yn ? [] : [rad], sq];
  if (a.chq && !a.qol) return [`${M.CHQ[a.chq]}, chaqirib bo‘lmaydi`, [rad], []]; if (!joy) return ['Hamma o‘rin to‘ldi', [orin, rad], sv];
  if (a.chq) return ['Telegramda emas', [J('Vaqt tanlash', 'vaqt', 'o', 'TalentHub qo‘ng‘iroq qiladi'), rad], []];
  return ['', [J(a.b === 'qayta' ? 'Qayta chaqirish' : 'Suhbatga chaqirish', 'vaqt', 'o'), rad], [...sv, ...(kochZ(a).length ? [J('Boshqa ishga o‘tkazish', 'koch')] : [])]];
}

// ── Tanlovlar ──
const joyQa = (a, z, ozg) => { const V = joyV(z), v = V.find(x => x[0] === joyI(z, a)); return v ? `Manzil: ${esc(v[1])}${V.length > 1 && ozg ? `<button type="button" data-o="jq:joy:${a.id}">O‘zgartirish</button>` : ''}` : '<span class="yq">Suhbat manzili yozilmagan. Avval filial qo‘shing.</span>'; };
const krS = a => M.tolov(S, a) ? '1 kredit yechiladi, kelmasa yoki olinmasa qaytadi' : '';
const chQ = (Q, k = '') => `<div class="jvc ${k}">${Q.map(([t, o, s]) => `<button type="button" data-o="${o}">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</button>`).join('')}</div>`, kun3 = (id, o) => chQ([0, 1, 2].map(k => [bos(kunT(M.kunB(S.hozir) + k * M.KUN)), `${o}:${id}:${k}`]));
const TANL = {
  vaqt: (a, z) => vaqtP(a, z),
  joy: (a, z) => joyP(a, z),
  rad: a => { const n = a.b === 'yangi' ? radY(a).length : 0; return ['Nega to‘g‘ri kelmadi?', `${chQ((a.sl ? ['exp', 'req', 'salary', 'other'] : ['exp', 'req', 'sched', 'salary', 'other']).map(k => [M.RAD[k], `radT:${a.id}:${k}`]))}${n ? `<button type="button" class="tk" data-o="radH" role="checkbox" aria-checked="${!!st.radH}"><i>${st.radH ? IC.ok : ''}</i>Boshqa ${n} ishidan ham rad etilsin</button>` : ''}<p>Nomzodga xushmuomala javob boradi${a.kr && !S.bepul ? '. Kredit hisobingizga qaytadi' : ''}</p>`]; },
  ol: a => { const c = CHIQ[a.bot?.chiq || odm(a).chiq]; return ['Qachon ishga chiqadi?', `${kun3(a.id, 'olT')}<p>${c ? `O‘zi aytgan: ${kich(c)}` : 'Qachon chiqishini aytmagan'}</p>`]; },
  kun: a => ['Qaysi kuni ishga chiqadi?', `${kun3(a.id, 'kunT_')}<p>Nomzodga yangi kun aytiladi</p>`],
  olm: a => ['Aslida nima bo‘ldi?', `${chQ(Object.entries(OLMS).map(([k, t]) => [t, `olmT:${a.id}:${k}`]))}<p>O‘rin yana bo‘shaydi${a.kr && !S.bepul ? S.hozir - a.chiqish <= 3 * M.KUN ? '. Kredit hisobingizga qaytadi' : '. Kreditni TalentHub tekshirib qaytaradi' : ''}</p>`],
  // Saqlangan odam boshqa ochiq ishga ham chaqiriladi (nomzod.js sqzT)
  sqz: a => ['Qaysi ishga chaqiramiz?', chQ(sqzQ(a).map(x => [lavN(x), `sqzT:${a.n}|${x.id}`, joyN(x)]))],
  koch: a => ['Qaysi ishga o‘tkazamiz?', `${chQ(kochZ(a).map(x => [lavN(x), `kochT:${a.id}:${x.id}`, joyN(x)]))}<p>Nomzodga bot yangi ish haqida yozadi</p>`],
};

function javobQ(a, z) {
  const id = a.id; if (st.jq?.id === id) { const [t, h] = TANL[st.jq.k](a, z); return `<div class="jvf jvt ${st.jq.k === 'vaqt' || st.jq.k === 'joy' ? 'vqt' : ''}" data-a="${id}"><header><h4>${t}</h4>${st.jq.k === 'vaqt' ? `<button type="button" class="ib" data-o="jq:" aria-label="Yopish">${IC.x}</button>` : '<button type="button" data-o="jq:">Ortga</button>'}</header>${h}</div>`; }
  const [sav, B, H] = yurQ(a, z); if (!sav && !B.length && !H.length) return '';
  return `<div class="jvf" data-a="${id}">${sav ? `<h4>${esc(sav)}</h4>` : ''}${B.length ? `<div class="jvb ${B.some(b => b[2] === 'o') ? '' : 'tn'}">${B.map(([t, o, s, k]) => `<button type="button" class="b ${s}" data-o="${o}">${k ? `<b>${t}</b><small>${k}</small>` : t}</button>`).join('')}</div>` : ''}${H.length ? `<nav>${H.map(([t, o]) => `<button type="button" data-o="${o}">${t}</button>`).join('')}</nav>` : ''}</div>`;
}
// Faqat pastki bo'lak qayta chiziladi: rezyume joyidan siljimaydi. Rezyume ochiq bo'lmasa (kartalar, xarita), avval u ochiladi
function jqCh(fok) { const id = st.jq?.id || st.jqO, a = arz(id); st.jqO = id; if (!a) return; varaqT(); const E_ = $$('.jvf').filter(e => e.dataset.a === id && !e.closest('.lv')); if (!E_.length) return rezyume(id); for (const e of E_) e.outerHTML = javobQ(a, zk(a)); if (fok) { const e = $$('.jvf').find(e => e.dataset.a === id); (e?.querySelector('.vst .on,.jvc .on,.vjl .on') || e?.querySelector('.jvc button,.b'))?.focus({ preventScroll: true }); } }
const jqO = (k, id, e) => { yopP(); st.tab = 'r'; if (k === 'vaqt' && M.tolov(S, arz(id)) && S.kredit < 1) return O_.kredit('yoq', e); st.radH = false; st.jq = { k, id, dan: k === 'joy' ? st.jq : null }; jqCh(true); if (k === 'vaqt') requestAnimationFrame(vUch); };
Object.assign(O_, {
  jq: (q, e) => { if (q) { const i = q.indexOf(':'); return jqO(q.slice(0, i), q.slice(i + 1), e); } const d = st.jq?.dan; st.jqO = st.jq?.id; st.jq = d || null; jqCh(true); },
  joyT: q => { const i = q.lastIndexOf(':'), id = q.slice(0, i); st.joyZ[zk(arz(id)).id] = q.slice(i + 1); O_.jq(''); }, radH: () => { st.radH = !st.radH; jqCh(); },
  // Boshqa sahifalardagi tugmalar ham shu tanlovga olib keladi
  chaqir: (id, e) => { const a = arz(id), z = zk(a); if (z.holat !== 'ochiq' || a.chq && !a.qol || !M.sanoq(S, z).qoldi) return rezyume(id); jqO('vaqt', id, e); }, ol: id => jqO('ol', id), rad: id => id[0] === 'n' ? O_.yash(id) : jqO('rad', id),
  yash: id => { const a = arz(id); if (st.ochiq) yopO(); qil('yashir', { z: a.z, n: a.n }, 'Bu so‘rovda boshqa ko‘rinmaydi', Y.yashir(a.z, a.n)); },
  orin: id => { const z = S.zakaz[id], s = z.soni + 1; qil('zSoni', { z: id, soni: s }, `Endi ${s} ta odam kerak`, Y.z(id, { soni: s })); },
  chiqdi: q => { const [h, id] = q.split(':'), a = S.ariza[id], ha = h === '1'; if (st.ochiq) yopO(); qil('chiqdi', { a: id, ha }, ha ? `${ismQ(a)} ishga chiqdi` : `${ismQ(a)} chiqmadi, o‘rin yana bo‘sh`, Y.ish(a.z, a.n, ha ? { ha } : { ha, reason: 'no_show' })); },
  olmT: q => { const [id, k] = q.split(':'), a = S.ariza[id]; if (st.ochiq) yopO(); qil('chiqdi', { a: id, ha: false, sabab: k }, `${ismQ(a)} ishga olinmadi, o‘rin yana bo‘sh`, Y.ish(a.z, a.n, { ha: false, reason: SLR[k] || 'other' })); },
  ketdi: id => { const a = S.ariza[id]; if (st.ochiq) yopO(); qil('ketdi', { a: id }, `${ismQ(a)} ishdan ketdi, o‘rin yana bo‘sh`, Y.ish(a.z, a.n, { ketdi: true })); },
  kunT_: q => { const [id, k] = q.split(':'), a = S.ariza[id]; if (st.ochiq) yopO(); qil('kun', { a: id, kun: +k }, `${ismQ(a)} ${kunT(M.kunB(S.hozir) + k * M.KUN)} ishga chiqadi`, Y.ish(a.z, a.n, { d: +k })); },
});
addEventListener('keydown', e => { if (e.key === 'Escape' && st.jq && $('.jvt') && $('#pop').hidden) { e.stopImmediatePropagation(); O_.jq(''); } }, true);
