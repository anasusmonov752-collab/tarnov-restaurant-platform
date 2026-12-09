const mongoose = require('mongoose');

// ── Nomzod rasmi, fon olib tashlangan (panel "Muqova", 2026-12-09) ──
// Alohida kolleksiya: Candidate hujjati og'irlashmasin (photo allaqachon base64). Kesishni GitHub Actions
// qiladi (scripts/cutout-worker.js) — Render bepul tarifida model (~400 MB xotira) sig'maydi.
// state: ok — fon toza olindi (muqovada odam raqam OLDIDA turadi); fallback — kesish yomon chiqdi
// (bir nechta odam, bosh kesilgan, odam juda kichik) -> muqovada oddiy portret ramkada; error — rasm o'qilmadi.
// ver — qaysi rasm kesilgani (Candidate.photoAt || createdAt): nomzod rasmini almashtirsa qayta kesiladi.
const CutoutSchema = new mongoose.Schema({
  restaurantId: { type: String, required: true },
  candidateId:  { type: String, required: true },
  ver:          { type: Date, default: null },
  state:        { type: String, enum: ['ok', 'fallback', 'error'], default: 'ok' },
  reason:       { type: String, default: '' },      // fallback/error sababi (qisqa kalit)
  data:         { type: String, default: '' },      // data:image/webp;base64,... (faqat state=ok)
  w:            { type: Number, default: 0 },
  h:            { type: Number, default: 0 },
  createdAt:    { type: Date, default: Date.now }
});
CutoutSchema.index({ restaurantId: 1, candidateId: 1 }, { unique: true });

module.exports = mongoose.models.Cutout || mongoose.model('Cutout', CutoutSchema);
