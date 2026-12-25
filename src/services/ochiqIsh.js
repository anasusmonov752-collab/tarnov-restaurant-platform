// ── OCHIQ ISHLAR: nechta va shundan nechtasi mos ─────────────
// Anketa to'ldirayotgan odamga har javobdan keyin «N ta ish sizga mos» deb ko'rsatiladi. Qoida nomzod kabinetidagi
// «Sizga mos» bilan BIR XIL (matchScore.forCandidate): anketada 5 ta deb, kabinetda 2 ta chiqmasin.
const Vacancy = require('../models/Vacancy');
const vac = require('./vacancy');
const { forCandidate } = require('./matchScore');

const KESH = new Map();                       // agencyId:sinov -> { at, rows } — 1 daqiqa
const MAYDON = 'id clientId role title location shift minExp salaryFrom salaryTo salaryPeriod salaryCurrency';
/** Nomzodga ko'rinadigan ochiq ishlar (routes/candidate GET /vacancies qoidasi) */
async function ochiq(agencyId, isTest = false, now = Date.now()) {
  const k = agencyId + ':' + !!isTest, h = KESH.get(k);
  if (h && now - h.at < 60e3) return h.rows;
  const rows = await Vacancy.find({ agencyId, status: 'open', listed: { $ne: false }, confirmedAt: { $gte: new Date(now - vac.STALE_DAYS * 864e5) },
    ...(isTest ? {} : { isTest: { $ne: true } }) }, MAYDON).sort({ confirmedAt: -1 }).limit(60).lean();
  if (KESH.size > 50) KESH.clear();
  KESH.set(k, { at: now, rows });
  return rows;
}
const mosSoni = (rows, c) => rows.filter(v => forCandidate(c, v).match).length;
/** Kirish ekrani uchun: jami va lavozimlar bo'yicha (ko'pidan kamiga) */
function lavozimlar(rows) {
  const by = {}; rows.forEach(v => { const r = v.role || 'boshqa'; by[r] = (by[r] || 0) + 1; });
  return { n: rows.length, roles: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([role, n]) => ({ role, n })) };
}
module.exports = { ochiq, mosSoni, lavozimlar, tozala: () => KESH.clear() };
