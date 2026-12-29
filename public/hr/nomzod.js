// Nomzod varag'i: aloqa, yozishma, ovozli tanishuv, saqlash va PDF. Rezyumeda yozilmagan narsa shu yerning o'zida so'raladi.
// Telefon: o'z e'lonidan kelganda ochiq, TalentHub nomzodida yozishma TalentHub orqali boradi va aloqa yashiriladi (services/ask).
IC.yur = I('<path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z"/>'); IC.pdf = I('<path d="M12 4v10.500M7.500 10.500 12 15l4.500-4.500M5 19.500h14"/>', 2); IC.tel = I('<path d="M6.500 4.500h3l1.500 4-2 1.500a11 11 0 0 0 5 5l1.500-2 4 1.500v3a2 2 0 0 1-2.200 2A16 16 0 0 1 4.500 6.700a2 2 0 0 1 2-2.200z"/>');
IC.tg = I('<path d="m20 5-3 14-5-3.700L9.500 18l-.7-5L20 5 4 11.500l4.800 1.500"/>'); IC.xab = I('<path d="M5 5.500h14a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500h-7L7.500 20v-3.500H5A1.500 1.500 0 0 1 3.500 15V7A1.500 1.500 0 0 1 5 5.500z"/>'); IC.oyn = I('<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>'); IC.tox = I('<path d="M8.500 6v12M15.500 6v12"/>', 3); IC.mik = I('<rect x="9" y="3.500" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v2.500"/>'); IC.yub = I('<path d="M12 19V6M6.500 11.500 12 6l5.500 5.500"/>', 2.2);
st.tab = 'r'; st.qor = {}; st.sora = {};

// ── Yozilmagan ma'lumot: har lavozimga xos qisqa savollar ──
const LSAV = {
  ofitsiant: ['Oldin qanday joyda ofitsiant bo‘lgansiz: restoran, kafe yoki to‘yxona?', 'Patnis ko‘tarib ishlaganmisiz?'], oshpaz: ['Qaysi taomlarni o‘zingiz mustaqil pishirasiz?', 'Qaysi sexda ishlagansiz: issiq, sovuq yoki xamir?'],
  salatchi: ['Qaysi salatlarni o‘zingiz tayyorlaysiz?', 'Tez kesish va tozalashda ishlaganmisiz?'], kassir: ['Qaysi kassa dasturida ishlagansiz?', 'Kun oxirida kassani o‘zingiz topshirganmisiz?'],
  barmen: ['Kofe mashinasida ishlaganmisiz?', 'Qaysi ichimliklarni o‘zingiz tayyorlaysiz?'], xostess: ['Oldin mehmon kutib olganmisiz, qayerda?', 'Telefonda stol band qilish bilan ishlaganmisiz?'],
  yuvuvchi: ['Idish yuvish mashinasida ishlaganmisiz?', 'Tik turib ishlashga sog‘lig‘ingiz to‘g‘ri keladimi?'], menejer: ['Nechta xodimga rahbarlik qilgansiz?', 'Ish jadvali va hisobotni o‘zingiz tuzganmisiz?'],
  administrator: ['Nechta xodim bilan ishlagansiz?', 'Shikoyat qilgan mijoz bilan o‘zingiz gaplashganmisiz?'], operator: ['Kuniga nechta qo‘ng‘iroqqa javob bergansiz?', 'Qaysi dasturda ishlagansiz?'], sotuvchi: ['Nima sotgansiz?', 'Kassada ham ishlaganmisiz?'], boshqa: ['Bu ishda nima qila olasiz?', 'Oxirgi ishingizda aynan nima qilgansiz?']
};
const yetmas = (a, z) => { const n = odm(a), Q = [], ber = a.chat.filter(c => c.kim === 'biz').map(c => c.m).join('\n'); if (!n.til.length) Q.push('Qaysi tillarda gaplasha olasiz?'); if (!n.talaba) Q.push('Hozir o‘qiysizmi? O‘qisangiz, kunduzgimi yoki sirtqi?'); Q.push(...(LSAV[z.l] || LSAV.boshqa)); return Q.filter(q => !ber.includes(q)); };

// ── Holat: bazadagi va saqlangan odamning yozishmasi alohida keladi ──
const ozN = a => !!odm(a).tel && a.manba !== 'th', yozsa = a => odm(a).tg && a.b !== 'rad';
const chatKel = v => { const c = POOL[v.z]?.chat?.[v.n], s = S.saq?.[v.n]; if (s) { v.chat = s.chat; v.savol = s.savol; } else if (c) { v.chat = c.m; v.savol = c.savol; } return v; };

// ── Aloqa qatori ──
const aloqaQ = a => { const n = odm(a), y = yozsa(a) ? `<button type="button" data-o="yozT:${a.id}">${IC.xab}${ozN(a) ? 'Xabar' : 'Savol yozish'}</button>` : ''; return n.tel ? `<div class="alq"><button type="button" data-o="qong:${a.id}">${IC.tel}${telK(n.tel).slice(5)}</button><a href="https://t.me/+998${n.tgt || n.tel}" target="_blank" rel="noopener">${IC.tg}Telegram</a>${y}</div>` : `<div class="alq">${y}<span>${IC.qulf}Telefoni ishga olinganda ochiladi</span></div>`; };
// ── Ovozli tanishuv: chiziqlar ovozning o'zidan chiziladi ──
const OV = { au: null, k: '', w: {}, xato: {} }, ovT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const ovQ = (k, dur, nom) => `<div class="ov ${OV.k === k && OV.au && !OV.au.paused ? 'yur' : ''}" data-ov="${esc(k)}" data-d="${dur}"><button type="button" data-o="ov:${esc(k)}" aria-label="${nom || 'Ovozli xabarni eshitish'}">${OV.k === k && OV.au && !OV.au.paused ? IC.tox : IC.oyn}</button><div><b>${OV.xato[k] ? 'Ovoz ochilmadi, yana bosing' : nom || ''}</b><canvas data-o="ovS:${esc(k)}" width="560" height="56" aria-hidden="true"></canvas></div><time>${ovT(dur)}</time></div>`;
// Ovozli xabar arizaga yozilgan: odam boshqa ishga chaqirilsa ham eshitiladi
const ovA = a => a.ov ? a : L(S.ariza).find(x => x.n === a.n && x.ov);
// Laylo topshirig'iga ovozli javoblar (services/topshiriq): bir savolga bir nechta bo'lishi mumkin
const HUJ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l4 4v14H7zM10 12h5M10 16h5"/></svg>';
// Ovozli javobning yozuvi: dastur yozib olgan, xatosi bo'lishi mumkin
const ovM_ = q => { const m = (q.ovz || []).map(o => o.m).filter(Boolean).join(' '); return m ? `<p class="ovm">«${esc(m)}»</p>` : ''; };
const ovT_ = q => (q.ovz || []).map((o, i, Q) => ovQ(o.k, o.d, esc(q.nom) + (Q.length > 1 ? `, ${i + 1}-ovoz` : ''))).join('');
// TalentHub nomzodining ovozi chaqirilgandan keyin eshitiladi: gapida telefonini aytgan bo'lishi mumkin
const ovOch = a => a.ochiq || a.manba !== 'th', ovBor = a => !!(ovA(a) || odm(a).ovoz || a.chat?.some(c => c.dur)), ovQul = d => `<div class="ovl"><i>${IC.qulf}</i><p><b>Ovozli xabari bor</b><span>Suhbatga chaqirsangiz, ochiladi</span></p><time>${ovT(d)}</time></div>`;
function ovozi(a) {
  const n = odm(a), x = ovA(a), oz_ = 'O‘zi haqida ovozli xabari', J = a.chat.flatMap((c, i) => c.dur && a.chat[i - 1]?.so ? [[`ask/${c.ov}`, c.dur, a.chat[i - 1].m, c.qulf]] : []);
  if (x) J.push([`applications/${x.ap}`, x.ov, x.ovq || oz_]); else if (n.ovoz && !J.length) J.push([`candidates/${a.n}`, n.ovoz, n.ovq || oz_]);
  return !J.length ? ovSor(a) : ovOch(a) ? J.filter(q => !q[3]).map(q => ovQ(q[0], q[1], esc(q[2]))).join('') : ovQul(J[0][1]);
}
// ── «Ovozini so'rash»: HR qiziqqan odamdan bitta savolga ovozli javob. Bosilganda darrov ketmaydi: avval savol tanlanadi ──
function ovSor(a) {
  const i = a.chat.findLastIndex(c => c.so), s = a.chat[i], k = st.ovS === a.n; if (s && (a.chat[i + 1]?.kim === 'u' || s.t > S.hozir - 14 * M.KUN)) return a.chat[i + 1]?.kim === 'u' ? '' : `<div class="ovl kut"><i>${IC.mik}</i><p><b>Ovozi so‘raldi, javobi kutilyapti</b><span>${esc(s.m)}</span></p></div>`;
  if (!yozsa(a) || a.savol >= 2 || ['olindi', 'chiqdi'].includes(a.b) || a.iv?.h === 'keldi') return '';
  const Q = S.ovSav?.[zk(a).l] || S.ovSav?.boshqa; if (!Q) return '';
  return `<div class="ovs ${k ? 'och' : ''}"><button type="button" class="ovb" data-o="ovSo:${a.id}" aria-expanded="${k}"><i>${IC.mik}</i><p><b>Ovozini so‘rash</b><span>Bitta savolga 10–15 soniya gapirib beradi</span></p>${IC.ong}</button>${k ? `<div class="ovv" role="radiogroup" aria-label="Savol">${Q.map((q, j) => `<button type="button" role="radio" data-o="ovSq:${j}" aria-checked="${(st.ovSq || 0) === j}"><i>${IC.ok}</i>${esc(q)}</button>`).join('')}</div><footer><span>Telegramiga boradi</span>${tug('Savolni yuborish', `ovSy:${a.id}`, 'o')}</footer>` : ''}</div>`;
}
function ovChiz() { for (const e of $$('.ov')) { const k = e.dataset.ov, c = e.querySelector('canvas'), x = c.getContext('2d'), W = OV.w[k] || Array(56).fill(.12), ich = OV.k === k && OV.au?.duration ? OV.au.currentTime / OV.au.duration : 0, q = c.width / W.length, s = getComputedStyle(e); x.clearRect(0, 0, c.width, c.height); W.forEach((v, i) => { const h = Math.max(5, v * c.height); x.fillStyle = (i + .5) / W.length <= ich ? s.getPropertyValue('--ovt') : s.getPropertyValue('--ovx'); x.beginPath(); x.roundRect(i * q + q * .22, (c.height - h) / 2, q * .56, h, q * .28); x.fill(); }); e.querySelector('time').textContent = OV.k === k && OV.au?.currentTime ? ovT(OV.au.currentTime) : ovT(+e.dataset.d); } }
const ovHol = () => { for (const e of $$('.ov')) { const y = OV.k === e.dataset.ov && OV.au && !OV.au.paused; e.classList.toggle('yur', !!y); e.querySelector('button').innerHTML = y ? IC.tox : IC.oyn; } for (const e of $$('.b-o')) e.innerHTML = OV.k === e.dataset.o.slice(3) && OV.au && !OV.au.paused ? IC.tox : IC.oyn; ovChiz(); };
const ovQad = () => { ovChiz(); if (OV.au && !OV.au.paused) requestAnimationFrame(ovQad); }, ovToxta = () => { if (OV.au) { OV.au.pause(); URL.revokeObjectURL(OV.au.src); } OV.au = null; OV.k = ''; };
// Fayl bir marta olinadi; chiziqlar shu ovozning balandligidan hisoblanadi
OV.b = {};
const ovOl = k => OV.b[k] ||= (async () => {
  const r = await fetch(`/api/ma/${k}/voice.m4a?t=${E(RT)}`, { credentials: 'same-origin' }); if (!r.ok) throw Error('ovoz'); const b = await r.arrayBuffer();
  const d = (await new OfflineAudioContext(1, 1, 22050).decodeAudioData(b.slice(0))).getChannelData(0), n = 56, q = Math.floor(d.length / n) || 1, W = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * q; j < (i + 1) * q; j += 8) m += d[j] * d[j]; return Math.sqrt(m / (q / 8)); }), mx = Math.max(...W, .001);
  OV.w[k] = W.map(v => .12 + .88 * v / mx); return new Blob([b], { type: 'audio/mp4' });
})().catch(e => { delete OV.b[k]; throw e; });
// Varaqda to'xtalsa, ovoz oldindan tayyorlanadi: bosilganda kutmasdan boshlanadi
let ovKT = 0; const ovKel = () => { clearTimeout(ovKT); ovKT = setTimeout(() => { const k = $('.ov')?.dataset.ov; if (k && !OV.w[k]) ovOl(k).then(ovChiz, () => { }); }, 600); };
async function ovOyna(k) {
  if (OV.k === k && OV.au) { if (OV.au.paused) await OV.au.play().catch(() => { }); else OV.au.pause(); ovHol(); return ovQad(); }
  ovToxta(); OV.k = k; delete OV.xato[k]; const el = () => $$('.ov').filter(e => e.dataset.ov === k); el().forEach(e => e.classList.add('kut'));
  try { const b = await ovOl(k); if (OV.k !== k) return; const au = OV.au = new Audio(URL.createObjectURL(b)); au.onended = () => { au.currentTime = 0; ovHol(); }; au.onpause = ovHol; await au.play(); }
  catch { if (OV.k === k) { OV.xato[k] = 1; ovToxta(); el().forEach(e => { e.querySelector('b').textContent = 'Ovoz ochilmadi, yana bosing'; }); } }
  finally { el().forEach(e => e.classList.remove('kut')); }
  ovHol(); ovQad();
}

// ── Rezyume ichi: ovozi, tajribasi va lavozimga xos ma'lumotlari ──
const gacha = e => e === 'now' ? 'hozir ham ishlaydi' : /^\d{4}$/.test(e || '') ? `${e}-yilgacha` : '';
function rezI(a, z) {
  const n = odm(a), t = M.tajZ(n, z), mx = Math.max(1, ...n.ish.map(x => x.oy || 0)), shu = x => M.tajZ({ ish: [x] }, z).bor, ish = n.ish.slice().sort((x, y) => shu(y) - shu(x) || (y.oy || 0) - (x.oy || 0)), kam = z.taj && t.oy < z.taj * 12;
  const Q = [['Ko‘nikmalari', n.kon?.length && bos(n.kon.join(', '))], ['Ma’lumoti', n.oqi], ['O‘zi haqida', n.haq], ['Tibbiy daftarcha', { yes: 'Bor', no: 'Yo‘q', expired: 'Muddati o‘tgan' }[n.san]], ...(n.qosh || []).map(x => [x.q, x.a])].filter(q => q[1]);
  const J = []; a.chat.forEach((c, i) => { if (c.kim === 'u' && c.m && a.chat[i - 1]?.kim === 'biz') J.push([a.chat[i - 1].m, c.m]); });
  const Y = yozsa(a) && a.savol < 2 ? yetmas(a, z) : [], tan = (st.sora[a.n] || []).filter(q => Y.includes(q));
  return `${n.tuz ? `<p class="tuz">Anketasini ${kunT(n.tuz.t)} o‘zi tuzatdi: ${esc(n.tuz.k.join(', '))}</p>` : ''}${ovozi(a)}<h3>Tajribasi${kam ? `<small>${z.taj} yil kerak</small>` : ''}</h3>${ish.length ? `<ul class="tj">${ish.map(x => `<li class="${shu(x) ? 'k' : ''}"><i style="width:${x.oy ? Math.max(3, x.oy / mx * 100).toFixed(1) : 0}%"></i><div><b>${esc(M.ishN(x))}</b><span>${esc([x.joy, gacha(x.end)].filter(Boolean).join(', '))}</span>${x.vaz ? `<p>${esc(x.vaz)}</p>` : ''}</div><em>${x.oy ? M.oyT(x.oy) : esc(x.t || 'Muddati yozilmagan')}</em></li>`).join('')}</ul>` : `<p class="tjy">${a.rek?.f.tajriba_oy ? `Rezyumesida yozmagan. AI’ga aytgani: ${M.oyT(a.rek.f.tajriba_oy)}` : 'Hali ishlamagan'}</p>`}
${Q.length ? `<dl class="qm">${Q.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}${J.length ? `<h3>So‘raganingizga javoblari</h3><dl class="qm">${J.slice(-4).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
${Y.length ? `<h3>Yana nimani bilmoqchisiz?</h3><div class="ys">${Y.map(q => `<button type="button" data-o="srT:${a.id}:${yetmas(a, z).indexOf(q)}" role="checkbox" aria-checked="${tan.includes(q)}"><i>${IC.ok}</i>${esc(q)}</button>`).join('')}${tan.length ? tug(tan.length > 1 ? `${tan.length} ta savolni yuborish` : 'Savolni yuborish', `srY:${a.id}`, 'o') : ''}</div>` : a.savol ? '<p class="kutj">Savolingizga javobi kutilyapti</p>' : ''}${boshR(a)}`;
}
// ── Yozishma ──
const vaqtC = t => t ? `${farq(t) ? `${kunT(t)}, ` : ''}${M.soatT(t)}` : '';
function yozI(a) {
  const th = !ozN(a); return `<div class="yz" role="log">${a.chat.length ? a.chat.map(c => `<div class="${c.kim}">${c.ov ? ovQ(`ask/${c.ov}`, c.dur, 'Ovozli javobi') : c.qulf ? ovQul(c.dur) : ''}${c.m ? `<p>${esc(c.m)}</p>` : ''}<time>${vaqtC(c.t)}</time></div>`).join('') : `<p class="yzb">${th ? 'Savolingizni bot nomzodga yetkazadi, javobi shu yerda chiqadi. Telefon, havola va Telegram nomi yozishmada yashiriladi.' : 'Xabaringiz nomzodning Telegramiga boradi, javobi shu yerda chiqadi.'}</p>`}${a.savol ? '<p class="kutj">Javobi kutilyapti</p>' : ''}</div>`;
}
// Tayyor savol: qisqa nomi bosilsa, to'liq matni yozish joyiga tushadi — yuborishdan oldin o'zgartirsa ham bo'ladi
const SAVQ = { last: 'Oxirgi ishi', left: 'Nega ketgani', long: 'Qancha ishlamoqchi', start: 'Qachondan boshlaydi', rus: 'Rus tili' };
function yozP(a) {
  const id = a.id, m = st.qor[a.n] || '', Q = ['last', 'left', 'long', 'start', 'rus'].filter(k => !a.chat.some(c => c.m === M.SAVOL[k])); if (!yozsa(a)) return `<div class="yzp"><p class="kutj">${a.b === 'rad' ? 'Rad etilgan nomzodga yozib bo‘lmaydi' : 'Nomzod Telegramda emas'}</p></div>`;
  if (a.savol >= 2) return '<div class="yzp"><p class="kutj">Ikki xabaringizga javob kutilyapti. Javobi kelgach, yana yozasiz.</p></div>';
  return `<div class="yzp">${S.rekruter?.bor && !m ? `<button type="button" class="yzai" data-o="buyA:${id}">AI yozib bersin</button>` : ''}${Q.length && !m ? `<div class="yzt">${Q.map(k => `<button type="button" data-o="yzQ:${id}:${k}" title="${M.SAVOL[k]}">${SAVQ[k]}</button>`).join('')}</div>` : ''}<div class="yzk"><textarea id="yzM" data-n="${esc(a.n)}" data-id="${esc(id)}" rows="1" maxlength="300" placeholder="Xabar yozing" aria-label="Xabar">${esc(m)}</textarea><button type="button" data-o="yzY:${id}" aria-label="Yuborish" ${m.trim().length < 3 ? 'disabled' : ''}>${IC.yub}</button></div></div>`;
}
let tabQ = a => { const u = a.chat.length; return `<div class="tb2" role="tablist">${[['r', 'Rezyume'], ['y', 'Yozishma', u]].map(([k, t, s]) => `<button type="button" role="tab" data-o="tab:${k}" class="${st.tab === k ? 'on' : ''}" aria-selected="${st.tab === k}">${t}${s ? `<b>${s}</b>` : ''}</button>`).join('')}</div>`; };
const amalQ = a => `<button type="button" class="ib sev ${S.saq?.[a.n] ? 'on' : ''}" data-o="sev:${a.id}" aria-pressed="${!!S.saq?.[a.n]}" aria-label="Saqlash" title="${S.saq?.[a.n] ? 'Saqlanganlardan olish' : 'Saqlab qo‘yish'}">${IC.yur}</button><button type="button" class="ib cvb" data-o="cv:${a.id}" aria-label="Rezyumeni PDF qilib olish" title="Rezyumeni PDF qilib olish">${IC.pdf}PDF</button>`;
betT = (a, z) => st.tab === 'y' ? yozI(a) : rezI(a, z);
const javobQ0 = javobQ; javobQ = (a, z) => st.tab === 'y' ? yozP(a) : javobQ0(a, z);

// ── Saqlanganlar ──
const saqN = () => Object.keys(S.saq || {}).length;
// Saqlangan odam qaysi ishda ochiladi: arizasi bo'lsa — o'sha, bo'lmasa — saqlangan ishi, u yopilgan bo'lsa — shu lavozimdagi boshqa ochiq ish
function saqA(n, zid) {
  const x = S.saq[n], A = (S.nAr[n] || []).filter(a => S.zakaz[a.z] && oz(zk(a)) && zk(a).holat !== 'yangi'), och = z => z && z.holat === 'ochiq' && oz(z); if (!zid && A.length) return A.sort((a, b) => (zk(b).holat === 'ochiq') - (zk(a).holat === 'ochiq') || (a.b === 'rad') - (b.b === 'rad') || b.t.ariza - a.t.ariza)[0];
  const e = S.zakaz[zid || st.saqZ?.[n] || x.z], l = e?.l || S.nomzod[n].ish[0]?.l, Q = L(S.zakaz).filter(och), z = och(e) ? e : Q.find(q => q.l === l) || (e && oz(e) && e.holat !== 'yangi' ? e : Q[0]); if (!z) return null;
  return S.ariza[`${z.id}~${n}`] || (virt[vid(z.id, n)] = { id: vid(z.id, n), n, z: z.id, manba: x.m === 'th' ? 'th' : 'baza', b: 'yangi', t: { ariza: 0 }, bot: { chiq: (S.nAr[n] || []).find(a => a.bot?.chiq)?.bot.chiq }, chat: x.chat, savol: x.savol, kr: 0, kor: true });
}
SAH.saqlangan = () => {
  const R = Object.entries(S.saq).sort((p, q) => q[1].t - p[1].t).map(([n]) => saqA(n)).filter(Boolean), son_ = {}; for (const a of R) son_[zk(a).l] = (son_[zk(a).l] || 0) + 1; const K = Object.keys(son_).sort((p, q) => son_[q] - son_[p]); if (!son_[st.saqL]) st.saqL = '';
  const Q = st.saqL ? R.filter(a => zk(a).l === st.saqL) : R; st.tartib = Q.map(a => a.id);
  $('#sahifa').innerHTML = `<section class="sq0"><header><h1>${R.length ? `${R.length} kishini saqlagansiz` : 'Saqlangan nomzod yo‘q'}</h1>${K.length > 1 ? `<nav aria-label="Lavozim">${[['', 'Hammasi', R.length], ...K.map(l => [l, M.LAV[l], son_[l]])].map(([l, t, s]) => `<button type="button" data-o="saqL:${l}" class="${st.saqL === l || !l && !st.saqL ? 'on' : ''}" aria-pressed="${(st.saqL || '') === l}">${t}<b>${s}</b></button>`).join('')}</nav>` : ''}</header>${R.length ? `<ul>${Q.map(a => { const n = odm(a), z = zk(a), h = a.b === 'yangi' ? a.ap ? 'Javobingizni kutyapti' : z.holat === 'ochiq' ? '' : 'Bu ish yopilgan' : a.b === 'rad' ? 'Rad etilgan' : qadam(a, z)[0]; return `<li data-k="${a.id}"><button type="button" class="sqr" data-o="och:${a.id}">${yuz(a, 1)}${h ? `<em>${esc(h)}</em>` : ''}<span><b>${esc(n.ism || joyQ(n) || 'Nomzod')}</b><small>${esc([n.ism && joyQ(n), kich(tajQ(n, z)[0])].filter(Boolean).join(', '))}</small></span></button><p>${esc(lavN(z))}<small>${esc(maosh(n))}</small></p><button type="button" class="ib sev on" data-o="sev:${a.id}" aria-label="${esc(n.ism || 'Nomzod')}, saqlanganlardan olish">${IC.yur}</button></li>`; }).join('')}</ul>` : `<p class="sqb">Nomzod yoqsa-yu, hozir chaqirmasangiz, varag‘idagi ${IC.yur} belgisini bosing. Kerak bo‘lganda shu yerdan topasiz.</p>${tug('So‘rovlarga o‘tish', 'bor:sorovlar', 'o')}`}</section>`;
};
async function saqla(a) {
  const n = a.n, bor_ = S.saq[n], y = bor_ ? null : { t: S.hozir, z: a.z, m: ozN(a) ? 'havola' : 'th', chat: a.chat, savol: a.savol || 0 }, qoy = x => { for (const s of [S, T.kut?.old]) if (s?.saq) x ? s.saq[n] = x : delete s.saq[n]; };
  qoy(y); T.v++; if (st.yol[0] === 'saqlangan' && !y && $('#ov').hidden) chiz(); else { for (const e of $$('.sev')) if (arz(e.dataset.o.slice(4))?.n === n) { e.classList.toggle('on', !!y); e.setAttribute('aria-pressed', !!y); } $('.qn.on .bz')?.replaceChildren(); tepa(); belgi(a); }
  try { await sorov('POST', '/api/hr/saved', { candidateId: n, vacancyId: a.z, on: !!y }); if (!y) ayt(`${ismQ(a)} saqlanganlardan olindi`); } catch (e) { qoy(bor_); if (!e.chiq) { chiz(); ayt(e.message, false, true); } }
}
const belgi = a => { const e = $(`.qn[data-k="${CSS.escape(a.id)}"] .bz`); if (e) e.innerHTML = belQ_(a); }, belQ_ = a => `${ovBor(a) ? IC.mik : ''}${S.saq?.[a.n] ? IC.yur : ''}`;
// Yurakcha yuqoridagi bo'limga uchadi: qayerdan topishini ko'rsatadi
function yurUch(e) { const m = $('#tepa a[href="#/saqlangan"]'); if (!m || sekin_) return; const k = e.getBoundingClientRect(), b = m.getBoundingClientRect(), c = document.createElement('i'); c.className = 'yuu'; c.innerHTML = IC.yur; c.style.cssText = `left:${k.left + k.width / 2 - 13}px;top:${k.top + k.height / 2 - 13}px`; document.body.append(c); const dx = b.left + b.width / 2 - k.left - k.width / 2, dy = b.top + b.height / 2 - k.top - k.height / 2; c.animate([{ transform: 'scale(1)' }, { transform: `translate(${dx * .35}px,${dy * .35 - 60}px) scale(1.7)`, offset: .4 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .3 }], { duration: 720, easing: 'cubic-bezier(.35,0,.2,1)' }).onfinish = () => { c.remove(); m.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], 260); }; }

// ── Amallar ──
const qaytaB = () => { const f = $('#yzM') === document.activeElement; if (st.ochiq && !$('#ov').hidden) return rezyume(st.ochiq); const a = st.tan && arz(st.tan), v = $('.vq'); if (!a || !v) return; varaqT(); v.innerHTML = varaq(a); boyi(); if (f) $('#yzM')?.focus(); }, pastga = () => { const e = $('.yz')?.closest('.vqi'); if (e) e.scrollTop = e.scrollHeight; };
async function xabarY(a, b, m) {
  const x = await togri(async () => { const r = await sorov('POST', '/api/ma/ask', { candidateId: a.n, vacancyId: a.z, ...b }); return r || {}; }); if (!x) return false;
  const y = arz(a.id); if (y && !y.chat.some(c => c.kim === 'biz' && c.m === m)) { y.chat = [...y.chat, { t: S.hozir, kim: 'biz', m, ...(b.key?.startsWith('ov.') ? { so: 1 } : {}) }]; y.savol = (y.savol || 0) + 1; } if (id0(a) && POOL[a.z]) (POOL[a.z].chat ||= {})[a.n] = { m: y.chat, savol: y.savol }; if (S.saq[a.n]) Object.assign(S.saq[a.n], { chat: y.chat, savol: y.savol }); return true;
}
const id0 = a => a.id[0] === 'n';
Object.assign(O_, {
  tab: k => { st.tab = k; st.jq = null; qaytaB(); ovHol(); if (k === 'y') { pastga(); $('#yzM')?.focus({ preventScroll: true }); } },
  yozT: id => { if (st.ochiq !== id && st.tan !== id) { st.tab = 'y'; rezyume(id); if (st.ochiq !== id && st.tan !== id) return; } O_.tab('y'); }, savol: id => O_.yozT(id),
  yzQ: q => { const i = q.lastIndexOf(':'), a = arz(q.slice(0, i)); st.qor[a.n] = M.SAVOL[q.slice(i + 1)]; qaytaB(); const e = $('#yzM'); e?.focus(); e?.setSelectionRange(e.value.length, e.value.length); boyT(); },
  yzY: async id => { const a = arz(id), m = (st.qor[a.n] || '').replace(/\s+/g, ' ').trim(); if (m.length < 3 || st.yzK) return; st.yzK = 1; const k = Object.keys(M.SAVOL).find(k => M.SAVOL[k] === m), e = $('.yzk button'); if (e) e.disabled = true; const ok = await xabarY(a, k ? { key: k } : { text: m }, m); st.yzK = 0; if (ok) delete st.qor[a.n]; qaytaB(); if (ok) pastga(); $('#yzM')?.focus({ preventScroll: true }); },
  srT: q => { const i = q.lastIndexOf(':'), a = arz(q.slice(0, i)), s = yetmas(a, zk(a))[+q.slice(i + 1)], Q = st.sora[a.n] ||= [], j = Q.indexOf(s); j < 0 ? Q.push(s) : Q.splice(j, 1); const e = $('.vqi:has(.ys)'), y = e?.scrollTop; qaytaB(); const v = $('.vqi:has(.ys)'); if (v) { v.scrollTop = y; if (Q.length === 1 && j < 0) $('.ys .b')?.scrollIntoView({ block: 'nearest' }); } $(`.ys [data-o="srT:${CSS.escape(q)}"]`)?.focus({ preventScroll: true }); },
  srY: async id => { const a = arz(id), Y_ = yetmas(a, zk(a)), Q = Y_.filter(q => (st.sora[a.n] || []).includes(q)).slice(0, 4), e = $('.ys .b'); if (!Q.length || st.yzK) return; st.yzK = 1; if (e) e.disabled = true; const m = Q.join(' '), ok = await xabarY(a, { text: m }, m); st.yzK = 0; if (ok) { delete st.sora[a.n]; ayt('Savol yuborildi. Javobi shu varaqda chiqadi.'); } qaytaB(); },
  qong: (id, e) => { const n = odm(arz(id)); pop(e, `<div class="pv qon"><div class="qr">${QR(`tel:+998${n.tel}`)}</div><p>Telefon kamerasini tuting, qo‘ng‘iroq o‘zi ochiladi</p><b>${telK(n.tel)}</b><button type="button" data-o="telN:${n.tel}">Raqamdan nusxa olish</button><a class="b" href="tel:+998${n.tel}">Kompyuterdan qo‘ng‘iroq</a></div>`); }, telN: t => nusxaOl(`+998${t}`, 'Raqam nusxalandi'),
  sev: (id, e) => { const a = arz(id), y = !S.saq[a.n]; if (y) yurUch(e); else if (st.yol[0] === 'saqlangan' && st.ochiq) yopO(); saqla(a); }, saqL: l => { st.saqL = l; chiz(); },
  ovSo: id => { const n = arz(id).n; st.ovS = st.ovS === n ? '' : n; st.ovSq = 0; qaytaB(); $('.ovb')?.focus({ preventScroll: true }); $('.ovs footer')?.scrollIntoView({ block: 'nearest' }); }, ovSq: j => { st.ovSq = +j; qaytaB(); $(`[data-o="ovSq:${j}"]`)?.focus({ preventScroll: true }); },
  ovSy: async id => { const a = arz(id), l = S.ovSav[zk(a).l] ? zk(a).l : 'boshqa', j = st.ovSq || 0, e = $('.ovs footer .b'); if (st.yzK) return; st.yzK = 1; if (e) e.disabled = true; const ok = await xabarY(a, { key: `ov.${l}.${j}` }, S.ovSav[l][j]); st.yzK = 0; if (ok) { st.ovS = ''; ayt('Savol yuborildi. Ovozi shu varaqda chiqadi.'); } qaytaB(); },
  ov: k => ovOyna(k), ovS: (k, e, ev) => { if (OV.k !== k || !OV.au?.duration) return ovOyna(k); const r = e.getBoundingClientRect(); OV.au.currentTime = Math.max(0, Math.min(.99, (ev.clientX - r.left) / r.width)) * OV.au.duration; ovChiz(); },
  cv: async (id, e) => { const a = arz(id), n = odm(a); if (e.classList.contains('kut')) return; e.classList.add('kut'); try { const r = await fetch('/api/hr/cv/' + E(a.n), { credentials: 'same-origin', headers: { 'X-TH-HR': '1' } }); if (!r.ok) throw Error((await r.json().catch(() => ({}))).error || 'PDF tayyorlanmadi. Qayta urinib ko‘ring.'); const u = URL.createObjectURL(await r.blob()), l = document.createElement('a'); l.href = u; l.download = `${(n.ism || 'Nomzod').replace(/[\\/:*?"<>|]+/g, ' ')}, ${kich(lavN(zk(a)))}.pdf`; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 3e4); ayt('Rezyume PDF bo‘lib yuklandi'); } catch (x) { ayt(x.message === 'Failed to fetch' ? 'Internet yo‘q. Ulanib, qayta urinib ko‘ring.' : x.message, false, true); } e.classList.remove('kut'); },
  sqzT: q => { const [n, z] = q.split('|'), a = (st.saqZ ||= {}, st.saqZ[n] = z, saqA(n, z)); st.jq = null; st.ochiq = ''; chiz(); rezyume(a.id); }
});
// Yozayotgan matn sahifa yangilansa ham yo'qolmaydi
const boyT = () => { const e = $('#yzM'); if (e) { e.style.height = 'auto'; e.style.height = Math.min(132, e.scrollHeight) + 'px'; } };
addEventListener('input', e => { if (e.target.id !== 'yzM') return; const n = e.target.dataset.n, b0 = !!st.qor[n]; st.qor[n] = e.target.value; boyT(); $('.yzk button').disabled = e.target.value.trim().length < 3; if (b0 !== !!e.target.value) $('.yzt')?.toggleAttribute('hidden', !!e.target.value); });
addEventListener('keydown', e => { if (e.target.id === 'yzM' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); O_.yzY(e.target.dataset.id); } });
const chizN = chiz; chiz = y => { const e = document.activeElement, f = e?.id === 'yzM' && [e.dataset.n, e.selectionStart, e.selectionEnd], v = $('.yz')?.closest('.vqi')?.scrollTop; chizN(y); if (f) { const x = $('#yzM'); if (x?.dataset.n === f[0]) { x.focus({ preventScroll: true }); x.setSelectionRange(f[1], f[2]); } } const w = $('.yz')?.closest('.vqi'); if (w && v != null) w.scrollTop = v; boyT(); if (OV.k && !$$('.ov').some(e => e.dataset.ov === OV.k)) ovToxta(); ovHol(); ovKel(); };
// Boshqa odamga o'tilsa: ovoz to'xtaydi, rezyume ochiladi
const tanlaN = tanla; tanla = (id, s) => { if (st.tan !== id && arz(id)?.n !== arz(st.tan)?.n) { if (OV.k) ovToxta(); st.tab = 'r'; } tanlaN(id, s); ovHol(); ovKel(); if (st.tab === 'y') pastga(); boyT(); };
const rezN = rezyume; rezyume = id => { const a0 = st.ochiq; if (a0 && a0 !== id) { if (OV.k) ovToxta(); st.tab = 'r'; } rezN(id); ovHol(); ovKel(); if (st.tab === 'y') pastga(); boyT(); };
st.yopH = () => { if (OV.k) ovToxta(); st.tab = 'r'; }; const tanYN = O_.tanY; O_.tanY = () => { if (OV.k) ovToxta(); st.tab = 'r'; tanYN(); };
O_.yon = d => { const Q = st.tartib, i = Q.indexOf(st.ochiq); if (i >= 0) { $('#oyna').className = ''; rezyume(Q[(i + +d + Q.length) % Q.length]); } };
