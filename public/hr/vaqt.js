'use strict';
// Suhbatga chaqirish. Har kun — bitta yo'lak, unda shu filialga keladiganlarning yuzi turadi. Kun bosilsa, o'sha joyda yarim soatlik kataklarga ochiladi.
// Ochilganda HECH NARSA tanlanmagan: vaqtni odam o'zi bosmaguncha yuborish tugmasi ishlamaydi. Avval taklif tayyor turardi va
// «Suhbatga chaqirish» ikki marta bosilsa, ikkinchi bosish yuborish tugmasiga tushib, haqiqiy odam chaqirilib ketardi (2026-12-27, Anas).
// Ikki usul yonida kompaniyaning o'z natijasi (interviews.kelish: oz, siz): o'zi tanlagan 11 kishidan 8 tasi, vaqti belgilangan 59 kishidan 13 tasi kelgan.
const VK_ = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Juma', 'Shan'], HAFTA_ = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const VPIN = I('<path d="M12 21s7-6.2 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>');
const V0 = 9, V1 = 19, YS = 30 * M.MIN, VKOP = 8, vEng = () => S.hozir + YS, vFoiz = t => Math.min(100, Math.max(0, ((t - M.kunB(t)) / M.SOAT - V0) / (V1 - V0) * 100));
const vSuh = (z, a) => { const F = [z.f, joyI(z, a)].filter(Boolean); return L(S.ariza).filter(x => x !== a && x.n !== a.n && x.b === 'suhbat' && x.iv.h === 'belgilandi' && (F.includes(zk(x)?.f) || x.iv.f && F.includes(x.iv.f))); };
const vBand = (Q, t) => Q.find(x => Math.abs(x.iv.at - t) < YS);
const vS = t => M.soatT(t).replace(/^0/, ''), vK = t => ({ 0: 'bugun', 1: 'ertaga' }[farq(t)] || M.sana(t)), vQis = t => `${vK(t)} ${vS(t)}`;
function vXato(Q, t) { const s = (t - M.kunB(t)) / M.SOAT, b = vBand(Q, t); return t < vEng() ? 'Bu vaqt o‘tib ketgan yoki juda yaqin' : s < 7 || s > 22 ? 'Soat 7:00 dan 22:00 gacha' : b ? `Bu vaqtda ${ismQ(b)} bilan suhbat bor` : ''; }
const vKun = k => Array.from({ length: (V1 - V0) * 2 + 1 }, (_, i) => k + V0 * M.SOAT + i * YS);
// Birinchi ochiladigan kun: hozirgi suhbat kuni yoki bo'sh vaqti bor eng yaqin kun
function vBoshla(q, a, Q) { q.hoz = a.b === 'suhbat' && a.iv.at > S.hozir ? a.iv.at : 0; q.T = []; q.oz = false; const B = M.kunB(S.hozir); let k = 0; while (k < 13 && vKun(B + k * M.KUN).filter(t => t >= S.hozir + 2 * M.SOAT && !vBand(Q, t)).length < 3) k++; q.kun = q.hoz ? M.kunB(q.hoz) : q.kunB || B + k * M.KUN; q.bet = Math.min(3, Math.floor(farq(q.kun) / 7)); }
const vYuz = (a, s, t, e) => `<span class="vy ${s}" style="left:${vFoiz(t).toFixed(2)}%" ${e || ''}>${rasmJ(a)}</span>`;
function vaqtP(a, z) {
  const q = st.jq, Q = vSuh(z, a), tg_ = odm(a).tg && !a.chq; if (!q.T) vBoshla(q, a, Q); if (!tg_) q.oz = false; q.T = q.T.filter(t => !vXato(Q, t)); if (!q.oz) q.T = q.T.slice(-1);
  const TS = q.ts = q.T.slice().sort((x, y) => x - y), n = TS.length, t = TS[0], is = esc(ismQ(a)), V = joyV(z), v = V.find(x => x[0] === joyI(z, a));
  const gap = !n || q.oz && n < 2 ? `${is} qachon kelsin?` : n > 1 ? `${is} ${n} ta vaqtdan tanlaydi` : `${is} ${vK(t)} <span class="vnb">${vS(t)} da</span> keladi`;
  const izoh = q.xato ? `<small class="yq" role="alert">${esc(q.xato)}</small>` : `<small>${q.hoz ? `${n ? 'Hozirgi vaqti bekor bo‘ladi' : 'Hozirgi vaqti'}: ${vQis(q.hoz)}` : q.oz && n < 2 ? n ? 'Yana kamida bitta vaqt bosing' : 'Bir nechta vaqtni bosing, birini o‘zi tanlaydi' : !n ? 'Kunni oching va soatni bosing' : q.oz ? 'Yana bir bossangiz, olib tashlanadi' : 'Boshqa soatni bossangiz, vaqt o‘zgaradi'}</small>`;
  const B0 = M.kunB(S.hozir) + q.bet * 7 * M.KUN;
  const lar = Array.from({ length: 7 }, (_, i) => B0 + i * M.KUN).map(k => {
    const nm = { 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || `${VK_[M.hk(k)]} <s>${new Date(k + M.TZ).getUTCDate()}</s>`, X = Q.filter(x => M.kunB(x.iv.at) === k), men = TS.filter(t => M.kunB(t) === k), ot = k + V1 * M.SOAT < vEng(), kech = vFoiz(Math.max(k + V0 * M.SOAT, Math.min(vEng(), k + V1 * M.SOAT))), hz = q.hoz && M.kunB(q.hoz) === k;
    if (k !== q.kun || ot) return `<button type="button" class="vl ${men.length ? 'on' : ''} ${ot ? 'ot' : ''}" data-o="vOch:${k}" aria-expanded="false" ${ot ? 'disabled' : ''}><b>${nm}</b><span class="vy_">${kech > 0 && kech < 100 ? `<u style="width:calc(${kech.toFixed(2)}% + 14px)"></u>` : ''}${X.map(x => vYuz(x, 'boq', x.iv.at, `title="${esc(ismQ(x))}, ${vS(x.iv.at)}"`)).join('')}${hz ? vYuz(a, 'vhz', q.hoz, `title="Hozirgi vaqti, ${vS(q.hoz)}"`) : ''}${men.map(t => vYuz(a, 'ozi', t)).join('')}</span></button>`;
    const kt = [...new Set([...vKun(k), ...men])], yz = new Map(X.map(x => [kt.reduce((p, c) => Math.abs(c - x.iv.at) < Math.abs(p - x.iv.at) ? c : p), x]));
    return `<div class="vlo ${q.yan ? 'yan' : ''}"><div class="vlb"><b>${{ 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || HAFTA_[M.hk(k)]}<s>, ${M.sana(k)}</s></b>${q.yoz ? `<label>Soat <input id="vYo" type="text" inputmode="numeric" maxlength="5" placeholder="16:45" value="${esc(q.yozT || '')}" autocomplete="off"></label>` : '<button type="button" data-o="vYoz">Boshqa soat</button>'}</div><div class="vkt" role="group" aria-label="Soatlar">${kt.map(t => { const x = yz.get(t), b = x || vBand(Q, t), on = TS.includes(t), o = t < vEng(); return `<button type="button" data-o="vT:${t}" class="${on ? 'on' : ''} ${x ? 'bd' : ''} ${t === q.hoz ? 'hz' : ''}" ${on ? 'aria-pressed="true"' : ''} ${o || b ? 'disabled' : ''} ${b ? `title="${esc(ismQ(b))}, ${vS(b.iv.at)}"` : ''} aria-label="${vS(t)}${b ? `, ${esc(ismQ(b))} keladi` : ''}">${x ? rasmJ(x) : vS(t)}</button>`; }).join('')}</div></div>`;
  }).join('');
  q.yan = 0; const K = S.kelish || {}, bor_ = K.oz?.[1] >= 8 && K.siz?.[1] >= 8, nat = (k, x) => bor_ ? `<small><span>${K[k][1]} tadan ${K[k][0]} tasi kelgan</span><s>${K[k][0]}/${K[k][1]} kelgan</s></small><em style="--u:${(K[k][0] / K[k][1] * 100).toFixed(1)}%"></em>` : `<small>${x}</small>`;
  const us = (k, on, nom, x) => `<button type="button" role="radio" aria-checked="${on}" class="${on ? 'on' : ''}" data-o="vUs:${k}"><b>${nom}</b>${nat(k, x)}</button>`;
  const usul = tg_ ? `<div class="vus" role="radiogroup" aria-label="Vaqtni kim tanlaydi">${us('siz', !q.oz, 'Aniq vaqt', 'Vaqtni siz belgilaysiz')}${us('oz', !!q.oz, 'O‘zi tanlaydi', 'Bir nechta vaqt yuborasiz')}</div>` : '<p class="vtg">Nomzod Telegramda emas: vaqtni unga TalentHub qo‘ng‘iroq qilib aytadi.</p>';
  const joy = `<div class="vjy">${VPIN}${v ? `<span><b>${esc(v[1])}</b>${v[2] ? `<small>${esc(v[2])}</small>` : ''}</span>${V.length > 1 ? `<button type="button" data-o="jq:joy:${a.id}">O‘zgartirish</button>` : ''}` : '<span class="yq">Suhbat manzili yozilmagan. Avval filial qo‘shing.</span>'}</div>`;
  const tay = n && v && !(q.oz && n < 2), nom = !n ? 'Vaqt tanlanmagan' : q.oz ? n > 1 ? `${n} ta vaqtni yuborish` : 'Yana vaqt qo‘shing' : `${bos(vQis(t))} ga ${q.hoz ? 'o‘zgartirish' : 'chaqirish'}`;
  return [`<span class="vga">${gap}</span>${izoh}`,
    `<div class="vic">${usul}<div class="vla"><header><span><button type="button" class="ib" data-o="vBet:-1" aria-label="Oldingi hafta" ${q.bet ? '' : 'disabled'}>${IC.chap}</button><button type="button" class="ib" data-o="vBet:1" aria-label="Keyingi hafta" ${q.bet < (q.oz ? 1 : 3) ? '' : 'disabled'}>${IC.ong}</button></span><div>${[9, 11, 13, 15, 17, 19].map(h => `<i style="left:${(h - V0) / (V1 - V0) * 100}%">${h}</i>`).join('')}</div></header>${lar}</div>${joy}</div><footer><button type="button" class="b o" data-o="${n > 1 ? `chaqirN:${a.id}` : `chaqirT:${a.id}:${t || 0}`}" ${tay ? '' : 'disabled'}>${nom}</button>${krS(a) ? `<small>${krS(a)}</small><small class="pst">1 kredit</small>` : ''}</footer>`];
}
// Joy tanlash: shu betning o'zida, tanlanishi bilan vaqtga qaytadi
const joyP = (a, z) => ['Suhbat qayerda bo‘ladi?', `<div class="vic vjl" role="radiogroup" aria-label="Suhbat joyi">${joyV(z).map(([v, t, m]) => `<button type="button" role="radio" data-o="joyT:${a.id}:${v}" class="${v === joyI(z, a) ? 'on' : ''}" aria-checked="${v === joyI(z, a)}"><span><b>${esc(t)}</b>${m ? `<small>${esc(m)}</small>` : ''}</span><i></i></button>`).join('')}</div>`];
const vCh = s => { const e = $('.vic'), y = e?.scrollTop || 0; jqCh(); const v = $('.vic'); if (v) v.scrollTop = y; if (s) $$(s).find(x => x.offsetParent)?.focus({ preventScroll: true }); };
// Birinchi vaqt bosilganda surat portretdan o'sha katakka uchib tushadi
function vUch() {
  const m = $$('.vkt .on').find(e => e.offsetParent), p = $$(':is(.jr,.rr) img').find(e => e.offsetParent && !e.closest('.lv')); if (!m || !p || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const A = p.getBoundingClientRect(), B = m.getBoundingClientRect(), d = B.height, u = document.createElement('div'); u.className = 'vuch'; u.style.cssText = `left:${B.left + B.width / 2 - d / 2}px;top:${B.top}px;width:${d}px;height:${d}px`; u.innerHTML = `<img src="${esc(p.currentSrc || p.src)}" alt="">`; document.body.append(u);
  const x = A.left + A.width / 2 - B.left - B.width / 2, y = A.top + A.width * .5 - B.top - d / 2, k = Math.min(A.width * .5, 170) / d; u.animate([{ transform: `translate(${x}px,${y}px) scale(${k})`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'none', opacity: 1, offset: .8 }, { transform: 'scale(.7)', opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.3,.9,.3,1)' }).onfinish = () => u.remove();
}
// Vaqt qo'shish: aniq vaqtda yangisi eskisining o'rniga o'tadi, «o'zi tanlaydi»da qo'shiladi yoki olib tashlanadi
function vQosh(t) {
  const q = st.jq, a = arz(q.id), Q = vSuh(zk(a), a), bor = q.T.includes(t); q.xato = '';
  if (q.oz && bor) { q.T = q.T.filter(x => x !== t); return true; } q.xato = vXato(Q, t) || (q.oz && farq(t) > 13 ? 'Bir nechta vaqt faqat ikki hafta ichidan tanlanadi' : q.oz && q.T.length >= VKOP ? `Ko‘pi bilan ${VKOP} ta vaqt yuboriladi` : ''); if (q.xato) return false; q.T = q.oz ? [...q.T, t] : [t]; return true;
}
Object.assign(O_, {
  vBet: d => { const q = st.jq; q.bet += +d; q.yoz = false; vCh(`[data-o="vBet:${d}"]:not(:disabled)`); },
  vOch: k => { const q = st.jq; q.kun = +k; q.yoz = false; q.yan = 1; q.xato = ''; vCh(); $$('.vkt button:not(:disabled)').find(x => x.offsetParent)?.focus({ preventScroll: true }); },
  vT: t => { const q = st.jq, b = !q.T.length && !q.uch; q.yoz = false; vQosh(+t); vCh(`[data-o="vT:${t}"]`); if (b && q.T.length) { q.uch = 1; vUch(); } },
  vUs: k => { const q = st.jq, oz = k === 'oz'; if (oz === !!q.oz) return; q.oz = oz; q.xato = ''; if (oz) { q.T = q.T.filter(t => farq(t) < 14); if (farq(q.kun) > 13) { q.kun = M.kunB(S.hozir) + M.KUN; q.bet = 0; } } else q.T = q.T.slice(0, 1); vCh(`[data-o="vUs:${k}"]`); },
  vYoz: () => { st.jq.yoz = true; st.jq.yozT = ''; vCh('#vYo'); },
  chaqirN: (id, e) => { const v = arz(id), TS = st.jq.ts.slice(), f = joyI(zk(v), v), kr = krM(v); if (M.tolov(S, v) && S.kredit < 1) return O_.kredit('yoq', e); if (st.ochiq) yopO(); qil('chaqir', { a: id, ts: TS, f }, a => `${ismQ(a)}ga ${TS.length} ta vaqt yuborildi${kr}`, Y.chaqir(v.z, v.n, TS, f)); },
});
// Strelkalar bilan kataklar orasida yurish
addEventListener('keydown', e => {
  if (e.target.id === 'vYo' && e.key === 'Enter') { e.preventDefault(); st.jq.yoz = false; return vCh('.vkt .on'); }
  const g = e.target.closest?.('.vkt'), u = g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 7, d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: u, ArrowUp: -u }[e.key]; if (!g || !d) return; e.preventDefault(); e.stopImmediatePropagation(); const K = [...g.children]; let i = K.indexOf(e.target) + d; while (K[i]?.disabled) i += d; K[i]?.focus();
}, true);
// 1645 yozilsa 16:45 bo'ladi, to'liq yozilishi bilan vaqt tanlanadi
addEventListener('input', e => {
  if (e.target.id !== 'vYo' || !st.jq) return; const q = st.jq, w = e.target.value, r = w.replace(/\D/g, '').slice(0, 4), m = w.includes(':') ? w.replace(/[^\d:]/g, '') : r[0] > 2 && r.length > 1 ? `${r[0]}:${r.slice(1, 3)}` : r.length > 2 ? `${r.slice(0, 2)}:${r.slice(2)}` : r; e.target.value = q.yozT = m;
  const x = /^(\d{1,2}):(\d{2})$/.exec(m); if (!x) return; if (+x[1] > 23 || +x[2] > 59) q.xato = 'Soat noto‘g‘ri yozilgan'; else { const t = q.kun + x[1] * M.SOAT + x[2] * M.MIN; if (!q.T.includes(t)) vQosh(t); } vCh('#vYo'); $('#vYo')?.setSelectionRange(9, 9);
});
