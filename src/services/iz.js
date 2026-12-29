// ── Bitta ma'lumot, ikki ekran (2026-12-28, Anas: «Suhbatga chaqirganlarim webda ko'rinmayapti») ──
// Panel (/hr.html) va mini app bir bazaga qaraydi, lekin har biri o'z vaqtida yangilanardi: panel 45 soniyada, mini app 5 daqiqagacha.
// Endi ikkalasi ham shu arzon «belgi»ni tez-tez so'raydi; belgi o'zgargandagina og'ir ro'yxat qayta olinadi.
// Belgi — holatlar soni va oxirgi vaqtlardan xesh: ichida nomzod haqida hech narsa yo'q.
const crypto = require('crypto');
const Application = require('../models/Application'), Interview = require('../models/Interview'), Shortlist = require('../models/Shortlist'), Vacancy = require('../models/Vacancy');
const Ask = require('../models/Ask'), HrRequest = require('../models/HrRequest'), Placement = require('../models/Placement'), LayloGap = require('../models/LayloGap');

const ESKI = 1500, xotira = new Map();      // bir nechta oyna birdan so'rasa ham baza bir marta sanaydi

async function sana(client) {
  const q = { agencyId: client.agencyId, clientId: client.id }, guruh = (M, by, max) => M.aggregate([{ $match: q }, { $group: { _id: by, n: { $sum: 1 }, ...Object.fromEntries(max.map((k, i) => ['m' + i, { $max: '$' + k }])) } }, { $sort: { _id: 1 } }]);
  const R = await Promise.all([
    guruh(Application, '$state', ['createdAt', 'updatedAt', 'decidedAt', 'rek.lastAt', 'rek.vaz.o']),
    guruh(Interview, '$status', ['at', 'createdAt', 'updatedAt', 'confirmedAt', 'seenAt', 'onWayAt', 'arrivedAt', 'reaskAt']),
    Shortlist.aggregate([{ $match: q }, { $unwind: '$items' }, { $group: { _id: '$items.state', n: { $sum: 1 }, a: { $max: '$items.revealedAt' }, b: { $max: '$items.interviewAt' }, c: { $max: '$items.decidedAt' } } }, { $sort: { _id: 1 } }]),
    guruh(Vacancy, '$status', ['updatedAt', 'createdAt']), guruh(Ask, '$status', ['createdAt', 'answeredAt']), guruh(HrRequest, '$status', ['createdAt']), guruh(Placement, '$status', ['updatedAt', 'hiredAt']),
    LayloGap.countDocuments({ clientId: client.id, k: 'l', ozi: true })      // Laylo o'zi yozgani (eslatma) ochiq panelda darrov ko'rinsin
  ]);
  return crypto.createHash('sha1').update(JSON.stringify([R, client.credits || 0, (client.hr && client.hr.ai) || '', (client.hr && client.hr.aiZ) || 0])).digest('base64url').slice(0, 12);
}
async function belgi(client) {
  const k = client.agencyId + '|' + client.id, e = xotira.get(k); if (e && Date.now() - e.t < ESKI) return e.p;
  const p = sana(client); xotira.set(k, { t: Date.now(), p }); if (xotira.size > 500) xotira.delete(xotira.keys().next().value);
  p.catch(() => xotira.delete(k)); return p;
}
module.exports = { belgi };
