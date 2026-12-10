// ── REJALI VAZIFALAR (tashqi chaqiruv) ──────────────────────
// Render bepul tarifida o'z cron'imiz ishonchsiz (server uxlab qoladi),
// shuning uchun GitHub Actions soatda bir marta shu yerga POST qiladi.
// Himoya: X-Cron-Secret sarlavhasi Render'dagi CRON_SECRET bilan bir xil
// bo'lishi kerak. Sozlanmagan bo'lsa — 503 (hech narsa qilinmaydi).

const express = require('express');
const crypto = require('crypto');
const { asyncHandler } = require('../middleware/errorHandler');
const reminders = require('../services/reminders');
const { publicBase } = require('../utils/publicBase');

const router = express.Router();

function secretOk(req) {
  const want = String(process.env.CRON_SECRET || '');
  const got = String(req.get('X-Cron-Secret') || '');
  if (want.length < 16 || got.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

// Chala anketa eslatmasi. {dry:true} — kimga ketishini ko'rsatadi, yubormaydi.
router.post('/reminders', asyncHandler(async (req, res) => {
  if (!process.env.CRON_SECRET) return res.status(503).json({ error: 'CRON_SECRET sozlanmagan' });
  if (!secretOk(req)) return res.status(401).json({ error: 'Ruxsat yo\'q' });
  const dry = !!(req.body && req.body.dry);
  // Bir vaqtda bittasi: curl --retry 120 s dan uzoq ishlagan chaqiruvni qayta yuborsa,
  // ikkinchisi ishlamaydi (eslatma va tarif xabarlari takrorlanmasin)
  if (!dry && busySince && Date.now() - busySince < 15 * 60e3) return res.json({ busy: true });
  if (!dry) busySince = Date.now();
  try { res.json(await runCron(req, dry)); }
  finally { if (!dry) busySince = 0; }
}));

let busySince = 0;
async function runCron(req, dry) {
  const r = await reminders.run({ appBase: publicBase(req), dry });
  // Suhbat eslatmalari — asosan server ichidagi taymer (server.js), bu zaxira
  if (!dry) {
    try { r.interviews = await require('../services/interviews').tick(new Date(), { appBase: publicBase(req) }); }
    catch (e) { r.interviews = { error: e.message }; }
  }
  // Tariflar: muddati tugaganlar (kreditlar yonadi) va 3 kun qolganlarga eslatma — kunduzi
  if (!dry && !r.quiet) {
    try { r.billing = await require('../services/billing').tick(); }
    catch (e) { r.billing = { error: e.message }; }
  }
  return r;
}

// ── Muqova "afisha" rasmi (2026-12-09): ishlovni GitHub Actions qiladi (scripts/cutout-worker.js, models/Cutout v=2) ──
// Ishchi: navbatni oladi -> asl rasmni yuklaydi -> yuzga qarab kesadi, yorug'ligini tekislaydi -> natijani qaytaradi.
// Faqat CRON_SECRET bilan; logga ism/telefon chiqmaydi (repo ochiq). Eski ishlov (v=1, fonni kesish) qayta ishlanadi.
const Candidate = require('../models/Candidate');
const Cutout = require('../models/Cutout');
const Application = require('../models/Application');
const cronOnly = (req, res, next) => {
  if (!process.env.CRON_SECRET) return res.status(503).json({ error: 'CRON_SECRET sozlanmagan' });
  if (!secretOk(req)) return res.status(401).json({ error: 'Ruxsat yo\'q' });
  next();
};
const verOf = c => c.photoAt || c.createdAt || null;

router.get('/cutouts/todo', cronOnly, asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 40, 1), 200);
  const [cands, cuts, active] = await Promise.all([
    Candidate.find({ hasPhoto: true }, 'id restaurantId photoAt createdAt updatedAt').lean(),
    Cutout.find({}, 'restaurantId candidateId ver v').lean(),
    Application.distinct('candidateId', { state: { $in: ['new', 'seen'] } })
  ]);
  const K = new Map(cuts.map(x => [x.restaurantId + ':' + x.candidateId, x]));
  const act = new Set(active);
  // Faqat arizasi javob kutayotganlar — muqovada faqat ular ko'rinadi (Atlas joyi tor, 2026-12-10)
  const pool = cands.filter(c => act.has(c.id));
  const need = pool.filter(c => {
    const k = K.get(c.restaurantId + ':' + c.id), v = verOf(c);
    return !k || (k.v || 1) < Cutout.MASK_V || (v && (!k.ver || new Date(k.ver) < new Date(v)));
  });
  need.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json({ total: pool.length, done: pool.length - need.length, left: need.length,
    todo: need.slice(0, limit).map(c => ({ rid: c.restaurantId, id: c.id, ver: verOf(c) })) });
}));

router.get('/cutouts/photo/:rid/:id', cronOnly, asyncHandler(async (req, res) => {
  const c = await Candidate.findOne({ restaurantId: req.params.rid, id: req.params.id }, 'photo').lean();
  const m = c && /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.*)$/i.exec(c.photo || '');
  if (!m) return res.status(404).end();
  res.setHeader('Content-Type', m[1]);
  res.send(Buffer.from(m[2], 'base64'));
}));

router.post('/cutouts/:rid/:id', cronOnly, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const state = ['ok', 'fallback', 'error'].includes(b.state) ? b.state : 'error';
  const data = state === 'ok' ? String(b.data || '') : '';
  // Niqob (v=3) — faqat PNG va kichik (~3–8 KB; 120 KB dan katta bo'lsa nimadir noto'g'ri)
  if (state === 'ok' && (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 160000)) {
    return res.status(400).json({ error: 'Rasm noto\'g\'ri yoki juda katta' });
  }
  const exists = await Candidate.exists({ restaurantId: req.params.rid, id: req.params.id });
  if (!exists) return res.status(404).json({ error: 'Nomzod topilmadi' });
  await Cutout.updateOne({ restaurantId: req.params.rid, candidateId: req.params.id },
    { $set: { ver: b.ver ? new Date(b.ver) : null, v: Math.max(1, Math.min(9, parseInt(b.v, 10) || 1)), state, reason: String(b.reason || '').slice(0, 40), data,
      w: +b.w || 0, h: +b.h || 0, createdAt: new Date() } }, { upsert: true });
  res.json({ ok: true, state });
}));

module.exports = router;
