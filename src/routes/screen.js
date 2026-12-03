// ── AI SARALASH — panel /saralash.html (services/aiScreen) ──
// Hamma arizalar bitta navbatda: AI har arizani o'z vakansiyasi bo'yicha baholaydi (1–10), HR qarorni ko'rib
// "Bajarish"ni bosadi — mijozga tavsiya / zaxira / rad va har nomzodga BITTA xabar. apply:false — avval ko'rinish.
const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const Restaurant = require('../models/Restaurant');
const scr = require('../services/aiScreen');
const { publicBase } = require('../utils/publicBase');

const router = express.Router();
const guard = require('../middleware/agency').agencyAuth;
const OPEN = ['new', 'seen'];
const DECISIONS = ['fit', 'reserve', 'reject', 'review'];

router.get('/', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  // Yashirilgan (listed:false) — taymer ham baholamaydi (aiScreen.tick), navbatda abadiy "baholanmoqda" turmasin
  const vs = await Vacancy.find({ agencyId, status: { $ne: 'closed' }, listed: { $ne: false } }, 'id title clientId requirements minExp schedule shift isTest').lean();
  const VB = Object.fromEntries(vs.map(v => [v.id, v]));
  const cls = await Client.find({ agencyId, id: { $in: [...new Set(vs.map(v => v.clientId))] } }, 'id name managed note isTest').lean();
  const CB = Object.fromEntries(cls.map(c => [c.id, c]));
  const apps = await Application.find({ agencyId, state: { $in: OPEN }, vacancyId: { $in: vs.map(v => v.id) } },
    'id candidateId vacancyId clientId createdAt contactedAt recommendedAt reserveAt ai isTest').sort({ createdAt: -1 }).limit(3000).lean();
  const since = new Date(Date.now() - 7 * 864e5);
  const actedRows = await Application.aggregate([
    { $match: { agencyId, 'ai.actedAt': { $gte: since } } },
    { $group: { _id: '$ai.acted', n: { $sum: 1 } } }]);
  const todo = apps.filter(a => !(a.ai && a.ai.actedAt));
  const cands = await Candidate.find({ restaurantId: agencyId, id: { $in: [...new Set(todo.map(a => a.candidateId))] } },
    'id fullName phone tgChatId tgState desiredPosition age location isTest hasPhoto photoAt source').lean();
  const KB = Object.fromEntries(cands.map(c => [c.id, c]));
  const eff = a => scr.effective(a);
  const sum = { pending: 0, fit: 0, reserve: 0, reject: 0, review: 0, failed: 0 };
  const byVac = {};
  const items = [];
  for (const a of todo) {
    const d = a.ai && a.ai.at ? eff(a) : (a.ai && a.ai.tries >= 3 ? 'failed' : 'pending');
    sum[d] = (sum[d] || 0) + 1;
    const bv = byVac[a.vacancyId] = byVac[a.vacancyId] || { id: a.vacancyId, pending: 0, fit: 0, reserve: 0, reject: 0, review: 0, failed: 0 };
    bv[d] = (bv[d] || 0) + 1;
    const c = KB[a.candidateId] || {};
    const v = VB[a.vacancyId] || {};
    items.push({ appId: a.id, decision: d, candidateId: a.candidateId, name: c.fullName || '', phone: c.phone || '',
      inBot: !!(c.tgChatId && !['blocked', 'stopped'].includes(c.tgState)), wanted: c.desiredPosition || '', age: c.age || null,
      photo: !!c.hasPhoto, photoAt: c.photoAt || null, location: c.location || '', source: c.source || '',
      vacancyId: a.vacancyId, vacancy: v.title || '', client: (CB[v.clientId] || {}).name || '', managed: require('../services/vacancy').isManaged(CB[v.clientId]),
      at: a.createdAt, contacted: !!a.contactedAt, test: !!a.isTest,
      ai: a.ai && a.ai.at ? { score: a.ai.score, decision: a.ai.decision, final: a.ai.final || '', reason: a.ai.reason, reqIdx: a.ai.reqIdx,
        req: a.ai.reqIdx >= 0 ? require('../services/vacancy').reqsFor(v, 'uz')[a.ai.reqIdx] || '' : '',
        exp: a.ai.exp, sched: a.ai.sched, reqs: a.ai.reqs, summary: a.ai.summary, guard: a.ai.guard, at: a.ai.at, by: a.ai.by || '' } : null,
      err: (a.ai && a.ai.err) || '' });
  }
  const ag = await Restaurant.findOne({ id: agencyId }, 'aiScreenAuto aiScreenAutoAt').lean();
  res.json({
    auto: !!(ag && ag.aiScreenAuto), autoAt: (ag && ag.aiScreenAutoAt) || null,
    aiReady: require('../services/ai').isConfigured(),
    sum, acted7: Object.fromEntries(actedRows.map(r => [r._id, r.n])),
    vacancies: Object.values(byVac).map(b => Object.assign(b, { title: (VB[b.id] || {}).title || '', client: (CB[(VB[b.id] || {}).clientId] || {}).name || '' }))
      .sort((x, y) => (y.fit + y.reserve + y.reject + y.review + y.pending) - (x.fit + x.reserve + x.reject + x.review + x.pending)),
    items
  });
}));

// Bajarish: { appIds, apply } — apply:false har nomzodga boradigan matnni ko'rsatadi
router.post('/act', guard, asyncHandler(async (req, res) => {
  const ids = (Array.isArray(req.body && req.body.appIds) ? req.body.appIds : []).map(String).slice(0, 500);
  if (!ids.length) return res.status(400).json({ error: 'Ariza tanlanmagan' });
  res.json(await scr.act(req.user.restaurantId, ids, { apply: req.body.apply === true, appBase: publicBase(req) }));
}));

// HR qarorni o'zgartiradi: { appId, decision: fit|reserve|reject|review|'' (AI'nikiga qaytish), reason? }
router.post('/decide', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const b = req.body || {};
  const d = String(b.decision || '');
  if (d && !DECISIONS.includes(d)) return res.status(400).json({ error: 'Noto\'g\'ri qaror' });
  const set = { 'ai.final': d, 'ai.finalBy': req.user.email || req.user.id || 'hr' };
  if (d === 'reject') {
    const reason = String(b.reason || '');
    const a0 = await Application.findOne({ agencyId, id: String(b.appId) }, 'ai').lean();
    const have = a0 && a0.ai && scr.REASONS.includes(a0.ai.reason) && (a0.ai.reason !== 'req' || a0.ai.reqIdx >= 0);
    if (!have && !scr.REASONS.filter(r => r !== 'req').includes(reason)) return res.status(400).json({ error: 'Rad sababini tanlang' });
    if (reason) Object.assign(set, { 'ai.reason': reason, 'ai.reqIdx': -1 });
  }
  const a = await Application.findOneAndUpdate({ agencyId, id: String(b.appId), state: { $in: OPEN }, 'ai.actedAt': null },
    { $set: set }, { new: true }).lean();
  if (!a) return res.status(404).json({ error: 'Ariza topilmadi yoki allaqachon hal qilingan' });
  res.json({ ok: true, decision: scr.effective(a), reason: a.ai.reason });
}));

// Qayta baholash (nomzod profili yangilangan bo'lsa): { appIds } — darhol, 6 nomzodgacha
router.post('/rescore', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const ids = (Array.isArray(req.body && req.body.appIds) ? req.body.appIds : []).map(String).slice(0, 50);
  const apps = await Application.find({ agencyId, id: { $in: ids }, 'ai.actedAt': null }, 'candidateId').lean();
  const cids = [...new Set(apps.map(a => a.candidateId))].slice(0, 6);
  let n = 0;
  for (const cid of cids) {
    try { n += await scr.screenCandidate(agencyId, cid, { force: true }); }
    catch (e) { return res.status(502).json({ error: 'AI javob bermadi — keyinroq urinib ko\'ring', done: n }); }
  }
  res.json({ ok: true, done: n });
}));

// Navbatni hozir baholash (taymerni kutmasdan): 8 nomzodgacha
// { reset:true } — AI xatosi (masalan sxema) tufayli urinishi tugaganlarni qayta navbatga (faqat ai.* maydonlari)
router.post('/run', guard, asyncHandler(async (req, res) => {
  let reset = 0;
  if (req.body && req.body.reset === true) {
    const r = await Application.updateMany({ agencyId: req.user.restaurantId, 'ai.at': null, 'ai.tries': { $gt: 0 } },
      { $set: { 'ai.tries': 0, 'ai.err': '' } });
    reset = r.modifiedCount || 0;
  }
  res.json(Object.assign({ reset }, await scr.tick({ perTick: 8 })));
}));

// Lokal baholash (Claude Code): navbatdagi nomzodlar faktlari — AI ko'radigan aynan shu JSON
router.get('/facts', guard, asyncHandler(async (req, res) => {
  res.json({ items: await scr.pendingFacts(req.user.restaurantId, { limit: Math.min(40, +req.query.limit || 10), redo: req.query.redo === '1' }) });
}));
// { items: [{ appId, score, exp, sched, reqs, reason, reqIdx, dataGap, summary }] } — settle bilan tekshirib yoziladi
router.post('/score', guard, asyncHandler(async (req, res) => {
  const items = Array.isArray(req.body && req.body.items) ? req.body.items.slice(0, 200) : [];
  res.json({ ok: true, saved: await scr.saveScores(req.user.restaurantId, items, { by: 'claude' }) });
}));
// { local:true } — Gemini baholamaydi, Claude Code baholaydi
router.post('/mode', guard, asyncHandler(async (req, res) => {
  const local = !!(req.body && req.body.local === true);
  await Restaurant.updateOne({ id: req.user.restaurantId }, { $set: { aiScreenLocal: local } });
  res.json({ ok: true, local });
}));

// Avtomatik bajarish: { on } — yoqilgan vaqtdan keyin baholanganlar o'zi bajariladi
router.post('/auto', guard, asyncHandler(async (req, res) => {
  const on = !!(req.body && req.body.on === true);
  await Restaurant.updateOne({ id: req.user.restaurantId }, { $set: { aiScreenAuto: on, aiScreenAutoAt: on ? new Date() : null } });
  res.json({ ok: true, auto: on });
}));

// ── Videotanishuvlar (services/videoIntro) — panel /video.html: tasdiqlash navbati ──
router.get('/videos', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const status = ['pending', 'ok', 'rejected'].includes(req.query.status) ? req.query.status : 'pending';
  const rows = await Candidate.find({ restaurantId: agencyId, 'videoIntro.fileId': { $ne: '' }, 'videoIntro.status': status },
    'id fullName phone age rawText birthDate desiredPosition location hasPhoto photoAt videoIntro tgChatId').sort({ 'videoIntro.at': -1 }).limit(200).lean();
  const counts = Object.fromEntries(await Promise.all(['pending', 'ok', 'rejected'].map(async s =>
    [s, await Candidate.countDocuments({ restaurantId: agencyId, 'videoIntro.fileId': { $ne: '' }, 'videoIntro.status': s })])));
  const apps = await Application.aggregate([{ $match: { agencyId, candidateId: { $in: rows.map(c => c.id) } } },
    { $group: { _id: '$candidateId', n: { $sum: 1 } } }]);
  const AN = Object.fromEntries(apps.map(a => [a._id, a.n]));
  const mediaToken = require('../utils/mediaToken');
  res.json({ counts, items: rows.map(c => ({ id: c.id, name: c.fullName || '', phone: c.phone || '', age: scr.ageOf(c),
    wanted: c.desiredPosition || '', location: c.location || '', photo: !!c.hasPhoto, photoAt: c.photoAt || null, apps: AN[c.id] || 0,
    video: { dur: c.videoIntro.dur, at: c.videoIntro.at, status: c.videoIntro.status, rejectWhy: c.videoIntro.rejectWhy, kind: c.videoIntro.kind },
    url: mediaToken.url(c.id, c.videoIntro.uniqueId || String(+new Date(c.videoIntro.at))) })) });
}));
router.post('/videos/:id/review', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const r = await require('../services/videoIntro').review({ agencyId: req.user.restaurantId, candidateId: req.params.id,
    ok: b.ok === true, why: String(b.why || ''), by: req.user.email || req.user.id || 'hr' });
  if (!r.ok) return res.status(400).json({ error: r.error });
  res.json({ ok: true });
}));

module.exports = router;
