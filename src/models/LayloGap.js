// ── LAYLO BILAN SUHBAT (2026-12-30, Anas: «xuddi chatbotdek, hamma vazifani oxirigacha yetkazsin») ──
// Har HR xodimining o'z suhbati. Bitta yozuv — bitta gap yoki eslatma. Claude'ga tarix shu yozuvlardan har safar qaytadan yig'iladi.
const mongoose = require('mongoose');
const LayloGapSchema = new mongoose.Schema({
  id:       { type: String, required: true, unique: true },
  agencyId: { type: String, required: true },
  clientId: { type: String, required: true },
  by:       { type: String, required: true },      // hr.memberId
  k:        { type: String, required: true },      // u — HR yozdi, l — Laylo aytdi, e — eslatma
  t:        { type: String, default: '' },
  at:       { type: Date, default: Date.now },
  kim:      { type: [String], default: [] },       // gap kimlar haqida: vakansiya~nomzod
  kayf:     { type: String, default: '' },
  ozi:      { type: Boolean, default: false },     // HR so'ramagan, Laylo o'zi yozdi (eslatma vaqti keldi)
  kor:      { type: Boolean, default: true },      // HR ko'rganmi (faqat ozi uchun muhim)
  reja:     { type: mongoose.Schema.Types.Mixed, default: null },      // { nom, ish: [...], keyin }
  h:        { type: String, default: '' },         // reja: kut | ketyapti | tamom | bekor | eski; eslatma: kut | ketdi | bekor | kerakmas
  nat:      { type: mongoose.Schema.Types.Mixed, default: null },
  vaqt:     { type: Date, default: null },         // eslatma vaqti
  shart:    { type: String, default: '' }          // '' | javob_kelsa | javob_kelmasa | davom
}, { minimize: false });
LayloGapSchema.index({ clientId: 1, by: 1, at: -1 });
LayloGapSchema.index({ k: 1, h: 1, vaqt: 1 });
module.exports = mongoose.model('LayloGap', LayloGapSchema);
