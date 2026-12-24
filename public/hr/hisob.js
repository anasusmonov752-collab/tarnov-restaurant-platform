// Hisob: kredit sotib olish. Narx, muddat va to'lov yo'li serverdan (telefondagi ilova bilan bitta endpointlar), bu yerda faqat ko'rinishi.
// Paketda nechta nuqta bo'lsa, shuncha nomzod (xaritadagi kabi). To'lov tasdiqlansa, nuqtalar yonadi.
let HS = null;
const HK = { base: 3, pro: 5, max: 6 }, HU = { card: ['Kartaga o‘tkazma', 'Bank ilovangizdan'], payme: ['Payme', 'Kredit darhol tushadi'], click: ['Click', 'Kredit darhol tushadi'], uzum: ['Uzum Bank', 'Kredit darhol tushadi'], invoice: ['Hisob-faktura', 'Kompaniya hisobidan'] };
const bino = (p, y = '') => `<i class="bn2 ${y}" style="--u:${HK[p.key] || 5}" aria-hidden="true">${Array.from({ length: p.contacts }, (_, i) => `<i style="--d:${i}"></i>`).join('')}</i>`;
const pul = n => son(n) + ' so‘m', boshJ = () => L(S.zakaz).filter(z => z.holat === 'ochiq').reduce((n, z) => n + M.sanoq(S, z).qoldi, 0), paket = k => HS.d.plans.find(p => p.key === k);
// Eng kichik yetarli paket: olinmagan nomzodning krediti qaytadi, shuning uchun bitta o'ringa bitta kredit ketadi
const tavsiya = P => { const n = boshJ() - S.kredit; return n > 0 && P.find(p => p.contacts >= n) || null; };
const hisQ = h => { if (HS && !$('#ov').hidden && $('#oyna').classList.contains('his')) $('#oyna').innerHTML = h; };
const muddatH = () => S.tugaydi && S.kredit ? `${M.sana(S.tugaydi)}gacha ishlatasiz. Yangi kredit olsangiz, muddati uzayadi.` : 'TalentHub nomzodi suhbatga chaqirilganda 1 kredit ketadi. Kelmasa yoki olmasangiz, qaytadi.';

async function hisobO(sabab) {
  HS = { sabab, t: 0 }; oyna(`${bosh('Hisob')}<p class="bq">Yuklanmoqda…</p>`, 'his'); const h = HS;
  try { h.d = await sorov('GET', '/api/ma/plans'); if (h !== HS) return; const p = h.d.pendingManual; if (p && p.provider !== 'manual') { h.o = await sorov('GET', '/api/ma/orders/' + E(p.id)); return hisT(); } hisP(); }
  catch (e) { if (!e.chiq && h === HS) hisQ(`${bosh('Hisob')}<p class="bq">${esc(e.message)}</p><footer class="of">${tug('Qayta urinish', 'kredit', 'o')}</footer>`); }
}
// ── 1. Nechta nomzod va qanday to'lash ──
function hisP() {
  const d = HS.d, T_ = tavsiya(d.plans), sel = HS.k || T_?.key || d.plans.find(p => p.popular)?.key || d.plans[0].key, U = [...(d.card ? ['card'] : []), ...d.providers.filter(k => HU[k]), 'invoice'], f = d.invoice || {}, n = boshJ();
  const c = d.current, bosl = c.key && c.key !== 'trial' && new Date(c.endsAt) > Date.now() ? +new Date(c.endsAt) : S.hozir;
  oyna(`${bosh(HS.sabab ? 'Chaqirish uchun kredit kerak' : `Hisobda ${S.kredit} kredit`, muddatH())}<form class="hf"><div class="hp" role="radiogroup" aria-label="Nechta nomzod">${d.plans.map(p => `<label><input type="radio" name="plan" value="${p.key}" ${p.key === sel ? 'checked' : ''}><span class="ho">${bino(p)}</span><b>${p.contacts} nomzod</b><strong>${pul(p.price)}</strong><small>Bittasi ${pul(Math.round(p.price / p.contacts))}</small>${T_ === p ? `<em>${n} ta bo‘sh o‘ringa yetadi</em>` : ''}</label>`).join('')}</div>
  <div class="hu" role="radiogroup" aria-label="To‘lov usuli">${U.map((k, i) => `<label><input type="radio" name="provider" value="${k}" ${(HS.u ? HS.u === k : !i) ? 'checked' : ''}><span><b>${HU[k][0]}</b><small>${HU[k][1]}</small></span></label>`).join('')}</div>
  <div class="hq"><label>Kompaniya nomi<input name="company" maxlength="120" autocomplete="organization" value="${esc(f.company || S.nom)}"></label><label>STIR<input name="inn" inputmode="numeric" maxlength="9" placeholder="9 ta raqam" value="${esc(f.inn || '')}"></label></div>
  <footer class="of"><button class="b o"></button><p>${M.sana(bosl + d.plans[0].days * M.KUN)}gacha ishlatasiz. To‘lab, <a href="/oferta.html" target="_blank" rel="noopener">oferta</a> shartlarini qabul qilasiz. <button type="button" data-o="hTarix">Kredit tarixi</button></p>${c.trialAvailable && !S.kredit ? `<div>${tug('1 ta nomzodni bepul sinash', 'hSinov', 'och')}</div>` : ''}</footer></form>`, 'his', hisY); hisM();
}
function hisM() { const f = $('.hf'); if (!f) return; const p = paket(f.plan.value), inv = f.provider.value === 'invoice'; $('.hq').hidden = !inv; f.company.required = f.inn.required = inv; f.querySelector('.of .b.o').textContent = inv ? `${pul(p.price)}ga hisob-faktura so‘rash` : `${pul(p.price)} to‘lash`; }
addEventListener('change', e => { if (e.target.closest('.hf')) hisM(); });
async function hisY(d) {
  if (d.provider === 'invoice' && !/^\d{9}$/.test(d.inn.replace(/\D/g, ''))) return ayt('STIR 9 ta raqamdan iborat', false, true);
  HS.k = d.plan; HS.u = d.provider; const h = HS, w = ['payme', 'click', 'uzum'].includes(d.provider) ? open('', '_blank') : null;      // oyna bosilgan zahoti ochiladi, aks holda brauzer to'sadi
  try { const r = await sorov('POST', '/api/ma/orders', { plan: d.plan, provider: d.provider, invoice: { company: d.company, inn: d.inn } }); if (h !== HS) { w?.close(); return; } if (r.url && w) { w.opener = null; w.location = r.url; } h.url = r.url || ''; h.o = d.provider === 'card' ? r : await sorov('GET', '/api/ma/orders/' + E(r.id)); hisT(); }
  catch (e) { w?.close(); if (!e.chiq) ayt(e.message, false, true); }
}
// ── 2. To'lov holati ──
function hisT() {
  const o = HS.o, p = paket(o.planKey), nom = `${p.contacts} nomzod, ${pul(o.amount)}`, bek = tug('Bekor qilish', 'hBek', 'och'), qat = (t, v, k) => `<div><small>${t}</small><b>${esc(v)}</b>${k ? tug('Nusxa', `hNus:${k}`, 'och') : ''}</div>`; clearTimeout(HS.t);
  const ko = (y, h, m, t) => hisQ(`${bosh(h)}<div class="hk"><span class="ho">${bino(p, y)}</span><p>${m}</p></div><footer class="of">${t}</footer>`);
  if (o.status === 'paid') { HS.o = null; return ko('yon', `${p.contacts} kredit qo‘shildi`, `Hisobda endi ${S.kredit} kredit bor.${S.tugaydi ? ` ${M.sana(S.tugaydi)}gacha ishlatasiz.` : ''}`, tug('Davom etish', 'yop', 'o')); }
  if (o.status === 'canceled') { HS.o = null; ayt('Buyurtma yopilgan'); return hisP(); }
  if (o.status === 'checking') ko('kut', 'To‘lov tekshirilyapti', 'Odatda 15 daqiqa. Tasdiqlansa, kredit o‘zi qo‘shiladi. Oynani yopsangiz ham bo‘ladi.', tug('Yopish', 'yop', 'och'));
  else if (o.provider === 'invoice') ko('kut', 'Hisob-faktura so‘raldi', `${nom}. Buyurtma ${o.code}. Hisob-fakturani menejerimiz Telegram orqali yuboradi. Pul tushgach, kredit qo‘shiladi.`, `<div>${bek}${tug('Yopish', 'yop', 'och')}</div>`);
  else if (o.provider !== 'card') ko('kut', 'To‘lovni kutyapmiz', `${nom}. ${HU[o.provider][0]} sahifasida to‘lang, kredit shu yerda o‘zi ko‘rinadi.`, `${HS.url ? `<a class="b o" href="${esc(HS.url)}" target="_blank" rel="noopener">To‘lov sahifasini ochish</a>` : ''}<div>${bek}</div>`);
  else if (!o.card) ko('', 'Karta hozir ishlamayapti', 'Buyurtmani bekor qilib, boshqa to‘lov usulini tanlang.', bek);
  else hisQ(`${bosh(o.status === 'rejected' ? 'To‘lov topilmadi' : 'Shu kartaga o‘tkazing', o.status === 'rejected' ? 'Karta raqami va summani tekshiring. O‘tkazgan bo‘lsangiz, «O‘tkazdim»ni qayta bosing.' : nom)}<div class="hc">${qat('Karta raqami', o.card.number.replace(/(\d{4})(?=\d)/g, '$1 '), 'karta')}${qat('Kimning nomida', o.card.holder + (o.card.bank ? ', ' + o.card.bank : ''))}${qat('Aynan shu summa', pul(o.amount), 'summa')}${qat('Izohga yozing', o.code, 'kod')}</div><footer class="of">${tug('O‘tkazdim', 'hBor', 'o')}<div>${bek}</div></footer>`);
  HS.t = setTimeout(hisK, 5000, HS);
}
// Holat o'zgarganini kutish: oyna ochiq turgandagina so'raladi
async function hisK(h) { const tur = () => h === HS && h.o && !$('#ov').hidden && $('#oyna').classList.contains('his') && !$('.htr'); if (!tur()) return; const o = document.hidden ? null : await sorov('GET', '/api/ma/orders/' + E(h.o.id)).catch(e => e.chiq ? undefined : null); if (o === undefined || !tur()) return; if (o && o.status !== h.o.status) { if (o.status === 'paid') await yangila(true); if (!tur()) return; h.o = o; return hisT(); } h.t = setTimeout(hisK, 5000, h); }
const hisA = async (yol, tana) => { const h = HS; try { const r = await sorov('POST', yol, tana || {}); return h === HS ? r : null; } catch (e) { if (!e.chiq) ayt(e.message, false, true); return null; } };

// ── Tarix ──
const HT = { olindi: 'Kredit olindi', chaq: 'Suhbatga chaqirildi', qaytdi: 'Kredit qaytdi', muddat: 'Muddati tugadi', sovga: 'Sovg‘a kredit', pulqaytdi: 'To‘lov qaytarildi', qosh: 'Kredit qo‘shildi', ayir: 'Kredit ayirildi' };
Object.assign(O_, {
  kredit: (s, e) => { if (S.bepul) return pop(e, '<div class="pm"><b>VIP tarif</b><p>TalentHub nomzodlarini xohlagancha chaqirasiz, kredit yechilmaydi.</p></div>'); if (hrmi()) { yopP(); return hisobO(s); } pop(e, `<div class="pm"><b>${s ? 'Kredit tugagan' : `Hisobda ${S.kredit} kredit`}</b><p>TalentHub nomzodi suhbatga chaqirilganda 1 kredit ketadi. Kelmasa yoki olmasangiz, qaytadi.</p><p>O‘zingizga yozganlar uchun kredit kerak emas.</p>${S.kredit < 3 ? tug('Rahbarga aytish', 'hAyt', 'o') : ''}</div>`); },
  hAyt: async () => { yopP(); const r = await togri(() => sorov('POST', '/api/hr/credits/ask')); if (r) ayt(r.oldin ? 'Rahbarga bugun aytilgan' : 'HR rahbariga Telegramda yozildi'); },
  hNus: k => { const o = HS.o; nusxaOl({ karta: o.card.number, summa: String(o.amount), kod: o.code }[k], 'Nusxa olindi'); },
  hBor: async (_, e) => { e.disabled = true; const r = await hisA(`/api/ma/orders/${E(HS.o.id)}/claim`); if (r) { HS.o = { ...HS.o, ...r, card: HS.o.card }; hisT(); } else e.disabled = false; },
  hBek: async (_, e) => { e.disabled = true; const r = await hisA(`/api/ma/orders/${E(HS.o.id)}/cancel`); if (r) { clearTimeout(HS.t); HS.o = null; hisP(); } else e.disabled = false; },
  hSinov: async () => { const r = await togri(() => sorov('POST', '/api/ma/trial', {})); if (r) { yopO(); ayt('1 kredit qo‘shildi, 7 kun ishlatasiz'); } },
  hTarix: async () => { const h = HS, r = await sorov('GET', '/api/hr/credits').catch(e => { if (!e.chiq) ayt(e.message, false, true); return null; }); if (!r || h !== HS) return; oyna(`${bosh('Kredit tarixi')}<div class="htr">${r.map(x => `<div><time>${M.sana(x.t)}</time><span><b>${HT[x.k]}</b>${x.n || x.lav ? `<small>${esc([S.nomzod[x.n]?.ism, x.lav].filter(Boolean).join(', '))}</small>` : ''}</span><strong class="${x.d > 0 ? 'q' : ''}">${x.d > 0 ? '+' : '−'}${Math.abs(x.d)}</strong><i>${x.bal}</i></div>`).join('') || '<p class="bq">Hali harakat yo‘q</p>'}</div><footer class="of">${tug('Orqaga', 'hOrqa', 'och')}</footer>`, 'his'); },
  hOrqa: () => hisP(),
});
