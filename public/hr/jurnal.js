// Nomzodlar — jurnal: chap betda odamning portreti, o'ngda rezyumesi. Keyingi nomzodga varaq ag'darib o'tiladi.
// Muqovani rekruter o'zi ochadi (Anas: hech kim o'zi ochilmasin). Tor oynada avvalgi bitta varaq ishlaydi (tanlash.js).
const ESKI_ = { varaq, bosh0, tanla, boyi }, JU = { w: 0, L: null }, JB = 10;
const rasmJ = a => { const n = odm(a); return n.rasm && RT ? `<img src="/api/ma/candidates/${E(n.id)}/photo?t=${E(RT)}" data-sil="${silE(n, 1)}" decoding="sync" alt="">` : `<img src="${silE(n, 1)}" decoding="sync" alt="">`; };

// ── Chap bet: portret, ismi, yoshi ──
function betCh(a, xabar) {
  const n = odm(a), z = zk(a), yangi = a.b === 'yangi', yop = M.yopiqN(S, a), bosh_ = n.ism || (n.yosh ? `${n.yosh} yosh` : n.tuman || 'Nomzod');
  const hol = xabar || (!yangi ? a.b === 'rad' ? M.RADA[a.yop.sabab] || 'Rad etilgan' : qadam(a, z)[0] : a.bot.shart === 1 ? 'Shartga rozi' : a.bot.shart === 0 ? 'Shartga rozi emas' : '');
  return `<div class="jr ${xabar ? 'xb' : ''}">${rasmJ(a)}${hol ? `<span class="jh ${xabar || yangi && a.bot.shart === 1 ? 'yax' : ''}">${esc(hol)}</span>` : ''}</div><div class="ji"><h2>${esc(bosh_)}</h2><p>${n.ism ? n.yosh ? `<b>${n.yosh} yosh</b>` : 'Yoshi yozilmagan' : ''}<span>${yop ? `${IC.qulf}Ismi chaqirganda ochiladi` : !n.tel ? `${IC.qulf}Telefoni ishga olinganda ochiladi` : `<a href="tel:+998${n.tel}">${telK(n.tel)}</a>`}</span></p>${yangi && a.ap && yozKun(a) > 6 ? `<p class="kt7">${yozKun(a)} kundan beri kutyapti</p>` : ''}</div>`;
}
// ── O'ng bet: shartlari, tajribasi, javob tugmalari. betT — rezyumening o'zi, nomzod oynasida ham shu (karta.js) ──
function betT(a, z) {
  const n = odm(a), E_ = mosE(n, z), t = M.tajZ(n, z), mx = Math.max(1, ...n.ish.map(x => x.oy || 0)), shu = x => M.tajZ({ ish: [x] }, z).bor;
  const dl = [['Yashaydi', n.tuman], ['Talaba', TAL[n.talaba]], ['Tillar', n.til.length ? bos(n.til.join(', ').toLowerCase()) : ''], ['Maosh', n.maosh ? maosh(n) : 'Kelishiladi'], ['Ish vaqti', M.SMENA[n.sm]], ['Ishga chiqishi', (CHIQ[a.bot?.chiq || n.chiq] || 'Kelishiladi').replace(' chiqadi', '')]];
  const ish = n.ish.slice().sort((x, y) => shu(y) - shu(x) || (y.oy || 0) - (x.oy || 0));
  return `<dl>${dl.map(([k, v]) => `<div><dt>${k}</dt><dd ${v ? '' : 'class="ay"'}>${esc(v || 'Aytmagan')}${E_[k] ? `<small>${esc(E_[k])}</small>` : ''}</dd></div>`).join('')}</dl>
<h3>Tajribasi${z.taj && t.oy < z.taj * 12 ? `<small>${z.taj} yil kerak</small>` : ''}</h3>${ish.length ? `<ul class="tj">${ish.map(x => `<li class="${shu(x) ? 'k' : ''}"><i style="width:${x.oy ? Math.max(3, x.oy / mx * 100).toFixed(1) : 0}%"></i><div><b>${esc(M.ishN(x))}</b><span>${esc(x.joy)}</span></div><em>${x.oy ? M.oyT(x.oy) : esc(x.t || 'Muddati yozilmagan')}</em></li>`).join('')}</ul>` : '<p class="tjy">Hali ishlamagan</p>'}${boshR(a)}${a.chat.length ? `<h3>Yozishma</h3><div class="rx">${a.chat.slice(-4).map(c => `<p class="${c.kim}">${esc(c.m)}</p>`).join('')}</div>` : ''}`;
}
function betO(a) {
  const z = zk(a), i = st.tartib.indexOf(a.id), yb = a.b === 'yangi', Q = st.tartib.filter(k => (arz(k)?.b === 'yangi') === yb), i2 = Q.indexOf(a.id);
  return `<nav class="jn"><button type="button" class="ib" data-o="qad:-1" aria-label="Oldingi nomzod" ${i > 0 ? '' : 'disabled'}>${IC.chap}</button><span>${i2 >= 0 ? `${i2 + 1} / ${Q.length}` : ''}</span><button type="button" class="ib" data-o="qad:1" aria-label="Keyingi nomzod" ${i >= 0 && i < st.tartib.length - 1 ? '' : 'disabled'}>${IC.ong}</button><button type="button" class="ib yo_" data-o="tanY" aria-label="Yopish">${IC.x}</button></nav><div class="vqi">
${betT(a, z)}</div>${z.holat === 'ochiq' ? javobQ(a, z) : ''}`;
}
// ── Muqova: vakansiya, nechta odam kutyapti va ularning yuzlari ──
function muqova(z, T_) {
  const q = T_.q, yozB = st.bosq === 'yoz', roz = yozB ? q.filter(a => guruh(a) === 'roz').length : 0, n = q.length - (T_.H || 0), Y_ = q.filter(a => odm(a).rasm).concat(q.filter(a => !odm(a).rasm)).slice(0, 9);
  const b0 = (yozB && q.find(a => a.b === 'yangi') || q[0]).id; // muqovada yozilgan odamlarning birinchisi, safda ham shu oldinda
  return `<div class="mq"><div class="mqy" data-o="tan:${b0}" style="--n:${Math.min(3, Math.ceil(Math.sqrt(Y_.length)))}" aria-hidden="true">${Y_.map(rasmJ).join('')}</div><h2>${esc(lavN(z))}</h2><p>${!yozB ? `${q.length} kishi` : T_.man === 'yoz' ? T_.flt ? `${n} kishi to‘g‘ri keldi` : `${n - q.filter(a => guruh(a) === 'band').length} kishi javobingizni kutyapti` : `${n} kishi shu ishga mos`}${roz ? `<span>${roz} tasi shartga rozi</span>` : ''}</p>${tug('Ochish', `tan:${b0}`, 'o')}</div>`;
}
// Javob berilgach: chapda o'sha odam, o'ngda keyingisi
function betJ(z) {
  const J = st.jav, a = S.ariza[J.id] || L(S.ariza).find(x => x.n === J.n && x.z === z.id), k = st.tartib[Math.min(J.i, st.tartib.length - 1)]; if (!a) return null;
  const x = a.b === 'suhbat' ? a.iv.h === 'belgilandi' ? `Suhbatga chaqirildi${a.iv.at > S.hozir ? `, ${qachon(a.iv.at)}` : ''}` : 'Suhbatga keldi' : a.b === 'olindi' ? 'Ishga olindi' : a.b === 'rad' ? 'Javob yuboriladi' : 'Bajarildi', ka = k && arz(k);
  return [betCh(a, x), `<nav class="jn"><button type="button" class="ib yo_" data-o="tanY" aria-label="Yopish">${IC.x}</button></nav><div class="jk">${ka ? `<p>Keyingi nomzod</p><button type="button" class="jky" data-o="tan:${k}">${rasmJ(ka)}<b>${esc(odm(ka).ism || joyQ(odm(ka)) || 'Nomzod')}</b></button>${tug('Varaqlash', `tan:${k}`, 'o')}` : '<p>Ro‘yxatda boshqa odam qolmadi</p>'}</div>`];
}
const qirra = () => { const i = st.tartib.indexOf(st.tan); return `${i > 0 ? '<i class="qir c"></i>' : ''}${i >= 0 && i < st.tartib.length - 1 ? '<i class="qir o"></i>' : ''}`; };
const jurnal = (c, o, k) => `<div class="ju ${k || ''}"><div class="jqt jc" aria-hidden="true"></div><div class="jqt jo" aria-hidden="true"></div><div class="jbt c">${c}</div><div class="jbt o">${o}</div>${k ? '' : qirra()}</div>`;
varaq = a => keng_() ? jurnal(betCh(a), betO(a)) : ESKI_.varaq(a);
bosh0 = (z, T_) => { if (!keng_() || !T_.q.length && !st.jav) return ESKI_.bosh0(z, T_); const J = st.jav && betJ(z); return J ? jurnal(...J, 'jv_') : T_.q.length ? jurnal('', muqova(z, T_), 'yp') : ESKI_.bosh0(z, T_); };
// Varaqlar qalinligi: chapda o'tilganlari, o'ngda qolganlari
function qalin() { const e = $('.ju'); if (!e) return; const n = st.tartib.length, i = Math.max(0, st.tartib.indexOf(st.tan)), k = Math.min(16, 3 + n * .12); e.style.setProperty('--c', (n ? 2 + k * i / n : 2).toFixed(1) + 'px'); e.style.setProperty('--o', (n ? 2 + k * (1 - (i + 1) / n) : 2).toFixed(1) + 'px'); }
boyi = () => { ESKI_.boyi(); $('.vq')?.classList.toggle('jmg', !!$('.ju')); qalin(); };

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
function varaqT() { const V = JU.L; if (!V) return; JU.L = null; cancelAnimationFrame(V.raf); V.lv.remove(); V.tugat?.(); if (JU.kut) { JU.kut = 0; chiz(); } }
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
