// ── Nomzod rasmi va asl rezyume fayli — o'qish (2026-12-10) ──
// Fayllar models/CandidateBlob'da (Candidate ilgaklari ko'chiradi). Ko'chirilmagan eski yozuvlar uchun — Candidate'ning
// o'zidan (ko'chirish bosqichma-bosqich, `move` bilan). Hamma rasm/fayl o'quvchi yo'llar SHU funksiyalar orqali.
const Candidate = require('../models/Candidate');
const CandidateBlob = require('../models/CandidateBlob');

/** Bitta maydon: 'photo' | 'fileData' — blob'da bo'lmasa eski joydan */
async function field(restaurantId, candidateId, f) {
  const b = await CandidateBlob.findOne({ restaurantId, candidateId }, f).lean();
  if (b && b[f]) return b[f];
  const c = await Candidate.findOne({ restaurantId, id: candidateId }, f).lean();
  return (c && c[f]) || '';
}
const photo = (rid, id) => field(rid, id, 'photo');
const file = (rid, id) => field(rid, id, 'fileData');

async function hasFile(restaurantId, candidateId) {
  if (await CandidateBlob.exists({ restaurantId, candidateId, fileData: { $nin: ['', null] } })) return true;
  return !!(await Candidate.exists({ restaurantId, id: candidateId, fileData: { $nin: ['', null] } }));
}

// data:image/...;base64,... -> { type, buf } yoki null
function decodePhoto(s, re = /^data:(image\/[a-z+]+);base64,(.+)$/i) {
  const m = re.exec(String(s || ''));
  return m ? { type: m[1], buf: Buffer.from(m[2], 'base64') } : null;
}

// Eski yozuvlarni ko'chirish. apply:false — faqat sanaydi (prod qoidasi: avval ko'rsatish). apply:true — `limit` tasini:
// avval blob'ga yozadi, keyin Candidate'da bo'shatadi (to'g'ridan-to'g'ri kolleksiya orqali — ilgak qayta ko'chirmasin).
// Bitta-bitta: Atlas hajmi hech qachon ikki baravar o'smaydi (bir paytda bitta hujjat ikki joyda).
async function move({ apply = false, limit = 100 } = {}) {
  const q = { $or: [{ photo: { $nin: ['', null] } }, { fileData: { $nin: ['', null] } }] };
  const left = await Candidate.countDocuments(q);
  if (!apply) {
    const [s] = await Candidate.aggregate([{ $match: q }, { $group: { _id: null, n: { $sum: 1 },
      photo: { $sum: { $strLenBytes: { $ifNull: ['$photo', ''] } } }, file: { $sum: { $strLenBytes: { $ifNull: ['$fileData', ''] } } } } }]);
    const MB = n => Math.round((n || 0) / 1048576 * 10) / 10;
    return { apply: false, left, photoMB: MB(s && s.photo), fileMB: MB(s && s.file) };
  }
  let moved = 0;
  const rows = await Candidate.find(q, '_id restaurantId id photo fileData').limit(Math.min(Math.max(+limit || 100, 1), 500)).lean();
  for (const c of rows) {
    const set = { at: new Date() };
    if (c.photo) set.photo = c.photo;
    if (c.fileData) set.fileData = c.fileData;
    await CandidateBlob.updateOne({ restaurantId: c.restaurantId, candidateId: c.id }, { $set: set }, { upsert: true });
    await Candidate.collection.updateOne({ _id: c._id }, { $set: { photo: '', fileData: '' } });
    moved++;
  }
  return { apply: true, moved, left: left - moved };
}

module.exports = { photo, file, hasFile, decodePhoto, move, field };
