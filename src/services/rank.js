// ── TARTIB: KIM TEPADA TURADI (2026-12-22, Anas: "tepada eng yaxshilari turishi kerak... qaysi kriteriyalar bo'yicha
// baholaymiz, bilmayman") ──
// Ball va AI bahosi YO'Q: har nomzodga bir xil aniq savollar beriladi, javobi rezyume yoki botdagi javobdan olinadi —
// ✓ (ha), ✗ (yo'q), · (ma'lum emas). ✓ ko'p bo'lgani tepada, mijoz esa kartada AYNAN shu ✓ larni o'qiydi.
//
// Nega shu savollar (jonli o'lchov, 2026-12-22, tugagan 40 suhbat, natijasini ish beruvchi belgilagan):
//   ariza kuni chaqirilgan 24 kishidan 13 tasi keldi, 3 kundan keyin chaqirilgan 8 kishidan 1 tasi — yangilik muhim;
//   shartlarga "roziman" degan 16 kishidan 9 tasi keldi, javob bermagan 23 kishidan 8 tasi;
//   tajriba esa kelish-kelmaslikni belgilamaydi (1+ yil: 25 dan 10, kam: 15 dan 7) — u ISH SIFATI uchun kerak.
//   Namuna kichik: bu yo'nalish, isbot emas. Natijalar ko'paygach qayta o'lchang.
// Yosh, jins, millat mezon EMAS (matchScore.js boshidagi qoida). 18 yoshga to'lmagan — faqat pastda (tungi/og'ir ish).
//
// Ikki holat:
//   forVacancy — vakansiyaga ariza berganlar: vakansiya bilan solishtiriladi (faktlar manbai matchScore.compare, panel "Saralash" bilan bir xil)
//   forBase    — umumiy baza (hh va anketa aralash), vakansiyasiz: tajriba, bir joyda ishlagani, til, tayyorligi, bog'lanish yo'li

const { compare, jobsOf, rusOf } = require('./matchScore');
const { guessRole } = require('../data/roles');
const { phoneKey } = require('../utils/candidateKeys');
const { NEAR_KM, FAR_KM } = require('./distance');

const DAY = 864e5;
const FRESH_DAYS = 3;             // ariza "yangi" hisoblanadigan muddat
const ACTIVE_DAYS = 30;           // bazadagi odam "yaqinda faol"
const REACH = ['bot', 'phone', 'active', 'soon'];
const SOON = ['now', 'w1'];       // anketa: "darhol", "1 haftada"

const ok = (k, v) => ({ k, ok: true, v: v || {} });
const no = (k, v) => ({ k, ok: false, v: v || {} });
const unk = (k, v) => ({ k, ok: null, v: v || {} });

const yearsOf = mo => (mo >= 12 ? ok('jobY', { n: Math.floor(mo / 12) }) : ok('jobM', { n: Math.max(1, mo) }));
const soonOf = (c, scr = {}) => ['now', 'week'].includes(scr.start) || SOON.includes(c.startWhen)
  || !!(c.availableFrom && new Date(c.availableFrom) <= new Date(Date.now() + 7 * DAY));

// Masofa: yaqin ✓, uzoq ✕, orasi — kartada raqam bilan ko'rinadi, belgi qo'yilmaydi
const wayOf = w => (w.km <= NEAR_KM ? ok('kmNear', { n: w.km }) : w.km > FAR_KM ? no('kmFar', { n: w.km }) : unk('kmMid', { n: w.km }));

// Suhbatlarga kelgani — faqat tarixi bor odamda (yo'qligi ayb emas)
function history(rel) {
  const out = [];
  if (rel && rel.stayed) out.push(ok('stayed'));
  if (rel && rel.total) out.push(rel.came === rel.total ? ok('came') : no('noShow', { n: rel.total - rel.came }));
  return out;
}
const count = checks => checks.filter(x => x.ok === true).length - (checks.some(x => x.k === 'noShow') ? 1 : 0);

/**
 * Ariza bergan nomzod x vakansiya.
 * way — { km } (services/distance): bo'lsa "yo'lim 1 soat" degan taxmin emas, aniq masofa hisobga olinadi
 * @returns {{ g:'top'|'mid'|'low', n:number, of:number, mo:number, checks:Array<{k,ok,v}> }}
 *   low — aniq to'siq bor (lavozim, talab qilingan tajriba yoki til, shartlarni rad etgan): ro'yxat oxirida, lekin KO'RINADI
 */
function forVacancy(c = {}, v = {}, a = {}, rel = null, now = new Date(), way = null) {
  const scr = a.screen || {};
  const cmp = compare(c, v, scr);
  const row = k => cmp.rows.find(r => r.k === k) || {};
  const sub = row('reqs').sub || [];
  const same = cmp.jobs.filter(j => v.role && j.key === v.role);
  const need = (v.minExp || 0) * 12;
  const checks = [];

  // 1. Shu ishda ishlagan
  if (same.length || cmp.sameMo) checks.push(need && cmp.sameMo < need ? no('jobLow', { n: v.minExp }) : yearsOf(cmp.sameMo));
  else checks.push(no('jobNo'));
  // 2. Til — faqat vakansiyada talab qilingan bo'lsa
  const langs = sub.filter(s => s.t === 'lang');
  if (langs.length) checks.push(langs.every(s => s.st === 'ok') ? ok('lang') : langs.some(s => s.st === 'bad') ? no('langNo') : unk('langAsk'));
  // 3. Smenasi
  const time = row('time').st;
  checks.push(time === 'ok' ? ok('shift') : time === 'warn' ? no('shiftNo') : unk('shiftAsk'));
  // 4. Yo'li
  const place = row('place').st;
  if (way) checks.push(wayOf(way));
  else checks.push(place === 'ok' ? ok('near') : place === 'warn' ? no('far') : unk('placeAsk'));
  // 5. Tayyorligi: shartlarga rozi va tez chiqa oladi
  if (scr.fit === 'no') checks.push(no('fitNo'));
  else if (scr.fit === 'ok') checks.push(ok('fit'));
  else checks.push(unk('fitAsk'));
  checks.push(scr.start === 'busy' ? no('busy') : soonOf(c, scr) ? ok('soon') : unk('soonAsk'));
  // 6. Arizasi yangi
  const days = a.createdAt ? Math.floor((now - new Date(a.createdAt)) / DAY) : 99;
  checks.push(days < FRESH_DAYS ? ok('fresh') : no('old', { n: days }));

  const main = checks.length;
  checks.push(...history(rel));
  const n = count(checks);
  const low = cmp.bad > 0 || scr.fit === 'no' || c.jobStatus === 'not_looking' || !!(c.age && c.age < 18);
  return { g: low ? 'low' : n * 3 >= main * 2 ? 'top' : 'mid', n, of: main, mo: cmp.sameMo || 0, checks };
}

/**
 * Umumiy bazadagi nomzod. Tajriba ikki hissa: "eng kuchlilar" — avvalo ishni biladiganlar.
 * @param role  qidirilgan lavozim (yo'q bo'lsa — nomzodning o'zi istagani)
 * @param seen  oxirgi faolligi (ariza yoki anketa sanasi)
 */
function forBase(c = {}, { role = '', rel = null, seen = null, now = new Date(), way = null } = {}) {
  const key = role || (c.role && c.role !== 'boshqa' ? c.role : guessRole(c.desiredPosition || ''));
  const jobs = jobsOf(c);
  const same = jobs.filter(j => key && j.key === key);
  // Ish joylari lavozimi bilan yozilgan bo'lsa — shu lavozimdagi muddat; aks holda umumiy tajriba (rezyumedagi yil)
  const total = Math.round((c.experienceYears || 0) * 12) || c.experienceMonths || 0;
  const mo = c.workNone ? 0 : same.length ? same.reduce((s, j) => s + (j.months || 0), 0) || Math.min(total, 12)
    : jobs.length ? 0 : total;
  const long = Math.max(0, ...jobs.map(j => j.months || 0));
  const checks = [];
  // Rezyumesida ish joyi yozilmagan — "tajribasiz" emas, ma'lum emas (anketada "tajribam yo'q" degani boshqa: workNone)
  checks.push(mo ? yearsOf(mo) : jobs.length || total ? no('jobOther') : c.workNone ? no('jobNone') : unk('jobAsk'));
  if (long >= 12) checks.push(ok('stay', { n: Math.floor(long / 12) }));
  else checks.push(jobs.length ? no('stayNo') : unk('stayAsk'));
  const r = rusOf(c);
  checks.push(r == null ? unk('rusAsk') : r >= 2 ? ok('rus') : no('rusNo'));
  if (way) checks.push(wayOf(way));
  checks.push(soonOf(c) ? ok('soon') : unk('soonAsk'));
  const at = seen || c.createdAt;
  checks.push(at && now - new Date(at) < ACTIVE_DAYS * DAY ? ok('active') : no('activeNo'));
  checks.push(c.tgState === 'linked' ? ok('bot') : unk('botNo'));
  checks.push(c.phoneVerifiedAt ? ok('phone') : unk('phoneAsk'));
  checks.push(...history(rel));
  const tier = mo >= 60 ? 5 : mo >= 36 ? 4 : mo >= 24 ? 3 : mo >= 12 ? 2 : mo > 0 ? 1 : 0;
  // Bog'lanish qulayligi (bot, telefon, faolligi, tez chiqishi) — yarim hissa: hh'dan kelganlarda bu ma'lumot bo'lmaydi va
  // to'liq hissa bilan ro'yxat boshida birorta ham hh nomzodi chiqmasdi (jonli o'lchov: 30 tadan 0)
  const reach = checks.filter(x => x.ok && REACH.includes(x.k)).length;
  return { n: count(checks), power: tier * 2 + count(checks) - reach / 2, mo, checks, low: !!(c.age && c.age < 18) };
}

/** Bazadan topilganlarni tartiblaydi: kuchlisi tepada, bitta odam (telefon) — bir marta. rows — RANK_FIELDS bilan */
function orderBase(rows, { role = '', relBy = {}, seenBy = {}, now = new Date(), wayOf: way = () => null } = {}) {
  const list = rows.map(c => ({ c, r: forBase(c, { role, rel: relBy[c.id], seen: seenBy[c.id], now, way: way(c) }) }));
  list.sort((x, y) => (x.r.low - y.r.low) || (y.r.power - x.r.power) || (Math.min(y.r.mo, 120) - Math.min(x.r.mo, 120))
    || ((!!y.c.hasPhoto) - (!!x.c.hasPhoto)) || (new Date(y.c.createdAt || 0) - new Date(x.c.createdAt || 0))
    || (String(x.c.id) < String(y.c.id) ? -1 : 1));
  // hh va anketada bitta odam ikki yozuv bo'lishi mumkin — kuchlirog'i qoladi
  const seen = new Set();
  return list.filter(({ c }) => { const k = phoneKey(c.phone); if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Kartaga chiqadigan ko'rinish: avval ✓ lar, keyin ✗ (ma'lum emaslar chiqmaydi — mijozga foydasiz) */
const publicChecks = (checks, tr) => checks.filter(x => x.ok !== null)
  // Bitta ish joyi: "Shu ishda 2 yil" va "Bir joyda 2 yil" — bir gap ikki marta
  .filter(x => x.k !== 'stay' || !checks.some(j => j.k === 'jobY' && j.v.n === x.v.n)).sort((a, b) => (b.ok === true) - (a.ok === true))
  .map(x => ({ ok: x.ok, k: x.k, t: tr('rk.' + x.k, x.v) }));

module.exports = { forVacancy, forBase, orderBase, publicChecks, FRESH_DAYS, ACTIVE_DAYS };
