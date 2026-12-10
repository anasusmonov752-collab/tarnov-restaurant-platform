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
// Rasm keshi (2026-12-10): bepul Atlas kanali cheklangan (~90 KB/s, haftalik trafik chegarasi) — har rasm har safar
// Atlas'dan kelmasin. Server xotirasida 40 MB gacha, eng eskisi chiqadi; rasm almashsa — forget() (Candidate ilgagi)
const PH = new Map(); let phBytes = 0; const PH_MAX = 40 * 1024 * 1024;
function forget(rid, id) { const k = rid + ':' + id, v = PH.get(k); if (v != null) { phBytes -= v.length; PH.delete(k); } }
async function photo(rid, id) {
  const k = rid + ':' + id;
  if (PH.has(k)) { const v = PH.get(k); PH.delete(k); PH.set(k, v); return v; }
  const v = await field(rid, id, 'photo');
  PH.set(k, v); phBytes += v.length;
  while (phBytes > PH_MAX && PH.size) { const [k0, v0] = PH.entries().next().value; PH.delete(k0); phBytes -= v0.length; }
  return v;
}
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

// Eski yozuvlarni ko'chirish — serverda FONDA, BITTADAN (2026-12-10: 50 talik bo'lak 90 s da yiqildi — har so'rov
// butun 313 MB'ni ko'zdan kechirardi). Ro'yxat faqat _id indeksidan (hujjat o'qilmaydi), keyin har nomzod alohida:
// avval blob'ga yoziladi, keyin Candidate'da bo'shatiladi (to'g'ridan-to'g'ri kolleksiya — ilgak qayta ko'chirmasin).
// Bir paytda bitta hujjat ikki joyda — Atlas hajmi o'smaydi. Holat xotirada (JOB); server qayta ishga tushsa — qaytadan
// boshlanadi, ko'chganlari o'tkazib yuboriladi.
const JOB = { stop: false, running: false, total: 0, checked: 0, moved: 0, failed: 0, startedAt: null, endedAt: null, error: '', ms: null, first: 0 };
const pause = ms => new Promise(r => setTimeout(r, ms));
async function moveOne(_id) {
  const t0 = Date.now();
  const c = await Candidate.findOne({ _id }, 'restaurantId id photo fileData').lean();
  if (!c || (!c.photo && !c.fileData)) return false;
  const t1 = Date.now();
  const set = { at: new Date() };
  if (c.photo) set.photo = c.photo;
  if (c.fileData) set.fileData = c.fileData;
  await CandidateBlob.updateOne({ restaurantId: c.restaurantId, candidateId: c.id }, { $set: set }, { upsert: true });
  const t2 = Date.now();
  await Candidate.collection.updateOne({ _id: c._id }, { $set: { photo: '', fileData: '' } });
  JOB.ms = { read: t1 - t0, blob: t2 - t1, unset: Date.now() - t2, kb: Math.round(((c.photo || '').length + (c.fileData || '').length) / 1024) };
  return true;
}
async function runJob(gapMs) {
  try {
    // Avval javob kutayotgan arizachilar va tanlovdagilar — Mini App ro'yxati aynan ularni o'qiydi (tezlik ertaroq seziladi)
    const Application = require('../models/Application');
    const hot = new Set(await Application.distinct('candidateId', { state: { $nin: ['rejected'] } }));
    const all = (await Candidate.find({}, '_id').hint({ _id: 1 }).lean()).map(x => x._id);
    const hotIds = hot.size ? (await Candidate.find({ id: { $in: [...hot] } }, '_id').lean()).map(x => String(x._id)) : [];
    const hs = new Set(hotIds);
    const ids = hotIds.map(id => all.find(x => String(x) === id)).filter(Boolean).concat(all.filter(x => !hs.has(String(x))));
    JOB.total = ids.length; JOB.first = hotIds.length;
    for (const _id of ids) {
      if (JOB.stop) { JOB.error = 'to\'xtatildi'; break; }
      try { if (await moveOne(_id)) JOB.moved++; } catch (e) { JOB.failed++; JOB.error = e.message.slice(0, 200); }
      JOB.checked++;
      if (gapMs) await pause(gapMs);          // boshqa so'rovlar navbatda qolmasin
    }
  } catch (e) { JOB.error = e.message.slice(0, 200); }
  JOB.running = false; JOB.endedAt = new Date();
}
// apply:false — holat (+ ishlamayotgan bo'lsa qancha qolgani); apply:true — fonda boshlaydi (ishlayotgan bo'lsa — holat)
async function move({ apply = false, gapMs = 40, stop = false } = {}) {
  const state = () => Object.assign({}, JOB);
  if (stop) { JOB.stop = true; return Object.assign({ stopped: true }, state()); }
  if (apply) {
    if (!JOB.running) {
      Object.assign(JOB, { stop: false, running: true, total: 0, checked: 0, moved: 0, failed: 0, startedAt: new Date(), endedAt: null, error: '' });
      runJob(gapMs);                            // kutilmaydi — fonda
    }
    return Object.assign({ apply: true }, state());
  }
  if (JOB.running) return Object.assign({ apply: false }, state());
  const q = { $or: [{ photo: { $nin: ['', null] } }, { fileData: { $nin: ['', null] } }] };
  const [s] = await Candidate.aggregate([{ $match: q }, { $group: { _id: null, n: { $sum: 1 },
    photo: { $sum: { $strLenBytes: { $ifNull: ['$photo', ''] } } }, file: { $sum: { $strLenBytes: { $ifNull: ['$fileData', ''] } } } } }]);
  const MB = n => Math.round((n || 0) / 1048576 * 10) / 10;
  return Object.assign({ apply: false, left: (s && s.n) || 0, photoMB: MB(s && s.photo), fileMB: MB(s && s.file) }, { job: state() });
}
const jobDone = () => !JOB.running;

module.exports = { photo, forget, file, hasFile, decodePhoto, move, field, jobDone, JOB };
