// ── MOSLIK BALI (ariza x vakansiya) ──────────────────────────
// Restoran 30 ta arizani emas, eng moslarini birinchi ko'rsin. Ball 0-100,
// AI'siz, faqat ISHGA OID mezonlar: lavozim, tajriba, maosh, yo'l/tuman,
// smena, qachondan chiqa oladi, shartlarga roziligi (botdagi dastlabki
// tekshiruv — services/prescreen). Jins, yosh, millat va shunga o'xshashlar
// ATAYLAB yo'q: ular ish sifatini o'lchamaydi va kamsitish bo'ladi.
//
// Saqlanmaydi — har ko'rsatishda hisoblanadi (nomzod profili, vakansiya
// yoki javoblar o'zgarsa ball ham o'zgaradi). Har bo'lak sababi bilan:
// mijoz "nega 86%" ni ko'radi.

const { guessRole } = require('../data/roles');

// Og'irliklar (jami 100)
const W = { role: 25, exp: 20, salary: 15, place: 10, shift: 10, start: 10, fit: 10 };

/** "4-5 mln", "4 500 000", "4,5 млн", "800 ming" -> so'm (pastki chegara). Topilmasa null. */
function parseMoney(s) {
  const t = String(s || '').toLowerCase().replace(/(\d)[\s '’](?=\d{3}\b)/g, '$1');
  const m = /(\d+(?:[.,]\d+)?)/.exec(t);
  if (!m) return null;
  let n = parseFloat(m[1].replace(',', '.'));
  if (!isFinite(n) || n <= 0) return null;
  if (/(mln|млн|million|миллион|mil\b)/.test(t)) n *= 1e6;
  else if (/(ming|тыс|\bk\b|thousand)/.test(t)) n *= 1e3;
  else if (n < 100) n *= 1e6;                  // "5" deb yozilgan — million
  else if (n < 100000) n *= 1e3;               // "800" — ming
  return Math.round(n);
}

const norm = s => String(s || '').toLowerCase().replace(/[ʻʼ‘’`']/g, '').replace(/\s*(tumani|район|r-n)\s*/g, ' ').trim();
const years = c => (c.experienceYears || 0) || ((c.experienceMonths || 0) / 12);

/**
 * @param c   Candidate (lean)
 * @param v   Vacancy (lean)
 * @param scr Application.screen (ixtiyoriy)
 * @returns {{ score:number, parts:Array<{k:string, ok:boolean|null, v?:object}> }}
 *   parts — sabablar: ok=true (mos), false (mos emas), null (ma'lum emas)
 */
function score(c = {}, v = {}, scr = {}) {
  const parts = [];
  let s = 0;
  const add = (pts, k, ok, vars) => { s += pts; if (k) parts.push({ k, ok, v: vars || {} }); };

  // Lavozim
  const cRole = c.role && c.role !== 'boshqa' ? c.role : guessRole(c.desiredPosition || '');
  if (v.role && cRole === v.role) add(W.role, 'role', true);
  else if (v.role && cRole) add(0, 'roleNo', false);          // ilgari 'role' + ✗ = "✗ Lavozimi mos" (2026-11-30)
  else add(W.role * 0.5, null);

  // Tajriba
  const y = years(c), need = v.minExp || 0;
  if (need) {
    if (y >= need) add(W.exp, y >= 1 ? 'exp' : 'expMo', true, y >= 1 ? { n: Math.floor(y) } : { n: Math.round(y * 12) });
    else if (y >= need / 2) add(W.exp * 0.5, 'expLow', false, { n: need });
    else add(0, 'expLow', false, { n: need });
  // Bir yildan kam tajriba oyda aytiladi — ilgari 6 oy "1+ yil tajriba" bo'lib chiqardi (2026-11-30)
  } else add(y > 0 ? W.exp : W.exp * 0.6, y >= 1 ? 'exp' : y > 0 ? 'expMo' : 'expNone', y > 0 ? true : null,
    y >= 1 ? { n: Math.floor(y) } : { n: Math.round(y * 12) || 1 });

  // Maosh (faqat oylik vakansiyada solishtiriladi)
  // Dollardagi maosh (salaryCurrency 'usd') so'mdagi kutilgan maosh bilan solishtirilmaydi
  const offer = (!v.salaryPeriod || v.salaryPeriod === 'month') && v.salaryCurrency !== 'usd' ? (v.salaryTo || v.salaryFrom || 0) : 0;
  const want = parseMoney(c.salaryExpectation);
  if (offer && want) {
    if (want <= offer) add(W.salary, 'salary', true);
    else if (want <= offer * 1.25) add(W.salary * 0.5, 'salaryHigh', false);
    else add(0, 'salaryHigh', false);
  } else add(W.salary * 0.6, null);

  // Yo'l / tuman: botdagi javob aniqroq, bo'lmasa tuman solishtiriladi
  if (scr.commute === '30') add(W.place, 'near', true);
  else if (scr.commute === '60') add(W.place * 0.6, 'mid', null);
  else if (scr.commute === '90') add(0, 'far', false);
  else if (v.location && c.location && (norm(c.location).includes(norm(v.location)) || norm(v.location).includes(norm(c.location)))) add(W.place, 'sameArea', true);
  else add(W.place * 0.5, null);

  // Smena
  if (!v.shift || v.shift === 'ikkalasi') add(W.shift, null);
  else if (!c.shift) add(W.shift * 0.6, null);
  else if (c.shift === v.shift || c.shift === 'ikkalasi') add(W.shift, 'shift', true);
  else add(W.shift * 0.2, 'shiftNo', false);

  // Qachondan chiqa oladi
  if (scr.start === 'now' || scr.start === 'week') add(W.start, scr.start === 'now' ? 'startNow' : 'startWeek', true);
  else if (scr.start === 'later') add(W.start * 0.5, 'startLater', null);
  else if (scr.start === 'busy') add(W.start * 0.3, 'startBusy', null);
  else add(W.start * 0.5, null);

  // Shartlarga roziligi
  if (scr.fit === 'ok') add(W.fit, 'fitOk', true);
  else if (scr.fit === 'sal') add(W.fit * 0.5, 'fitSal', null);
  else if (scr.fit === 'no') add(0, 'fitNo', false);
  else add(W.fit * 0.5, null);

  return { score: Math.max(0, Math.min(100, Math.round(s))), parts };
}

// ── "SIZGA MOS" — nomzod kabinetidagi belgi (2026-11-29, Anas: "mos logikasini mustahkam, professional qil") ──
// Ilgari: lavozim teng va tajriba yetsa — "mos". Endi shu ball bilan, qat'iy shartlar:
//   1. Lavozim — asosiy lavozim YOKI ish tarixidagi lavozimlardan biri (ofitsiant bo'lib ishlagan oshpaz).
//   2. Ball >= MATCH_MIN (lavozim, tajriba, maosh, tuman, smena).
//   3. Jiddiy ziddiyat yo'q: tajriba talabning yarmidan kam, smena boshqa, maosh talabi taklifdan 25%+ yuqori.
// why — nomzodga ko'rsatiladigan 2 ta ijobiy sabab (kartada: "Tumaningizda · Smenangizga mos").
const MATCH_MIN = 60;
const WHY_ORDER = ['sameArea', 'shift', 'exp', 'salary', 'role'];
function rolesOf(c) {
  const main = c.role && c.role !== 'boshqa' ? c.role : guessRole(c.desiredPosition || '');
  const hist = (c.workHistory || []).map(w => guessRole(w.position || w.role || '')).filter(Boolean);
  return { main, all: new Set([main, ...hist].filter(Boolean)) };
}
function forCandidate(c = {}, v = {}) {
  const { main, all } = rolesOf(c);
  const roleOk = !!v.role && all.has(v.role);
  // Ish tarixidagi lavozim — asosiy lavozimdek baholanadi (ball "role" bo'lagi)
  const r = score(roleOk && main !== v.role ? Object.assign({}, c, { role: v.role }) : c, v);
  const bad = new Set(r.parts.filter(p => p.ok === false).map(p => p.k));
  const offer = (!v.salaryPeriod || v.salaryPeriod === 'month') && v.salaryCurrency !== 'usd' ? (v.salaryTo || v.salaryFrom || 0) : 0;
  const want = parseMoney(c.salaryExpectation);
  const hard = (v.minExp && years(c) < v.minExp / 2) || bad.has('shiftNo') || !!(offer && want && want > offer * 1.25);
  const match = roleOk && r.score >= MATCH_MIN && !hard;
  // 'hist' — lavozim ish tarixidan ("Ilgari shu lavozimda ishlagansiz"); 'role' sababi bunda takrorlanmaydi
  const why = match ? [...(main !== v.role ? ['hist'] : []),
    ...WHY_ORDER.filter(k => (k !== 'role' || main === v.role) && r.parts.some(p => p.k === k && p.ok))].slice(0, 2) : [];
  return { score: r.score, match, why };
}

// ── TALABLAR JADVALI (2026-11-30, Anas: "tushunarsiz, yuzaki") — HR potensial mijozga nomzod tanlaganda ──
// Ball emas: vakansiyaning O'Z talablari ustun, nomzodning javobi katak. st: ok | warn | bad | '' (talab yo'q —
// faqat ma'lumot). Ball til talabini ko'rmasdi: rus tilini bilmaydigan odam "rus tili mukammal" vakansiyada 94 edi.
// Yosh ATAYLAB tekshirilmaydi (yuqoridagi izoh) — faqat ma'lumot sifatida ko'rinadi.
const RUS_LEVELS = [/bilmayman|не знаю/i, /boshlang|начальн/i, /tushunaman|понимаю/i, /erkin|свободно/i];
const RUS_TEXT = ['bilmaydi', 'boshlang\'ich', 'tushunadi, gapira oladi', 'erkin'];
function rusOf(c) {
  const m = /Rus tilini[^:\n]*:\s*([^\n]+)/.exec(String(c.rawText || ''));
  if (m) { const i = RUS_LEVELS.findIndex(r => r.test(m[1])); if (i >= 0) return i; }
  if ((c.languages || []).some(l => /^(ru|rus|рус)/i.test(String(l)))) return 2;
  return null;
}
const reqText = v => (v.requirements || []).join(' \n ');
function needs(v = {}) {
  const t = reqText(v);
  const rus = /rus|рус/i.test(t) ? (/(rus|рус)[^\n]{0,30}(mukammal|erkin|ravon|yaxshi|свободн|отличн)|(mukammal|erkin|ravon|yaxshi)[^\n]{0,30}(rus|рус)/i.test(t) ? 3 : 2) : 0;
  // Oylikka keltirilgan taklif: kunlik/smenalik x26. "Oyiga 300 ming" — aslida kunlik (manbadan noto'g'ri o'qilgan)
  let per = v.salaryPeriod || 'month', hi = v.salaryTo || v.salaryFrom || 0, lo = v.salaryFrom || v.salaryTo || 0;
  if (per === 'month' && hi && hi < 1e6) per = 'day';
  const k = per === 'month' ? 1 : 26;
  const other = ['ingliz', 'tojik', 'turk', 'koreys', 'arab'].filter(l => new RegExp(l, 'i').test(t));
  return { exp: v.minExp || 0, rus, other, salLo: lo * k, salHi: hi * k, usd: v.salaryCurrency === 'usd',
    shift: v.shift || '', schedule: String(v.schedule || ''), location: v.location || '' };
}
const mln = n => (Math.round(n / 1e5) / 10).toString().replace('.', ',') + ' mln';

// Toshkent tumanlari — qo'shnilar (taxminiy; "yaqin/uzoq" uchun, aniq masofa emas)
const NEAR = {
  yunusobod: ['mirzo ulugbek', 'shayxontohur', 'olmazor', 'mirobod'],
  'mirzo ulugbek': ['yunusobod', 'yashnobod', 'mirobod'],
  yashnobod: ['mirzo ulugbek', 'mirobod', 'bektemir'],
  mirobod: ['yunusobod', 'mirzo ulugbek', 'yashnobod', 'yakkasaroy', 'shayxontohur', 'bektemir'],
  yakkasaroy: ['mirobod', 'shayxontohur', 'chilonzor', 'sergeli'],
  shayxontohur: ['yunusobod', 'olmazor', 'uchtepa', 'chilonzor', 'yakkasaroy', 'mirobod'],
  olmazor: ['yunusobod', 'shayxontohur', 'uchtepa'],
  uchtepa: ['olmazor', 'shayxontohur', 'chilonzor'],
  chilonzor: ['uchtepa', 'shayxontohur', 'yakkasaroy', 'sergeli', 'yangihayot'],
  sergeli: ['chilonzor', 'yakkasaroy', 'yangihayot', 'bektemir'],
  bektemir: ['sergeli', 'yashnobod', 'mirobod'],
  yangihayot: ['sergeli', 'chilonzor']
};
const districtOf = s => { const t = norm(s).replace(/^toshkent,?\s*/, ''); return Object.keys(NEAR).find(d => t.includes(d)) || (/viloyat/.test(t) ? 'viloyat' : ''); };
// Shu lavozimdagi tajriba (oy): anketa ish tarixi (rol + muddat kodi). Muddat oralig'ining pastki chegarasi; "6 oygacha" — 3 oy
const DUR_LOW = { lt6: 3, m6_12: 6, y1_3: 12, y3_5: 36, y5: 60 };
const DUR_TX = { lt6: '6 oygacha', m6_12: '6 oy – 1 yil', y1_3: '1–3 yil', y3_5: '3–5 yil', y5: '5+ yil' };

function checks(c = {}, v = {}, scr = {}) {
  const n = needs(v), out = [];
  // Tajriba — AYNAN shu lavozimda (ish tarixidan); bo'lmasa umumiy. Anketada "Tajribasiz" — profildagi yil hisobga olinmaydi
  const hist = (c.workHistory || []).filter(w => w && (w.role || w.position));
  const same = hist.filter(w => v.role && (w.role === v.role || guessRole(w.position || w.role || '') === v.role));
  const sameMo = same.reduce((s, w) => s + (DUR_LOW[w.dur] || 0), 0);
  const allMo = c.workNone ? 0 : Math.max(Math.round(years(c) * 12), hist.reduce((s, w) => s + (DUR_LOW[w.dur] || 0), 0));
  const moTx = m => (m >= 12 ? Math.floor(m / 12) + ' yil' : m + ' oy');
  const { all } = rolesOf(c);
  const roleOk = !v.role || all.has(v.role) || all.has(guessRole(c.desiredPosition || ''));
  let expHave, expSt;
  if (same.length) {
    expHave = same.length === 1 && DUR_TX[same[0].dur] ? DUR_TX[same[0].dur] : moTx(sameMo);
    expSt = n.exp ? (sameMo >= n.exp * 12 ? 'ok' : sameMo >= n.exp * 6 ? 'warn' : 'bad') : 'ok';
  } else if (allMo) {
    expHave = 'boshqa ishda ' + moTx(allMo);
    expSt = n.exp ? 'bad' : roleOk ? '' : 'warn';
  } else {
    expHave = 'tajribasiz';
    expSt = n.exp ? 'bad' : '';
  }
  if (!roleOk && !same.length) { expHave = 'boshqa lavozim · ' + expHave; expSt = 'bad'; }
  out.push({ k: 'exp', have: expHave, st: expSt });
  if (n.rus) {
    const r = rusOf(c);
    out.push({ k: 'rus', have: r == null ? "ma'lum emas" : RUS_TEXT[r],
      st: r == null ? 'warn' : r >= n.rus ? 'ok' : r === n.rus - 1 ? 'warn' : 'bad' });
  }
  for (const l of n.other) out.push({ k: 'lang', have: 'anketada yo\'q — so\'rang', st: 'warn', lang: l });
  const want = parseMoney(c.salaryExpectation);
  out.push({ k: 'salary', have: String(c.salaryExpectation || '—').replace(/\s*so'?m\b/i, '').slice(0, 24),
    st: !want || !n.salHi || n.usd ? '' : want <= n.salHi ? 'ok' : want <= n.salHi * 1.25 ? 'warn' : 'bad' });
  // Vaqt: kunduzgi talaba va kunduzgi ish — to'qnashuv
  const start = /(\d{1,2})[:.]\d\d/.exec(n.schedule);
  const dayJob = n.shift === 'kunduzgi' || !!(start && +start[1] < 13);
  const study = /kunduzgi/i.test(c.education || '');
  const shiftClash = n.shift && n.shift !== 'ikkalasi' && c.shift && c.shift !== 'ikkalasi' && c.shift !== n.shift;
  out.push({ k: 'time', have: study ? 'kunduzi o\'qiydi' : ({ kunduzgi: 'kunduzgi', kechki: 'kechki', ikkalasi: 'istalgan' }[c.shift] || '—'),
    st: (study && dayJob) || shiftClash ? 'bad' : study ? 'warn' : c.shift ? 'ok' : '' });
  // Yo'l: botdagi javob (30/60/90 daqiqa) aniqroq; bo'lmasa tumanlar. Yarim tundan keyin tugaydigan ishga uzoq yo'l — qizil
  const end = /[–-]\s*(\d{1,2})[:.]\d\d/.exec(n.schedule);
  const night = !!(end && +end[1] < 6);
  const cd = districtOf(c.location), vd = districtOf(n.location);
  const where = String(c.location || '—').replace(/^Toshkent,\s*/, '');
  let pl;
  if (scr.commute === '30') pl = { have: where + ' · 30 daq', st: 'ok' };
  else if (scr.commute === '60') pl = { have: where + ' · 1 soat', st: 'warn' };
  else if (scr.commute === '90') pl = { have: where + ' · 1,5 soat+', st: 'bad' };
  else if (!cd || !vd) pl = { have: where, st: '' };
  else if (cd === vd) pl = { have: where, st: 'ok' };
  else if ((NEAR[vd] || []).includes(cd)) pl = { have: where + ' · qo\'shni', st: 'ok' };
  else pl = { have: where + (cd === 'viloyat' ? '' : ' · uzoq'), st: night ? 'bad' : 'warn' };
  out.push(Object.assign({ k: 'place' }, pl));
  return out;
}

// Ustunga sig'maydigan, lekin HR bilishi shart bo'lgan belgilar (profil kartasida): botdagi javoblar, yosh qonuni, bot holati
function flags(c = {}, scr = {}) {
  const f = [];
  if (c.age && c.age < 18) f.push({ st: 'bad', t: '18 yoshga to\'lmagan — tungi va og\'ir ishga olinmaydi' });
  if (scr.fit === 'no') f.push({ st: 'bad', t: 'Botda: shartlar menga mos emas' + (scr.fitWhy ? ' (' + ({ sal: 'maosh', far: 'uzoq', shift: 'smena', other: 'boshqa' }[scr.fitWhy] || scr.fitWhy) + ')' : '') });
  else if (scr.fit === 'sal') f.push({ st: 'warn', t: 'Botda: maosh bo\'yicha gaplashmoqchi' });
  else if (scr.fit === 'ok') f.push({ st: 'ok', t: 'Botda: shartlarga rozi' });
  if (scr.start === 'busy') f.push({ st: 'warn', t: 'Botda: hozir band' });
  else if (scr.start === 'now') f.push({ st: 'ok', t: 'Botda: bugun-ertaga chiqa oladi' });
  if (c.tgState === 'blocked') f.push({ st: 'warn', t: 'Botni bloklagan — faqat telefon' });
  else if (!c.tgChatId) f.push({ st: '', t: 'Botda yo\'q — faqat telefon' });
  return f;
}

module.exports = { score, forCandidate, parseMoney, needs, checks, flags, rusOf, districtOf, W, MATCH_MIN };
