const mongoose = require('mongoose');

// ── Nomzod "afisha" rasmi (panel va Mini App "Muqova", 2026-12-09) ──
// Alohida kolleksiya: Candidate hujjati og'irlashmasin (photo allaqachon base64). Ishlovni GitHub Actions qiladi
// (scripts/cutout-worker.js) — Render bepul tarifiga native modul (sharp) qo'shilmaydi.
// v=1 — fonni kesish (birinchi urinish, rad etildi: xira/qorong'i rasmda chetlari loyqa dog' bo'lardi, Anas 2026-12-09).
// v=2 — AFISHA: butun rasm, yuzga qarab 3:4 kesilgan, yorug'ligi tekislangan, yengil tiniqlashtirilgan. Hamma rasmga
//       bir xil ishlov — har xil sifatdagi rasmlar bir xil ko'rinadi. Muqova faqat v>=2 ni ishlatadi, yo'q bo'lsa — asl rasm.
// v=3 — QATLAM NIQOBI (2026-12-10, Anas tanladi): asl rasm o'zgarmaydi, faqat odam shakli (kichik oq-shaffof PNG,
//       ~3–8 KB). Muqova asl rasmni ikki marta qo'yadi: fon + niqobli nusxa, katta raqam ular orasida — odam raqam
//       OLDIDA turadi. Rasm kesilmagani uchun chetlari "dog'" bo'lmaydi; niqob ishonchsiz bo'lsa — 'fallback' (raqam oldinda).
//       Faqat javob kutayotgan arizachilar ishlanadi (Atlas joyi tor).
// ver — qaysi rasm ishlangani (Candidate.photoAt || createdAt): nomzod rasmini almashtirsa qayta ishlanadi.
const CutoutSchema = new mongoose.Schema({
  restaurantId: { type: String, required: true },
  candidateId:  { type: String, required: true },
  ver:          { type: Date, default: null },
  v:            { type: Number, default: 1 },      // ishlov turi (yuqoriga qarang)
  state:        { type: String, enum: ['ok', 'fallback', 'error'], default: 'ok' },
  reason:       { type: String, default: '' },
  data:         { type: String, default: '' },     // data:image/webp;base64,... (faqat state=ok)
  w:            { type: Number, default: 0 },
  h:            { type: Number, default: 0 },
  createdAt:    { type: Date, default: Date.now }
});
CutoutSchema.index({ restaurantId: 1, candidateId: 1 }, { unique: true });

module.exports = mongoose.models.Cutout || mongoose.model('Cutout', CutoutSchema);
module.exports.POSTER_V = 2;
module.exports.MASK_V = 3;
