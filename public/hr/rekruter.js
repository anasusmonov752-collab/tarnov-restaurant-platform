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
  return `<div class="rk ${r.h}"><div class="rkb"><i>${IC.ai}</i><p><b>${h}</b><span>${esc(r.h === 'booked' ? (r.why[0] || '').toUpperCase() + r.why.slice(1) : ['hr', 'quit'].includes(r.h) ? r.why : i)}</span>${f ? `<span>AI’ga aytgani: ${esc(f)}</span>` : ''}</p>${r.turns.length && st.tab !== 'y' ? tug('Yozishma', 'tab:y') : ''}</div>${rkT(r.vaz, r.bal)}${Q.map(q => `<form class="rkq" data-id="${a.id}" data-i="${q.i}"><label for="rkI${q.i}">${esc(q.q)}</label><div><input id="rkI${q.i}" maxlength="300" autocomplete="off" placeholder="Javobingiz" value="${esc(st.rkJ?.[`${a.id}:${q.i}`] || '')}"><button class="b o">Yuborish</button></div><small>Nomzodga boradi. Shu savolni boshqalar bersa, AI o‘zi aytadi.</small></form>`).join('')}</div>`;
}
// Laylo topshiriq bo'yicha bilib olganlari rezyumesida ham turadi
function rkT(v, bal) { if (!v) return ''; const J = v.Q.filter(q => q.a), E = v.eski || []; return J.length || E.length ? `<div class="rkvz"><b>${v.h === 'gap' ? 'Laylo hozir so‘rayapti' : 'Laylo so‘rab bilgani'}</b>${v.J && v.J.b != null ? `<p class="rkbl"><strong>${v.J.b}</strong> / 100 ball. Rezyumesi ${v.J.r}, javoblari ${v.J.b - v.J.r}</p>` : bal ? `<p class="rkbl"><strong>${bal.b}</strong> / 100 ball</p>` : ''}${v.x ? `<p>${esc(v.x)}</p>` : ''}${[...J, ...E].map(q => q.ovz ? `<div>${ovT_(q)}${ovM_(q) || (q.a === 'Ovozli javob berdi' ? '' : esc(q.a))}</div>` : `<div><small>${esc(q.nom)}</small>${esc(q.a)}</div>`).join('')}</div>` : ''; }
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

const rkEski = z => L(S.ariza).filter(a => a.z === z.id && a.b === 'yangi' && !a.rek && !a.chq && a.t?.ariza);
const kimR0 = O_.kim;
Object.assign(O_, {
  kim: (x, e) => { kimR0(x, e); const j = $('#pop [data-o="jamoa"]'); if (j && S.rekruter) j.insertAdjacentHTML('afterend', '<button type="button" data-o="rek">AI rekruter</button>'); },
  rkSo: id => { st.rkT = id; qaytaB(); },
  rkBir: async id => { st.rkT = ''; const r = await togri(() => sorov('POST', '/api/hr/rek/start', { ids: [id] })); qaytaB(); if (r) ayt(rkN(r)); }
});
const rkN = r => [r.ok && `${r.ok} kishiga yozildi`, r.hr && `${r.hr} kishi talabga to‘g‘ri kelmadi, ularga yozilmadi`, r.qolgan && `${r.qolgan} kishi bilan suhbat boshlanmadi`].filter(Boolean).join('. ');
