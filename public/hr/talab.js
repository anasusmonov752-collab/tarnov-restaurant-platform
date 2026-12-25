// So'rov qo'shish. Chapda shartlar, o'ngda shu ishga avval yozgan haqiqiy odamlar: har tanlov nechta odamga to'g'ri kelishi darhol ko'rinadi.
// HR rahbari o'zi qo'shsa, qidiruv shu zahoti boshlanadi (tasdiqlash uning o'zida). Rekruter yuborsa, HR rahbariga boradi.
const tbIsh = (z, l) => z.l === l && (z.s === l || !z.s || l === 'oshpaz' && ['shef', 'shashlikchi'].includes(z.s)), TB = { l: '', Q: [], h: [], hi: 15 };
function tbOdam(l) {
  if (TB.l === l && TB.s === S) return TB.Q; TB.l = l; TB.s = S; const N = new Map(); for (const a of L(S.ariza)) { if (!tbIsh(zk(a), l) || N.has(a.n)) continue; const n = S.nomzod[a.n]; if (n) N.set(a.n, a); }
  TB.Q = [...N.values()].map(a => ({ a, n: S.nomzod[a.n], t: M.tajZ(S.nomzod[a.n], { l, s: l, taj: 0 }).oy })).sort((x, y) => y.a.t.ariza - x.a.t.ariza); const m = TB.Q.filter(x => x.n.maosh).map(x => x.n.maosh).sort((a, b) => a - b); TB.m = m; TB.hi = Math.min(30, Math.max(12, Math.ceil((m[m.length * .97 | 0] || 10) + 2))); return TB.Q;
}
// Aytmagan odam hisobdan chiqarilmaydi: u bilan kelishsa bo'ladi
const tbMos = (x, y) => (!x.n.maosh || x.n.maosh <= y.b) && (!x.n.sm || x.n.sm === 'iki' || y.sm === 'iki' || x.n.sm === y.sm) && (!y.taj || x.t >= y.taj * 12), tbSon = (y, u) => { const q = { ...y, ...u }; return TB.Q.filter(x => tbMos(x, q)).length; };
// Maosh taklifi: odamlar so'raganining o'rtasidan yuqorirog'igacha
const tbM = l => { tbOdam(l); const m = TB.m; if (m.length < 8) return oyM(l); const q = u => Math.round(m[Math.min(m.length - 1, m.length * u | 0)] * 2) / 2, a = q(.25), b = q(.7); return [a < b ? a : Math.max(1, b - 1), b]; };
O_.yangiS = f => { if (filsiz()) { ayt('Avval filial qo‘shing: nomzod qayerga borishini bilsin'); return O_.fQosh(); } const F = L(S.filial).filter(x => x.id !== 'x'), l = 'ofitsiant', [a, b] = tbM(l); st.ys = { f: F.some(x => x.id === f) ? f : F.length === 1 ? F[0].id : '', l, soni: 1, kun: 14, taj: 0, sm: 'iki', a, b, rek: M.boshRek(S) }; ysCh(); };
O_.ys = q => { const i = q.indexOf(':'), k = q.slice(0, i), v = q.slice(i + 1), y = st.ys; y[k] = ['soni', 'kun', 'taj', 'a', 'b'].includes(k) ? +v : v; if (k === 'l') [y.a, y.b] = tbM(v); ysCh(); };
O_.ysF = (_, e) => pop(e, `<div class="pv tb-p"><b>Qaysi filialga?</b>${L(S.filial).filter(x => x.id !== 'x').sort((a, b) => a.nom.localeCompare(b.nom)).map(f => `<button type="button" data-o="ys:f:${f.id}">${esc(f.nom)}</button>`).join('')}</div>`);
O_.ysOk = async (_, e) => {
  const y = st.ys, h = hrmi(); if (!y.f) return; e.disabled = true; let tas = 1;
  const r = await togri(async () => { const j = await sorov('POST', '/api/hr/requests', { placeId: y.f, kind: y.l, soni: y.soni, from: y.a * 1e6, to: y.b * 1e6, minExp: y.taj, shift: { kun: 'kunduzgi', kech: 'kechki', iki: 'ikkalasi' }[y.sm], due: M.kunB(S.hozir) + y.kun * M.KUN + 18 * M.SOAT }); if (h) try { await Y.tasdiq(j.id, y.rek)(); } catch (x) { if (x.chiq) throw x; tas = 0; } return j; });
  if (!r) { e.disabled = false; return; } yopO(); ayt(!h ? 'So‘rov HR rahbariga yuborildi' : tas ? `${M.LAV[y.l]} qidiruvi boshlandi` : 'So‘rov qo‘shildi, endi uni tasdiqlang'); bor('sorovlar');
};
ysCh = () => {
  const y = st.ys, F = L(S.filial).filter(x => x.id !== 'x').map(f => [f, boshN(f.id)]).sort((a, b) => b[1] - a[1]), Q = tbOdam(y.l), bor_ = Q.length > 0, R = L(S.rek), kop = hrmi() && R.length > 1, FQ = F.length > 7 ? F.slice(0, 6) : F, tF = S.filial[y.f];
  if (tF && !FQ.some(f => f[0] === tF)) FQ[FQ.length - 1] = [tF, 0];
  const ch = (k, v, t, n) => `<button type="button" data-o="ys:${k}:${v}" class="${y[k] == v ? 'on' : ''}" aria-pressed="${y[k] == v}">${esc(t)}${n == null ? '' : `<small>${n}</small>`}</button>`, qat = (n, h, c = '') => `<div class="tb-r ${c}"><h3>${n}</h3><div>${h}</div></div>`, son = u => bor_ ? tbSon(y, u) : null;
  const X = L(S.zakaz).filter(z => z.holat === 'ochiq' && tbIsh(z, y.l) && z.f === y.f && M.sanoq(S, z).qoldi)[0], bugun = M.kunB(S.hozir), eski = $('.tb') && $('#oyna').className === 'tbo' ? document.activeElement?.dataset?.o : '';
  oyna(`<div class="tb"><section><header class="tb-h"><h2>${tF ? `${esc(da(tF.nom))} ` : ''}${y.soni} ta ${kich(M.LAV[y.l])} kerak</h2></header>
    <div class="tb-l" role="group" aria-label="Lavozim">${YLAV.map(k => `<button type="button" data-o="ys:l:${k}" class="${y.l === k ? 'on' : ''}" aria-pressed="${y.l === k}">${rSvg(k)}${M.LAV[k]}</button>`).join('')}</div>
    ${F.length > 1 ? qat('Filial', FQ.map(([f, n]) => ch('f', f.id, f.nom, n ? `${n} kerak` : null)).join('') + (F.length > 7 ? '<button type="button" data-o="ysF">Boshqasi</button>' : '')) : ''}
    <div class="tb-2">${qat('Nechta odam', qadM('ys:soni', y.soni, 1, 1, 50, y.soni))}${qat('Qachongacha', [[7, '1 hafta'], [14, '2 hafta'], [30, '1 oy']].map(([k, t]) => ch('kun', k, t, M.sana(bugun + k * M.KUN))).join(''))}</div>
    ${qat('Maosh', tbMaosh(y), 'tb-m')}
    <div class="tb-2">${qat('Tajriba', [[0, 'Shart emas'], [1, '1 yil'], [2, '2 yil'], [3, '3 yil']].map(([k, t]) => ch('taj', k, t, son({ taj: k }))).join(''))}${qat('Ish vaqti', [['iki', 'Farqi yo‘q'], ['kun', 'Kunduzgi'], ['kech', 'Kechki']].map(([k, t]) => ch('sm', k, t, son({ sm: k }))).join(''))}</div>
    ${kop ? qat('Kim qidiradi', R.map(r => ch('rek', r.id, r.nom.split(' ')[0], `${M.yuk(S, r.id)} o‘rin`)).join('')) : ''}</section>
    <aside><button type="button" class="ib" data-o="yop" aria-label="Yopish">${IC.x}</button>${bor_ ? `<div class="tb-s" aria-live="polite"><b></b><p></p></div><div class="tb-y" aria-hidden="true">${tbYuz(Q).map(x => `<span data-n="${esc(x.a.n)}">${yuz(x.a)}</span>`).join('')}</div>` : '<div class="tb-s yangi"><p>Bu ishga sizga hali hech kim yozmagan. Qidiruv boshlangach, TalentHub bazasidan mos nomzodlar chiqadi.</p></div>'}
    ${X ? `<div class="tb-x"><p>Bu filialda ${kich(lavN(X))} allaqachon qidirilyapti, ${kutZ(X)} kishi javob kutyapti.</p>${tug('O‘shani ochish', `bor:sorovlar/${X.id}`, 'jim')}</div>` : ''}
    <footer>${tug(!y.f ? 'Filialni tanlang' : hrmi() ? 'Qidiruvni boshlash' : 'So‘rovni yuborish', 'ysOk', 'o', y.f ? '' : 'disabled')}</footer></aside></div>`, 'tbo'); tbYan(); if (eski) $(`#oyna [data-o="${eski}"]`)?.focus({ preventScroll: true });
};
// Yuzlar: avval surati borlar
const tbYuz = Q => Q.filter(x => x.n.rasm).concat(Q.filter(x => !x.n.rasm)).slice(0, 40), foizT = v => (v / TB.hi * 100).toFixed(2) + '%';
function tbMaosh(y) {
  const B = Array(TB.hi * 2 + 1).fill(0); for (const m of TB.m) B[Math.min(TB.hi * 2, Math.round(m * 2))]++; const eng = Math.max(1, ...B);
  return `<div class="tb-g" style="--hi:${TB.hi}"><div class="tb-b" aria-hidden="true">${B.map((n, i) => `<i data-v="${i / 2}" style="left:${foizT(i / 2)};--h:${n ? Math.max(6, Math.sqrt(n / eng) * 100).toFixed(1) : 0}%"></i>`).join('')}</div><div class="tb-t"><i></i></div>${[['a', 'Eng kami'], ['b', 'Eng ko‘pi']].map(([k, t]) => `<input type="range" data-tb="${k}" min="1" max="${TB.hi}" step=".5" value="${y[k]}" aria-label="${t}" aria-valuetext="${mlT(y[k])}">`).join('')}</div><p class="tb-i"></p>`;
}
// Maosh surilganda oyna qayta chizilmaydi, faqat sonlar yangilanadi
function tbYan() {
  const y = st.ys, g = $('.tb-g'); if (!g) return; for (const i of $$('.tb-b i')) i.className = +i.dataset.v >= y.a && +i.dataset.v <= y.b ? 'ich' : +i.dataset.v < y.a ? 'past' : ''; const t = $('.tb-t i'); t.style.left = foizT(y.a); t.style.right = (100 - y.b / TB.hi * 100).toFixed(2) + '%';
  const m = TB.m.length, r = TB.m.filter(v => v <= y.b).length; $('.tb-i').innerHTML = `<b>${y.a === y.b ? mlT(y.a) : `${String(y.a).replace('.', ',')}–${mlT(y.b)}`} so‘m</b>${m ? `<span>Maosh aytgan ${m} kishidan ${r} tasi shu pulga rozi</span>` : ''}`;
  const s = $('.tb-s b'); if (s) { const M_ = TB.Q.filter(x => tbMos(x, y)), O = new Set(M_.map(x => x.a.n)); s.textContent = M_.length; $('.tb-s p').textContent = `kishiga shartingiz to‘g‘ri keladi. Shu ishga avval yozgan ${TB.Q.length} kishidan hisoblandi`; for (const e of $$('.tb-y span')) e.classList.toggle('yoq', !O.has(e.dataset.n)); }
  for (const e of $$('.tb-r [data-o^="ys:taj:"] small,.tb-r [data-o^="ys:sm:"] small')) { const [, k, v] = e.parentNode.dataset.o.split(':'); e.textContent = tbSon(y, { [k]: k === 'taj' ? +v : v }); }
}
addEventListener('input', e => { const k = e.target.dataset?.tb, y = st.ys; if (!k) return; y[k] = +e.target.value; if (k === 'a' && y.a > y.b) y.b = y.a; if (k === 'b' && y.b < y.a) y.a = y.b; for (const i of $$('[data-tb]')) { i.value = y[i.dataset.tb]; i.setAttribute('aria-valuetext', mlT(i.value)); } tbYan(); });
