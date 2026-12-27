'use strict';
// Suhbatga chaqirish: kalendar, soat, joy va nomzodga boradigan xabar bitta betda.
// Istalgan kun ochiq: suhbatlarning ko'pi chaqirilgan kunning o'zida bo'ladi (2026-12-27, 84 tadan 70 tasi), shuning uchun bugun birinchi turadi.
// Kompaniyaning «suhbat kunlari» sozlamasi (ivPrefs) faqat bot o'zi vaqt taklif qilganda ishlaydi, rekruterni cheklamaydi.
const VK_ = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Juma', 'Shan'], HAFTA_ = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const VPIN = I('<path d="M12 21s7-6.2 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>');
const vEng = () => S.hozir + 30 * M.MIN, vSoat = kun => Array.from({ length: 21 }, (_, i) => kun + 9 * M.SOAT + i * 30 * M.MIN);
// Shu joydagi suhbatlar: band soat yashirilmaydi, kim borligi ko'rinadi
const vSuh = (z, a) => { const F = [z.f, joyI(z, a)].filter(Boolean); return L(S.ariza).filter(x => x !== a && x.n !== a.n && x.b === 'suhbat' && x.iv.h === 'belgilandi' && (F.includes(zk(x)?.f) || x.iv.f && F.includes(x.iv.f))); };
const vBand = (Q, t) => Q.find(x => Math.abs(x.iv.at - t) < 30 * M.MIN), vBosh = (Q, kun) => vSoat(kun).filter(t => t >= vEng() && !vBand(Q, t));
const vS = t => M.soatT(t).replace(/^0/, ''), vKun = t => ({ 0: 'bugun', 1: 'ertaga' }[farq(t)] || `${kich(HAFTA_[M.hk(t)])}, ${M.sana(t)}`), vQis = t => `${{ 0: 'bugun', 1: 'ertaga' }[farq(t)] || M.sana(t)} ${vS(t)}`;
// 30-dekabr 9:30, 10:30; 1-yanvar 13:30
const vGur = ts => { const G = new Map(); for (const t of ts) { const k = M.kunB(t); G.has(k) ? G.get(k).push(vS(t)) : G.set(k, [vQis(t)]); } return [...G.values()].map(x => x.join(', ')).join('; ').replace(/-(?=[a-z])/g, '\u2011'); };
function vXato(Q, t) { const s = (t - M.kunB(t)) / M.SOAT, b = vBand(Q, t); return t < vEng() ? 'Bu vaqt o‘tib ketgan yoki juda yaqin' : s < 7 || s > 22 ? 'Soat 7:00 dan 22:00 gacha' : b ? `Bu vaqtda ${ismQ(b)} bilan suhbat bor` : ''; }
function vBoshla(q, z, a, Q) {
  const hoz = a.b === 'suhbat' && a.iv.at > S.hozir ? a.iv.at : 0; q.hoz = hoz; q.bet = 0; q.kop = false; let t = tezV(z, a).find(t => !vBand(Q, t)) || 0;
  if (hoz) { q.kun = M.kunB(hoz); q.bet = Math.min(1, Math.max(0, Math.floor(farq(hoz) / 14))); t = 0; } else { if (!t) for (let k = 0; k < 14 && !t; k++) t = vBosh(Q, M.kunB(S.hozir) + k * M.KUN)[0] || 0; q.kun = M.kunB(t || S.hozir); }
  q.ts = t ? [t] : [];
}
function vaqtP(a, z) {
  const q = st.jq, Q = vSuh(z, a), tg_ = odm(a).tg && !a.chq; if (!q.kun) vBoshla(q, z, a, Q); if (!tg_) q.kop = false; q.ts = q.ts.filter(t => !vXato(Q, t));
  const B0 = M.kunB(S.hozir), K = Array.from({ length: 14 }, (_, i) => B0 + (q.bet * 14 + i) * M.KUN), oy = [...new Set([K[0], K[13]].map(k => bos(M.sana(k).split('-')[1])))].join(' — '), son = k => Q.filter(x => M.kunB(x.iv.at) === k).length, bel_ = k => q.ts.filter(t => M.kunB(t) === k).length, V = joyV(z), v = V.find(x => x[0] === joyI(z, a)), n = q.ts.length, oz = q.ts.find(t => !vSoat(M.kunB(t)).includes(t));
  const bet = q.kop ? '' : `<span><button type="button" class="ib" data-o="vBet:0" aria-label="Yaqin ikki hafta" ${q.bet ? '' : 'disabled'}>${IC.chap}</button><button type="button" class="ib" data-o="vBet:1" aria-label="Keyingi ikki hafta" ${q.bet ? 'disabled' : ''}>${IC.ong}</button></span>`;
  // Past ekranda oy va strelkalar sarlavha qatoriga chiqadi (.pst), kalendar tepasidagisi yashirinadi
  const oyQ = `<div class="pst"><b>${oy.split(' — ').map(x => x.slice(0, 3)).join(' — ')}</b>${bet}</div>`;
  const kunlar = `<section class="vkl"><header><b>${oy}</b>${bet}</header>
<div class="vkt" role="group" aria-label="Kun">${K.slice(0, 7).map(k => `<i>${VK_[M.hk(k)]}</i>`).join('')}${K.map(k => { const s = son(k), b = q.kop ? bel_(k) : 0; return `<button type="button" data-o="vK:${k}" class="${k === q.kun ? 'on' : ''} ${k === B0 ? 'bg_' : ''}" aria-pressed="${k === q.kun}" aria-label="${HAFTA_[M.hk(k)]}, ${M.sana(k)}${s ? `, ${s} ta suhbat bor` : ''}">${new Date(k + M.TZ).getUTCDate()}${b ? `<em>${b}</em>` : s ? `<s>${'<u></u>'.repeat(Math.min(3, s))}</s>` : ''}</button>`; }).join('')}</div></section>`;
  const kS = Q.filter(x => M.kunB(x.iv.at) === q.kun), sk = kS.length, soat = `<section class="vsl"><header><b>${bos(vKun(q.kun))}</b><small>${sk === 1 ? `${vS(kS[0].iv.at)} da ${esc(ismQ(kS[0]))} keladi` : sk ? `${sk} ta suhbat bor` : ''}</small>${q.yoz || oz && M.kunB(oz) === q.kun ? `<input id="vYo" type="text" inputmode="numeric" maxlength="5" placeholder="16:45" value="${esc(q.yozT ?? (oz && M.kunB(oz) === q.kun ? M.soatT(oz) : ''))}" class="${oz && M.kunB(oz) === q.kun ? 'on' : ''}" aria-label="Soatni yozing" autocomplete="off">` : '<button type="button" data-o="vYoz">Boshqa soat</button>'}</header>
<div class="vst" role="group" aria-label="Soat">${vSoat(q.kun).map(t => { const x = vBand(Q, t), on = q.ts.includes(t), ot = t < vEng(); return `<button type="button" data-o="vT:${t}" class="${on ? 'on' : ''} ${x && !ot ? 'bnd' : ''}" aria-pressed="${on}" ${x || ot ? 'disabled' : ''} ${x ? `title="${esc(ismi(x))}, ${M.soatT(x.iv.at)}"` : ''}>${vS(t)}</button>`; }).join('')}</div>${q.xato ? `<p class="yq" role="alert">${esc(q.xato)}</p>` : ''}</section>`;
  const kop = tg_ ? `<button type="button" class="vkp" data-o="vKop" role="switch" aria-checked="${!!q.kop}"><span><b>Bir nechta vaqt taklif qilish</b><small>${q.kop ? n > 1 ? `Nomzod birini tanlaydi: ${vGur(q.ts)}` : 'Yana vaqt belgilang, boshqa kundan ham bo‘ladi' : 'Nomzod o‘ziga qulayini tanlaydi'}</small></span><i></i></button>` : '';
  const joy = `<div class="vjy">${VPIN}${v ? `<span><b>${esc(v[1])}</b>${v[2] ? `<small>${esc(v[2])}</small>` : ''}</span>${V.length > 1 ? `<button type="button" data-o="jq:joy:${a.id}">O‘zgartirish</button>` : ''}` : '<span class="yq">Suhbat manzili yozilmagan. Avval filial qo‘shing.</span>'}</div>`;
  const xab = tg_ ? `<section class="vxb" aria-label="Nomzodga boradigan xabar"><small>Nomzodga Telegramda boradi</small><div><p>${n > 1 ? `<b>${esc(S.nom)}</b> sizni suhbatga chaqiryapti! Vaqtni o‘zingiz tanlaysiz.` : `<b>${esc(S.nom)}</b> sizni suhbatga chaqiryapti: ${n ? `${vKun(q.ts[0])}, ${M.soatT(q.ts[0])}` : '…'}`}</p><p>${esc(lavN(z))}${z.maosh ? `, ${M.maoshZ(z)}` : ''}</p><p>Anketangiz tanlandi. Shartlar va manzil ichkarida.</p></div></section>` : '<p class="vtg">Nomzod Telegramda emas: vaqtni unga TalentHub qo‘ng‘iroq qilib aytadi.</p>';
  const t = q.ts[0], nom = !n ? 'Soatni tanlang' : n > 1 ? `${n} ta vaqtni yuborish` : `${bos(vQis(t))} ga ${q.hoz ? 'o‘zgartirish' : 'chaqirish'}`;
  return [(q.hoz ? `Suhbat vaqtini o‘zgartirish<small>Hozirgi vaqti: ${vQis(q.hoz)}</small>` : 'Suhbatga chaqirish') + `</h4>${oyQ}<h4 hidden>`, `<div class="vic">${kunlar}${soat}${kop}${joy}${xab}</div><footer><button type="button" class="b o" data-o="${n > 1 ? `chaqirN:${a.id}` : `chaqirT:${a.id}:${t || 0}`}" ${n && v ? '' : 'disabled'}>${nom}</button>${krS(a) ? `<small>${krS(a)}</small><small class="pst">1 kredit</small>` : ''}</footer>`];
}
// Joy tanlash: shu betning o'zida, tanlanishi bilan vaqtga qaytadi
const joyP = (a, z) => ['Suhbat qayerda bo‘ladi?', `<div class="vic vjl" role="radiogroup" aria-label="Suhbat joyi">${joyV(z).map(([v, t, m]) => `<button type="button" role="radio" data-o="joyT:${a.id}:${v}" class="${v === joyI(z, a) ? 'on' : ''}" aria-checked="${v === joyI(z, a)}"><span><b>${esc(t)}</b>${m ? `<small>${esc(m)}</small>` : ''}</span><i></i></button>`).join('')}</div>`];
const vCh = s => { const e = $('.vic'), y = e?.scrollTop || 0; jqCh(); const v = $('.vic'); if (v) v.scrollTop = y; if (s) $$(s).find(x => x.offsetParent)?.focus({ preventScroll: true }); };
// Bitta vaqt rejimida yangi soat eskisining o'rniga tushadi, bir nechtada — qo'shiladi
function vQosh(t) { const q = st.jq; if (!q.kop) q.ts = [t]; else { const i = q.ts.indexOf(t); if (i >= 0) q.ts.splice(i, 1); else if (q.ts.length >= 8) return ayt('8 tagacha vaqt belgilanadi', false, true); else q.ts.push(t); q.ts.sort((x, y) => x - y); } }
Object.assign(O_, {
  vBet: b => { st.jq.bet = +b; vCh(`[data-o="vBet:${b === '1' ? 0 : 1}"]`); },
  vK: k => { const q = st.jq, a = arz(q.id), z = zk(a), t0 = q.ts[0], Q = vBosh(vSuh(z, a), +k); q.kun = +k; q.yoz = false; q.yozT = undefined; q.xato = ''; if (!q.kop) { const s = t0 ? t0 - M.kunB(t0) : 10 * M.SOAT, t = Q.find(t => t - q.kun >= s) || Q[Q.length - 1]; q.ts = t ? [t] : []; } vCh(`[data-o="vK:${k}"]`); },
  vT: t => { const q = st.jq; q.yoz = false; q.yozT = undefined; q.xato = ''; vQosh(+t); vCh(`[data-o="vT:${t}"]`); },
  vKop: () => { const q = st.jq; q.kop = !q.kop; if (q.kop) { if (q.bet) { q.bet = 0; q.ts = q.ts.filter(t => farq(t) < 14); if (farq(q.kun) > 13) q.kun = M.kunB(q.ts[0] || S.hozir); } } else q.ts = q.ts.slice(0, 1), q.ts[0] && (q.kun = M.kunB(q.ts[0])); vCh('.vkp'); },
  vYoz: () => { st.jq.yoz = true; st.jq.yozT = ''; vCh('#vYo'); },
  chaqirN: (id, e) => { const v = arz(id), TS = st.jq.ts.slice(), f = joyI(zk(v), v), kr = krM(v); if (M.tolov(S, v) && S.kredit < 1) return O_.kredit('yoq', e); if (st.ochiq) yopO(); qil('chaqir', { a: id, ts: TS, f }, a => `${ismQ(a)}ga ${TS.length} ta vaqt yuborildi${kr}`, Y.chaqir(v.z, v.n, TS, f)); },
});
// Soat qo'lda yoziladi: 1645 yozilsa 16:45 bo'ladi, to'liq yozilishi bilan tanlanadi
addEventListener('input', e => {
  if (e.target.id !== 'vYo' || !st.jq) return; const q = st.jq, a = arz(q.id), r = e.target.value.replace(/\D/g, '').slice(0, 4), m = e.target.value.includes(':') ? e.target.value.replace(/[^\d:]/g, '') : r[0] > 2 && r.length > 1 ? `${r[0]}:${r.slice(1, 3)}` : r.length > 2 ? `${r.slice(0, 2)}:${r.slice(2)}` : r; e.target.value = q.yozT = m; q.yoz = true;
  const x = /^(\d{1,2}):(\d{2})$/.exec(m); if (!x) return; if (+x[1] > 23 || +x[2] > 59) { q.xato = 'Soat noto‘g‘ri yozilgan'; return vCh('#vYo'); }
  const t = q.kun + x[1] * M.SOAT + x[2] * M.MIN, xt = vXato(vSuh(zk(a), a), t); q.xato = xt; if (!xt && !q.ts.includes(t)) { if (q.kop) q.ts = q.ts.filter(u => M.kunB(u) !== q.kun || vSoat(q.kun).includes(u)); vQosh(t); q.yozT = m; } vCh('#vYo'); const i = $('#vYo'); i?.setSelectionRange(9, 9);
});
// Kalendar va soatlarda strelka bilan yurish
addEventListener('keydown', e => { const b = e.target.closest?.('.vkt button,.vst button'), d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key]; if (!b || !d) return; e.preventDefault(); e.stopImmediatePropagation(); const Q = [...b.parentNode.querySelectorAll('button')]; let i = Q.indexOf(b) + d; while (Q[i]?.disabled) i += d; Q[i]?.focus(); }, true);
