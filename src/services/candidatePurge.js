// ── Nomzodni platformadan BUTUNLAY o'chirish (2026-12-03) ──
// Sabab: nomzod "profilimni o'chirmoqchiman" deb yozdi (Marjona T.). Oddiy DELETE /api/recruitment/:id faqat Candidate
// hujjatini o'chirardi — arizalar, yozishma, anketa javoblari, suhbatlar, tanlovlardagi yozuvlar qolib ketardi.
// Bu yerda shaxsga tegishli HAMMA narsa o'chadi. Saqlanadi: CreditLedger (pul jurnali — mijoz balansi tarixi; unda
// shaxsiy ma'lumot yo'q, faqat id).
// apply:false — nima o'chishini sanab ko'rsatadi (prod qoidasi: avval ko'rsatish).
const Candidate = require('../models/Candidate');

const M = n => require('../models/' + n);

async function purge(agencyId, candidateId, { apply = false } = {}) {
  const c = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }).lean();
  if (!c) return { ok: false, error: 'Nomzod topilmadi' };
  const chat = String(c.tgChatId || '');
  const byCand = { agencyId, candidateId };
  const orChat = (field) => (chat ? [{ agencyId, [field]: chat }] : []);
  const threads = await M('ChatThread').find(byCand, 'id').lean();
  const tIds = threads.map(t => t.id);

  // [model, filtr] — sanash va o'chirish bir xil filtr bilan
  const plan = [
    ['Application', byCand],
    ['BotMessage', { restaurantId: agencyId, candidateId }],
    ['ChatMessage', { agencyId, threadId: { $in: tIds } }],
    ['ChatThread', byCand],
    ['Conversation', { $or: [byCand, ...orChat('chatId')] }],
    ['Event', { $or: [byCand, ...orChat('tgUserId')] }],
    ['Interview', byCand],
    ['Offer', byCand],
    ['Placement', byCand],
    ['Shift', byCand],
    ['SurveyResponse', { $or: [byCand, ...orChat('tgUserId'), ...orChat('chatId')] }]
  ];
  const counts = {};
  for (const [n, q] of plan) counts[n] = await M(n).countDocuments(q);
  counts.ShortlistItems = await M('Shortlist').countDocuments({ agencyId, 'items.candidateId': candidateId });
  counts.SearchSessions = await M('SearchSession').countDocuments({ agencyId, candidateIds: candidateId });
  const who = { id: c.id, fullName: c.fullName || '', phone: c.phone || '', role: c.role || '' };
  if (!apply) return { ok: true, apply: false, candidate: who, counts };

  for (const [n, q] of plan) await M(n).deleteMany(q);
  await M('Shortlist').updateMany({ agencyId, 'items.candidateId': candidateId }, { $pull: { items: { candidateId } } });
  await M('SearchSession').updateMany({ agencyId, candidateIds: candidateId }, { $pull: { candidateIds: candidateId } });
  await Candidate.deleteOne({ restaurantId: agencyId, id: candidateId });
  return { ok: true, apply: true, candidate: who, counts };
}

module.exports = { purge };
