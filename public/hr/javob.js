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
  const T = tezV(z, a), nom = a.b === 'qayta' ? 'Qayta chaqirish' : 'Suhbatga chaqirish'; return ['', [T.length ? [nom, `chaqir1:${id}:${T[0]}`, 'o', bos(qachon(T[0]))] : J('Vaqt tanlash', 'vaqt', 'o'), rad], [...(T.length ? [J('Boshqa vaqt', 'vaqt')] : []), ...sv, ...(kochZ(a).length ? [J('Boshqa ishga o‘tkazish', 'koch')] : [])]];
}

// ── Tanlovlar ──
const joyQa = (a, z, ozg) => { const V = joyV(z), v = V.find(x => x[0] === joyI(z, a)); return v ? `Manzil: ${esc(v[1])}${V.length > 1 && ozg ? `<button type="button" data-o="jq:joy:${a.id}">O‘zgartirish</button>` : ''}` : '<span class="yq">Suhbat manzili yozilmagan. Avval filial qo‘shing.</span>'; };
const krS = a => M.tolov(S, a) ? '1 kredit yechiladi, kelmasa yoki olinmasa qaytadi' : '';
// Suhbat soatlari — kompaniyaning o'z ish vaqti (sozlanmagan bo'lsa 9:00–18:00). Band soat yashirilmaydi: kim borligi ko'rinib turadi
const jOr = () => { const s = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); }; return S.ish ? [s(S.ish.dan), s(S.ish.gacha)] : [540, 1080]; }, jIsh = k => S.ish ? S.ish.kun.includes(M.hk(k) || 7) : !!M.hk(k);
const jBand = (z, a, t) => { const F = [z.f, joyI(z, a)].filter(Boolean); return L(S.ariza).find(x => x !== a && x.b === 'suhbat' && x.iv.h === 'belgilandi' && (F.includes(zk(x)?.f) || x.iv.f && F.includes(x.iv.f)) && Math.abs(x.iv.at - t) < 30 * M.MIN); };
const jHam = kun => { const [d, g] = jOr(), Q = []; for (let m = d; m <= g; m += 60) Q.push(kun + m * M.MIN); return Q.filter(t => t >= S.hozir + 30 * M.MIN); }, jSoat = (z, a, kun) => jHam(kun).filter(t => !jBand(z, a, t));
const HAFTA_ = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'], jKun = k => ({ 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || HAFTA_[M.hk(k)]), jQis = k => ({ 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Juma', 'Shan'][M.hk(k)]);
const jSana = k => M.sana(k).slice(0, M.sana(k).indexOf('-') + 4), jISO = k => new Date(k + M.TZ).toISOString().slice(0, 10);
function vaqtP(a, z) {
  const q = st.jq, tg_ = odm(a).tg && !a.chq, pick = q.usul === 'n' && tg_, K = []; for (let k = 0; K.length < 5 && k < 21; k++) { const t = M.kunB(S.hozir) + k * M.KUN; if (jIsh(t) && jSoat(z, a, t).length) K.push(t); }
  const hoz = a.b === 'suhbat' && a.iv.at > S.hozir ? a.iv.at : 0; if (hoz && !q.kun) q.kun = M.kunB(hoz); if (!q.kun) q.kun = M.kunB(tezV(z, a)[0] || K[0]); if (!K.includes(q.kun)) { if (q.oz && q.kun >= M.kunB(S.hozir) || hoz && q.kun === M.kunB(hoz)) K.splice(4, 1, q.kun); else q.kun = K[0]; } K.sort((x, y) => x - y);
  const H = jHam(q.kun), Q = jSoat(z, a, q.kun), TS = q.ts = (q.ts || []).filter(t => t >= S.hozir + 30 * M.MIN && !jBand(z, a, t)); if (!pick && !q.aniq && !Q.includes(q.t)) q.t = hoz ? 0 : tezV(z, a).find(t => Q.includes(t)) || Q[0] || 0;
  const b = !pick && q.t && jBand(z, a, q.t), soat = q.t ? (q.t - M.kunB(q.t)) / M.SOAT : 0, xato = pick || !q.t ? '' : q.t < S.hozir + 30 * M.MIN ? 'Kamida yarim soatdan keyingi vaqtni yozing' : soat < 7 || soat > 22 ? 'Suhbat soat 7:00 dan 22:00 gacha bo‘ladi' : b ? `Bu vaqtda ${ismQ(b)} bilan suhbat bor` : '', bor_ = k => TS.filter(t => M.kunB(t) === k).length;
  const usul = tg_ ? `<div class="jus" role="group" aria-label="Vaqtni kim tanlaydi">${[['m', 'O‘zim belgilayman'], ['n', 'Nomzod tanlasin']].map(([k, t]) => `<button type="button" data-o="jqU:${k}" class="${(k === 'n') === pick ? 'on' : ''}" aria-pressed="${(k === 'n') === pick}">${t}</button>`).join('')}</div>` : '';
  const kech = pick ? TS.length ? `${TS.length > 1 ? 'Nomzod birini tanlaydi: ' : ''}${TS.map(t => `${kich(jQis(M.kunB(t)))} ${M.soatT(t)}`).join(', ')}` : 'Bir nechta vaqtni belgilang, nomzod o‘ziga qulayini tanlaydi' : '';
  return [`Suhbat qachon?`, `${usul}<div class="jvk" role="group" aria-label="Kun">${K.map(k => `<button type="button" data-o="jqK:${k}" class="${k === q.kun ? 'on' : ''}" aria-pressed="${k === q.kun}" aria-label="${jKun(k)}, ${M.sana(k)}"><b>${jQis(k)}${pick && bor_(k) ? `<i>${bor_(k)}</i>` : ''}</b><small>${jSana(k)}</small></button>`).join('')}<label class="jvd"><b>Boshqa</b><small>kun</small><input type="date" id="jqD" min="${jISO(S.hozir)}" max="${jISO(S.hozir + (pick ? 13 : 30) * M.KUN)}" aria-label="Boshqa kun"></label></div>
<div class="jvc s" role="group" aria-label="Soat">${H.map(t => { const x = jBand(z, a, t), on = pick ? TS.includes(t) : t === q.t; return `<button type="button" data-o="jqT:${t}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${x ? `disabled title="${esc(ismi(x))} bilan suhbat"` : ''}>${M.soatT(t)}${x ? `<small>${esc(ismQ(x))}</small>` : ''}</button>`; }).join('')}${pick ? '' : `<label class="jva ${q.aniq ? 'on' : ''}"><small>Boshqa soat</small><input type="time" id="jqA" value="${q.aniq && q.t ? M.soatT(q.t) : ''}" aria-label="Boshqa soat"></label>`}</div>
<p>${xato ? `<span class="yq">${esc(xato)}</span>` : kech ? `<span>${esc(kech)}</span>` : ''}${joyQa(a, z, true)}${krS(a) ? `<span>${krS(a)}</span>` : ''}<span>${tg_ ? 'Nomzodga botdan ishi, vaqti, manzili va xaritadagi joyi boradi' : 'Nomzod Telegramda emas: vaqtni unga TalentHub qo‘ng‘iroq qilib aytadi'}</span></p>
${pick ? `<button type="button" class="b o" data-o="chaqirN:${a.id}" ${TS.length > 1 ? '' : 'disabled'}>${TS.length > 1 ? `${TS.length} ta vaqtni yuborish` : TS.length ? 'Yana bitta vaqt belgilang' : 'Kamida 2 ta vaqt belgilang'}</button>` : `<button type="button" class="b o" data-o="chaqirT:${a.id}:${q.t}" ${q.t && !xato ? '' : 'disabled'}>${q.t ? `${hoz ? 'O‘zgartirish' : 'Chaqirish'}: ${kich(jKun(q.kun))}${farq(q.kun) > 1 || farq(q.kun) < 0 ? `, ${M.sana(q.kun)}` : ''}, soat ${M.soatT(q.t)}` : 'Soatni tanlang'}</button>`}`];
}
const chQ = (Q, k = '') => `<div class="jvc ${k}">${Q.map(([t, o, s]) => `<button type="button" data-o="${o}">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</button>`).join('')}</div>`, kun3 = (id, o) => chQ([0, 1, 2].map(k => [bos(kunT(M.kunB(S.hozir) + k * M.KUN)), `${o}:${id}:${k}`]));
const TANL = {
  vaqt: vaqtP,
  joy: (a, z) => ['Suhbat qayerda bo‘ladi?', chQ(joyV(z).map(([v, t, m]) => [t, `joyT:${a.id}:${v}`, m]))],
  rad: a => { const n = a.b === 'yangi' ? radY(a).length : 0; return ['Nega to‘g‘ri kelmadi?', `${chQ((a.sl ? ['exp', 'req', 'salary', 'other'] : ['exp', 'req', 'sched', 'salary', 'other']).map(k => [M.RAD[k], `radT:${a.id}:${k}`]))}${n ? `<button type="button" class="tk" data-o="radH" role="checkbox" aria-checked="${!!st.radH}"><i>${st.radH ? IC.ok : ''}</i>Boshqa ${n} ishidan ham rad etilsin</button>` : ''}<p>Nomzodga xushmuomala javob boradi${a.kr && !S.bepul ? '. Kredit hisobingizga qaytadi' : ''}</p>`]; },
  ol: a => { const c = CHIQ[a.bot?.chiq || odm(a).chiq]; return ['Qachon ishga chiqadi?', `${kun3(a.id, 'olT')}<p>${c ? `O‘zi aytgan: ${kich(c)}` : 'Qachon chiqishini aytmagan'}</p>`]; },
  kun: a => ['Qaysi kuni ishga chiqadi?', `${kun3(a.id, 'kunT_')}<p>Nomzodga yangi kun aytiladi</p>`],
  olm: a => ['Aslida nima bo‘ldi?', `${chQ(Object.entries(OLMS).map(([k, t]) => [t, `olmT:${a.id}:${k}`]))}<p>O‘rin yana bo‘shaydi${a.kr && !S.bepul ? S.hozir - a.chiqish <= 3 * M.KUN ? '. Kredit hisobingizga qaytadi' : '. Kreditni TalentHub tekshirib qaytaradi' : ''}</p>`],
  // Saqlangan odam boshqa ochiq ishga ham chaqiriladi (nomzod.js sqzT)
  sqz: a => ['Qaysi ishga chaqiramiz?', chQ(sqzQ(a).map(x => [lavN(x), `sqzT:${a.n}|${x.id}`, joyN(x)]))],
  koch: a => ['Qaysi ishga o‘tkazamiz?', `${chQ(kochZ(a).map(x => [lavN(x), `kochT:${a.id}:${x.id}`, joyN(x)]))}<p>Nomzodga bot yangi ish haqida yozadi</p>`],
};

function javobQ(a, z) {
  const id = a.id; if (st.jq?.id === id) { const [t, h] = TANL[st.jq.k](a, z); return `<div class="jvf jvt" data-a="${id}"><header><h4>${t}</h4><button type="button" data-o="jq:">Ortga</button></header>${h}</div>`; }
  const [sav, B, H] = yurQ(a, z), chq = B.some(b => b[1].startsWith('chaqir1')); if (!sav && !B.length && !H.length) return '';
  return `<div class="jvf" data-a="${id}">${sav ? `<h4>${esc(sav)}</h4>` : ''}${B.length ? `<div class="jvb ${B.some(b => b[2] === 'o') ? '' : 'tn'}">${B.map(([t, o, s, k]) => `<button type="button" class="b ${s}" data-o="${o}">${k ? `<b>${t}</b><small>${k}</small>` : t}</button>`).join('')}</div>` : ''}${chq ? `<p>${joyQa(a, z, true)}${krS(a) ? `<span>${krS(a)}</span>` : ''}</p>` : ''}${H.length ? `<nav>${H.map(([t, o]) => `<button type="button" data-o="${o}">${t}</button>`).join('')}</nav>` : ''}</div>`;
}
// Faqat pastki bo'lak qayta chiziladi: rezyume joyidan siljimaydi. Rezyume ochiq bo'lmasa (kartalar, xarita), avval u ochiladi
function jqCh(fok) { const id = st.jq?.id || st.jqO, a = arz(id); st.jqO = id; if (!a) return; varaqT(); const E_ = $$('.jvf').filter(e => e.dataset.a === id && !e.closest('.lv')); if (!E_.length) return rezyume(id); for (const e of E_) e.outerHTML = javobQ(a, zk(a)); if (fok) { const e = $$('.jvf').find(e => e.dataset.a === id); (e?.querySelector('.jvc .on') || e?.querySelector('.jvc button,.b'))?.focus({ preventScroll: true }); } }
const jqO = (k, id, e) => { yopP(); st.tab = 'r'; if (k === 'vaqt' && M.tolov(S, arz(id)) && S.kredit < 1) return O_.kredit('yoq', e); st.radH = false; st.jq = { k, id, dan: k === 'joy' ? st.jq : null }; jqCh(true); };
Object.assign(O_, {
  jq: (q, e) => { if (q) { const i = q.indexOf(':'); return jqO(q.slice(0, i), q.slice(i + 1), e); } const d = st.jq?.dan; st.jqO = st.jq?.id; st.jq = d || null; jqCh(true); },
  jqK: k => { const q = st.jq, a = arz(q.id), z = zk(a), old = q.t && q.t - M.kunB(q.t); q.kun = +k; if (q.usul !== 'n') { const Q = jSoat(z, a, +k); if (!q.aniq) q.t = old && Q.find(t => t - q.kun === old) || (a.b === 'suhbat' ? Q[0] : 0); else q.t = q.kun + old; } jqCh(); $('.jvk .on')?.focus({ preventScroll: true }); },
  jqT: t => { const q = st.jq; if (q.usul === 'n') { const i = q.ts.indexOf(+t); if (i < 0 && q.ts.length >= 8) return ayt('8 tagacha vaqt belgilanadi', false, true); i < 0 ? q.ts.push(+t) : q.ts.splice(i, 1); q.ts.sort((x, y) => x - y); jqCh(); return $(`.jvc [data-o="jqT:${t}"]`)?.focus({ preventScroll: true }); } q.aniq = 0; q.t = +t; jqCh(true); },
  jqU: k => { const q = st.jq; q.usul = k; if (k === 'n' && !q.ts?.length && q.t && !q.aniq) q.ts = [q.t]; jqCh(); $('.jus .on')?.focus({ preventScroll: true }); },
  chaqirN: (id, e) => { const v = arz(id), TS = (st.jq?.ts || []).slice(), f = joyI(zk(v), v), kr = krM(v); if (TS.length < 2) return; if (M.tolov(S, v) && S.kredit < 1) return O_.kredit('yoq', e); if (st.ochiq) yopO(); qil('chaqir', { a: id, ts: TS, f }, a => `${ismQ(a)}ga ${TS.length} ta vaqt yuborildi${kr}`, Y.chaqir(v.z, v.n, TS, f)); },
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
// Boshqa kun va aniq vaqt: brauzerning o'z tanlagichi
addEventListener('change', e => { const q = st.jq; if (!q || !['jqD', 'jqA'].includes(e.target.id)) return; const v = e.target.value; if (e.target.id === 'jqD') { if (!v) return; const k = Date.parse(v + 'T00:00:00Z') - M.TZ; if (k < M.kunB(S.hozir)) return; q.oz = 1; return O_.jqK(k); } if (!v) { q.aniq = 0; q.t = 0; } else { const [h, m] = v.split(':'); q.aniq = 1; q.t = q.kun + h * M.SOAT + m * M.MIN; } jqCh(); $('.jvt .b.o:not([disabled])')?.focus({ preventScroll: true }); });
addEventListener('click', e => { const i = e.target.closest?.('.jvd,.jva')?.querySelector('input'); if (i) try { i.showPicker(); } catch { /* eski brauzer: qo'lda yoziladi */ } });
addEventListener('keydown', e => { if (e.key === 'Escape' && st.jq && $('.jvt') && $('#pop').hidden) { e.stopImmediatePropagation(); O_.jq(''); } }, true);
