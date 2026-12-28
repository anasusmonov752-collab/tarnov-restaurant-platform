// ── AI REKRUTER (server: services/rekruter) — nomzod varag'idagi xulosa, yozishmadagi suhbat va rahbar sozlamasi ──
IC.ai = I('<path d="M5 6.500h14a1.500 1.500 0 0 1 1.500 1.500v7.500a1.500 1.500 0 0 1-1.500 1.500h-6l-4 3.500V17H5a1.500 1.500 0 0 1-1.500-1.500V8A1.500 1.500 0 0 1 5 6.500z"/><path d="M8.500 11.800h.01M12 11.800h.01M15.500 11.800h.01" stroke-width="2.200"/>');
const RKH = { ask: ['Savol berdi', 'Javobini kutyapti'], time: ['Talablarga mos', 'Suhbat vaqtini tanlayapti'], ready: ['Talablarga mos', 'Suhbatga chaqirishingiz mumkin'], hr: ['Qaror sizda', ''], booked: ['Vaqtni o‘zi tanladi', ''], quit: ['Ishdan voz kechdi', ''] };
const RKR = { erkin: 'ruscha erkin', gapiradi: 'ruscha gaplasha oladi', ozgina: 'ruscha ozgina', yoq: 'rus tilini bilmaydi' }, RKC = { hozir: 'hozir chiqa oladi', hafta: 'bir haftada chiqa oladi', keyin: 'bir haftadan keyin chiqadi' };
const rkFakt = f => [f.yosh && `${f.yosh} yosh`, RKR[f.rus], f.tajriba_oy && `${M.oyT(f.tajriba_oy)} tajriba`, f.vaqt_mos === 'ha' ? 'ish vaqti mos' : f.vaqt_mos === 'yoq' ? 'ish vaqti mos emas' : '', RKC[f.chiqadi]].filter(Boolean).join(', ');
const rkShu = id => !!(S.rekruter || {}).h && (!S.rekruter.z || S.rekruter.z.includes(id));      // AI shu vakansiyada ishlaydimi
const rkOch = a => rkShu(a.z) && a.b === 'yangi' && !a.chq && zk(a)?.holat === 'ochiq';

// Xulosa: bitta sarlavha, bitta sabab. Javobi yo'q savol bo'lsa — o'sha yerda javob yoziladi
function rkX(a) {
  const r = a.rek; if (!r) return rkOch(a) ? `<div class="rk"><div class="rkb"><i>${IC.ai}</i><p><b>AI rekruter</b><span>Yetishmagan ma’lumotni o‘zi so‘raydi</span></p>${st.rkT === a.id ? tug('Ha, yozsin', `rkBir:${a.id}`, 'o') : tug('Suhbatni boshlash', `rkSo:${a.id}`)}</div></div>` : '';
  const [h, i] = RKH[r.h] || RKH.hr, f = rkFakt(r.f), Q = r.ask.filter(q => !q.a);
  return `<div class="rk ${r.h}"><div class="rkb"><i>${IC.ai}</i><p><b>${h}</b><span>${esc(r.h === 'booked' ? (r.why[0] || '').toUpperCase() + r.why.slice(1) : ['hr', 'quit'].includes(r.h) ? r.why : i)}</span>${f ? `<span>AI’ga aytgani: ${esc(f)}</span>` : ''}</p>${r.turns.length && st.tab !== 'y' ? tug('Yozishma', 'tab:y') : ''}</div>${Q.map(q => `<form class="rkq" data-id="${a.id}" data-i="${q.i}"><label for="rkI${q.i}">${esc(q.q)}</label><div><input id="rkI${q.i}" maxlength="300" autocomplete="off" placeholder="Javobingiz" value="${esc(st.rkJ?.[`${a.id}:${q.i}`] || '')}"><button class="b o">Yuborish</button></div><small>Nomzodga boradi. Shu savolni boshqalar bersa, AI o‘zi aytadi.</small></form>`).join('')}</div>`;
}
const betR0 = betT; betT = (a, z) => rkX(a) + betR0(a, z);
// Yozishma: AI suhbati shu yerda, vaqt tartibida
const yozR0 = yozI; yozI = a => a.rek?.turns.length ? yozR0({ ...a, chat: [...a.chat, ...a.rek.turns].sort((x, y) => x.t - y.t) }) : yozR0(a);
const tabR0 = tabQ; tabQ = a => a.rek?.turns.length ? tabR0({ ...a, chat: [...a.chat, ...a.rek.turns] }) : tabR0(a);
addEventListener('input', e => { const f = e.target.closest?.('.rkq'); if (f) (st.rkJ ||= {})[`${f.dataset.id}:${f.dataset.i}`] = e.target.value; });
addEventListener('submit', async e => {
  const f = e.target.closest?.('.rkq'); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
  const m = f.querySelector('input').value.trim(), b = f.querySelector('button'); if (m.length < 2 || b.disabled) return; b.disabled = true;
  const r = await togri(() => sorov('POST', `/api/hr/rek/${f.dataset.id}/answer`, { i: +f.dataset.i, text: m })); if (!r) { b.disabled = false; return; }
  delete st.rkJ?.[`${f.dataset.id}:${f.dataset.i}`]; qaytaB(); ayt(r.yetdi ? 'Javobingiz nomzodga yuborildi' : 'Saqlandi, lekin nomzodga yetmadi');
}, true);

// Sozlama: uch holatdan biri. Tanlash darrov ishlamaydi — «Saqlash» bosiladi
const RKS = [['', 'O‘chiq', 'Bot faqat tayyor savollarni beradi'], ['ask', 'Suhbatlashadi, siz chaqirasiz', 'Savollarga javob beradi, yetishmaganini so‘raydi, moslarini sizga ko‘rsatadi'], ['auto', 'Suhbat vaqtini ham o‘zi belgilaydi', 'Faqat o‘z e’loningizdan kelgan, talablaringizga mos odamlarga']];
const rkEski = z => L(S.ariza).filter(a => a.z === z.id && a.b === 'yangi' && !a.rek && !a.chq && a.t?.ariza);
function rkOyna() {
  const h = st.rkH ?? S.rekruter.h, V = rkV(), O = L(S.zakaz).filter(z => z.holat === 'ochiq'), ozg = h !== S.rekruter.h || rkOzg(), Z = L(S.zakaz).filter(z => z.holat === 'ochiq' && oz(z) && rkShu(z.id)).map(z => [z, rkEski(z)]).filter(x => x[1].length);
  oyna(`${bosh('AI rekruter', 'Nomzodlar bilan Telegramda o‘zi yozishadi. Hech kimni rad etmaydi.')}<div class="rkm" role="radiogroup" aria-label="AI rekruter ishi">${RKS.map(([k, n, i]) => `<button type="button" role="radio" aria-checked="${h === k}" data-o="rkH:${k}" ${hrmi() ? '' : 'disabled'}><p><b>${n}</b><span>${i}</span></p><i>${IC.ok}</i></button>`).join('')}</div>${h ? `<h3 class="rkh" id="rkh">Qaysi vakansiyalarda</h3><div class="rkm rkv" role="group" aria-labelledby="rkh"><button type="button" role="checkbox" aria-checked="${!V}" data-o="rkV:" ${hrmi() ? '' : 'disabled'}><p><b>Hammasida</b><span>Yangi ochilganlarida ham</span></p><i>${IC.ok}</i></button>${O.map(z => `<button type="button" role="checkbox" aria-checked="${!!V && V.includes(z.id)}" data-o="rkV:${z.id}" ${hrmi() ? '' : 'disabled'}><p><b>${esc(z.nom || z.l)}</b><span>${esc(z.f === 'x' ? 'Filiali tanlanmagan' : jamoN(z.f))}</span></p><i>${IC.ok}</i></button>`).join('')}</div>` : ''}${S.rekruter.bor ? '' : '<p class="rkn">Sun’iy intellekt hali ulanmagan. Tanlovingiz saqlanadi, u ulangach ish boshlaydi.</p>'}
${S.rekruter.h && S.rekruter.bor && !ozg && Z.length ? `<div class="as"><h3>Kutib turgan arizalar</h3>${Z.map(([z, Q]) => `<div><span><b>${esc(z.nom || z.l)}</b><small>${Q.length} kishi bilan hali gaplashilmagan</small></span>${st.rkZ === z.id ? tug(`Ha, ${Math.min(20, Q.length)} kishiga yozsin`, `rkKop:${z.id}`, 'o') : tug('Boshlash', `rkZ:${z.id}`)}</div>`).join('')}</div>` : ''}${hrmi() && ozg ? `<footer class="of ik">${tug('Saqlash', 'rkSaq', 'o')}</footer>` : ''}`, 's');
}
// st.rkZT: undefined — tegilmagan, null — hammasida, ro'yxat — tanlanganlari
const rkV = () => st.rkZT === undefined ? S.rekruter.z : st.rkZT, rkOzg = () => JSON.stringify([...(rkV() || ['*'])].sort()) !== JSON.stringify([...(S.rekruter.z || ['*'])].sort());
const kimR0 = O_.kim;
Object.assign(O_, {
  kim: (x, e) => { kimR0(x, e); const j = $('#pop [data-o="jamoa"]'); if (j && S.rekruter) j.insertAdjacentHTML('afterend', '<button type="button" data-o="rek">AI rekruter</button>'); },
  rkV: id => { const V = rkV() || []; st.rkZT = !id ? null : V.includes(id) ? V.filter(x => x !== id) : [...V, id]; st.rkZ = ''; rkOyna(); $(`[data-o="rkV:${id}"]`)?.focus(); },
  rek: () => { yopP(); st.rkH = null; st.rkZT = undefined; st.rkZ = ''; rkOyna(); },
  rkH: k => { st.rkH = k; st.rkZ = ''; rkOyna(); $(`[data-o="rkH:${k}"]`)?.focus(); },
  rkSaq: async () => { const m = st.rkH ?? S.rekruter.h, z = rkV(); if (m && z && !z.length) return ayt('Kamida bitta vakansiya tanlang'); if (await togri(() => sorov('POST', '/api/hr/rek/mode', { mode: m, z }), m ? 'AI rekruter yoqildi' : 'AI rekruter o‘chirildi')) { st.rkH = null; st.rkZT = undefined; rkOyna(); } },
  rkZ: id => { st.rkZ = id; rkOyna(); },
  rkKop: async id => { const Q = rkEski(S.zakaz[id]).slice(0, 20).map(a => a.id); st.rkZ = ''; const r = await togri(() => sorov('POST', '/api/hr/rek/start', { ids: Q })); if (!r) return; rkOyna(); ayt(rkN(r)); },
  rkSo: id => { st.rkT = id; qaytaB(); },
  rkBir: async id => { st.rkT = ''; const r = await togri(() => sorov('POST', '/api/hr/rek/start', { ids: [id] })); qaytaB(); if (r) ayt(rkN(r)); }
});
const rkN = r => [r.ok && `${r.ok} kishiga yozildi`, r.hr && `${r.hr} kishi talabga to‘g‘ri kelmadi, ularga yozilmadi`, r.qolgan && `${r.qolgan} kishi bilan suhbat boshlanmadi`].filter(Boolean).join('. ');
