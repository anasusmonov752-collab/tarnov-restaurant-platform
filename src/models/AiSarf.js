// ── AI XARAJATI, dollarda (2026-12-30, Anas: «necha kredit ketdi?») ──
// Bitta yozuv — bitta kompaniyaning bir kundagi (Toshkent kuni) bitta turdagi ishi. Yozadigan joy: services/aiSarf
const mongoose = require('mongoose');
const S = new mongoose.Schema({
  kun:      { type: String, required: true },      // YYYY-MM-DD, Toshkent
  agencyId: { type: String, default: '' },
  clientId: { type: String, default: '' },         // bo'sh — kompaniyaga bog'lanmagan ish
  ish:      { type: String, required: true },      // laylo | nomzod | ovoz | eshitish
  n:        { type: Number, default: 0 },          // so'rovlar soni
  usd:      { type: Number, default: 0 },
  kr:       { type: Number, default: 0 },          // ElevenLabs krediti (faqat ovoz)
  tok:      { type: Number, default: 0 }           // Claude tokenlari, jami
}, { minimize: false });
S.index({ kun: 1, agencyId: 1, clientId: 1, ish: 1 }, { unique: true });
module.exports = mongoose.model('AiSarf', S);
