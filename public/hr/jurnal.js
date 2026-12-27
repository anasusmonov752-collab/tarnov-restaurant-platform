// Nomzodlar — jurnal: chap betda odamning portreti, o'ngda rezyumesi. Keyingi nomzodga varaq ag'darib o'tiladi.
// Muqovani rekruter o'zi ochadi (Anas: hech kim o'zi ochilmasin). Tor oynada avvalgi bitta varaq ishlaydi (tanlash.js).
const ESKI_ = { varaq, bosh0, tanla, boyi }, JU = { w: 0, L: null }, JB = 10;
// Chap bet: surat butun ko'rinadi — kesilmaydi, ustiga yozuv tushmaydi, xira fon yo'q (Anas, 2026-12-27). Ma'lumotlar yonida, ismi ostida.
// Nomzodlar suratining yarmi 3:4, to'rtdan biri undan ingichka, oltidan biri kvadrat; nisbati (eni/bo'yi) surat yuklanganda o'lchanadi va eslab qolinadi
const rasmJ = a => { const n = odm(a); return n.rasm && RT ? `<img src="/api/ma/candidates/${E(n.id)}/photo?t=${E(RT)}" data-sil="${silE(n, 1)}" decoding="sync" alt="">` : `<img src="${silE(n, 1)}" decoding="sync" alt="">`; };

const RN = new Map(), rnK = s => (/candidates\/([^/]+)\/photo/.exec(s) || [])[1] || s;
document.addEventListener('load', e => { const i = e.target; if (i.tagName !== 'IMG' || !i.naturalWidth || !i.closest('.jr,.yuz,.jky')) return; const r = +(i.naturalWidth / i.naturalHeight).toFixed(4); RN.set(rnK(i.getAttribute('src')), r); const j = i.closest('.jp'); if (j) { j.style.setProperty('--r', r); j.classList.toggle('en', r > .94); } }, true);

// ── Chap bet: portret, ismi, yoshi va asosiy ma'lumotlari ──
function betCh(a, xabar) {
  const n = odm(a), z = zk(a), yangi = a.b === 'yangi', bosh_ = n.ism || (n.yosh ? `${n.yosh} yosh` : n.tuman || 'Nomzod');
  const E_ = mosE(n, z), dl = [['Yashaydi', n.tuman], ['Talaba', TAL[n.talaba]], ['Tillar', n.til.length ? bos(n.til.join(', ').toLowerCase()) : ''], ['Maosh', n.maosh ? maosh(n) : 'Kelishiladi'], ['Ish vaqti', M.SMENA[n.sm]], ['Ishga chiqishi', (CHIQ[a.bot?.chiq || n.chiq] || 'Kelishiladi').replace(' chiqadi', '')]];
  const hol = xabar || (!yangi ? a.b === 'rad' ? M.RADA[a.yop.sabab] || 'Rad etilgan' : qadam(a, z)[0] : a.bot.shart === 1 ? 'Shartga rozi' : a.bot.shart === 0 ? 'Shartga rozi emas' : '');
  const r = RN.get(n.rasm && RT ? rnK(`candidates/${E(n.id)}/photo`) : silE(n, 1)) || (n.rasm && RT ? .75 : 1);
  return `<div class="jp ${r > .94 ? 'en' : ''}" style="--r:${r}"><div class="jr">${rasmJ(a).replace('<img ', `<img ${n.rasm && RT ? 'tabindex="0" role="button" ' : ''}`).replace('alt=""', 'alt="Suratni katta ochish"')}</div><dl>${dl.map(([k, v]) => `<div><dt>${k}</dt><dd ${v ? '' : 'class="ay"'}>${esc(v || 'Aytmagan')}${E_[k] ? `<small>${esc(E_[k])}</small>` : ''}</dd></div>`).join('')}</dl><div class="jnm"><h2>${esc(bosh_)}</h2><p>${n.ism ? `<b>${n.yosh ? `${n.yosh} yosh` : 'Yoshi yozilmagan'}</b>` : ''}${hol ? `<span class="${xabar || yangi && a.bot.shart === 1 ? 'yax' : ''}">${esc(hol)}</span>` : ''}${yangi && a.ap && yozKun(a) > 6 ? `<span class="kt7">${yozKun(a)} kundan beri kutyapti</span>` : ''}</p></div>${xabar ? '' : aloqaQ(a)}</div>`;
}
// ── O'ng bet: rezyumening qolgani yoki yozishma (nomzod.js), pastida javob tugmalari. Nomzod oynasida ham shu (karta.js) ──
function betT(a, z) {
  const n = odm(a), t = M.tajZ(n, z), mx = Math.max(1, ...n.ish.map(x => x.oy || 0)), shu = x => M.tajZ({ ish: [x] }, z).bor;
  const ish = n.ish.slice().sort((x, y) => shu(y) - shu(x) || (y.oy || 0) - (x.oy || 0));
  return `<h3>Tajribasi${z.taj && t.oy < z.taj * 12 ? `<small>${z.taj} yil kerak</small>` : ''}</h3>${ish.length ? `<ul class="tj">${ish.map(x => `<li class="${shu(x) ? 'k' : ''}"><i style="width:${x.oy ? Math.max(3, x.oy / mx * 100).toFixed(1) : 0}%"></i><div><b>${esc(M.ishN(x))}</b><span>${esc(x.joy)}</span></div><em>${x.oy ? M.oyT(x.oy) : esc(x.t || 'Muddati yozilmagan')}</em></li>`).join('')}</ul>` : '<p class="tjy">Hali ishlamagan</p>'}${boshR(a)}${a.chat.length ? `<h3>Yozishma</h3><div class="rx">${a.chat.slice(-4).map(c => `<p class="${c.kim}">${esc(c.m)}</p>`).join('')}</div>` : ''}`;
}
function betO(a) {
  const z = zk(a), i = st.tartib.indexOf(a.id), yb = a.b === 'yangi', Q = st.tartib.filter(k => (arz(k)?.b === 'yangi') === yb), i2 = Q.indexOf(a.id);
  return `<nav class="jn"><button type="button" class="ib" data-o="qad:-1" aria-label="Oldingi nomzod" ${i > 0 ? '' : 'disabled'}>${IC.chap}</button><span>${i2 >= 0 ? `${i2 + 1} / ${Q.length}` : ''}</span><button type="button" class="ib" data-o="qad:1" aria-label="Keyingi nomzod" ${i >= 0 && i < st.tartib.length - 1 ? '' : 'disabled'}>${IC.ong}</button><span class="amq">${amalQ(a)}</span><button type="button" class="ib" data-o="tanY" aria-label="Yopish">${IC.x}</button></nav>${tabQ(a)}${st.tab === 'y' ? '' : suhB(a, z)}<div class="vqi">
${betT(a, z)}</div>${javobQ(a, z)}`;
}
// ── Kirish beti: chapda shu bo'limdagi yuzlar, o'ngda ular necha xil va qaysi biridan boshlash. Qator bosilsa, o'sha guruhning birinchisi ochiladi ──
function muqova(z, T_) {
  const q = T_.q, yozB = st.bosq === 'yoz', G = new Map(), Y_ = q.filter(a => odm(a).rasm).concat(q.filter(a => !odm(a).rasm)).slice(0, 9); for (const a of q) { const g = guruh(a); G.has(g) ? G.get(g).push(a) : G.set(g, [a]); }
  const R = [...G].filter(([g]) => GN[g]), mx = Math.max(1, ...R.map(r => r[1].length)), eng = yozB && T_.man === 'yoz' ? Math.max(0, ...q.map(yozKun)) : 0;
  const nom = !yozB ? `${q.length} kishi` : T_.man !== 'yoz' ? `${q.length} kishi shu ishga mos` : T_.flt ? `${q.length} kishi to‘g‘ri keldi` : `${q.length} kishi javobingizni kutyapti`, ost = !yozB ? M.BOSQ.find(x => x[0] === st.bosq)[1] : eng > 6 ? `Eng uzoq kutgani ${eng} kundan beri` : lavN(z);
  return [`<div class="mqy" data-o="tan:${q[0].id}" style="--n:${Math.min(3, Math.ceil(Math.sqrt(Y_.length)))}" aria-hidden="true">${Y_.map(rasmJ).join('')}</div>`,
    `<div class="mq"><h2>${nom}</h2><p class="${eng > 6 ? 'sor' : ''}">${esc(ost)}</p>${R.length ? `<ul>${R.map(([g, Q]) => `<li><button type="button" data-o="tan:${Q[0].id}" style="--u:${(Q.length / mx * 100).toFixed(1)}%"><span>${GN[g]}</span><b>${Q.length}</b></button></li>`).join('')}</ul>` : ''}${tug('Birinchisini ochish', `tan:${q[0].id}`, 'o')}</div>`];
}
// Javob berilgach: chapda o'sha odam, o'ngda keyingisi
function betJ(z) {
  const J = st.jav, a = S.ariza[J.id] || S.ariza[`${J.z2 || z.id}~${J.n}`], k = st.tartib[Math.min(J.i, st.tartib.length - 1)]; if (!a) return null;
  const x = J.z2 ? `«${lavN(S.zakaz[J.z2])}»ga o‘tkazildi` : a.b === 'qayta' ? qadam(a, z)[0] : a.b === 'chiqdi' ? 'Ishga chiqdi' : a.b === 'suhbat' ? a.iv.h === 'belgilandi' ? `Suhbatga chaqirildi${a.iv.at > S.hozir ? `, ${qachon(a.iv.at)}` : ''}` : 'Suhbatga keldi' : a.b === 'olindi' ? 'Ishga olindi' : a.b === 'rad' ? 'Javob yuboriladi' : 'Bajarildi', ka = k && arz(k);
  return [betCh(a, x), `<nav class="jn"><button type="button" class="ib yo_" data-o="tanY" aria-label="Yopish">${IC.x}</button></nav><div class="jk">${ka ? `<p>Keyingi nomzod</p><button type="button" class="jky" data-o="tan:${k}">${rasmJ(ka)}<b>${esc(odm(ka).ism || joyQ(odm(ka)) || 'Nomzod')}</b></button>${tug('Varaqlash', `tan:${k}`, 'o')}` : '<p>Ro‘yxatda boshqa odam qolmadi</p>'}</div>`];
}
const qirra = () => { const i = st.tartib.indexOf(st.tan); return `${i > 0 ? '<i class="qir c"></i>' : ''}${i >= 0 && i < st.tartib.length - 1 ? '<i class="qir o"></i>' : ''}`; };
const jurnal = (c, o, k) => `<div class="ju ${k || ''}"><div class="jqt jc" aria-hidden="true"></div><div class="jqt jo" aria-hidden="true"></div><div class="jbt c">${c}</div><div class="jbt o">${o}</div>${k ? '' : qirra()}</div>`;
varaq = a => keng_() ? jurnal(betCh(a), betO(a)) : ESKI_.varaq(a);
bosh0 = (z, T_) => { if (!keng_() || !T_.q.length && !st.jav) return ESKI_.bosh0(z, T_); const J = st.jav && betJ(z); return J ? jurnal(...J, 'jv_') : T_.q.length ? jurnal(...muqova(z, T_), 'mqb') : ESKI_.bosh0(z, T_); };
// Varaqlar qalinligi: chapda o'tilganlari, o'ngda qolganlari
function qalin() { const e = $('.ju'); if (!e) return; const n = st.tartib.length, i = Math.max(0, st.tartib.indexOf(st.tan)), k = Math.min(16, 3 + n * .12); e.style.setProperty('--c', (n ? 2 + k * i / n : 2).toFixed(1) + 'px'); e.style.setProperty('--o', (n ? 2 + k * (1 - (i + 1) / n) : 2).toFixed(1) + 'px'); }
// Bet keng va past bo'lsa, surat chapda bo'yiga turadi (jyn), baland bo'lsa — tepada
boyi = () => { ESKI_.boyi(); const J_ = $('.ju'); if (J_) J_.classList.toggle('jyn', J_.clientHeight / J_.clientWidth * 2 < .95); $('.vq')?.classList.toggle('jmg', !!$('.ju,.srl,.vq0')); qalin(); };

// ── Varaq: qog'oz bo'laklarga bo'lingan, har bo'lak oldingisiga nisbatan biroz buriladi — shuning uchun egilib ag'dariladi ──
function varaqQ(old, orqa, y) { // y=1: o'ngdan chapga (keyingisi), -1: chapdan o'ngga
  const J = $('.ju'), b = J.querySelector('.jbt.o'), W = b.offsetWidth, H = b.offsetHeight, w = W / JB, lv = document.createElement('div'); lv.className = 'lv'; lv.setAttribute('aria-hidden', 'true'); lv.style.cssText = `width:${W}px;height:${H}px;left:${W}px`; let ota = lv; const Q = [];
  for (let i = 0; i < JB; i++) {
    const e = document.createElement('div'); e.className = 'lb'; e.style.cssText = `width:${w + .6}px;height:${H}px;left:${i ? y * w : y > 0 ? 0 : -w}px;transform-origin:${y > 0 ? 0 : 100}% 50%`; const yu = (h, sinf, x) => { const f = document.createElement('div'); f.className = 'lf ' + sinf; const c = document.createElement('div'); c.className = 'jbt ' + h.s; c.style.cssText = `width:${W}px;height:${H}px;left:${-x}px`; c.innerHTML = h.h; f.append(c, document.createElement('i')); e.append(f); return f; };
    const f1 = yu(old, 'ol', y > 0 ? i * w : W - (i + 1) * w), f2 = yu(orqa, 'or', y > 0 ? W - (i + 1) * w : i * w); ota.append(e); ota = e; Q.push([e, f1.lastChild, f2.lastChild]);
  }
  for (const e of lv.querySelectorAll('button,a,[tabindex]')) e.tabIndex = -1; J.append(lv); return { lv, Q, y, W, hash: location.hash };
}
function varaqH(V, t) { const { Q, y, lv } = V, b = -180 * t, eg = -78 * Math.sin(2 * Math.PI * t) * (1 - .25 * t), d = eg / (JB - 1); let s = b - eg * .38; Q.forEach(([e, a, o], i) => { const r = i ? d : s; if (i) s += d; e.style.transform = `rotateY(${(y * r).toFixed(2)}deg)`; const k = Math.sin(Math.min(180, Math.max(0, -s)) * Math.PI / 180); a.style.opacity = (k * .3).toFixed(3); o.style.opacity = (k * .34).toFixed(3); }); lv.parentNode.style.setProperty('--sy', Math.sin(Math.PI * t).toFixed(3)); }
function varaqT() { const V = JU.L; if (!V) return; JU.L = null; cancelAnimationFrame(V.raf); V.lv.remove(); V.tugat?.(); ovHol(); boyT(); if (JU.kut) { JU.kut = 0; chiz(); } }
// Fonda ma'lumot yangilansa, varaq tushguncha kutadi
const chizE_ = chiz; chiz = yangi => { if (!yangi && JU.L?.lv.isConnected && JU.L.hash === location.hash) { JU.kut = 1; return; } JU.kut = 0; chizE_(yangi); };
function varaqla(V, t0, t1, ms, tugat) { V.tugat = tugat; JU.L = V; const b = performance.now(); const qad = n => { if (!V.lv.isConnected) { if (JU.L === V) JU.L = null; JU.kut = 0; return; } const u = Math.min(1, (n - b) / ms), k = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; varaqH(V, t0 + (t1 - t0) * Math.max(0, k)); if (u < 1) V.raf = requestAnimationFrame(qad); else varaqT(); }; varaqH(V, t0); V.raf = requestAnimationFrame(qad); }
const betQ = (e, s) => ({ s, h: e.innerHTML }), kel_ = id => { const i = st.tartib.indexOf(id); for (const k of [i + 1, i - 1]) { const a = st.tartib[k] && arz(st.tartib[k]), n = a && odm(a); if (n?.rasm && RT) new Image().src = `/api/ma/candidates/${E(n.id)}/photo?t=${E(RT)}`; } };

tanla = (id, sur) => {
  varaqT(); const J = $('.ju'), a = arz(id); if (!keng_() || !a || !J || st.tan === id) return ESKI_.tanla(id, sur);
  const yp = J.classList.contains('yp'), oldI = st.tan ? st.tartib.indexOf(st.tan) : -1, y = yp || !st.tan || st.tartib.indexOf(id) > oldI ? 1 : -1, C = betQ(J.querySelector('.jbt.c'), 'c'), O = betQ(J.querySelector('.jbt.o'), 'o'), tez = performance.now() - JU.w < 420; JU.w = performance.now();
  ESKI_.tanla(id, sur); kel_(id); const N = $('.ju'); if (!N) return; if (sekin_ || tez) return;
  const nc = N.querySelector('.jbt.c'), no = N.querySelector('.jbt.o'), YC = betQ(nc, 'c'), YO = betQ(no, 'o');
  if (y > 0) { const V = varaqQ(O, YC, 1); if (yp) { nc.style.visibility = 'hidden'; N.classList.add('och'); } else nc.innerHTML = C.h; varaqla(V, 0, 1, yp ? 1050 : 820, () => { nc.style.visibility = ''; nc.innerHTML = YC.h; N.classList.remove('och'); }); }
  else { const V = varaqQ(C, YO, -1); no.innerHTML = O.h; no.inert = true; varaqla(V, 0, 1, 820, () => { no.innerHTML = YO.h; no.inert = false; }); }
};
O_.tan = id => tanla(id, true); addEventListener('resize', varaqT);
// Varaqni chetidan ushlab, qo'lda ag'darish. Yarmiga yetmay qo'yib yuborilsa, joyiga qaytadi
document.addEventListener('pointerdown', e => {
  const q = e.target.closest?.('.qir'); if (!q || e.button) return; varaqT(); const J = $('.ju'), y = q.classList.contains('o') ? 1 : -1, id = st.tartib[st.tartib.indexOf(st.tan) + y], a = id && arz(id); if (!a || !J) return; e.preventDefault(); kel_(st.tan);
  const nc = J.querySelector('.jbt.c'), no = J.querySelector('.jbt.o'), C = betQ(nc, 'c'), O = betQ(no, 'o'), YC = { s: 'c', h: betCh(a) }, YO = { s: 'o', h: betO(a) }, V = varaqQ(y > 0 ? O : C, y > 0 ? YC : YO, y), r = J.getBoundingClientRect(), mk = r.left + r.width / 2, x0 = e.clientX; let t = .02, sur = 0; if (y > 0) no.innerHTML = YO.h; else nc.innerHTML = YC.h; varaqH(V, t); q.classList.add('ush');
  const qayt = () => { if (y > 0) no.innerHTML = O.h; else nc.innerHTML = C.h; }; V.tugat = qayt; JU.L = V; const mv = v => { if (Math.abs(v.clientX - x0) > 5) sur = 1; if (!sur) return; t = tor_(Math.acos(tor_((v.clientX - mk) / V.W * y, -1, 1)) / Math.PI, .02, .98); if (V.lv.isConnected) varaqH(V, t); };
  const up = v => { for (const [k, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]) removeEventListener(k, f); q.classList.remove('ush'); if (!V.lv.isConnected) return; const ha = v.type === 'pointerup' && (!sur || t > .4); if (sekin_) t = ha ? 1 : 0; varaqla(V, t, ha ? 1 : 0, Math.max(160, 820 * Math.abs((ha ? 1 : 0) - t)), ha ? () => ESKI_.tanla(id, true) : qayt); };
  for (const [k, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]) addEventListener(k, f);
});
