// ── ISHGA OLINGANDAN KEYIN: mijoz nima deydi (HR paneli va mini app uchun bitta qoida) ──
//   { ha: true } — ishda | { ha: false, reason } — chiqmadi yoki aslida olinmadi («ishga olindi» bekor: o'rin bo'shaydi, kredit
//   qoidasi shortlist.undoHire da) | { ketdi: true } — ishlab, ketdi | { d: 0|1|2 } — chiqish kuni o'zgardi
const Placement = require('../models/Placement');
const placements = require('./placements');
const shortlistSvc = require('./shortlist');
const credits = require('./credits');
/** @param q {agencyId, clientId, shortlistId, candidateId} @returns {Promise<{ok:true}|{err:string, yoq?:boolean}>} */
async function ayt(q, b, appBase) {
  const yoq = { err: 'Ishga olingan yozuv topilmadi', yoq: true };
  const p = await Placement.findOne(q).lean();
  if (b.ha === true) return p && await placements.clientWorks(p) ? { ok: true } : yoq;
  if (b.d !== undefined) return [0, 1, 2].includes(b.d) && await placements.setStart({ ...q, d: b.d }) ? { ok: true } : { err: 'Chiqish kunini endi o\'zgartirib bo\'lmaydi' };
  // Kredit yechilmagan bo'lsa (o'z arizachisi), kafolat krediti ham berilmaydi
  if (b.ketdi === true) { if (!p) return yoq; await placements.markLeft(p, 'client', { appBase, kafolat: await credits.isPaid(q) }); return { ok: true }; }
  if (b.ha !== false) return { err: 'Amal noto\'g\'ri' };
  try { await shortlistSvc.undoHire({ ...q, reason: String(b.reason || 'no_show'), appBase }); } catch (e) { return { err: e.message }; }
  return { ok: true };
}
module.exports = { ayt };
