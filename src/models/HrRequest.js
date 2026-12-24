// ── FILIAL SO'ROVI (TalentHub HR) ────────────────────────────
// "Chilonzorga 2 ta ofitsiant kerak". HR rahbari tasdiqlamaguncha vakansiya YO'Q: e'lon chiqmaydi, nomzodga xabar bormaydi.
// Tasdiqlansa — vakansiya ochiladi (routes/miniapp createVacancyFor, ya'ni Mini App bilan bitta qoida) va vacancyId to'ladi.
const mongoose = require('mongoose');

const HrRequestSchema = new mongoose.Schema({
  id:       { type: String, required: true },
  agencyId: { type: String, required: true },
  clientId: { type: String, required: true },
  placeId:  { type: String, default: '' },       // Client.places
  kind:     { type: String, required: true },    // lavozim (services/hr KINDS)
  soni:     { type: Number, default: 1 },
  why:      { type: String, default: '' },       // filial rahbari aytgan sabab: ketdi | yangi | kopaydi
  salaryFrom: { type: Number, default: null },   // filial rahbari maosh yozmaydi — HR rahbari tasdiqlashda qo'yadi
  salaryTo:   { type: Number, default: null },
  minExp:   { type: Number, default: 0 },
  shift:    { type: String, default: '' },
  due:      { type: Date, default: null },
  by:       { type: String, default: '' },       // a'zo id (services/hr memberId)
  byName:   { type: String, default: '' },
  status:   { type: String, default: 'new' },    // new | busy | ok | back | cancel (yuborgan odam qaytarib oldi)
  reason:   { type: String, default: '' },       // qaytarilgan bo'lsa — nega
  vacancyId: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  decidedAt: { type: Date, default: null }
});

HrRequestSchema.index({ agencyId: 1, clientId: 1, createdAt: -1 });
HrRequestSchema.index({ id: 1 }, { unique: true });

module.exports = mongoose.model('HrRequest', HrRequestSchema);
