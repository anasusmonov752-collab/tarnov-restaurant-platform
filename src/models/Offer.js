const mongoose = require('mongoose');

// ── AGENTLIK TAKLIFI: "qo'shimcha nomzodlar" (2026-11-30, Anas) ──
// Agentlik o'z bazasidan (asosan hh.uz rezyumelari) tanlagan, ariza BERMAGAN nomzod — ish beruvchiga
// "tajribali nomzodlar" ilmog'i. Application emas: ariza 64 joyda o'qiladi (nomzodning "Arizalarim",
// "o'rin yopildi" xabari, SLA, qo'ng'iroq navbati) — ariza bermagan odamga ular tegmasin.
// Mijoz "Suhbatga chaqirish" bossa — oddiy tanlov (Shortlist 'selected') bo'ladi, keyingi yo'l o'sha.
const OfferSchema = new mongoose.Schema({
  id:          { type: String, required: true },   // 'of_' + uuid (Mini App arizalar bilan bitta ro'yxatda)
  agencyId:    { type: String, required: true },
  clientId:    { type: String, required: true },
  vacancyId:   { type: String, required: true },
  candidateId: { type: String, required: true },
  state:       { type: String, default: 'offered' },   // offered | picked | declined
  shortlistId: { type: String, default: '' },
  createdAt:   { type: Date, default: Date.now },
  decidedAt:   { type: Date, default: null }
});
OfferSchema.index({ clientId: 1, vacancyId: 1, candidateId: 1 }, { unique: true });
OfferSchema.index({ agencyId: 1, clientId: 1, state: 1 });

module.exports = mongoose.model('Offer', OfferSchema);
