// Nomzod tanlash: chapda ro'yxat, o'ngda tanlangan odamning rezyumesi, pastida javob tugmalari.
// Hech kim o'zi ochilmaydi (Anas): birinchisini ham, javobdan keyingisini ham rekruter ochadi (bosib yoki pastga tugmasi bilan).
const KOR_ = 'hrKor'; st.srl = 0; st.srt = 'mos'; try { st.rj = localStorage.getItem(KOR_) === 'k' ? 'k' : 'r'; } catch { st.rj = 'r'; } st.tan = ''; st.jav = null;
const BOLAK = 20;
IC.roy = I('<path d="M4 6h5v5H4zM4 14h5v5H4zM13 7h7M13 10h4M13 15h7M13 18h4"/>'); IC.kar = I('<rect x="4" y="4.500" width="7" height="15" rx="1.500"/><rect x="13.500" y="4.500" width="7" height="15" rx="1.500"/>');
const korT = () => `<div class="sg kt2" role="group" aria-label="Ko‘rinishi">${[['r', 'roy', 'Ro‘yxat'], ['k', 'kar', 'Kartalar']].map(([k, i, t]) => `<button type="button" data-o="rj:${k}" class="${st.rj === k ? 'on' : ''}" aria-pressed="${st.rj === k}" aria-label="${t}" title="${t}">${IC[i]}</button>`).join('')}</div>`;

// ── Vakansiya qatori va odamlarning yo'li. Bo'limlar va ularning qoidasi telefondagi ilova bilan bir xil (M.bosqich) ──
const shartQ = z => [M.maoshZ(z), `${M.SMZ[z.sm]}${z.gr ? `, ${esc(z.gr)}` : ''}`, z.taj ? `${z.taj} yil tajriba` : 'Tajriba shart emas', z.f === 'x' && z.joy && esc(z.joy)].filter(Boolean);
const QTR = Object.keys(M.QAYTA), qatT = a => (QTR.indexOf(M.nega(S, a)) + 1) * 1e14 - (a.iv?.at || a.t.qayta || 0);
function bosqQ(z, k) {
  const Q = M.zA(S, z).filter(a => M.bosqich(S, a) === k); if (k === 'yoz') return Q.filter(a => !a.chq && !M.bandQ(S, a));
  return Q.sort(k === 'suh' ? (a, b) => shosh(a) - shosh(b) : k === 'qayta' ? (a, b) => qatT(a) - qatT(b) : k === 'ol' ? (a, b) => (a.b === 'chiqdi') - (b.b === 'chiqdi') || b.t.olindi - a.t.olindi : k === 'rad' ? (a, b) => b.yop.t - a.yop.t : (a, b) => (a.b === 'qayta') - (b.b === 'qayta') || b.t.ariza - a.t.ariza);
}
// Har bo'lim ostida bitta gap: u yerda nima qilish kerak. Sariq — rekruterning javobi kutilyapti
function bosqI(k, Q) {
  if (!Q.length) return ['']; if (k === 'yoz') { const r = Q.filter(a => shartK(a) === 0).length; return [r ? `${r} tasi shartga rozi` : 'Javobingizni kutyapti']; }
  if (k === 'suh') { const q = Q.filter(a => a.iv.h === 'keldi').length, s = Q.filter(keldiK).length, y = Q.filter(a => a.iv.h === 'belgilandi' && !keldiK(a))[0]; return q ? [`${q} kishi qaror kutyapti`, 1] : s ? [`${s} kishi keldimi?`, 1] : [y ? `Yaqini ${qachon(y.iv.at)}` : 'Vaqt tanlayapti']; }
  if (k === 'ol') { const c = Q.filter(a => a.b === 'olindi' && farq(a.chiqish) <= 0).length, i = Q.filter(a => a.b === 'chiqdi').length; return c ? [`${c} kishi chiqdimi?`, 1] : [i ? `${i} tasi ishlayapti` : 'Chiqishini kutyapti']; }
  return [{ jar: 'Suhbatga chaqiring', qayta: 'Yana chaqirsa bo‘ladi' }[k] || ''];
}
const bosqN = z => `<nav class="bsqr" aria-label="Bo‘limlar">${M.BOSQ.map(([k, t]) => { const Q = bosqQ(z, k), [i, s] = bosqI(k, Q); return `<button type="button" data-b="${k}" data-o="bosq:${k}" class="${st.bosq === k ? 'on' : ''} ${Q.length ? '' : 'n0'}" aria-pressed="${st.bosq === k}"><b>${Q.length}</b><span>${t}${i ? `<small class="${s ? 'sor' : ''}">${i}</small>` : ''}</span></button>`; }).join('')}</nav>`;
function vakQ(z) {
  const n = M.sanoq(S, z), [hk, ht] = M.zHolat(S, z);
  return `<div class="vq1"><p class="vm">${shartQ(z).map(x => `<span>${x}</span>`).join('')}</p><p class="vor"><b>${n.qoldi ? `${n.qoldi} ta bo‘sh o‘rin` : 'Hamma o‘rin to‘ldi'}</b>${n.qoldi && hk !== 'ochiq' ? `<small class="${hk}">${ht}</small>` : ''}</p>${z.holat === 'yopiq' ? '' : tug('E’lon havolasi', `hav:${z.id}`, 'sh') + tug('O‘zgartirish', `zMenyu:${z.id}`, 'sh')}${korT()}</div>${bosqN(z)}`;
}

// ── Chap: ro'yxat. Guruh nomi tartibning sababini aytadi ──
const GN = { qaror: 'Suhbatga keldi, qaror kutyapti', keldi: 'Suhbat vaqti o‘tdi, kelganini belgilang', kelm: 'Kelaman degan', suhb: 'Hali javob bermagan', vaqt: 'Vaqt tanlayapti', chiq: 'Ishga chiqishi kerak edi', roz: 'Shartga rozi', yoz: 'Shartga javob bermagan', yoq: 'Shartga rozi emas', band: 'Boshqa ishga chaqirilgan', chq: 'Hozir chaqirib bo‘lmaydi', bekr: 'Suhbati bekor qilingan', tanl: 'Tanlab qo‘yilgan', kut: 'Ishga chiqishini kutyapti', ish: 'Ishlayapti', mos: '', ...Object.fromEntries(QTR.map(k => ['q_' + k, M.QAYTA[k]])) };
const guruh = a => { if (a.id[0] === 'n') return 'mos'; const k = M.nega(S, a); return a.b === 'yangi' ? a.chq ? 'chq' : M.bandQ(S, a) ? 'band' : ['roz', 'yoz', 'yoq'][shartK(a)] : k ? 'q_' + k : a.b === 'suhbat' ? a.iv.h === 'keldi' ? 'qaror' : keldiK(a) ? 'keldi' : a.iv.h !== 'belgilandi' ? 'vaqt' : a.iv.ha || a.iv.yol ? 'kelm' : 'suhb' : a.b === 'olindi' ? farq(a.chiqish) <= 0 ? 'chiq' : 'kut' : a.b === 'chiqdi' ? 'ish' : a.b === 'tanlov' ? 'tanl' : a.b === 'qayta' ? 'bekr' : 'rd'; };
const tajQ = (n, z) => { const t = M.tajZ(n, z); return t.oy ? [`${M.oyT(t.oy)} ishlagan`, 1] : t.bor ? ['Shu ishda', 1] : t.yaq ? ['Yaqin ishda', 0] : [n.ish.length ? 'Boshqa ishda' : 'Tajribasiz', 0]; };
// O'ngdagi so'z bo'limga qarab: yangilarda tajribasi, suhbatda vaqti, qolganlarida sanasi
const satrV = a => a.b === 'suhbat' ? a.iv.at ? bos(qachon(a.iv.at)) : '' : a.b === 'qayta' ? a.iv?.at ? M.sana(a.iv.at) : '' : a.b === 'rad' ? M.sana(a.yop.t) : a.chiqish ? bos(kunT(a.chiqish)) : '';
function satr(a, z) {
  const n = odm(a), y = a.b === 'yangi' || a.b === 'tanlov', [t, k] = y ? tajQ(n, z) : [satrV(a), 0], o = st.bel.has(a.id), ism = n.ism || joyQ(n) || 'Yoshi aytilmagan', ost = a.b === 'rad' ? M.RADA[a.yop.sabab] || 'Boshqa sabab' : a.b === 'yangi' ? (n.ism ? joyQ(n) : tilQ(n)) || 'Yoshi va joyi yozilmagan' : [n.ism && joyQ(n), !y && kich(tajQ(n, z)[0])].filter(Boolean).join(', ') || 'Yoshi va joyi yozilmagan';
  return `<li class="qn ${a.id === st.tan ? 'on' : ''} ${a.ap && a.kor && a.b === 'yangi' ? 'kd' : ''} ${o ? 'bg' : ''}" data-k="${a.id}">${a.b === 'yangi' ? kartaB(a, o) : ''}<button type="button" data-o="tan:${a.id}" ${a.id === st.tan ? 'aria-current="true"' : ''}>${yuz(a)}<span><b>${esc(ism)}</b><small>${esc(ost)}</small></span><em class="${k ? 'k' : ''}">${esc(t)}</em></button></li>`;
}
// Tez vaqt: eng yaqin bo'sh soat va undan keyingi yarim kun. Ketma-ket chaqirilganda vaqtlar o'zi navbat bilan suriladi
function tezV(z, a) { const Q = []; for (let k = 0; k < 21 && Q.length < 2; k++) { const kun = M.kunB(S.hozir) + k * M.KUN; if (!M.hk(kun)) continue; for (const s of [10, 11, 12, 14, 15, 16, 17]) { const t = kun + s * M.SOAT; if (t < S.hozir + 2 * M.SOAT || M.band(S, z.f, t, a) || M.band(S, joyI(z, a), t, a)) continue; const y = `${kun}${s >= 14}`; if (!Q.length || Q.y !== y) { Q.push(t); Q.y = y; } if (Q.length === 2) break; } } return Q; }
// Javob berib bo'lmaydiganlar (arizasi eskirgan, boshqa ishga chaqirilgan) ro'yxatga aralashmaydi: oxirida bitta qator, bosilsa ochiladi
function tarkib(z) {
  const T_ = { flt: false, xom: [], kutM: false };
  if (st.bosq !== 'yoz') T_.q = bosqQ(z, st.bosq); else { Object.assign(T_, manbaQ(z)); if (st.esk && !T_.E.length) st.esk = 0; if (st.esk || !T_.xom.length) T_.q = T_.E; }
  st.tartib = T_.q.map(a => a.id); st.kor = BOLAK * (1 + st.kop); return T_;
}
const BOSQY = { jar: 'Tanlab qo‘yilgan odam yo‘q', suh: 'Suhbatga chaqirilgan odam yo‘q', qayta: 'Qayta chaqiriladigan odam yo‘q', ol: 'Hali hech kim ishga olinmagan', rad: 'Rad etilgan odam yo‘q' };
function chap(z, T_) {
  const q = T_.q, kor = q.slice(0, st.kor), son_ = {}, gur = !(st.bosq === 'yoz' && st.srt !== 'mos'); for (const a of q) { const g = guruh(a); son_[g] = (son_[g] || 0) + 1; } let old = null;
  const Y_ = kor.map(a => { const g = guruh(a), s = gur && g !== old && GN[g] ? `<li class="gh ${['qaror', 'keldi', 'chiq'].includes(g) ? 'sh' : ''}"><h3>${GN[g]}</h3><span>${son_[g]}</span></li>` : ''; old = g; return s + satr(a, z); }).join(''), yana = q.length > st.kor ? tug(`Yana ${Math.min(BOLAK, q.length - st.kor)} kishi`, 'yana', 'och') : '';
  if (st.bosq !== 'yoz') return q.length ? `<ul class="qr2">${Y_}</ul><div class="cho2">${yana}</div>` : `<p class="cy">${BOSQY[st.bosq]}</p>`;
  const E_ = T_.E, old_ = E_.filter(a => a.chq === 'old').length, eskT = old_ === E_.length ? `${old_} kishining arizasi eskirgan` : `${E_.length} kishini chaqirib bo‘lmaydi`;
  if (st.esk) return `<div class="cht"><div class="cho"><h2>${eskT}</h2>${tug('Ortga', 'eskQ:0', 'jim')}</div></div><ul class="qr2">${Y_}</ul><div class="cho2">${yana}</div>`;
  const hm = T_.flt && T_.man === 'yoz' ? belK(st.tartib) : [], eskR = E_.length && T_.xom.length && !T_.flt && !yana ? `<li class="esk"><button type="button" data-o="eskQ:1"><span class="yu">${E_.slice(0, 3).map(a => yuz(a)).join('')}</span><span><b>${eskT}</b><small>${old_ === E_.length ? 'Endi chaqirib bo‘lmaydi' : old_ ? `${old_} tasining arizasi eskirgan` : 'Boshqa ishga chaqirilgan'}</small></span>${IC.ong}</button></li>` : '';
  return `<div class="cht"><div class="sg" role="group" aria-label="Qayerdan">${[['yoz', 'Yozganlar'], ['th', 'TalentHub'], ['baza', 'O‘z bazangiz']].map(([k, t]) => `<button type="button" data-o="man:${k}" class="${T_.man === k ? 'on' : ''}" aria-pressed="${T_.man === k}">${t}<b>${T_.kut && k !== 'yoz' ? '' : k === 'yoz' ? T_.G.yoz.length - T_.G.E.length : T_.G[k].length}</b></button>`).join('')}</div>${T_.xom.length > 1 ? srlT(z, T_) : ''}${hm.length > 1 && !st.srl ? `<div class="hm"><b>${hm.length} kishi to‘g‘ri keldi</b>${tug('Hammasini chaqirish', 'hamCh', 'och')}${tug('Hammasini rad etish', 'hamR', 'jim')}</div>` : ''}</div>
${q.length ? `<ul class="qr2">${Y_}${eskR}</ul>` : `<p class="cy">${T_.kutM ? 'Mos nomzodlar qidirilyapti…' : T_.flt ? 'Bunday odam yo‘q. Shartlardan birini olib tashlang.' : `${BOSHN[T_.man]}. ${BOSHI[T_.man]}`}</p>`}<div class="cho2">${yana}${korQ().length > 1 ? tug(belHT(), 'belH', 'jim') : ''}</div>`;
}

// ── O'ng: tanlangan odam, javobdan keyingi holat yoki vakansiya haqida qisqa ma'lumot ──
const mosE = (n, z) => ({ Maosh: n.maosh && z.maosh && n.maosh > z.maosh[1] ? `Vakansiyada ${M.maoshZ(z)}` : '', 'Ish vaqti': n.sm && n.sm !== 'iki' && z.sm !== 'iki' && n.sm !== z.sm ? `Vakansiyada ${M.SMZ[z.sm].toLowerCase()}` : '', Tillar: z.rus && n.rus != null && n.rus < 2 ? 'Rus tili kerak' : '' });
function varaq(a) {
  const n = odm(a), z = zk(a), yop = M.yopiqN(S, a), och = z.holat === 'ochiq', yangi = a.b === 'yangi', E_ = mosE(n, z), i = st.tartib.indexOf(a.id), t = M.tajZ(n, z), mx = Math.max(1, ...n.ish.map(x => x.oy || 0)), shu = x => M.tajZ({ ish: [x] }, z).bor;
  const dl = [['Yashaydi', n.tuman], ['Talaba', TAL[n.talaba]], ['Tillar', n.til.length ? bos(n.til.join(', ').toLowerCase()) : ''], ['Maosh', n.maosh ? maosh(n) : 'Kelishiladi'], ['Ish vaqti', M.SMENA[n.sm]], ['Ishga chiqishi', (CHIQ[a.bot?.chiq || n.chiq] || 'Kelishiladi').replace(' chiqadi', '')]];
  const hol = !yangi ? a.b === 'rad' ? M.RADA[a.yop.sabab] || 'Rad etilgan' : qadam(a, z)[0] : a.bot.shart === 1 ? 'Shartga rozi' : a.bot.shart === 0 ? 'Shartga rozi emas' : '';
  const ish = n.ish.slice().sort((x, y) => shu(y) - shu(x) || (y.oy || 0) - (x.oy || 0));
  return `<div class="vqi"><header>${yuz(a, 1)}<div><h2>${esc(n.ism || joyQ(n) || 'Nomzod')}</h2><p class="ysh">${!n.yosh ? 'Yoshi yozilmagan' : n.ism ? `<b>${n.yosh}</b> yosh` : ''}${hol ? `<span class="${yangi && a.bot.shart === 1 ? 'roz' : ''}">${esc(hol)}</span>` : ''}</p><p class="rh">${yop ? `${IC.qulf}Ismi chaqirganda ochiladi` : !n.tel ? `${IC.qulf}Telefoni ishga olinganda ochiladi` : `<a href="tel:+998${n.tel}">${telK(n.tel)}</a>`}</p></div><nav>${i >= 0 ? `<button type="button" class="ib" data-o="qad:-1" aria-label="Oldingi nomzod" ${i ? '' : 'disabled'}>${IC.chap}</button><button type="button" class="ib" data-o="qad:1" aria-label="Keyingi nomzod" ${i < st.tartib.length - 1 ? '' : 'disabled'}>${IC.ong}</button>` : ''}<button type="button" class="ib" data-o="tanY" aria-label="Yopish">${IC.x}</button></nav></header>
<dl>${dl.map(([k, v]) => `<div><dt>${k}</dt><dd ${v ? '' : 'class="ay"'}>${esc(v || 'Aytmagan')}${E_[k] ? `<small>${esc(E_[k])}</small>` : ''}</dd></div>`).join('')}</dl>
<h3>Tajribasi${z.taj && t.oy < z.taj * 12 ? `<small>${z.taj} yil kerak</small>` : ''}</h3>${ish.length ? `<ul class="tj">${ish.map(x => `<li class="${shu(x) ? 'k' : ''}"><i style="width:${x.oy ? Math.max(3, x.oy / mx * 100).toFixed(1) : 0}%"></i><b>${esc(M.ishN(x))}</b><span>${esc(x.joy)}</span><em>${x.oy ? M.oyT(x.oy) : esc(x.t || 'Muddati yozilmagan')}</em></li>`).join('')}</ul>` : '<p class="tjy">Hali ishlamagan</p>'}${boshR(a)}${a.chat.length ? `<h3>Yozishma</h3><div class="rx">${a.chat.slice(-4).map(c => `<p class="${c.kim}">${esc(c.m)}</p>`).join('')}</div>` : ''}</div>${och ? javobQ(a, z) : ''}`;
}
// ── Keyingi qadam: har bo'limda bitta asosiy tugma, telefondagi ilovadagidek. [savoli, tugmalar, kichik yozuvlar] ──
const n_tg = a => odm(a).tg && !['rad', 'chiqdi', 'olindi'].includes(a.b);
const kochZ = a => a.b === 'yangi' && a.ap ? L(S.zakaz).filter(x => x.holat === 'ochiq' && oz(x) && x.id !== a.z && !S.ariza[`${x.id}~${a.n}`]) : [];
function yurQ(a, z) {
  const id = a.id, yn = a.b === 'yangi', sv = n_tg(a) ? [['Savol berish', `savol:${id}`]] : []; if (z.holat !== 'ochiq') return ['', [], []];
  if (a.b === 'rad') return ['', a.qayt ? [['Yangilarga qaytarish', `radQ:${id}`, 'och']] : [], []]; if (a.b === 'chiqdi') return ['', [], []];
  if (a.b === 'olindi') return farq(a.chiqish) > 0 ? [`${bos(kunT(a.chiqish))} ishga chiqadi`, [], []] : ['Ishga chiqdimi?', [['Chiqdi', `chiqdi:1:${id}`, 'o'], ['Chiqmadi', `chiqdi:0:${id}`, 'och']], []];
  if (a.b === 'suhbat') {
    if (a.iv.h === 'keldi') return ['', [['Ishga olish', `ol:${id}`, 'o'], ['To‘g‘ri kelmadi', `rad:${id}`, 'och']], sv]; if (keldiK(a)) return ['Suhbatga keldimi?', [['Keldi', `natija:1:${id}`, 'o'], ['Kelmadi', `natija:0:${id}`, 'och']], sv];
    return ['', [...(M.sorasa(S, a) ? [['Yana so‘rash', `sora1:${id}`, 'o']] : []), ['Vaqtni o‘zgartirish', `taqv:${id}`, 'och']], [...sv, ['Suhbatni bekor qilish', `ivBek:${id}`]]];
  }
  const rad = [yn ? radN(id) : 'To‘g‘ri kelmadi', `rad:${id}`, 'och']; if (a.chq) return [`${M.CHQ[a.chq]}, chaqirib bo‘lmaydi`, [rad], []];
  const T = tezV(z, a), nom = a.b === 'qayta' ? 'Qayta chaqirish' : 'Suhbatga chaqirish'; return ['', [T.length ? [nom, `chaqir1:${id}:${T[0]}`, 'o', bos(qachon(T[0]))] : ['Vaqt tanlash', `taqv:${id}`, 'o'], rad], [...(T.length ? [['Boshqa vaqt', `taqv:${id}`]] : []), ...sv, ...(kochZ(a).length ? [['Boshqa ishga o‘tkazish', `koch:${id}`]] : [])]];
}
function javobQ(a, z) {
  const id = a.id, [sav, B, H] = yurQ(a, z), chq = B[0]?.[1].startsWith('chaqir1') || B[0]?.[1].startsWith('taqv') && !B[0][3], V = chq ? joyV(z) : [], v = V.find(x => x[0] === joyI(z, a)), kr = chq && M.tolov(S, a); if (!sav && !B.length && !H.length) return '';
  return `<div class="jvf">${sav ? `<h4>${esc(sav)}</h4>` : ''}${B.length ? `<div class="jvb">${B.map(([t, o, s, k]) => `<button type="button" class="b ${s}" data-o="${o}">${k ? `<b>${t}</b><small>${k}</small>` : t}</button>`).join('')}</div>` : ''}${chq ? `<p>${v ? `Manzil: ${esc(v[1])}${V.length > 1 ? `<button type="button" data-o="joyP:${id}">O‘zgartirish</button>` : ''}` : '<span class="yq">Suhbat manzili yozilmagan. Avval filial qo‘shing.</span>'}${kr ? '<span>1 kredit yechiladi, kelmasa yoki olinmasa qaytadi</span>' : ''}</p>` : ''}${H.length ? `<nav>${H.map(([t, o]) => `<button type="button" data-o="${o}">${t}</button>`).join('')}</nav>` : ''}</div>`;
}
function bosh0(z, T_) {
  const q = T_.q, J = st.jav, a = J && (S.ariza[J.id] || L(S.ariza).find(x => x.n === J.n && x.z === z.id)), kyn = J && st.tartib[Math.min(J.i, st.tartib.length - 1)], ism = a && odm(a).ism ? esc(ismQ(a)) : 'Nomzod';
  if (J) return `<div class="vq0"><i class="okk">${IC.ok}</i><h2>${a?.b === 'suhbat' && a.iv.h === 'belgilandi' ? `${ism} suhbatga chaqirildi` : a?.b === 'suhbat' ? `${ism} suhbatga keldi` : a?.b === 'olindi' ? `${ism} ishga olindi` : a?.b === 'rad' ? `${ism}ga javob yuboriladi` : 'Bajarildi'}</h2>${a?.b === 'suhbat' && a.iv.at > S.hozir ? `<p>${bos(qachon(a.iv.at))}</p>` : ''}${kyn ? `${tug('Keyingi nomzod', `tan:${kyn}`, 'o')}${st.bosq === 'yoz' && T_.man === 'yoz' ? `<p class="kb2">Yana ${kutZ(z)} kishi javob kutyapti</p>` : ''}` : '<p>Ro‘yxatda boshqa odam qolmadi</p>'}</div>`;
  const yozB = st.bosq === 'yoz', roz = yozB ? q.filter(a => guruh(a) === 'roz').length : 0, n = q.length;
  if (!q.length) return `<div class="vq0">${yozB && T_.man === 'yoz' && !T_.flt ? `<h2>E’lon havolasini tarqating</h2><p>Kanalingiz yoki e’loningizga qo‘ying. Yozganlar chapda chiqadi, ularni chaqirish bepul.</p>${tug(`${IC.hav}Havoladan nusxa olish`, `hav:${z.id}`, 'o')}` : `<h2>${yozB ? T_.flt ? 'Bunday odam yo‘q' : BOSHN[T_.man] : BOSQY[st.bosq]}</h2>`}</div>`;
  return `<div class="vq0"><h2>${!yozB ? `${q.length} kishi` : T_.man === 'yoz' ? T_.flt ? `${n} kishi to‘g‘ri keldi` : `${n} kishi javobingizni kutyapti` : `${n} kishi shu ishga mos`}</h2><p>${roz ? `${roz} tasi shartga rozi, ular ro‘yxat boshida. ` : ''}Rezyumesini ko‘rish uchun nomzodni tanlang.</p>${yozB && T_.man === 'yoz' ? tug(`${IC.hav}E’lon havolasi`, `hav:${z.id}`, 'jim') : ''}<p class="kb2"><kbd>↓</kbd> tugmasi keyingi nomzodni ochadi</p></div>`;
}
// Tanlangan odam ro'yxatdan chiqqan bo'lsa (javob berildi) — o'rnida keyingisiga o'tish tugmasi turadi. Bekor qilinsa, o'zi qaytadi
function tanT(z) {
  if (st.jav && st.jav.z !== z.id) st.jav = null; const a = st.tan && arz(st.tan); if (st.tan && (!a || a.z !== z.id)) st.tan = '';
  if (st.jav && st.tartib.includes(st.jav.id)) { st.tan = st.jav.id; st.tanI = st.tartib.indexOf(st.tan); st.jav = null; }
  if (!st.tan) return; const i = st.tartib.indexOf(st.tan); if (i >= 0) st.tanI = i; else if (st.tanI >= 0) { st.jav = { id: st.tan, n: a.n, z: z.id, i: st.tanI }; st.tan = ''; st.tanI = -1; }
}
function ikki(z) { const T_ = tarkib(z); tanT(z); const e = $('.vq'), y = e && e.dataset.k === st.tan ? $('.vqi')?.scrollTop : 0; st.T_ = T_; setTimeout(() => { if ($('.vqi') && y) $('.vqi').scrollTop = y; boyi(); }); return `<div class="ik"><section class="ch2" aria-label="Nomzodlar">${chap(z, T_)}</section><section class="vq" data-k="${st.tan}" aria-label="Rezyume">${st.srl ? srlQ(z) : st.tan ? varaq(arz(st.tan)) : bosh0(z, T_)}</section></div>${belP()}`; }
// Varaq doim oynaning pastigacha: javob tugmalari ko'rinib turadi, sahifa surilsa varaq kattalashadi
function boyi() { const e = $('.vq'); if (!e) return; const t = Math.max(0, $('.ik').getBoundingClientRect().top); e.style.height = Math.max(360, innerHeight - t) + 'px'; }
let boyK = 0; addEventListener('scroll', () => { if (boyK || !$('.ik')) return; boyK = requestAnimationFrame(() => { boyK = 0; boyi(); if ($('.cho2 [data-o=yana]')?.getBoundingClientRect().top < innerHeight + 200) O_.yana1(); }); }, { passive: true }); addEventListener('resize', boyi);
const ikkiMi = () => !!$('.ik') && (st.yol[0] === 'filial' || st.yol[0] === 'sorovlar' && !!st.yol[1]);
// Ko'rilgani nomzodga ham, telefondagi ilovaga ham ma'lum bo'ladi
function korildi(a) { if (!a.ap || a.kor) return; a.kor = true; const o = T.xom && Object.values(T.xom.ariza).find(x => x.ap === a.ap); if (o) o.kor = true; sorov('POST', `/api/ma/applications/${E(a.ap)}/seen`).catch(() => { }); }
function tanla(id, sur) {
  const a = arz(id); if (!a) return; st.tan = id; st.jav = null; st.srl = 0; st.tanI = st.tartib.indexOf(id); if (st.tanI >= st.kor) { st.kop = Math.floor(st.tanI / BOLAK); const y = scrollY; chiz(); scrollTo(0, y); }
  korildi(a); for (const e of $$('.qn')) { const o = e.dataset.k === id; e.classList.toggle('on', o); if (o) { e.classList.toggle('kd', !!a.ap); e.children[e.children.length - 1].setAttribute('aria-current', 'true'); } else e.querySelector('[aria-current]')?.removeAttribute('aria-current'); }
  const v = $('.vq'); v.dataset.k = id; v.innerHTML = varaq(a); boyi(); if (sur) $('.qn.on')?.scrollIntoView({ block: 'nearest' });
}
Object.assign(O_, {
  rj: k => { st.rj = k; try { localStorage.setItem(KOR_, k); } catch { } st.kop = 0; st.tan = ''; st.jav = null; chiz(); }, tan: id => tanla(id, true), tanY: () => { st.tan = ''; st.jav = null; chiz(); },
  qad: d => { const Q = st.tartib, i = Q.indexOf(st.tan), j = i < 0 ? st.jav ? Math.min(st.jav.i, Q.length - 1) : 0 : i + +d; if (Q[j]) tanla(Q[j], true); },
  yana1: () => { st.kop++; const y = scrollY; chiz(); scrollTo(0, y); },
  chaqir1: (q, e) => { const id = q.split(':')[0]; if (M.tolov(S, arz(id)) && S.kredit < 1) return O_.kredit('yoq', e); O_.chaqirT(q); },
  // Saralangan odamlarning hammasiga birdan javob: belgilash bilan bir xil oyna va tasdiq
  hamCh: () => { st.bel = new Set(belK(st.tartib)); belCh(); O_.belCh(); }, hamR: (_, e) => { st.bel = new Set(belK(st.tartib)); belCh(); O_.belR('', e); },
  koch: (id, e) => pop(e, `<div class="pv"><b>Qaysi ishga o‘tkazamiz?</b>${kochZ(arz(id)).map(x => `<button type="button" data-o="kochT:${id}:${x.id}">${esc(lavN(x))}<small>${esc(joyN(x))}</small></button>`).join('')}<p>Nomzodga bot yangi ish haqida yozadi</p></div>`),
  kochT: q => { const [id, z2] = q.split(':'), a = arz(id), z = a.z, J = { id, n: a.n, z, z2, i: st.tartib.indexOf(id) }; if (st.ochiq) yopO(); if (st.tan === id) { st.tan = ''; st.jav = J; } if (!qil('kochir', { a: id, z: z2 }, `${ismQ(a)} endi «${lavN(S.zakaz[z2])}» ro‘yxatida`, Y.kochir(z, a.n, z2)) && st.jav === J) { st.jav = null; st.tan = id; chiz(); } },
  taqv: (id, e) => { if (M.tolov(S, arz(id)) && S.kredit < 1) return O_.kredit('yoq', e); const p = $('#pop'); if (!p.hidden && p._e === e) return yopP(); pop(e, ' '); O_.taqvim(id); },
  joyP: (id, e) => { const p = $('#pop'); if (!p.hidden && p._e === e) return yopP(); pop(e, ' '); O_.joyM(id); }
});
addEventListener('keydown', e => { if (!S || !ikkiMi() || !$('#ov').hidden || !$('#pop').hidden || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || !['ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault(); O_.qad(e.key === 'ArrowDown' ? 1 : -1); });
