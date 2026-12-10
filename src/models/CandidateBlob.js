const mongoose = require('mongoose');

// ── Nomzodning og'ir fayllari: rasm (base64) va asl rezyume PDF (base64) — ALOHIDA kolleksiya (2026-12-10) ──
// Sabab (o'lchov, GET /api/agency/perf/apps): Mini App arizalar ro'yxati 20 s, shundan 11,7 s — 484 ta nomzod hujjatini
// o'qish. Candidate o'rtacha 228 KB edi (fileData 222 MB + photo 85 MB, jami 313 MB): proyeksiya (-fileData -photo)
// tarmoqni tejaydi, lekin MongoDB hujjatni BUTUNLAY diskdan o'qiydi — bepul M0'da sekin va qolgan so'rovlarni ham
// sekinlashtiradi. Endi Candidate'da faqat belgi (hasPhoto, fileName, fileType), fayllar shu yerda.
// Yozish — Candidate modelidagi ilgaklar (save/updateOne/findOneAndUpdate) o'zi ko'chiradi; o'qish — services/blobs.
const CandidateBlobSchema = new mongoose.Schema({
  restaurantId: { type: String, required: true },
  candidateId:  { type: String, required: true },
  photo:        { type: String, default: '' },     // data:image/...;base64,...
  fileData:     { type: String, default: '' },     // asl PDF/DOCX base64
  at:           { type: Date, default: Date.now }
});
CandidateBlobSchema.index({ restaurantId: 1, candidateId: 1 }, { unique: true });

module.exports = mongoose.models.CandidateBlob || mongoose.model('CandidateBlob', CandidateBlobSchema);
