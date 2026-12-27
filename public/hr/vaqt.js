'use strict';
// Suhbatga chaqirish — kun daftari. Tepada hafta, ostida tanlangan kunning yarim soatlik qatorlari: keladiganlarning ismi o'z soatida
// yozilgan turadi, bo'sh qator bosilsa shu nomzodning ismi yoziladi. 16:45 kabi vaqt «Boshqa vaqt» qatorida yoziladi.
// Ochilganda HECH NARSA tanlanmagan: vaqtni odam o'zi bosmaguncha yuborish tugmasi ishlamaydi. Avval taklif tayyor turardi va
// «Suhbatga chaqirish» ikki marta bosilsa, ikkinchi bosish yuborish tugmasiga tushib, haqiqiy odam chaqirilib ketardi (2026-12-27, Anas).
// Soat siferblati ham sinab ko'rilgan: Anas «haddan oshirib yuborilgan» dedi. Bu oyna har kuni ishlatiladi, shuning uchun sodda.
const VK_ = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Juma', 'Shan'], HAFTA_ = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const VPIN = I('<path d="M12 21s7-6.2 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>');
const V0 = 9, V1 = 18.5, YS = 30 * M.MIN, VKOP = 8, vEng = () => S.hozir + YS;
const vSuh = (z, a) => { const F = [z.f, joyI(z, a)].filter(Boolean); return L(S.ariza).filter(x => x !== a && x.n !== a.n && x.b === 'suhbat' && x.iv.h === 'belgilandi' && (F.includes(zk(x)?.f) || x.iv.f && F.includes(x.iv.f))); };
const vBand = (Q, t) => Q.find(x => Math.abs(x.iv.at - t) < YS);
const vS = t => M.soatT(t).replace(/^0/, ''), vK = t => ({ 0: 'bugun', 1: 'ertaga' }[farq(t)] || M.sana(t)), vQis = t => `${vK(t)} ${vS(t)}`;
function vXato(Q, t) { const s = (t - M.kunB(t)) / M.SOAT, b = vBand(Q, t); return t < vEng() ? 'Bu vaqt o‘tib ketgan yoki juda yaqin' : s < 7 || s > 22 ? 'Soat 7:00 dan 22:00 gacha' : b ? `Bu vaqtda ${ismQ(b)} bilan suhbat bor` : ''; }
const vKun = k => Array.from({ length: (V1 - V0) * 2 + 1 }, (_, i) => k + V0 * M.SOAT + i * YS);
// Birinchi ochiladigan kun: hozirgi suhbat kuni yoki bo'sh vaqti bor eng yaqin kun
function vBoshla(q, a, Q) { q.hoz = a.b === 'suhbat' && a.iv.at > S.hozir ? a.iv.at : 0; q.T = []; q.oz = false; const B = M.kunB(S.hozir); let k = 0; while (k < 13 && vKun(B + k * M.KUN).filter(t => t >= S.hozir + 2 * M.SOAT && !vBand(Q, t)).length < 3) k++; q.kun = q.hoz ? M.kunB(q.hoz) : q.kunB || B + k * M.KUN; q.bet = Math.min(3, Math.floor(farq(q.kun) / 7)); }
function vaqtP(a, z) {
  const q = st.jq, Q = vSuh(z, a), tg_ = odm(a).tg && !a.chq; if (!q.T) vBoshla(q, a, Q); if (!tg_) q.oz = false; q.T = q.T.filter(t => !vXato(Q, t)); if (!q.oz) q.T = q.T.slice(-1);
  const TS = q.ts = q.T.slice().sort((x, y) => x - y), n = TS.length, t = TS[0], is = esc(ismQ(a)), V = joyV(z), v = V.find(x => x[0] === joyI(z, a)), eng = vEng();
  const izoh = q.xato ? `<small class="yq" role="alert">${esc(q.xato)}</small>` : q.hoz ? `<small>${n ? 'Hozirgi vaqti bekor bo‘ladi' : 'Hozirgi vaqti'}: ${vQis(q.hoz)}</small>` : '';
  const K = S.kelish || {}, u = K[q.oz ? 'oz' : 'siz'], bor_ = K.oz?.[1] >= 8 && K.siz?.[1] >= 8;
  const us = (k, on, nom) => `<button type="button" role="radio" aria-checked="${on}" class="${on ? 'on' : ''}" data-o="vUs:${k}">${nom}</button>`;
  const usul = tg_ ? `<div class="vus" role="radiogroup" aria-label="Vaqtni kim tanlaydi">${us('siz', !q.oz, 'Aniq vaqt')}${us('oz', !!q.oz, 'O‘zi tanlaydi')}</div>` : '';
  const nat = !tg_ ? 'Nomzod Telegramda emas: vaqtni unga TalentHub qo‘ng‘iroq qilib aytadi' : bor_ ? `Shunday chaqirilgan ${u[1]} kishidan ${u[0]} tasi kelgan` : q.oz ? 'Bir nechta vaqt belgilang, birini o‘zi tanlaydi' : 'Vaqtni siz belgilaysiz';
  const B0 = M.kunB(S.hozir) + q.bet * 7 * M.KUN, k0 = q.kun, kel = k => Q.filter(x => M.kunB(x.iv.at) === k);
  const hafta = Array.from({ length: 7 }, (_, i) => B0 + i * M.KUN).map(k => { const c = kel(k).length, m = TS.some(t => M.kunB(t) === k), ot = k + V1 * M.SOAT < eng; return `<button type="button" data-o="vOch:${k}" class="${k === k0 ? 'on' : ''} ${m ? 'tn' : ''}" ${k === k0 ? 'aria-current="date"' : ''} ${ot ? 'disabled' : ''} aria-label="${HAFTA_[M.hk(k)]}, ${M.sana(k)}${c ? `, ${c} kishi keladi` : ''}${m ? ', vaqt belgilangan' : ''}"><small>${{ 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || VK_[M.hk(k)]}</small><b>${new Date(k + M.TZ).getUTCDate()}</b></button>`; }).join('');
  // Qatorlar: band — kimning kelishi, tanlangan — shu nomzod. Yarim soatga to'g'ri kelmagan vaqt ismning yonida yoziladi
  const yoz_ = (x, t, u) => `${rasmJ(x)}<b>${esc(ismQ(x))}</b>${t !== u ? `<em>${vS(t)}</em>` : ''}`;
  const qat = vKun(k0).map(t => { const b = vBand(Q, t), tn = TS.includes(t), h = q.hoz === t; return `<button type="button" class="${tn ? 'on' : b ? 'bd' : t < eng ? 'ot' : h ? 'hz' : ''}" ${tn ? `data-o="vT:${t}"` : b ? 'aria-disabled="true"' : t < eng ? 'disabled' : `data-o="vT:${t}"`} ${tn ? 'aria-pressed="true"' : ''} aria-label="${vS(t)}${b ? `, ${esc(ismQ(b))} keladi` : tn ? ', tanlangan' : ''}"><time>${vS(t)}</time><span>${tn ? yoz_(a, t, t) : b ? yoz_(b, b.iv.at, t) : h ? 'hozirgi vaqti' : ''}</span></button>`; }).join('');
  const X = TS.filter(t => M.kunB(t) === k0 && !vKun(k0).includes(t)), bosh_ = q.yoz ? `<label class="vbs"><time>Soat</time><input id="vYo" type="text" inputmode="numeric" maxlength="5" placeholder="16:45" value="${esc(q.yozT || '')}" aria-label="Soatni yozing" autocomplete="off"></label>` : `<button type="button" class="vbs ${X.length ? 'on' : ''}" data-o="vYoz">${X.length ? `<time>${X.map(vS).join(', ')}</time><span>${yoz_(a, 0, 0)}</span>` : 'Boshqa vaqt'}</button>`;
  const joy = `<div class="vjy">${VPIN}${v ? `<span><b>${esc(v[1])}</b>${v[2] ? `<small>${esc(v[2])}</small>` : ''}</span>${V.length > 1 ? `<button type="button" data-o="jq:joy:${a.id}">O‘zgartirish</button>` : ''}` : '<span class="yq">Suhbat manzili yozilmagan. Avval filial qo‘shing.</span>'}</div>`;
  const tay = n && v && !(q.oz && n < 2), nom = !n ? 'Vaqtni tanlang' : q.oz ? n > 1 ? `${n} ta vaqtni yuborish` : 'Yana bitta vaqt tanlang' : `${bos(vQis(t))} ga ${q.hoz ? 'o‘zgartirish' : 'chaqirish'}`;
  return [`<span class="vga">${is} ${q.oz ? 'qaysi vaqtlardan tanlasin?' : 'qachon kelsin?'}</span>${izoh}`,
    `<div class="vic">${usul}<p class="vnt">${nat}</p><div class="vw"><button type="button" class="ib" data-o="vBet:-1" aria-label="Oldingi hafta" ${q.bet ? '' : 'disabled'}>${IC.chap}</button><div>${hafta}</div><button type="button" class="ib" data-o="vBet:1" aria-label="Keyingi hafta" ${q.bet < (q.oz ? 1 : 3) ? '' : 'disabled'}>${IC.ong}</button></div><div class="vdf">${qat}${bosh_}</div>${joy}</div><footer><button type="button" class="b o" data-o="${n > 1 ? `chaqirN:${a.id}` : `chaqirT:${a.id}:${t || 0}`}" ${tay ? '' : 'disabled'}>${nom}</button>${krS(a) ? `<small>${krS(a)}</small><small class="pst">1 kredit</small>` : ''}</footer>`];
}
// Joy tanlash: shu betning o'zida, tanlanishi bilan vaqtga qaytadi
const joyP = (a, z) => ['Suhbat qayerda bo‘ladi?', `<div class="vic vjl" role="radiogroup" aria-label="Suhbat joyi">${joyV(z).map(([v, t, m]) => `<button type="button" role="radio" data-o="joyT:${a.id}:${v}" class="${v === joyI(z, a) ? 'on' : ''}" aria-checked="${v === joyI(z, a)}"><span><b>${esc(t)}</b>${m ? `<small>${esc(m)}</small>` : ''}</span><i></i></button>`).join('')}</div>`];
const vCh = s => { const e = $('.vic'), y = e?.scrollTop || 0; jqCh(); const v = $('.vic'); if (v) v.scrollTop = y; if (s) $$(s).find(x => x.offsetParent)?.focus({ preventScroll: true }); };
// Vaqt qo'shish: aniq vaqtda yangisi eskisining o'rniga o'tadi, «o'zi tanlaydi»da qo'shiladi yoki olib tashlanadi
function vQosh(t) {
  const q = st.jq, a = arz(q.id), Q = vSuh(zk(a), a), bor = q.T.includes(t); q.xato = '';
  if (bor) { q.T = q.T.filter(x => x !== t); return true; } q.xato = vXato(Q, t) || (q.oz && farq(t) > 13 ? 'Bir nechta vaqt faqat ikki hafta ichidan tanlanadi' : q.oz && q.T.length >= VKOP ? `Ko‘pi bilan ${VKOP} ta vaqt yuboriladi` : ''); if (q.xato) return false; q.T = q.oz ? [...q.T, t] : [t]; return true;
}
Object.assign(O_, {
  vBet: d => { const q = st.jq; q.bet += +d; q.yoz = false; vCh(`[data-o="vBet:${d}"]:not(:disabled)`); },
  vOch: k => { const q = st.jq; q.kun = +k; q.yoz = false; q.xato = ''; if (!q.oz && q.T.length) { const t = q.kun + q.T[0] - M.kunB(q.T[0]); if (!q.T.includes(t) && !vQosh(t)) { q.T = []; q.xato = ''; } } vCh(`[data-o="vOch:${k}"]`); },
  vT: t => { const q = st.jq, h = performance.now(); if (q.ox === t && h - q.oxT < 500) return; q.ox = t; q.oxT = h; q.yoz = false; vQosh(+t); vCh(`[data-o="vT:${t}"]`); },
  vUs: k => { const q = st.jq, oz = k === 'oz'; if (oz === !!q.oz) return; q.oz = oz; q.xato = ''; if (oz) { q.T = q.T.filter(t => farq(t) < 14); if (farq(q.kun) > 13) { q.kun = M.kunB(S.hozir) + M.KUN; q.bet = 0; } } else q.T = q.T.slice(0, 1); vCh(`[data-o="vUs:${k}"]`); },
  vYoz: () => { const q = st.jq, ol = q.T.filter(t => M.kunB(t) === q.kun && !vKun(q.kun).includes(t)); q.yoz = true; q.yozT = ol.length === 1 ? vS(ol[0]) : ''; if (ol.length === 1) q.T = q.T.filter(t => t !== ol[0]); vCh('#vYo'); $('#vYo')?.select(); },
  chaqirN: (id, e) => { const v = arz(id), TS = st.jq.ts.slice(), f = joyI(zk(v), v), kr = krM(v); if (M.tolov(S, v) && S.kredit < 1) return O_.kredit('yoq', e); if (st.ochiq) yopO(); qil('chaqir', { a: id, ts: TS, f }, a => `${ismQ(a)}ga ${TS.length} ta vaqt yuborildi${kr}`, Y.chaqir(v.z, v.n, TS, f)); },
});
// 1645 yozilsa 16:45 bo'ladi, to'liq yozilishi bilan vaqt tanlanadi; Enter — yozish tugadi
addEventListener('keydown', e => { if (e.target.id !== 'vYo' || e.key !== 'Enter') return; e.preventDefault(); st.jq.yoz = false; vCh(); });
addEventListener('input', e => {
  if (e.target.id !== 'vYo' || !st.jq) return; const q = st.jq, w = e.target.value, r = w.replace(/\D/g, '').slice(0, 4), m = w.includes(':') ? w.replace(/[^\d:]/g, '') : r[0] > 2 && r.length > 1 ? `${r[0]}:${r.slice(1, 3)}` : r.length > 2 ? `${r.slice(0, 2)}:${r.slice(2)}` : r; e.target.value = q.yozT = m;
  const x = /^(\d{1,2}):(\d{2})$/.exec(m); if (!x) return; if (+x[1] > 23 || +x[2] > 59) q.xato = 'Soat noto‘g‘ri yozilgan'; else { const t = q.kun + x[1] * M.SOAT + x[2] * M.MIN; if (!q.T.includes(t)) vQosh(t); } vCh('#vYo'); $('#vYo')?.setSelectionRange(9, 9);
});
