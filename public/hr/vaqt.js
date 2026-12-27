'use strict';
// Suhbatga chaqirish. Kun va soat alohida tanlanmaydi: har kun — bitta yo'lak, unda shu filialga keladiganlarning yuzi turadi.
// Bir bosish — aniq vaqt, tortish — oraliq (boshqa kunda tortilsa, qo'shiladi): undagi bo'sh vaqtlar nomzodga boradi, birini o'zi tanlaydi.
// Asosi (2026-12-27, natijasi ma'lum 70 suhbat): vaqtni o'zi tanlagan 11 kishidan 8 tasi kelgan, vaqti belgilangan 59 kishidan 13 tasi.
// Shuning uchun oraliq birinchi turadi va har usulning yonida kompaniyaning o'z natijasi yoziladi (interviews.kelish: oz, siz).
// «Suhbat kunlari» sozlamasi (ivPrefs) kunlarni yashirmaydi, faqat boshlang'ich soatlarni beradi.
const VK_ = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Juma', 'Shan'], HAFTA_ = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const VPIN = I('<path d="M12 21s7-6.2 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>');
const V0 = 9, V1 = 19, YS = 30 * M.MIN, vEng = () => S.hozir + YS, vFoiz = t => ((t - M.kunB(t)) / M.SOAT - V0) / (V1 - V0) * 100;
const vSuh = (z, a) => { const F = [z.f, joyI(z, a)].filter(Boolean); return L(S.ariza).filter(x => x !== a && x.n !== a.n && x.b === 'suhbat' && x.iv.h === 'belgilandi' && (F.includes(zk(x)?.f) || x.iv.f && F.includes(x.iv.f))); };
const vBand = (Q, t) => Q.find(x => Math.abs(x.iv.at - t) < YS);
const vS = t => M.soatT(t).replace(/^0/, ''), vK = t => ({ 0: 'bugun', 1: 'ertaga' }[farq(t)] || M.sana(t)), vQis = t => `${vK(t)} ${vS(t)}`;
function vXato(Q, t) { const s = (t - M.kunB(t)) / M.SOAT, b = vBand(Q, t); return t < vEng() ? 'Bu vaqt o‘tib ketgan yoki juda yaqin' : s < 7 || s > 22 ? 'Soat 7:00 dan 22:00 gacha' : b ? `Bu vaqtda ${ismQ(b)} bilan suhbat bor` : ''; }
// Oraliqlardagi bo'sh yarim soatlar. Nomzodga 8 tagacha vaqt boradi: ko'p bo'lsa, tekis siyraklashadi
function vTs(q, Q) {
  if (!q.oz) return q.R.length ? [q.R[0][0]] : []; const T = q.R.flatMap(([a, b]) => { const r = []; for (let t = a; t <= b; t += YS) if (t >= vEng() && !vBand(Q, t)) r.push(t); return r; }).sort((x, y) => x - y);
  return T.length <= 8 ? T : Array.from({ length: 8 }, (_, i) => T[Math.round(i * (T.length - 1) / 7)]);
}
// Boshlanishi: ikki soatdan keyingi eng yaqin kun, undagi eng bo'sh uch soat (kamida to'rt bo'sh vaqt); soatlari kompaniya sozlamasidan
function vOraliq(Q) {
  const d = S.ish ? Math.max(V0, parseInt(S.ish.dan) || 10) : 10, g = Math.min(V1, S.ish ? parseInt(S.ish.gacha) || 18 : 18);
  for (let k = 0; k < 14; k++) { const B = M.kunB(S.hozir) + k * M.KUN, N = B + g * M.SOAT; let e = 3, o = null; for (let a = Math.max(B + d * M.SOAT, Math.ceil((S.hozir + 2 * M.SOAT - B) / YS) * YS + B); a < N; a += YS) { const b = Math.min(N, a + 3 * M.SOAT), n = vTs({ oz: 1, R: [[a, b]] }, Q).length; if (n > e) { e = n; o = [a, b]; } } if (o) return o; } return null;
}
function vBoshla(q, z, a, Q, tg_) {
  q.hoz = a.b === 'suhbat' && a.iv.at > S.hozir ? a.iv.at : 0; q.bet = q.hoz ? Math.min(3, Math.floor(farq(q.hoz) / 7)) : 0; q.oz = tg_ && !q.hoz; q.R = []; q.uch = q.tak = 1; if (q.hoz) return;
  const o = q.oz && vOraliq(Q); if (o) q.R = [o]; else { q.oz = false; const t = tezV(z, a).find(t => !vBand(Q, t)); if (t) q.R = [[t, t]]; } if (q.R[0]) q.bet = Math.floor(farq(q.R[0][0]) / 7);
}
const vYuz = (a, s, t, e) => `<span class="vy ${s}" style="left:${vFoiz(t).toFixed(2)}%" ${e || ''}>${rasmJ(a)}</span>`;
function vaqtP(a, z) {
  const q = st.jq, Q = vSuh(z, a), tg_ = odm(a).tg && !a.chq; if (!q.R) vBoshla(q, z, a, Q, tg_); if (!tg_) q.oz = false; if (!q.tor) q.R = q.R.filter(r => q.oz ? r[1] >= vEng() : !vXato(Q, r[0])); const TS = q.ts = vTs(q, Q), n = TS.length, t = TS[0], is = esc(ismQ(a)), V = joyV(z), v = V.find(x => x[0] === joyI(z, a));
  const kn = [...new Set(q.R.map(r => M.kunB(r[0])))], oq = q.R[0] && `${vS(Math.max(q.R[0][0], t || 0))}–${vS(q.R[0][1])}`;
  const gap = !n ? `${is} qachon kelsin?` : q.oz ? kn.length > 1 ? `${is} ${kn.length} kundagi ${n} ta vaqtdan birini tanlaydi` : `${is} ${vK(t)} ${oq} orasidan tanlaydi`.replace(oq, `<span class="vnb">${oq}</span>`) : `${is} ${vK(t)} ${q.yoz ? `<input id="vYo" type="text" inputmode="numeric" maxlength="5" value="${esc(q.yozT ?? vS(t))}" aria-label="Soatni yozing" autocomplete="off">` : `<button type="button" class="vso" data-o="vYoz" title="Soatni yozish">${vS(t)}</button>`} da keladi`;
  const B0 = M.kunB(S.hozir) + q.bet * 7 * M.KUN, mx = q.oz ? 1 : 3;
  const lar = Array.from({ length: 7 }, (_, i) => B0 + i * M.KUN).map(k => {
    const kech = Math.min(100, Math.max(0, vFoiz(Math.max(k + V0 * M.SOAT, Math.min(vEng(), k + V1 * M.SOAT))))), X = Q.filter(x => M.kunB(x.iv.at) === k), R = q.R.filter(r => M.kunB(r[0]) === k);
    const men = R.map(([x0, y]) => { const F = TS.filter(t => t >= x0 && t <= y), x = q.oz ? F[0] || x0 : x0; return q.oz ? `<span class="vorl" style="left:${vFoiz(x).toFixed(2)}%;right:${(100 - vFoiz(y)).toFixed(2)}%"></span>${F.filter(t => t > x && (kn.length < 2 || t < y)).map(t => `<i class="vnq" style="left:${vFoiz(t).toFixed(2)}%"></i>`).join('')}${vYuz(a, 'ozi', x)}${kn.length > 1 ? `<button type="button" class="vox" data-o="vOl:${k}" style="left:${vFoiz(y).toFixed(2)}%" aria-label="${bos(vK(k))} olib tashlansin">${IC.x}</button>` : ''}` : `${vYuz(a, 'ozi', Math.min(Math.max(x, k + V0 * M.SOAT), k + V1 * M.SOAT))}`; }).join('');
    return `<div class="vl ${R.length ? 'on' : ''} ${kech >= 100 ? 'ot' : ''}" data-k="${k}"><b>${{ 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || `${VK_[M.hk(k)]} <s>${new Date(k + M.TZ).getUTCDate()}</s>`}</b><div class="vy_">${kech > 0 && kech < 100 ? `<u style="width:calc(${kech.toFixed(2)}% + 14px)"></u>` : ''}${X.map(x => vYuz(x, 'boq', x.iv.at, `data-n="${esc(ismQ(x))}, ${vS(x.iv.at)}"`)).join('')}${q.hoz && M.kunB(q.hoz) === k ? vYuz(a, 'vhz', q.hoz, `data-n="Hozirgi vaqti, ${vS(q.hoz)}"`) : ''}${men}</div></div>`;
  }).join('');
  const K = S.kelish || {}, bor_ = K.oz?.[1] >= 8 && K.siz?.[1] >= 8, nat = (k, x) => bor_ ? `<small>${K[k][1]} tadan ${K[k][0]} tasi kelgan</small><em style="--u:${(K[k][0] / K[k][1] * 100).toFixed(1)}%"></em>` : `<small>${x}</small>`;
  const us = (k, on, nom, x) => `<button type="button" role="radio" aria-checked="${on}" class="${on ? 'on' : ''}" data-o="vUs:${k}"><b>${nom}</b>${nat(k, x)}</button>`;
  const usul = tg_ ? `<div class="vus" role="radiogroup" aria-label="Vaqtni kim tanlaydi">${us('oz', !!q.oz, 'Vaqtni o‘zi tanlaydi', 'Kun ustida oraliqni torting')}${us('siz', !q.oz, 'Aniq vaqt belgilash', 'Kun ustiga bir marta bosing')}</div>` : '<p class="vtg">Nomzod Telegramda emas: vaqtni unga TalentHub qo‘ng‘iroq qilib aytadi.</p>';
  const joy = `<div class="vjy">${VPIN}${v ? `<span><b>${esc(v[1])}</b>${v[2] ? `<small>${esc(v[2])}</small>` : ''}</span>${V.length > 1 ? `<button type="button" data-o="jq:joy:${a.id}">O‘zgartirish</button>` : ''}` : '<span class="yq">Suhbat manzili yozilmagan. Avval filial qo‘shing.</span>'}</div>`;
  const nom = !n ? 'Vaqtni belgilang' : q.oz ? n > 1 ? `${n} ta vaqtni yuborish` : `${bos(vQis(t))} ga chaqirish` : `${bos(vQis(t))} ga ${q.hoz ? 'o‘zgartirish' : 'chaqirish'}`;
  return [`<span class="vga">${gap}</span>${q.xato ? `<small class="yq" role="alert">${esc(q.xato)}</small>` : q.hoz ? `<small>${n ? `Hozirgi vaqti bekor bo‘ladi: ${vQis(q.hoz)}` : `Hozirgi vaqti: ${vQis(q.hoz)}`}</small>` : ''}`,
    `<div class="vic"><div class="vla" tabindex="0" role="application" aria-label="Kun va soat. Strelkalar vaqtni suradi, Shift bilan oraliq kengayadi"><header><span><button type="button" class="ib" data-o="vBet:-1" aria-label="Oldingi hafta" ${q.bet ? '' : 'disabled'}>${IC.chap}</button><button type="button" class="ib" data-o="vBet:1" aria-label="Keyingi hafta" ${q.bet < mx ? '' : 'disabled'}>${IC.ong}</button></span><div>${[9, 11, 13, 15, 17, 19].map(h => `<i style="left:${(h - V0) / (V1 - V0) * 100}%">${h}</i>`).join('')}</div></header>${lar}<div class="vgh" hidden><span class="vy">${rasmJ(a)}</span><b></b></div></div>${usul}${joy}</div><footer><button type="button" class="b o" data-o="${n > 1 ? `chaqirN:${a.id}` : `chaqirT:${a.id}:${t || 0}`}" ${n && v ? '' : 'disabled'}>${nom}</button>${krS(a) ? `<small>${krS(a)}</small><small class="pst">1 kredit</small>` : ''}</footer>`];
}
// Joy tanlash: shu betning o'zida, tanlanishi bilan vaqtga qaytadi
const joyP = (a, z) => ['Suhbat qayerda bo‘ladi?', `<div class="vic vjl" role="radiogroup" aria-label="Suhbat joyi">${joyV(z).map(([v, t, m]) => `<button type="button" role="radio" data-o="joyT:${a.id}:${v}" class="${v === joyI(z, a) ? 'on' : ''}" aria-checked="${v === joyI(z, a)}"><span><b>${esc(t)}</b>${m ? `<small>${esc(m)}</small>` : ''}</span><i></i></button>`).join('')}</div>`];
const vCh = s => { const e = $('.vic'), y = e?.scrollTop || 0; jqCh(); const v = $('.vic'); if (v) v.scrollTop = y; vUch(); if (s) $$(s).find(x => x.offsetParent)?.focus({ preventScroll: true }); };
// Birinchi ochilganda surat portretdan yo'lakka uchib tushadi: kim qayerga qo'yilgani ko'rinadi
function vUch() {
  const q = st.jq; if (q?.k !== 'vaqt' || !q.uch) return; q.uch = 0; const m = $$('.vqt .vy.ozi').find(e => e.offsetParent), p = $$(':is(.jr,.rr) img').find(e => e.offsetParent && !e.closest('.lv')); if (!m || !p || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const A = p.getBoundingClientRect(), B = m.getBoundingClientRect(), k = Math.min(A.width * .5, 170) / B.width, u = document.createElement('div'); u.className = 'vuch'; u.style.cssText = `left:${B.left}px;top:${B.top}px;width:${B.width}px;height:${B.height}px`; u.innerHTML = m.innerHTML; document.body.append(u); m.style.visibility = 'hidden';
  const x = A.left + A.width / 2 - B.left - B.width / 2, y = A.top + A.width * .5 - B.top - B.height / 2; u.animate([{ transform: `translate(${x}px,${y}px) scale(${k})`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.3,.9,.3,1)' }).onfinish = () => { u.remove(); m.style.visibility = ''; };
}
const vA = () => { const a = arz(st.jq.id), z = zk(a); return [a, z, vSuh(z, a)]; };
Object.assign(O_, {
  vBet: d => { st.jq.bet += +d; vCh(`[data-o="vBet:${d}"]:not(:disabled)`); },
  // Usul almashsa, tanlangan joy yo'qolmaydi: vaqt uch soatlik oraliqqa kengayadi, oraliqdan birinchi bo'sh vaqt qoladi
  vUs: k => { const q = st.jq, [, , Q] = vA(), t = q.ts[0], oz = k === 'oz'; if (oz === !!q.oz) return; q.oz = oz; q.yoz = false; q.tak = 1; q.xato = ''; if (oz) { if (t && farq(t) > 13) { q.R = []; q.bet = 0; } else if (t) { const B = M.kunB(t), a = Math.min(Math.max(t, B + V0 * M.SOAT), B + (V1 - 1) * M.SOAT); q.R = [[Math.ceil((a - B) / YS) * YS + B, Math.min(B + V1 * M.SOAT, a + 3 * M.SOAT)]]; } else { const o = vOraliq(Q); q.R = o ? [o] : []; } q.bet = Math.min(1, q.bet); } else q.R = t ? [[t, t]] : []; vCh(`[data-o="vUs:${k}"]`); },
  vOl: k => { const q = st.jq; q.R = q.R.filter(r => M.kunB(r[0]) !== +k); vCh('.vla'); }, vYoz: () => { st.jq.yoz = true; st.jq.yozT = undefined; vCh('#vYo'); $('#vYo')?.select(); },
  chaqirN: (id, e) => { const v = arz(id), TS = st.jq.ts.slice(), f = joyI(zk(v), v), kr = krM(v); if (M.tolov(S, v) && S.kredit < 1) return O_.kredit('yoq', e); if (st.ochiq) yopO(); qil('chaqir', { a: id, ts: TS, f }, a => `${ismQ(a)}ga ${TS.length} ta vaqt yuborildi${kr}`, Y.chaqir(v.z, v.n, TS, f)); },
});
// ── Yo'lak ustida ishlash: bosish — aniq vaqt, tortish — oraliq ──
const vNuq = e => { const l = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.vqt .vl'); return l ? vNuqL(l, e.clientX) : null; };
function vNuqL(l, x) { const r = l.querySelector('.vy_').getBoundingClientRect(); if (x < r.left - 14) return null; const k = +l.dataset.k, h = Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * (V1 - V0) * 2) / 2; return { l, k, t: k + (V0 + h) * M.SOAT }; }
const vYop = () => { const g = $$('.vgh'); for (const e of g) e.hidden = true; };
addEventListener('pointermove', e => {
  const q = st.jq; if (q?.k !== 'vaqt') return;
  if (q.tor) { const l = $$('.vqt .vl').find(l => +l.dataset.k === q.tor.k && l.offsetParent), p = l && vNuqL(l, Math.max(e.clientX, l.querySelector('.vy_').getBoundingClientRect().left)); if (!p || p.t === q.tor.b) return; q.tor.b = p.t; const a = Math.min(q.tor.a, p.t), b = Math.max(q.tor.a, p.t); if (a === b) return; if (!odm(arz(q.id)).tg || arz(q.id).chq) { q.R = [[p.t, p.t]]; q.tor.a = p.t; } else { q.oz = true; q.R = [...q.tor.old, [Math.max(a, Math.ceil((vEng() - q.tor.k) / YS) * YS + q.tor.k), b]]; } vYop(); vCh(); return; }
  if (e.pointerType === 'touch') return; const p = vNuq(e), g = $$('.vgh').find(x => x.parentNode.offsetParent); if (!g) return; const [, , Q] = vA(), bq = p && document.elementFromPoint(e.clientX, e.clientY)?.closest('.vy.boq,.vy.vhz'), xt = p && vXato(Q, p.t);
  if (!p || xt && !bq && p.t < vEng()) { g.hidden = true; return; } const r = p.l.querySelector('.vy_').getBoundingClientRect(), o = g.parentNode.getBoundingClientRect(); g.hidden = false; g.className = `vgh ${bq || xt ? 'yoq' : ''} ${vFoiz(p.t) > (q.oz ? 45 : 70) ? 'chp' : ''}`; g.style.left = `${bq ? bq.getBoundingClientRect().left + bq.offsetWidth / 2 - o.left : r.left - o.left + r.width * vFoiz(p.t) / 100}px`; g.style.top = `${r.top - o.top + r.height / 2}px`; g.lastChild.textContent = bq ? bq.dataset.n : xt ? `${ismQ(vBand(Q, p.t))} bilan suhbat bor` : q.oz ? `${vS(p.t)} dan torting` : vS(p.t);
});
addEventListener('pointerdown', e => {
  const q = st.jq; if (q?.k !== 'vaqt' || e.button || e.target.closest?.('.vox')) return; const p = vNuq(e); if (!p) return; const [, , Q] = vA(); if (p.t < vEng() && p.k + V1 * M.SOAT < vEng()) return; e.preventDefault(); q.tor = { k: p.k, a: p.t, b: p.t, old: q.oz && !q.tak ? q.R.filter(r => M.kunB(r[0]) !== p.k).slice(-3) : [], bosh: q.R, oz: q.oz }; q.yoz = false; q.xato = '';
}, true);
const vTug = bek => {
  const q = st.jq, T = q?.tor; if (!T) return; q.tor = null; if (bek) { q.R = T.bosh; q.oz = T.oz; return vCh('.vla'); } const [, , Q] = vA(), d = Math.abs(T.a - T.b);
  if (d) q.tak = 0; else { q.xato = vXato(Q, T.a); if (q.xato) { q.R = T.bosh; } else { q.oz = false; q.R = [[T.a, T.a]]; } }
  if (q.oz && !vTs(q, Q).length) { q.xato = 'Bu oraliqda bo‘sh vaqt yo‘q'; q.R = T.bosh; q.oz = T.oz; } vCh('.vla');
};
addEventListener('pointerup', () => vTug()); addEventListener('pointercancel', () => vTug(true));
addEventListener('keydown', e => {
  if (e.target.id === 'vYo' && e.key === 'Enter') { e.preventDefault(); st.jq.yoz = false; return vCh('.vla'); }
  if (!e.target.classList?.contains('vla') || !e.key.startsWith('Arrow')) return; e.preventDefault(); e.stopImmediatePropagation(); const q = st.jq, [a, , Q] = vA(), d = { ArrowRight: YS, ArrowLeft: -YS, ArrowDown: M.KUN, ArrowUp: -M.KUN }[e.key], r = q.R[q.R.length - 1] || [M.kunB(S.hozir) + M.KUN + 10 * M.SOAT, 0].map((x, i, A) => A[0]); q.xato = '';
  const ich = t => (t - M.kunB(t)) / M.SOAT >= V0 && (t - M.kunB(t)) / M.SOAT <= V1 && t >= vEng() && farq(t) < 28;
  if (e.shiftKey && Math.abs(d) === YS && odm(a).tg && !a.chq) { const b = r[1] + d; if (b >= r[0] && ich(b)) { q.oz = true; q.R = [...q.R.slice(0, -1), [r[0], b]]; } }
  else if (q.oz) { if (ich(r[0] + d) && ich(r[1] + d) && farq(r[1] + d) < 14) q.R = [...q.R.slice(0, -1), [r[0] + d, r[1] + d]]; }
  else { let t = r[0] + d; while (ich(t) && vBand(Q, t)) t += d; if (ich(t)) q.R = [[t, t]]; }
  if (q.R[0]) q.bet = Math.floor(farq(q.R[q.R.length - 1][0]) / 7); vCh('.vla');
}, true);
// Soat gapning ichida yoziladi: 1645 yozilsa 16:45 bo'ladi, to'liq yozilishi bilan surat o'sha joyga siljiydi
addEventListener('input', e => {
  if (e.target.id !== 'vYo' || !st.jq) return; const q = st.jq, [, , Q] = vA(), r = e.target.value.replace(/\D/g, '').slice(0, 4), m = e.target.value.includes(':') ? e.target.value.replace(/[^\d:]/g, '') : r[0] > 2 && r.length > 1 ? `${r[0]}:${r.slice(1, 3)}` : r.length > 2 ? `${r.slice(0, 2)}:${r.slice(2)}` : r; e.target.value = q.yozT = m;
  const x = /^(\d{1,2}):(\d{2})$/.exec(m); if (!x) return; const t = M.kunB(q.R[0][0]) + x[1] * M.SOAT + x[2] * M.MIN; q.xato = +x[1] > 23 || +x[2] > 59 ? 'Soat noto‘g‘ri yozilgan' : vXato(Q, t); if (!q.xato) q.R = [[t, t]]; vCh('#vYo'); $('#vYo')?.setSelectionRange(9, 9);
});
