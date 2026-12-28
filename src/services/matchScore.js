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

// ── VAKANSIYA ↔ NOMZOD SOLISHTIRUVI (2026-11-30, Anas) — HR potensial mijozga nomzod tanlaganda ──
// Vakansiyaning 7 bandi: lavozim, ish vaqti, grafik, maosh, vazifalar, talablar, manzil. Har bandga nomzodning
// REZYUMESIDAN javob (anketa workRaw + rezyume workHistory, til, ta'lim, smena, tuman). Ball yo'q.
// Holat: bad — haqiqiy to'siq (lavozim/tajriba talab qilingan va yo'q, talab qilingan tilni umuman bilmaydi);
// warn — telefonda aniqlang; '' — ma'lumot. MAOSH HECH QACHON bad/warn EMAS: u har doim kelishiladi (Anas).
// Yosh talabi tekshirilmaydi (kamsitish — fayl boshidagi qoida), faqat fakt ko'rinadi.
const I18N = require('../../public/js/th-i18n');
const RUS_LEVELS = [/bilmayman|не знаю/i, /boshlang|начальн/i, /tushunaman|понимаю/i, /erkin|свободно/i];
const RUS_TEXT = ['bilmaydi', 'boshlang\'ich', 'tushunadi, gapira oladi', 'erkin gaplashadi'];
function rusOf(c) {
  const m = /Rus tilini[^:\n]*:\s*([^\n]+)/.exec(String(c.rawText || ''));
  if (m) { const i = RUS_LEVELS.findIndex(r => r.test(m[1])); if (i >= 0) return i; }
  // Rezyumedagi til qatori ("Русский — Родной", "Rus tili (C1)", "Russian — Basic"): darajasi bo'lsa — o'sha, yo'q bo'lsa "tushunadi"
  const ru = (c.languages || []).map(String).find(l => /^(ru|rus|рус)/i.test(l.trim()));
  if (ru) {
    if (/родн|свободн|ona tili|erkin|mukammal|fluent|native|c1|c2|b2/i.test(ru)) return 3;
    if (/базов|начальн|boshlang|basic|elementary|a1|a2/i.test(ru)) return 1;
    return 2;
  }
  return null;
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

// ── Rezyumedan ish tarixi: anketa (workRaw: role kaliti, place, dur kodi) yoki rezyume (workHistory: position, company,
// period matni, description). Ikkalasi ham bo'lsa — workRaw (tahrirlanadigan asl javob), vazifalar workHistory'dan.
const DUR_LOW = { lt6: 3, m6_12: 6, y1_3: 12, y3_5: 36, y5: 60 };
const DUR_TX = { lt6: '6 oygacha', m6_12: '6 oy – 1 yil', y1_3: '1–3 yil', y3_5: '3–5 yil', y5: '5+ yil' };
function periodMonths(p) {
  const t = String(p || '').toLowerCase();
  if (!t) return 0;
  if (/6\s*oygacha|до 6/.test(t)) return 3;
  if (/6\s*oy\s*[–-]\s*1\s*yil/.test(t)) return 6;
  if (/1\s*[–-]\s*3\s*yil|1\s*[–-]\s*3\s*го/.test(t)) return 12;
  if (/3\s*[–-]\s*5\s*yil|3\s*[–-]\s*5\s*л/.test(t)) return 36;
  if (/5\s*yildan|5\+|более 5/.test(t)) return 60;
  const yy = /((?:19|20)\d\d)\s*[–-]\s*((?:19|20)\d\d|hozir|hozirgacha|по н|наст)/.exec(t);
  if (yy) return Math.max(1, ((/\d/.test(yy[2]) ? +yy[2] : new Date().getFullYear()) - +yy[1]) * 12);
  const y = /(\d+(?:[.,]\d)?)\s*(yil|год|лет)/.exec(t), m = /(\d+)\s*(oy|мес)/.exec(t);
  return Math.round((y ? parseFloat(y[1].replace(',', '.')) * 12 : 0) + (m ? +m[1] : 0));
}
const roleLabel = k => { const l = I18N.t('uz', 'role.' + k); return /^role\./.test(l) ? k : l; };
function jobsOf(c = {}) {
  if (c.workNone) return [];
  const wh = (c.workHistory || []).filter(w => w && (w.company || w.position));
  const raw = (c.workRaw || []).filter(w => w && (w.place || w.role));
  if (raw.length) return raw.map((w, i) => {
    const h = wh.find(x => norm(x.company) && norm(x.company) === norm(w.place)) || wh[i] || {};
    const key = w.role && w.role !== 'boshqa' ? w.role : guessRole(w.other || h.position || '');
    return { key, role: w.other || (w.role && w.role !== 'boshqa' ? roleLabel(w.role) : h.position || ''), place: w.place || h.company || '',
      // Aniq muddat (mo — nomzod kiritgan) birinchi; eski javoblarda oraliq
      months: +w.mo > 0 ? +w.mo : DUR_LOW[w.dur] || periodMonths(w.periodText || h.period), end: w.end || h.end || '',
      dur: +w.mo > 0 ? I18N.moText(w.mo, 'uz') : DUR_TX[w.dur] || w.periodText || h.period || '',
      desc: String(w.desc || h.description || '').trim() };
  });
  return wh.map(w => ({ key: guessRole(w.position || ''), role: w.position || '', place: w.company || '',
    months: periodMonths(w.period), end: w.end || '', dur: w.period || '', desc: String(w.description || '').trim() }));
}
const moTx = m => (m >= 12 ? (m % 12 >= 6 ? Math.floor(m / 12) + ',5' : Math.floor(m / 12)) + ' yil' : m + ' oy');

// ── Vakansiya bandlari ──
const reqList = v => (v.requirements || []).map(s => String(s).trim()).filter(Boolean);
function vacParts(v = {}) {
  const sch = String(v.schedule || '');
  const hrs = sch.match(/\d{1,2}[:.]\d\d\s*[–-]\s*\d{1,2}[:.]\d\d/g) || [];
  const days = sch.replace(/\d{1,2}[:.]\d\d\s*[–-]\s*\d{1,2}[:.]\d\d/g, '').replace(/(,\s*)+$|^\s*,|\s+,/g, '').replace(/,\s*,/g, ',').trim().replace(/,$/, '');
  let per = v.salaryPeriod || 'month', hi = v.salaryTo || v.salaryFrom || 0, lo = v.salaryFrom || v.salaryTo || 0;
  if (per === 'month' && hi && hi < 1e6) per = 'day';          // "oyiga 300 ming" — aslida kunlik (manbadan noto'g'ri o'qilgan)
  const k = per === 'month' ? 1 : 26;
  return { hours: hrs.join(', '), days, shift: v.shift || '', monthLo: lo * k, monthHi: hi * k, perDay: per !== 'month', usd: v.salaryCurrency === 'usd',
    reqs: reqList(v), duties: (v.duties || []).filter(Boolean), location: v.location || '' };
}

// Talab qatori turi
const REQ = [
  ['lang', /(rus|рус|ingliz|англ|tojik|тадж|turk|турец|koreys|корей|arab|араб)[^\n]*(til|язык)|(til|язык)[^\n]*(rus|рус|ingliz|англ|tojik|тадж)/i],
  ['exp', /tajrib|опыт|ishlagan|стаж/i],
  ['age', /\d+\s*(yosh|лет)|yoshdan|yoshgacha/i],
  ['edu', /oliy|ma'lumot|образован|talaba/i],
  ['skill', /kompyuter|компьютер|pos|kassa|касс|crm|1c|1с|excel|fidelio|opera|dastur|программ/i],
  ['soft', /xushmuomala|muomala|mas'uliyat|ma'suliyat|intizom|jamoa|punktual|ko'rinish|tashqi|ozoda|sodiq|halol|faol|chaqqon|epchil|stress|o'rgan|savodli nutq|ravon|madaniyat|вежлив|ответствен|коммуникаб|внешн/i]
];
const reqType = r => (REQ.find(([, re]) => re.test(r)) || ['other'])[0];
const LANGS = { rus: /rus|рус/i, ingliz: /ingliz|англ/i, tojik: /tojik|тадж/i, turk: /turk|турец/i, koreys: /koreys|корей/i, arab: /arab|араб/i };

function compare(c = {}, v = {}, scr = {}) {
  const V = vacParts(v), jobs = jobsOf(c), rows = [];
  const same = jobs.filter(j => v.role && j.key === v.role);
  const sameMo = same.reduce((s, j) => s + (j.months || 0), 0);
  const anyMo = jobs.reduce((s, j) => s + (j.months || 0), 0) || (c.workNone ? 0 : Math.round(years(c) * 12));
  const wantKey = c.role && c.role !== 'boshqa' ? c.role : guessRole(c.desiredPosition || '');
  const needExp = (v.minExp || 0) || (V.reqs.some(r => reqType(r) === 'exp') ? 0.5 : 0);   // "tajriba bo'lishi kerak" — muddatsiz

  // 1. Lavozim
  const wantTx = c.desiredPosition || (wantKey ? roleLabel(wantKey) : '');
  rows.push({ k: 'role', label: 'Lavozim', vac: v.title || '', cand: [wantTx || '—', same.length ? 'ilgari ham shu lavozimda ishlagan' : ''].filter(Boolean).join(' · '),
    st: !v.role || wantKey === v.role || same.length ? 'ok' : 'bad' });

  // 2. Ish vaqti
  const start = /(\d{1,2})[:.]\d\d/.exec(V.hours), end = /[–-]\s*(\d{1,2})[:.]\d\d/.exec(V.hours);
  const dayJob = V.shift === 'kunduzgi' || !!(start && +start[1] < 13);
  const night = !!(end && +end[1] < 6);
  const study = /kunduzgi/i.test(c.education || '');
  const pref = { kunduzgi: 'kunduzgi smena', kechki: 'kechki smena', ikkalasi: 'istalgan smena' }[c.shift] || '';
  const clash = V.shift && V.shift !== 'ikkalasi' && c.shift && c.shift !== 'ikkalasi' && c.shift !== V.shift;
  rows.push({ k: 'time', label: 'Ish vaqti', vac: V.hours || ({ kunduzgi: 'kunduzgi', kechki: 'kechki', ikkalasi: 'smenali' }[V.shift] || '—'),
    cand: [pref, study ? 'kunduzi o\'qiydi' : ''].filter(Boolean).join(' · ') || 'rezyumeda yo\'q',
    st: (study && dayJob) || clash ? 'warn' : pref ? 'ok' : '' });

  // 3. Grafik
  const when = c.availableFrom ? 'ish boshlashi: ' + new Date(c.availableFrom).toISOString().slice(0, 10)
    : ({ now: 'darhol ish boshlay oladi', week: '1 hafta ichida', month: '1 oy ichida', later: 'keyinroq' }[c.startWhen] || '');
  rows.push({ k: 'days', label: 'Grafik', vac: V.days || '—', cand: when || 'rezyumeda yo\'q', st: scr.start === 'busy' ? 'warn' : '' });

  // 4. Maosh — hech qachon qizil emas: kelishiladi
  const want = parseMoney(c.salaryExpectation);
  const offerTx = (V.monthHi ? (V.monthLo && V.monthLo !== V.monthHi ? mln(V.monthLo).replace(' mln', '') + '–' + mln(V.monthHi) : mln(V.monthHi)) + ' / oy' : '')
    + (V.perDay && V.monthHi ? ' (kunlik × 26)' : '');
  rows.push({ k: 'salary', label: 'Maosh', vac: offerTx || '—', cand: String(c.salaryExpectation || 'rezyumeda yo\'q').replace(/\s*so'?m\b/i, ''),
    note: want && V.monthHi && !V.usd && want > V.monthHi ? 'kutgani yuqoriroq — kelishiladi' : '', st: '' });

  // 5. Vazifalar ↔ ish tajribasi (shu lavozimdagisi birinchi)
  const ordered = [...same, ...jobs.filter(j => !same.includes(j))];
  rows.push({ k: 'duties', label: 'Vazifalar', vac: V.duties, jobs: ordered.map(j => ({ role: j.role, place: j.place, dur: j.dur, desc: j.desc, same: same.includes(j) })),
    cand: jobs.length ? '' : 'tajribasiz',
    st: same.length ? 'ok' : needExp ? 'bad' : jobs.length ? '' : '' });

  // 6. Talablar — har biriga rezyumedan dalil
  const r = rusOf(c), txt = norm([c.rawText, (c.skills || []).join(' '), jobs.map(j => j.role + ' ' + j.desc).join(' '), (c.languages || []).join(' ')].join(' '));
  const sub = V.reqs.map(req => {
    const t = reqType(req);
    if (t === 'lang') {
      const lang = Object.keys(LANGS).find(l => LANGS[l].test(req)) || 'rus';
      const strong = /mukammal|erkin|ravon|yaxshi|свободн|отличн/i.test(req);
      if (lang === 'rus') {
        if (r == null) return { req, cand: 'rezyumeda yo\'q', st: 'warn' };
        const need = strong ? 3 : /boshlang|ozgina|начальн|базов/i.test(req) ? 1 : 2;      // «boshlang'ich daraja» — ozgina bilgan ham mos
        return { req, cand: 'Rus tili: ' + RUS_TEXT[r], st: r >= need ? 'ok' : r === 0 || r <= need - 2 ? 'bad' : 'warn' };
      }
      const has = (c.languages || []).some(l => LANGS[lang].test(l)) || LANGS[lang].test(txt);
      return { req, cand: has ? 'rezyumeda bor' : 'rezyumeda yo\'q — so\'rang', st: has ? 'ok' : 'warn' };
    }
    if (t === 'exp') {
      if (same.length) return { req, cand: same.map(j => [j.role, j.place, j.dur].filter(Boolean).join(', ')).join('; '), st: !v.minExp || sameMo >= v.minExp * 12 ? 'ok' : 'warn' };
      return { req, cand: anyMo ? 'boshqa ishda ' + moTx(anyMo) : 'tajribasiz', st: 'bad' };
    }
    if (t === 'age') return { req, cand: c.age ? c.age + ' yosh' : 'rezyumeda yo\'q', st: '' };
    if (t === 'edu') return { req, cand: c.education || 'rezyumeda yo\'q', st: '' };
    if (t === 'skill') {
      const kw = (req.match(/kompyuter|pos|kassa|crm|1c|excel|fidelio|opera/ig) || []).map(s => s.toLowerCase());
      const cash = /pos|kassa/.test(kw.join(' ')) && jobs.some(j => j.key === 'kassir');
      const hit = kw.find(k => txt.includes(k));
      return { req, cand: cash ? 'kassir bo\'lib ishlagan' : hit ? 'rezyumeda bor: ' + hit : 'rezyumeda yo\'q — so\'rang', st: cash || hit ? 'ok' : '' };
    }
    if (t === 'soft') return { req, cand: 'suhbatda baholanadi', st: '' };
    return { req, cand: 'rezyumeda yo\'q', st: '' };
  });
  // Vakansiyada minExp bor, lekin talab matnida tajriba yo'q — alohida qator
  if (v.minExp && !sub.some(s => reqType(s.req) === 'exp')) sub.unshift({ req: v.minExp + '+ yil tajriba', cand: same.length ? moTx(sameMo) + ' (shu lavozimda)' : anyMo ? 'boshqa ishda ' + moTx(anyMo) : 'tajribasiz',
    st: same.length ? (sameMo >= v.minExp * 12 ? 'ok' : 'warn') : 'bad' });
  sub.forEach(s => { s.t = s.t || reqType(s.req); });
  rows.push({ k: 'reqs', label: 'Talablar', sub, st: sub.some(s => s.st === 'bad') ? 'bad' : sub.some(s => s.st === 'warn') ? 'warn' : sub.length ? 'ok' : '' });

  // 7. Manzil — botdagi javob (30/60/90 daq) ustun; tuman qo'shnichiligi; tungi smenaga uzoq yo'l — aniqlang
  const cd = districtOf(c.location), vd = districtOf(V.location);
  const where = String(c.location || '').replace(/^Toshkent,\s*/, '') || 'rezyumeda yo\'q';
  let pl;
  if (scr.commute === '30') pl = { cand: where + ' · yo\'li 30 daqiqagacha', st: 'ok' };
  else if (scr.commute === '60') pl = { cand: where + ' · yo\'li 1 soatgacha', st: 'warn' };
  else if (scr.commute === '90') pl = { cand: where + ' · yo\'li 1,5 soatdan ko\'p', st: 'warn' };
  else if (!cd || !vd) pl = { cand: where, st: '' };
  else if (cd === vd) pl = { cand: where + ' · shu tumanda', st: 'ok' };
  else if ((NEAR[vd] || []).includes(cd)) pl = { cand: where + ' · qo\'shni tuman', st: 'ok' };
  else pl = { cand: where + (cd === 'viloyat' ? '' : ' · uzoq') + (night ? ' (ish tunda tugaydi)' : ''), st: 'warn' };
  rows.push(Object.assign({ k: 'place', label: 'Manzil', vac: [v.location, v.landmark].filter(Boolean).join(', ') || '—' }, pl));

  const bad = rows.filter(x => x.st === 'bad').length, warn = rows.filter(x => x.st === 'warn').length;
  return { rows, bad, warn, sameMo, anyMo, jobs: ordered };
}

// Kartaga sig'maydigan, lekin HR bilishi shart bo'lgan belgilar: botdagi javoblar, 18 yosh, bot holati
function flags(c = {}, scr = {}) {
  const f = [];
  if (c.age && c.age < 18) f.push({ st: 'warn', t: '18 yoshga to\'lmagan — tungi va og\'ir ishga olinmaydi' });
  if (scr.fit === 'no') f.push({ st: 'warn', t: 'Botda: shartlar menga mos emas' + (scr.fitWhy ? ' (' + ({ sal: 'maosh', far: 'uzoq', shift: 'smena', other: 'boshqa' }[scr.fitWhy] || scr.fitWhy) + ')' : '') });
  else if (scr.fit === 'sal') f.push({ st: '', t: 'Botda: maosh bo\'yicha gaplashmoqchi' });
  else if (scr.fit === 'ok') f.push({ st: 'ok', t: 'Botda: shartlarga rozi' });
  if (scr.start === 'busy') f.push({ st: 'warn', t: 'Botda: hozir band' });
  else if (scr.start === 'now') f.push({ st: 'ok', t: 'Botda: bugun-ertaga chiqa oladi' });
  if (c.tgState === 'blocked') f.push({ st: 'warn', t: 'Botni bloklagan — faqat telefon' });
  else if (!c.tgChatId) f.push({ st: '', t: 'Botda yo\'q — faqat telefon' });
  return f;
}

module.exports = { reqType, score, forCandidate, parseMoney, compare, flags, jobsOf, vacParts, periodMonths, rusOf, districtOf, W, MATCH_MIN };
