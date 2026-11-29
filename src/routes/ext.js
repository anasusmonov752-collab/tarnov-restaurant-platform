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

// ── Potensial mijozlar (2026-11-29, Anas): arizasi bor tashqi ish beruvchilar — taklif matni + havola ──
// Bot ish beruvchiga birinchi yoza olmaydi (Telegram qoidasi) — matnni agentlik o'z Telegrami/SMS orqali yuboradi.
// Havola bosilsa: mijoz faol, 3 ta bepul nomzod, Mini App shu vakansiya arizalarida (routes/telegram client_).
const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Client = require('../models/Client');
const I18N = require('../../public/js/th-i18n');
const Shortlist = require('../models/Shortlist');
const interviews = require('../services/interviews');
const shortlistSvc = require('../services/shortlist');
router.get('/leads', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const clients = (await Client.find({ agencyId, status: { $ne: 'blocked' }, isTest: { $ne: true } },
    'id name phone note status managed tgChatId invitedAt').lean()).filter(c => vac.isManaged(c));
  const ids = clients.map(c => c.id);
  const apps = await Application.find({ agencyId, clientId: { $in: ids }, isTest: { $ne: true } }, 'clientId vacancyId state').lean();
  const vacs = await Vacancy.find({ agencyId, clientId: { $in: ids } }, 'id clientId title status').lean();
  // Mijoz "Suhbatga chaqirish" bosgan nomzodlar — HR bilan gaplashadi va vaqtni shu yerda kiritadi
  const sls = await Shortlist.find({ agencyId, clientId: { $in: ids } }, 'id clientId vacancyId summary items').lean();
  const pairs = sls.flatMap(s => (s.items || []).map(i => [s, i]));
  const kc = await Candidate.find({ restaurantId: agencyId, id: { $in: [...new Set(pairs.map(p => p[1].candidateId))] } },
    'id fullName phone role desiredPosition experienceYears age location publicCode tgChatId tgState').lean();
  const ivs = {};
  for (const c of clients) Object.assign(ivs, await interviews.latestFor(agencyId, c.id, pairs.filter(p => p[0].clientId === c.id).map(p => [p[0].id, p[1].candidateId])));
  const picksOf = cid => pairs.filter(p => p[0].clientId === cid).map(([s, i]) => {
    const k = kc.find(x => x.id === i.candidateId) || {};
    return { shortlistId: s.id, candidateId: i.candidateId, state: i.state, reason: i.reason || '', interviewAt: i.interviewAt || null,
      vacancy: (vacs.find(v => v.id === s.vacancyId) || {}).title || s.summary || '',
      name: k.fullName || '', phone: k.phone || '', role: k.role || '', code: k.publicCode || '',
      exp: k.experienceYears || 0, age: k.age || null, location: k.location || '',
      bot: interviews.reachable(k), interview: ivs[s.id + ':' + i.candidateId] || null };
  }).sort((x, y) => LEAD_ORDER.indexOf(x.state) - LEAD_ORDER.indexOf(y.state));
  const rows = clients.map(c => {
    const a = apps.filter(x => x.clientId === c.id);
    const tgm = /Telegram:\s*(@\w{4,})/.exec(c.note || '');
    const picks = picksOf(c.id);
    return {
      id: c.id, name: c.name, phone: c.phone || '', telegram: tgm ? tgm[1] : '',
      linked: !!c.tgChatId, invitedAt: c.invitedAt, credits: c.credits || 0,
      apps: a.length, waiting: a.filter(x => !['shortlisted', 'rejected'].includes(x.state)).length,
      picked: a.filter(x => x.state === 'shortlisted').length,
      todo: picks.filter(p => LEAD_TODO.includes(p.state)).length, picks,
      vacancies: vacs.filter(v => v.clientId === c.id && v.status === 'open').map(v => v.title)
    };
  }).filter(r => r.apps > 0 || r.picks.length)
    .sort((x, y) => (y.todo - x.todo) || (y.waiting - x.waiting) || (y.apps - x.apps));
  res.json({ items: rows });
}));

// Tanlangan nomzod holatlari tartibi: avval HR qilishi kerak bo'lganlar
const LEAD_TODO = ['selected', 'contacting', 'candidate_ok'];
const LEAD_ORDER = [...LEAD_TODO, 'revealed', 'interview', 'hired', 'not_fit', 'candidate_no', 'refunded'];

// HR nomzod bilan gaplashib vaqtni kelishdi: kontakt ochiladi (-1 nomzod), nomzodga botda tasdiq
// (Telegramda bo'lsa), mijozga bitta xabar — kim, telefon, qachon, qayerda. Qoida — interviews.agencySchedule
router.post('/leads/:clientId/schedule', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const b = req.body || {};
  const sl = await Shortlist.findOne({ agencyId, id: String(b.shortlistId || ''), clientId: req.params.clientId }, 'id').lean();
  if (!sl) return res.status(404).json({ error: 'Tanlov topilmadi' });
  try {
    const iv = await interviews.agencySchedule({ agencyId, shortlistId: sl.id, candidateId: String(b.candidateId || ''),
      at: b.at, address: String(b.address || ''), appBase: publicBase(req) });
    res.json({ ok: true, interview: iv });
  } catch (e) { res.status(e.status || 400).json({ error: e.message }); }
}));

// Nomzod bu ishga rozi bo'lmadi (HR qo'ng'iroq qildi): nomzod yechilmaydi, mijozga qisqa xabar
router.post('/leads/:clientId/decline', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const b = req.body || {};
  const sl = await Shortlist.findOne({ agencyId, id: String(b.shortlistId || ''), clientId: req.params.clientId }, 'id').lean();
  if (!sl) return res.status(404).json({ error: 'Tanlov topilmadi' });
  const candidateId = String(b.candidateId || '');
  const reason = require('../data/pipeline').CAND_REASON_KEYS.includes(b.reason) ? b.reason : 'other';
  try {
    await shortlistSvc.setItemState({ agencyId, shortlistId: sl.id, candidateId, state: 'candidate_no', reason });
  } catch (e) { return res.status(400).json({ error: e.message }); }
  const c = await Client.findOne({ agencyId, id: req.params.clientId }).lean();
  let clientNotified = false;
  if (c && c.tgChatId) {
    const k = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'role publicCode').lean();
    const L = I18N.resolve(c.lang, c.tgLang);
    const who = [k && k.role ? I18N.t(L, 'role.' + k.role) : '', k && k.publicCode ? k.publicCode : ''].filter(Boolean).join(' · ');
    const tg = require('../services/telegram');
    const base = publicBase(req);
    await tg.sendMessage(tg.platformToken(), c.tgChatId, I18N.t(L, 'ivx.cAgNo', { n: who ? ' (' + who + ')' : '' }),
      base ? { reply_markup: { inline_keyboard: [[{ text: I18N.t(L, 'ivx.cOpen'), web_app: { url: base + '/miniapp.html' } }]] } } : {})
      .then(() => { clientNotified = true; }, e => console.error('[EXT] rad xabari:', e.message));
  }
  res.json({ ok: true, clientNotified });
}));

router.post('/leads/:clientId/invite', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const c = await Client.findOne({ agencyId, id: req.params.clientId });
  if (!c || !vac.isManaged(c)) return res.status(404).json({ error: 'Potensial mijoz topilmadi' });
  const tg = require('../services/telegram');
  if (!tg.isPlatformReady()) return res.status(400).json({ error: 'Bot sozlanmagan' });
  if (!c.tgLinkToken) c.tgLinkToken = require('../services/botRelay').makeToken();
  c.invitedAt = new Date();
  await c.save();
  const link = tg.deepLink(await tg.platformUsername(), 'client_' + c.tgLinkToken);
  const apps = await Application.find({ agencyId, clientId: c.id, state: { $nin: ['shortlisted', 'rejected'] }, isTest: { $ne: true } },
    'candidateId vacancyId').sort({ createdAt: -1 }).limit(20).lean();
  const cands = await Candidate.find({ restaurantId: agencyId, id: { $in: apps.map(a => a.candidateId) } },
    'id role desiredPosition experienceYears age location').lean();
  const v = apps[0] && await Vacancy.findOne({ agencyId, id: apps[0].vacancyId }, 'title role shift ru').lean();
  // Nomzod qatori — ism va telefonsiz (kontakt Mini App'da, agentlik orqali)
  const line = (lang, k) => '• ' + [I18N.t(lang, 'role.' + (k.role || 'other')),
    k.experienceYears ? I18N.t(lang, 'inv.exp', { n: k.experienceYears }) : I18N.t(lang, 'inv.noExp'),
    k.age ? I18N.t(lang, 'inv.age', { n: k.age }) : '', I18N.place ? I18N.place(k.location || '', lang) : (k.location || '')]
    .filter(Boolean).join(', ');
  const text = lang => I18N.t(lang, 'inv.msg', {
    v: v ? vac.titleFor(v, lang) : '', n: apps.length,
    x: cands.slice(0, 5).map(k => line(lang, k)).join('\n') + (cands.length > 5 ? '\n' + I18N.t(lang, 'inv.more', { n: cands.length - 5 }) : ''),
    link
  });
  const tgm = /Telegram:\s*(@\w{4,})/.exec(c.note || '');
  res.json({ link, phone: c.phone || '', telegram: tgm ? tgm[1] : '', text: { uz: text('uz'), ru: text('ru') } });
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
