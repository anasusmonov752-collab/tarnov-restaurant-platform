// ── Tashqi vakansiyalar (panel tashqi.html) — services/extVacancies ──
// Yig'ish nomzodga hech narsa ko'rsatmaydi (kutish ro'yxati). Haqiqiy vakansiya faqat agentlik tanlab,
// "Qo'shish" (apply:true) bosganda yaratiladi; apply:false — nima yaratilishini ko'rsatadi.
const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const guard = require('../middleware/agency').agencyAuth;
const ExtVacancy = require('../models/ExtVacancy');
const Restaurant = require('../models/Restaurant');
const Vacancy = require('../models/Vacancy');
const ext = require('../services/extVacancies');
const vac = require('../services/vacancy');
const { publicBase } = require('../utils/publicBase');

const router = express.Router();

const view = x => ({
  id: x.id, source: x.source, url: x.url, category: x.category, status: x.status, role: x.role,
  raw: { title: x.raw.title, org: x.raw.org, district: x.raw.district, phone: x.raw.phone,
    datePosted: x.raw.datePosted, validThrough: x.raw.validThrough, text: String(x.raw.text || '').slice(0, 2500) },
  draft: x.draft, employer: x.employer, aiNote: x.aiNote, dupOf: x.dupOf, error: x.error,
  vacancyId: x.vacancyId, clientId: x.clientId, fetchedAt: x.fetchedAt, hasContact: ext.hasContact(x.employer),
  missing: x.draft ? vac.missing(x.draft) : [],
  salary: x.draft ? vac.salaryText(x.draft, 'uz') : ''
});

// Ro'yxat + yig'ish holati. ?status=new|rejected|imported|skipped|gone
router.get('/', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const status = ['new', 'rejected', 'imported', 'skipped', 'gone'].includes(req.query.status) ? req.query.status : 'new';
  const [rows, counts] = await Promise.all([
    ExtVacancy.find({ agencyId, status }).sort({ 'raw.datePosted': -1, fetchedAt: -1 }).limit(200).lean(),
    ExtVacancy.aggregate([{ $match: { agencyId } }, { $group: { _id: '$status', n: { $sum: 1 } } }])
  ]);
  const J = ext.JOB;
  const ag = await Restaurant.findOne({ id: agencyId }, 'extAuto').lean();
  res.json({
    auto: !!(ag && ag.extAuto), autoMax: ext.AUTO_MAX,
    openExt: await Vacancy.countDocuments({ agencyId, source: 'ext', status: 'open' }),
    items: rows.map(view),
    counts: Object.fromEntries(counts.map(c => [c._id, c.n])),
    pendingDraft: await ExtVacancy.countDocuments({ agencyId, status: 'new', draft: null }),
    job: { running: J.running, startedAt: J.startedAt, finishedAt: J.finishedAt, found: J.found, added: J.added, drafted: J.drafted, imported: J.imported || 0, log: J.log.slice(-5) }
  });
}));

// Avtomatik joylash: { on } — yoqilganda tayyor turganlar ham darhol qo'shiladi
router.post('/auto', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const on = !!(req.body && req.body.on);
  await Restaurant.updateOne({ id: agencyId }, { $set: { extAuto: on } });
  const imported = on ? await ext.autoImport(agencyId) : 0;
  res.json({ auto: on, imported });
}));

// Yig'ishni boshlash (fonda). Javob darhol — holat GET / da
router.post('/collect', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  if (ext.JOB.running) return res.json({ started: false, running: true });
  // { sources: ['clozprof'] } — faqat tanlangan manba (masalan xostess kasb sahifasi); bo'sh — hammasi
  const SRC = ['tg', 'tozaish', 'cloz', 'clozprof'];
  const sources = Array.isArray(req.body && req.body.sources) ? req.body.sources.filter(s => SRC.includes(s)) : [];
  ext.collect(agencyId, sources.length ? { sources } : {}).catch(e => console.error('[EXT] yig\'ish:', e.message));
  res.json({ started: true });
}));

// Qoralamasi tayyor bo'lmaganlarni AI'dan o'tkazish (kvota tugagan bo'lsa).
// { reset:true } — qo'lda tahrirlanmagan yangi/rad etilganlarni qaytadan (AI qoidasi yangilanganda)
router.post('/draft', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  if (ext.JOB.running) return res.json({ started: false, running: true });
  // reset:true — yangi va rad etilganlar (qo'lda tahrirlanmaganlari); reset:'rejected' — faqat rad etilganlar (AI kvotasini
  // tejaydi). Qo'lda kiritilgan kontakt employer'da qoladi (draft() uni saqlaydi)
  const reset = req.body && req.body.reset;
  // reset:'ids' + ids:[...] — aynan shu e'lonlar (qo'lda tahrirlangan bo'lsa ham; kontakt saqlanadi)
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(String).slice(0, 100) : [];
  if (reset === true || reset === 'rejected' || (reset === 'ids' && ids.length)) {
    const q = reset === 'ids' ? { agencyId, id: { $in: ids }, status: { $in: ['new', 'rejected'] } }
      : reset === 'rejected' ? { agencyId, status: 'rejected' }
      : { agencyId, $or: [{ status: 'rejected' }, { status: 'new', edited: { $ne: true } }] };
    await ExtVacancy.updateMany(q, { $set: { draft: null, status: 'new', aiNote: '', dupOf: '', error: '', tries: 0, updatedAt: new Date() } });
  }
  ext.JOB.running = true;
  ext.draftAll(agencyId).catch(e => console.error('[EXT] qoralama:', e.message)).finally(() => { ext.JOB.running = false; ext.JOB.finishedAt = new Date(); });
  res.json({ started: true });
}));

// Chala tashqi vakansiyalar (maosh/grafik/vazifa yo'q): apply:false — ro'yxat, apply:true — yopish + to'liqlari bilan to'ldirish
router.post('/cleanup', guard, asyncHandler(async (req, res) => {
  res.json(await ext.cleanup(req.user.restaurantId, { apply: !!(req.body && req.body.apply === true) }));
}));

// Qo'shish: { ids:[...], apply } — apply:false nima yaratilishini ko'rsatadi
router.post('/import', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const ids = (Array.isArray(req.body && req.body.ids) ? req.body.ids : []).map(String).slice(0, 60);
  if (!ids.length) return res.status(400).json({ error: 'Vakansiya tanlanmagan' });
  const apply = req.body.apply === true;
  const out = [];
  for (const id of ids) out.push(await ext.importOne(agencyId, id, { apply, appBase: publicBase(req) }));
  res.json({ apply, results: out, created: out.filter(r => r.ok && !r.dry).length });
}));

// Qoralamani qo'lda tuzatish (qo'shishdan oldin): sarlavha, maosh, vazifalar...
router.patch('/:id', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const x = await ExtVacancy.findOne({ agencyId, id: req.params.id });
  if (!x) return res.status(404).json({ error: 'Topilmadi' });
  if (x.status === 'imported') return res.status(409).json({ error: 'Qo\'shilgan — vakansiyani Vakansiyalar bo\'limida tahrirlang' });
  const b = Object.assign({}, req.body || {});
  // Ish beruvchi kontakti (cloz uni yashiradi — agentlik topib kiritadi) va nomi
  if (b.phone !== undefined || b.telegram !== undefined || b.employerName !== undefined) {
    const e = Object.assign({}, x.employer || {});
    if (b.phone !== undefined) e.phone = ext.cleanPhone(b.phone);
    if (b.telegram !== undefined) { const m = /@?([A-Za-z][\w]{3,31})/.exec(String(b.telegram || '')); e.telegram = m ? '@' + m[1] : ''; }
    if (b.employerName !== undefined) e.name = String(b.employerName || '').trim().slice(0, 120);
    x.employer = e; x.markModified('employer');
  }
  delete b.phone; delete b.telegram; delete b.employerName;
  // Faqat qoralama maydoni kelganda: kontakt kiritish qoralamani bo'sh yozuvga aylantirmasin (AI navbatidan chiqib ketardi)
  // va "qo'lda tahrirlangan" belgisini qo'ymasin (qayta tayyorlashda kontakt baribir saqlanadi)
  if (Object.keys(b).length) {
    x.draft = Object.assign({}, x.draft || {}, vac.clean(b, x.draft || {}));
    x.markModified('draft'); x.edited = true;
  }
  // "Kontakt yo'q" deb rad etilgan e'longa kontakt kiritildi — qayta yangi
  if (x.status === 'rejected' && /kontakt/i.test(x.aiNote || '') && ext.hasContact(x.employer)) { x.status = 'new'; x.aiNote = ''; }
  x.updatedAt = new Date();
  await x.save();
  // Avtomatik yoqilgan bo'lsa — to'ldirilgan/kontakt kiritilgan e'lon navbatdagi bo'sh joyga o'zi chiqadi
  const ag = await Restaurant.findOne({ id: agencyId }, 'extAuto').lean();
  if (ag && ag.extAuto) await ext.autoImport(agencyId);
  const fresh = await ExtVacancy.findOne({ agencyId, id: x.id }).lean();
  res.json(view(fresh));
}));

// Rad etish / qaytarish: { status: 'skipped' | 'new' }
router.post('/:id/status', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const st = req.body && req.body.status;
  if (!['skipped', 'new'].includes(st)) return res.status(400).json({ error: 'Holat noto\'g\'ri' });
  const x = await ExtVacancy.findOneAndUpdate({ agencyId, id: req.params.id, status: { $in: ['new', 'skipped', 'rejected'] } },
    { $set: { status: st, updatedAt: new Date() } }, { returnDocument: 'after' }).lean();
  if (!x) return res.status(404).json({ error: 'Topilmadi yoki allaqachon qo\'shilgan' });
  res.json(view(x));
}));

module.exports = router;
