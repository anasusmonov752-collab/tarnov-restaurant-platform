// ── TALENTHUB HR: SAQLANGANLAR ──────────────────────────────
// Rekruterga yoqqan, lekin hozir chaqirmayotgan nomzod (2026-12-27, Anas: «yurakcha qo'ysam, o'sha bo'limga tushsin»).
// Shaxsiy ro'yxat: har rekruter o'zi saqlaganini ko'radi. Nomzodga hech narsa bormaydi, kredit yechilmaydi.
const mongoose = require('mongoose');
const HrSaveSchema = new mongoose.Schema({
  agencyId:    { type: String, required: true },
  clientId:    { type: String, required: true },
  by:          { type: String, required: true },     // hr.memberId
  candidateId: { type: String, required: true },
  vacancyId:   { type: String, default: '' },        // qaysi ishga ko'rib turib saqlangan
  at:          { type: Date, default: Date.now }
});
HrSaveSchema.index({ clientId: 1, by: 1, candidateId: 1 }, { unique: true });
module.exports = mongoose.model('HrSave', HrSaveSchema);
