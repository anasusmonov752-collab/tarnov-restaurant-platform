// ── BIRINCHI KUN: ishga olingan nomzod ilovada nimani ko'radi ──
// Ma'lumot — restoran bir marta kiritgan «Birinchi ish kuni» (Client.onboard, services/onboard.infoOf) va placements yozuvi.
// Yozilmagani o'ylab topilmaydi. Kun faqat restoran aytgan bo'lsa ko'rinadi (startTold) — aks holda nomzodga so'rash taklif qilinadi.
const Placement = require('../models/Placement');
const Client = require('../models/Client');
const Vacancy = require('../models/Vacancy');
const distance = require('./distance');
const { infoOf } = require('./onboard');
const DAY = 864e5, KUN = 7;                       // birinchi hafta
const kunBoshi = d => { const x = new Date(+new Date(d) + 5 * 36e5); return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()); };   // Toshkent kuni
/** Ishga chiqqaniga necha kun: 1 — birinchi kun, 0 va manfiy — hali chiqmagan */
const nechanchi = (hiredAt, now = Date.now()) => Math.round((kunBoshi(now) - kunBoshi(hiredAt)) / DAY) + 1;

const royxat = s => String(s || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).slice(0, 6);
/** @returns {Promise<Object<shortlistId, object>>} */
async function forCandidate(c, now = new Date()) {
  const P = await Placement.find({ agencyId: c.restaurantId, candidateId: c.id, status: 'active', hiredAt: { $gte: new Date(+now - (KUN + 1) * DAY) } }).lean();
  if (!P.length) return {};
  const [cls, vs] = await Promise.all([
    Client.find({ agencyId: c.restaurantId, id: { $in: P.map(p => p.clientId) } }, 'id name address onboard ivPrefs places').lean(),
    Vacancy.find({ agencyId: c.restaurantId, id: { $in: P.map(p => p.vacancyId).filter(Boolean) } }, 'id geo location').lean()]);
  const out = {};
  for (const p of P) {
    const n = nechanchi(p.hiredAt, now); if (n > KUN) continue;
    const cl = cls.find(x => x.id === p.clientId); if (!cl) continue;
    const i = infoOf(cl), L = distance.pointsOf(vs.find(v => v.id === p.vacancyId) || {}, cl);
    out[p.shortlistId] = { id: p.id, clientId: cl.id, client: cl.name || '', at: p.startTold ? p.hiredAt : null, n: p.startTold ? n : 0,
      time: i.time, address: i.address, contact: i.contact, dress: i.dress, bring: royxat(i.bring), note: i.note,
      geo: L.length === 1 ? { lat: L[0].lat, lng: L[0].lng } : null, ok: !!p.candOk, muammo: !!p.problemAt };
  }
  return out;
}
module.exports = { forCandidate, nechanchi, royxat, KUN };
