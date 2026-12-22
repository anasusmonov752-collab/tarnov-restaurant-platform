// ── VAKANSIYALAR (agentlik tomoni) ───────────────────────────
// Siz barcha mijozlarning vakansiyalarini ko'rasiz: kim nima qidiryapti,
// qaysi biri eskirgan, qaysi biriga nomzod kerak.
//
// Mijoz o'z vakansiyasini Mini App'dan boshqaradi (/api/ma/vacancies).

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { auth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const Shortlist = require('../models/Shortlist');
const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const vac = require('../services/vacancy');
const appLife = require('../services/appLife');
const matchScore = require('../services/matchScore');
const I18N = require('../../public/js/th-i18n');
const jobPost = require('../services/jobPost');
const Restaurant = require('../models/Restaurant');
const { publicBase } = require('../utils/publicBase');

const router = express.Router();
// Faqat TalentHub agentligi (middleware/agency — o'tish rejimi bilan)
const guard = require('../middleware/agency').agencyAuth;

// ── Ro'yxat ──
router.get('/', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const q = { agencyId };
  if (req.query.status) q.status = req.query.status;
  if (req.query.clientId) q.clientId = req.query.clientId;

  const rows = await Vacancy.find(q).sort({ createdAt: -1 }).limit(200).lean();
  if (!rows.length) return res.json([]);

  // Mijoz nomlari bitta so'rovda
  const ids = [...new Set(rows.map(r => r.clientId))];
  const clients = await Client.find({ agencyId, id: { $in: ids } }, 'id name location').lean();
  const byId = Object.fromEntries(clients.map(c => [c.id, c]));

  // Tanlov va ariza sanog'i — bitta so'rovdan ikkitasi
  const vids = rows.map(r => r.id);
  const [slRows, appRows] = await Promise.all([
    Shortlist.aggregate([
      { $match: { agencyId, vacancyId: { $in: vids } } },
      { $group: { _id: '$vacancyId', n: { $sum: 1 } } }
    ]),
    Application.aggregate([
      { $match: { agencyId, vacancyId: { $in: vids } } },
      { $group: { _id: { v: '$vacancyId', s: '$state' }, n: { $sum: 1 } } }
    ])
  ]);
  const slMap = Object.fromEntries(slRows.map(c => [c._id, c.n]));

  // Ko'rilmagan ariza alohida — siz shuni birinchi ko'rishingiz kerak
  const appMap = {};
  for (const r of appRows) {
    const v = r._id.v;
    appMap[v] = appMap[v] || { total: 0, fresh: 0 };
    appMap[v].total += r.n;
    if (r._id.s === 'new') appMap[v].fresh += r.n;
  }

  res.json(rows.map(v => vac.full(v, {
    clientName: (byId[v.clientId] || {}).name || 'Noma\'lum',
    clientLocation: (byId[v.clientId] || {}).location || '',
    shortlists: slMap[v.id] || 0,
    apps: (appMap[v.id] || {}).total || 0,
    appsNew: (appMap[v.id] || {}).fresh || 0
  })));
}));

// ══ ARIZALAR — HAMMA VAKANSIYALAR BO'YICHA BITTA QUTI ══
// (/:id dan OLDIN — aks holda 'applications' id deb o'qiladi)
// Ilgari arizani ko'rish uchun har vakansiyani alohida ochish kerak edi
// va agentlikka faqat Telegram xabari kelardi. Bu yerda: kim, qaysi
// vakansiyaga, qachon, ko'rildimi, bog'lanildimi, qaysi bosqichda.
// tab: new — hali bog'lanilmagan, work — jarayonda, done — yakunlangan
const DAY = 864e5;
function inboxScore(c, v, scr) {
  if (!c || !v) return { score: null, scoreWhy: [] };
  const r = matchScore.score(c, v, scr || {});
  return { score: r.score, scoreWhy: r.parts.map(p => (p.ok === true ? '✓ ' : p.ok === false ? '✗ ' : '• ') + I18N.t('uz', 'ms.' + p.k, p.v)) };
}

router.get('/applications/inbox', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  // 2026-12-06: 1000 lik chegara 30-noyabrdan oldingi ~600 arizani yashirib qo'ygan edi (bazada 1597, anketadan
  // keyin har odam 4–13 ishga yuborilgan). Ariza yengil (~1 KB) — hammasi yuklanadi; 5000 — faqat xotira himoyasi,
  // oshsa sahifa "eng yangi N ta" deb ochiq aytadi (truncated)
  const CAP = 5000;
  const apps = await Application.find({ agencyId }).sort({ createdAt: -1 }).limit(CAP + 1).lean();
  const truncated = apps.length > CAP;
  if (truncated) apps.length = CAP;
  const [cands, vs, sls] = await Promise.all([
    Candidate.find({ restaurantId: agencyId, id: { $in: [...new Set(apps.map(a => a.candidateId))] } },
      'id publicCode fullName phone role desiredPosition experienceYears experienceMonths salaryExpectation shift age location source channel phoneVerifiedAt hasPhoto tgState tgUsername updatedAt createdAt languages voiceIntro.dur videoIntro.status ' +
      // Qo'ng'iroq rejimidagi "Nomzod" kartasi: ta'lim, jins, ish tarixi (hammasi), qachondan chiqa oladi
      'education gender workNone startWhen workHistory.position workHistory.company workHistory.period').lean(),
    Vacancy.find({ agencyId, id: { $in: [...new Set(apps.map(a => a.vacancyId))] } },
      'id title clientId venue role status minExp minAge maxAge languages schedule requirements headcount salaryNego salaryFrom salaryTo salaryPeriod salaryCurrency location shift').lean(),
    Shortlist.find({ agencyId, id: { $in: apps.map(a => a.shortlistId).filter(Boolean) } }, 'id items').lean()
  ]);
  const clients = await Client.find({ agencyId, id: { $in: [...new Set(vs.map(v => v.clientId))] } }, 'id name status').lean();
  const C = Object.fromEntries(cands.map(x => [x.id, x])), V = Object.fromEntries(vs.map(x => [x.id, x]));
  const K = Object.fromEntries(clients.map(x => [x.id, x])), S = Object.fromEntries(sls.map(x => [x.id, x]));

  const now = Date.now();
  const items = apps.map(a => {
    const sl = S[a.shortlistId];
    const item = sl ? (sl.items || []).find(i => i.candidateId === a.candidateId) : null;
    const life = appLife.stepsFor(a, item);
    const v = V[a.vacancyId] || {};
    const decided = a.state === 'shortlisted' || a.state === 'rejected';
    // Vakansiya yopilgan (yoki o'chirilgan) — ariza "Yakunlangan"da, sanoqqa kirmaydi.
    // Nomzodga xabar YUBORILMAYDI, yozuv o'zgarmaydi (Anas, 2026-11-17: eski 28 ta ariza)
    const closed = !v.id || !['open', 'paused'].includes(v.status);
    const tab = life.final || closed ? 'done' : (!a.contactedAt && !decided ? 'new' : 'work');
    return {
      id: a.id, vacancyId: a.vacancyId, state: a.state, message: a.message,
      // Saralash filtrlari (Arizalar, 2026-12-06): bot savoliga ovozli javob bergan
      voice: !!(a.screen && a.screen.voiceFileId),
      createdAt: a.createdAt, contactedAt: a.contactedAt, agencySeenAt: a.agencySeenAt, decidedAt: a.decidedAt || null,
      unseen: !a.agencySeenAt && !decided && !closed, closed,
      // Javobsiz: hali bog'lanilmagan va qaror yo'q — 24 soatdan oshsa sariq
      waitingMs: tab === 'new' ? now - new Date(a.createdAt).getTime() : 0,
      tab, stage: life.stage,
      stageLabel: closed && !life.final ? 'Vakansiya yopilgan' : life.stageLabel,
      tone: closed && !life.final ? 'no' : life.tone,
      vacancy: { id: v.id, title: v.title || 'Vakansiya o\'chirilgan', venue: v.venue || '' },
      client: { id: v.clientId, name: (K[v.clientId] || {}).name || '', status: (K[v.clientId] || {}).status || '' },
      candidate: C[a.candidateId] || null,
      // Moslik bali — mijoz Mini App'idagi bilan BIR XIL (services/matchScore), sabablari bilan
      ...inboxScore(C[a.candidateId], V[a.vacancyId], a.screen)
    };
  });
  const count = t => items.filter(x => x.tab === t).length;
  res.json({
    items, truncated,
    // Har restoranning o'z talablari (Arizalar: talablar kartasi va har talab bo'yicha tekshiruv, 2026-12-06)
    vacancies: Object.fromEntries(vs.map(v => [v.id, { id: v.id, title: v.title, client: (K[v.clientId] || {}).name || '', clientStatus: (K[v.clientId] || {}).status || '',
      status: v.status, minExp: v.minExp, minAge: v.minAge, maxAge: v.maxAge, languages: v.languages || [], shift: v.shift || '', schedule: v.schedule || '',
      location: v.location || '', requirements: v.requirements || [], headcount: v.headcount || 1, salaryFrom: v.salaryFrom, salaryTo: v.salaryTo,
      salaryPeriod: v.salaryPeriod || 'month', salaryCurrency: v.salaryCurrency || 'uzs', salaryNego: !!v.salaryNego }])),
    counts: { new: count('new'), work: count('work'), done: count('done'), all: items.length,
              unseen: items.filter(x => x.unseen).length,
              waitingOld: items.filter(x => x.waitingMs > DAY).length }
  });
}));

// Ko'rildi (kartani ochganda) va bog'lanildi ("Qo'ng'iroq qildim") —
// faqat birinchi marta yoziladi. Nomzod "ko'rib chiqildi / HR bog'landi"ni
// sana bilan ko'radi (appLife.stepsFor).
router.post('/applications/:appId/:mark(seen|contacted)', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const field = req.params.mark === 'seen' ? 'agencySeenAt' : 'contactedAt';
  const set = { [field]: new Date() };
  const a = await Application.findOneAndUpdate({ agencyId, id: req.params.appId, [field]: null }, { $set: set }, { new: true });
  if (!a && !await Application.exists({ agencyId, id: req.params.appId })) return res.status(404).json({ error: 'Ariza topilmadi' });
  // Bog'lanildi — ko'rildi ham (ochmasdan qo'ng'iroq qilingan bo'lishi mumkin)
  if (field === 'contactedAt') {
    await Application.updateOne({ agencyId, id: req.params.appId, agencySeenAt: null }, { $set: { agencySeenAt: new Date() } });
    // Nomzodning o'zi ham "bog'lanilgan" (contactLog) — aks holda anketa nomzodi Qo'ng'iroqlar
    // ro'yxatida va "Anketadan" bo'limida hali kutayotgandek turardi
    const one = a || await Application.findOne({ agencyId, id: req.params.appId }, 'candidateId').lean();
    if (one) await require('../services/contactLog').contacted(agencyId, [one.candidateId]);
  }
  res.json({ ok: true });
}));

// ══ KANAL (services/jobPost) — /:id dan OLDIN ═════════════════
// Vakansiyalar avtomatik chiqadigan Telegram kanal. Bot kanalda "xabar
// joylash" huquqli admin bo'lishi kerak — saqlashda tekshiriladi.
router.get('/channel', guard, asyncHandler(async (req, res) => {
  const ag = await Restaurant.findOne({ id: req.user.restaurantId }, 'telegram').lean();
  const t = (ag && ag.telegram) || {};
  const posted = await Vacancy.countDocuments({ agencyId: req.user.restaurantId, 'channelPost.postedAt': { $ne: null } });
  res.json({ channel: t.jobChannel || '', title: t.jobChannelTitle || '', auto: t.jobChannelAuto !== false,
    since: t.jobChannelSince || null, posted });
}));

router.put('/channel', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const set = { 'telegram.jobChannelAuto': b.auto !== false };
  const raw = String(b.channel || '').trim();
  if (!raw) {
    Object.assign(set, { 'telegram.jobChannel': '', 'telegram.jobChannelTitle': '', 'telegram.jobChannelSince': null });
  } else {
    const r = await jobPost.checkChannel(raw);
    if (!r.ok) return res.status(400).json({ error: r.error });
    const ag = await Restaurant.findOne({ id: req.user.restaurantId }, 'telegram').lean();
    const t = (ag && ag.telegram) || {};
    Object.assign(set, { 'telegram.jobChannel': r.chatId, 'telegram.jobChannelTitle': r.title,
      // Kanal yangi ulansa (yoki boshqasiga almashsa) — shu paytdan keyingi vakansiyalar o'zi chiqadi
      'telegram.jobChannelSince': t.jobChannel === r.chatId && t.jobChannelSince ? t.jobChannelSince : new Date() });
  }
  await Restaurant.updateOne({ id: req.user.restaurantId }, { $set: set });
  res.json({ ok: true });
}));

// Qo'lda: shu vakansiyani hozir kanalga (eski vakansiyalar uchun ham)
router.post('/:id/channel-post', guard, asyncHandler(async (req, res) => {
  const v = await Vacancy.findOne({ agencyId: req.user.restaurantId, id: req.params.id }).lean();
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });
  const r = await jobPost.post(v, { appBase: publicBase(req) });
  if (!r.ok) return res.status(400).json({ error: r.error });
  res.json(r);
}));

// ── Bitta vakansiya ──
router.get('/:id', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const v = await Vacancy.findOne({ agencyId, id: req.params.id }).lean();
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });

  const client = await Client.findOne({ agencyId, id: v.clientId },
    'id name contactName phone location address about credits').lean();
  res.json(vac.full(v, { client: client || null }));
}));

// ── Vakansiyaga kelgan arizalar ──
// Mijoz anonim ko'radi, SIZ to'liq ko'rasiz: nomzod bilan gaplashish
// sizning ishingiz.
router.get('/:id/applications', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const v = await Vacancy.findOne({ agencyId, id: req.params.id }).lean();
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });

  const apps = await Application.find({ agencyId, vacancyId: v.id })
    .sort({ createdAt: -1 }).limit(200).lean();
  if (!apps.length) return res.json({ vacancy: vac.full(v), items: [] });

  const cands = await Candidate.find(
    { restaurantId: agencyId, id: { $in: apps.map(a => a.candidateId) } },
    'id publicCode fullName phone email role desiredPosition experienceYears age location jobStatus tgState source'
  ).lean();
  const byId = Object.fromEntries(cands.map(c => [c.id, c]));

  res.json({
    vacancy: vac.full(v),
    items: apps.map(a => ({
      id: a.id, state: a.state, message: a.message, reason: a.reason,
      createdAt: a.createdAt, shortlistId: a.shortlistId,
      candidate: byId[a.candidateId] || null
    }))
  });
}));

// ── Arizaga agentlik qarori: tanlovga qo'shish yoki rad etish ──
// Ilgari arizalar oynasi faqat ko'rish uchun edi (2026-10-20 audit).
// Qoida Mini App'dagi bilan bir xil (routes/miniapp.js applications/:action):
// tanlovga — mijozning shu vakansiyadagi ochiq tanloviga ('selected'),
// bo'lmasa yangisi; qaror qabul qilingan arizaga tegilmaydi.
router.post('/:id/applications/:appId/:action', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const act = req.params.action;
  if (!['shortlist', 'reject'].includes(act)) return res.status(400).json({ error: 'Amal noto\'g\'ri' });
  const a = await Application.findOne({ agencyId, vacancyId: req.params.id, id: req.params.appId });
  if (!a) return res.status(404).json({ error: 'Ariza topilmadi' });
  if (a.state === 'shortlisted' || a.state === 'rejected') return res.status(400).json({ error: 'Bu ariza bo\'yicha qaror qabul qilingan' });

  if (act === 'reject') {
    // Qoida bitta joyda (Qo'ng'iroqlar sahifasidagi "Mos emas" ham shu)
    const r = await require('../services/applications').agencyReject({ agencyId, appId: a.id, appBase: publicBase(req),
      why: String((req.body || {}).why || 'unfit') });
    if (!r) return res.status(400).json({ error: 'Bu ariza bo\'yicha qaror qabul qilingan' });
    return res.json({ ok: true, state: r.state });
  }

  const { sl, v } = await shortlistOne(agencyId, a);
  const cand = await Candidate.findOne({ restaurantId: agencyId, id: a.candidateId }, 'id tgChatId tgState lang tgLang').lean();
  await appLife.notify(cand, 'proposed', { vacancy: v, vacTitle: v && v.title, appBase: publicBase(req) });
  res.json({ ok: true, state: a.state, shortlistId: sl.id });
}));

// Arizani mijozning shu vakansiyadagi ochiq tanloviga qo'shadi ('selected'), bo'lmasa yangisini ochadi.
// Xabar yubormaydi — chaqiruvchi yuboradi (bitta ariza — bitta, bir nechta — jamlangan bitta)
async function shortlistOne(agencyId, a) {
  if (!a.agencySeenAt) a.agencySeenAt = new Date();
  const v = await Vacancy.findOne({ agencyId, id: a.vacancyId }).lean();
  let sl = await Shortlist.findOne({ agencyId, clientId: a.clientId, vacancyId: a.vacancyId, status: { $ne: 'done' } });
  if (!sl) {
    sl = await Shortlist.create({ id: uuidv4(), agencyId, clientId: a.clientId, vacancyId: a.vacancyId,
      summary: (v && v.title) || 'Arizalar', items: [], status: 'new' });
  }
  if (!sl.items.some(i => i.candidateId === a.candidateId)) {
    sl.items.push({ candidateId: a.candidateId, state: 'selected' });
    sl.updatedAt = new Date();
    await sl.save();
  }
  a.state = 'shortlisted'; a.shortlistId = sl.id; a.decidedAt = new Date();
  await a.save();
  return { sl, v };
}

// ── Ish stoli: bir odamning bir nechta arizasi bo'yicha BITTA amal, nomzodga BITTA xabar (2026-11-30) ──
// { action: 'shortlist' | 'reject', appIds: [...], why } — bot anketadan keyin 5 tagacha ishga o'zi ariza
// yuboradi; HR har biriga alohida bosib, nomzod 5 ta xabar olmasin
router.post('/applications/bulk', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const b = req.body || {};
  const ids = (Array.isArray(b.appIds) ? b.appIds : []).map(String).slice(0, 20);
  if (!ids.length) return res.status(400).json({ error: 'Ariza tanlanmagan' });
  if (b.action === 'reject') {
    const closed = await require('../services/applications').agencyRejectMany({ agencyId, appIds: ids,
      why: String(b.why || 'unfit'), appBase: publicBase(req) });
    return res.json({ ok: true, done: closed.length });
  }
  if (b.action !== 'shortlist') return res.status(400).json({ error: 'Amal noto\'g\'ri' });
  const apps = await Application.find({ agencyId, id: { $in: ids }, state: { $nin: ['shortlisted', 'rejected'] } });
  const byCand = {};
  for (const a of apps) {
    const { v } = await shortlistOne(agencyId, a);
    (byCand[a.candidateId] = byCand[a.candidateId] || []).push(v || { title: '' });
  }
  for (const [cid, vacs] of Object.entries(byCand)) {
    const cand = await Candidate.findOne({ restaurantId: agencyId, id: cid }, 'id tgChatId tgState lang tgLang').lean();
    if (vacs.length === 1) await appLife.notify(cand, 'proposed', { vacancy: vacs[0], vacTitle: vacs[0].title, appBase: publicBase(req) });
    else await appLife.notifyProposedMany(cand, vacs, { appBase: publicBase(req) });
  }
  res.json({ ok: true, done: apps.length });
}));

// ── Yopilgan vakansiyalarning javobsiz arizalari (bir martalik tozalash) ──
// Qoida avvaldan yopilgan vakansiyalarga ham qo'llanadi: { apply:false } — kimga
// ketishini ko'rsatadi, { apply:true } — yakunlab, nomzodlarga xabar yuboradi.
router.post('/closed-sweep', guard, asyncHandler(async (req, res) => {
  res.json(await appLife.closedSweep(req.user.restaurantId,
    { appBase: publicBase(req), apply: !!(req.body && req.body.apply) }));
}));

// ── Bir nechta vakansiyani yopish — har nomzodga BITTA xabar (2026-12-02) ──
// PATCH bilan bittalab yopilsa har ariza alohida xabar oladi (call-markazlarga bot 4–5 tadan ariza yuborgan —
// 88 kishiga 292 xabar ketardi). { ids, apply:false } — kimga nechta o'rin bo'yicha xabar ketishini ko'rsatadi.
router.post('/close-many', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const ids = (Array.isArray(req.body && req.body.ids) ? req.body.ids : []).map(String).slice(0, 100);
  if (!ids.length) return res.status(400).json({ error: 'Vakansiya tanlanmagan' });
  const vs = await Vacancy.find({ agencyId, id: { $in: ids }, status: { $ne: 'closed' } }, 'id title clientId').lean();
  const apply = req.body.apply === true;
  if (!apply) {
    const apps = await Application.find({ agencyId, vacancyId: { $in: vs.map(v => v.id) }, state: { $in: ['new', 'seen'] } }, 'candidateId').lean();
    const per = {};
    apps.forEach(a => { per[a.candidateId] = (per[a.candidateId] || 0) + 1; });
    return res.json({ apply, vacancies: vs.map(v => v.title), apps: apps.length, people: Object.keys(per).length,
      perPerson: Object.values(per).sort((a, b) => b - a) });
  }
  // Holat to'g'ridan-to'g'ri — closeForVacancy'ni bittalab chaqirmaslik uchun; xabarni closedSweep odam bo'yicha jamlaydi
  await Vacancy.updateMany({ agencyId, id: { $in: vs.map(v => v.id) } }, { $set: { status: 'closed', updatedAt: new Date() } });
  // quiet — "o'rin yopildi" xabari yo'q (Anas, 2026-12-03: "xabar bilan yo'q, yangi vakansiyalarni reklama qilamiz"):
  // arizalar yakunlanadi (vac_closed), nomzodga hech narsa ketmaydi
  if (req.body.quiet === true) {
    let closed = 0;
    for (const v of vs) closed += (await appLife.closeForVacancy(agencyId, v, { quiet: true })).closed;
    return res.json({ closedVacancies: vs.length, closed, notified: 0, quiet: true });
  }
  const r = await appLife.closedSweep(agencyId, { appBase: publicBase(req), apply: true });
  res.json(Object.assign({ closedVacancies: vs.length }, r));
}));

// ── Ruschaga tarjima (AI) — faqat formani to'ldiradi, saqlamaydi ──
router.post('/translate', guard, asyncHandler(async (req, res) => {
  let ru = null;
  try { ru = await vac.translateRu(req.body || {}, req.user.restaurantId); }
  catch (e) { console.warn('[vac.translate]', e.message); }
  if (!ru) return res.status(502).json({ error: 'Tarjima qilinmadi — keyinroq urinib ko\'ring yoki qo\'lda yozing' });
  res.json({ ru });
}));

// ── Yaratish (mijoz nomidan) ──
// Mijoz o'zi ham yarata oladi, lekin telefonda aytsa siz kiritasiz.
router.post('/', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const b = req.body || {};
  const clientId = String(b.clientId || '');

  const client = await Client.findOne({ agencyId, id: clientId });
  if (!client) return res.status(400).json({ error: 'Mijoz topilmadi' });

  const data = vac.clean(b);
  if (!data.title) return res.status(400).json({ error: 'Vakansiya nomi kiritilmadi' });
  // Majburiy maydonlar (vac.missing): HR nomzodni shular bilan solishtiradi
  const miss = vac.missing(Object.assign({ location: client.location || '' }, data), client.name).concat(vac.missingReq(data));
  if (miss.length) return res.status(400).json({ error: 'To\'ldiring: ' + vac.missingText(miss), missing: miss });

  const v = await Vacancy.create(Object.assign({
    id: uuidv4(), agencyId, clientId,
    location: data.location || client.location || ''
  }, data));
  // Ruscha nusxa bo'sh maydonlarga fonda (vac.fillRu — qo'lda yozilgan ruscha ustidan yozilmaydi).
  // Aks holda rus tilidagi nomzod kabinetida "Официант" yonida "Oshpaz (turk taomlari)" chiqardi
  vac.fillRu(v.toObject());
  res.json(vac.full(v));
}));

// ── Tahrirlash ──
router.patch('/:id', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const v = await Vacancy.findOne({ agencyId, id: req.params.id });
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });

  const wasClosed = v.status === 'closed';
  // Forma saqlanganda (nomi bilan keladi) — majburiy maydonlar; holat o'zgartirish (yopish, pauza) tekshirilmaydi
  const next = Object.assign({}, v.toObject(), vac.clean(req.body || {}, v.toObject()));
  if (req.body && req.body.title !== undefined && next.status !== 'closed') {
    const cl = await Client.findOne({ agencyId, id: v.clientId }, 'name').lean();
    const miss = vac.missing(next, cl ? cl.name : '').concat(vac.missingReq(next));
    if (miss.length) return res.status(400).json({ error: 'To\'ldiring: ' + vac.missingText(miss), missing: miss });
  }
  Object.assign(v, vac.clean(req.body || {}, v.toObject()));
  // Qayta ochildi — agentlik o'rin ochiqligini biladi: aks holda eski tasdiq sanasi bilan nomzodga ko'rinmay qolardi
  if (v.status === 'open' && v.isModified('status')) v.confirmedAt = new Date();
  v.updatedAt = new Date();
  await v.save();
  // Yopildi — qaror qilinmagan arizachilarga "o'rin yopildi" (appLife.closeForVacancy)
  if (!wasClosed && v.status === 'closed') await appLife.closeForVacancy(agencyId, v, { appBase: publicBase(req) });
  else if (v.status !== 'closed' && !(req.body && req.body.ru)) vac.fillRu(v.toObject());   // forma ruschani yubormagan bo'lsa
  res.json(vac.full(v));
}));

// ── Tasdiqlash ──
// "Bu o'rin hali ochiqmi?" — soxta e'lonlarga qarshi. Mijoz ham,
// siz ham bosa olasiz.
router.post('/:id/confirm', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const v = await Vacancy.findOneAndUpdate(
    { agencyId, id: req.params.id },
    { $set: { confirmedAt: new Date(), updatedAt: new Date() } },
    { new: true }
  );
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });
  res.json(vac.full(v));
}));

// ── TOP status ── { days (1–30, standart 7), free, off } — nomzod ro'yxatida tepada, "TOP" belgisi bilan
router.post('/:id/top', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const b = req.body || {};
  const days = Math.max(1, Math.min(30, Math.round(+b.days || 7)));
  const set = b.off ? { topUntil: null, topFree: false, updatedAt: new Date() }
    : { topUntil: new Date(Date.now() + days * 864e5), topAt: new Date(), topFree: !!b.free, updatedAt: new Date() };
  const v = await Vacancy.findOneAndUpdate({ agencyId, id: req.params.id, status: { $ne: 'closed' } }, { $set: set }, { new: true });
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi yoki yopilgan' });
  res.json(vac.full(v));
}));

// ── Agentlik tekshirdi ──
// Ish beruvchiga qo'ng'iroq qilib "o'rin ochiq" deb tasdiqlatganda bosiladi.
// Nomzod "TalentHub tekshirgan ✓" belgisini ko'radi — faqat shundan keyin.
// off:true — belgini olib tashlash (xato bosilgan bo'lsa).
router.post('/:id/verify', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const off = !!(req.body && req.body.off);
  const set = off ? { verifiedAt: null, updatedAt: new Date() }
                  : { verifiedAt: new Date(), confirmedAt: new Date(), updatedAt: new Date() };
  const v = await Vacancy.findOneAndUpdate({ agencyId, id: req.params.id }, { $set: set }, { new: true });
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });
  res.json(vac.full(v));
}));

module.exports = router;
// Panel "Muqova" (services/muqova.invite) ham shu yo'l bilan tanlovga qo'shadi — qoida bitta joyda
module.exports.shortlistOne = shortlistOne;
