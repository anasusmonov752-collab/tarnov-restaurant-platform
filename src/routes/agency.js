// ── AGENTLIK: "Bugun" sahifasi va yon menyu sanoqlari ────────
// Panelga kirganda birinchi savol — "nima meni kutyapti?". Ilgari bunga
// javob olish uchun to'rt sahifani ochish kerak edi. Bu endpoint
// hammasini bitta so'rovda sanaydi (talenthub.html va th-shell.js).

const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const guard = require('../middleware/agency').agencyAuth;
const Shortlist = require('../models/Shortlist');
const Application = require('../models/Application');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const ChatThread = require('../models/ChatThread');
const Vacancy = require('../models/Vacancy');
const contactLog = require('../services/contactLog');

const router = express.Router();

// Agentlik qo'lidagi holatlar — shu yerda turgan nomzod sizni kutyapti
const WAITING = ['selected', 'contacting', 'candidate_ok'];

router.get('/today', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const weekAgo = new Date(now - 7 * 864e5);

  // Yopilgan vakansiyaga kelgan arizalar sanoqqa kirmaydi (Arizalar — "Yakunlangan")
  const liveVac = await Vacancy.distinct('id', { agencyId, status: { $in: ['open', 'paused'] } });
  const [shortlists, appsNew, clients, candTotal, candWeek, unread, anketaUnseen, baseWeek, appsUnseen] = await Promise.all([
    Shortlist.find({ agencyId, status: { $ne: 'done' } }, 'id clientId items createdAt updatedAt summary').lean(),
    Application.countDocuments({ agencyId, state: 'new', isTest: { $ne: true }, vacancyId: { $in: liveVac } }),
    Client.find({ agencyId }, 'id name credits status isTest').lean(),
    // Sinov yozuvlari (admin test rejimi) sanoqlarga kirmaydi
    Candidate.countDocuments({ restaurantId: agencyId, isTest: { $ne: true } }),
    Candidate.countDocuments({ restaurantId: agencyId, createdAt: { $gte: weekAgo }, isTest: { $ne: true } }),
    ChatThread.aggregate([{ $match: { agencyId, unreadAgency: { $gt: 0 } } },
                          { $group: { _id: null, n: { $sum: '$unreadAgency' } } }]),
    // Yon menyu: "Anketadan" — ko'rilmaganlar, "hh.uz bazasi" — shu hafta qo'shilgan
    Candidate.countDocuments(Object.assign({ restaurantId: agencyId, source: 'anketa', isTest: { $ne: true } }, contactLog.UNSEEN)),
    Candidate.countDocuments({ restaurantId: agencyId, source: { $ne: 'anketa' }, createdAt: { $gte: weekAgo }, isTest: { $ne: true } }),
    // "Arizalar" — agentlik hali ochmagan va qaror qilinmagan arizalar
    Application.countDocuments({ agencyId, agencySeenAt: null, state: { $in: ['new', 'seen'] }, isTest: { $ne: true }, vacancyId: { $in: liveVac } })
  ]);
  // Nomzodga KO'RINADIGAN ochiq ishlar. Tasdiqlanmagani (confirmedAt 14 kundan
  // eski — vac.STALE_DAYS) botda ham, nomzod kabinetida ham ko'rinmaydi: hammasi
  // eskirsa nomzod BO'SH ekran ko'radi. Shuning uchun bu yerda va yon menyuda.
  // "HR 24 soatda qo'ng'iroq qiladi" — bosh ko'rsatkich va yon menyu "Qo'ng'iroqlar" sanog'i.
  // Qoida bitta joyda — services/callQueue (ariza + anketa, bir odam bir marta, "javob bermadi"
  // deganlar ertagacha sanalmaydi)
  const calls = await require('../services/callQueue').counts(agencyId, now);

  const vacSvc = require('../services/vacancy');
  const fresh = new Date(Date.now() - vacSvc.STALE_DAYS * 864e5);
  const openQ = { agencyId, status: 'open', listed: { $ne: false }, isTest: { $ne: true } };
  const [openJobs, staleJobs] = await Promise.all([
    Vacancy.countDocuments(Object.assign({ confirmedAt: { $gte: fresh } }, openQ)),
    Vacancy.countDocuments(Object.assign({ confirmedAt: { $lt: fresh } }, openQ))
  ]);
  // Yon menyu "Chaqirilganlar" (2026-12-09): oldindagi suhbatga hali "Boraman" demagan nomzodlar — qo'ng'iroq kerak
  const ivPending = await require('../models/Interview').countDocuments({ agencyId, status: { $in: ['offered', 'scheduled'] },
    confirmedAt: null, $or: [{ at: { $gt: now } }, { at: null }] });
  // Natijasi yozilmagan o'tgan suhbatlar ("Suhbatlar" -> "Natija kerak") va mijozlarga hali tavsiya qilinmagan mos nomzodlar ("Saralash")
  const ivResult = await require('../services/todo').needResult(agencyId, now);
  const sift = await require('../services/sift').overview(agencyId, now).catch(e => { console.error('[SIFT]', e.message); return { clientFit: 0 }; });

  // Yon menyu "To'lovlar" — tasdiq kutayotgan tarif so'rovlari
  // Tasdiq kutayotgan: qo'lda/hisob-faktura so'rovi yoki "To'ladim" bosilgan kartali o'tkazma
  const ordersPending = await require('../models/Order').countDocuments({ agencyId, status: 'pending',
    $or: [{ provider: { $in: ['manual', 'invoice'] } }, { provider: 'card', claimedAt: { $ne: null } }] });

  // Shu oy ochilgan va ishga olingan — barcha tanlovlardan (yopilganlari ham);
  // sinov mijozining tanlovlari hisobga olinmaydi
  const testClientIds = clients.filter(c => c.isTest).map(c => c.id);
  const month = await Shortlist.aggregate([
    { $match: { agencyId, clientId: { $nin: testClientIds } } }, { $unwind: '$items' },
    { $match: { 'items.revealedAt': { $gte: monthStart } } },
    { $group: { _id: null, revealed: { $sum: 1 },
                hired: { $sum: { $cond: [{ $eq: ['$items.state', 'hired'] }, 1, 0] } } } }
  ]);

  const byClient = Object.fromEntries(clients.map(c => [c.id, c]));
  const queue = shortlists.map(s => {
    const waiting = (s.items || []).filter(i => WAITING.includes(i.state));
    return {
      id: s.id, clientId: s.clientId, clientName: (byClient[s.clientId] || {}).name || 'Noma\'lum mijoz',
      summary: s.summary || '', total: (s.items || []).length, waiting: waiting.length,
      contacting: waiting.filter(i => i.state === 'contacting').length,
      since: s.createdAt, updatedAt: s.updatedAt
    };
  // Sinov mijozlarining tanlovlari navbatga kirmaydi ("eng eskisi 48 kun" sinovdan edi)
  }).filter(q => q.waiting > 0 && !(byClient[q.clientId] || {}).isTest).sort((a, b) => new Date(a.since) - new Date(b.since));

  const active = clients.filter(c => c.status === 'active' && !c.isTest);
  res.json({
    appsNew, calls, callsDue: calls.due,
    waitingShortlists: queue.length,
    oldestWaitingDays: queue.length ? Math.floor((now - new Date(queue[0].since)) / 864e5) : 0,
    revealedMonth: (month[0] || {}).revealed || 0,
    hiredMonth: (month[0] || {}).hired || 0,
    clientCredits: active.reduce((s, c) => s + (c.credits || 0), 0),
    activeClients: active.length,
    candidates: candTotal, candidatesWeek: candWeek, anketaUnseen, baseWeek, appsUnseen, ordersPending,
    openJobs, staleJobs, ivPending, ivResult, ivTodo: ivPending + ivResult, siftFit: sift.clientFit,
    // + nomzodlar agentlikka yozgan o'qilmagan xabarlar (Suhbatlar -> "Nomzod ↔ Agentlik", BotMessage / tgUnread)
    unreadChats: ((unread[0] || {}).n || 0) + ((await Candidate.aggregate([
      { $match: { restaurantId: agencyId, tgUnread: { $gt: 0 } } }, { $group: { _id: null, n: { $sum: '$tgUnread' } } }
    ]))[0] || {}).n || 0,
    queue: queue.slice(0, 20)
  });
}));

// ── QO'NG'IROQ RO'YXATI (services/callQueue, panel /qongiroq.html) ──
router.get('/calls', guard, asyncHandler(async (req, res) => {
  const q = await require('../services/callQueue').build(req.user.restaurantId);
  res.json(q);
}));

router.post('/calls/:candId', guard, asyncHandler(async (req, res) => {
  try {
    const out = await require('../services/callQueue').record({ agencyId: req.user.restaurantId, candId: req.params.candId,
      result: String((req.body || {}).result || ''), why: String((req.body || {}).why || 'unfit'),
      appBase: require('../utils/publicBase').publicBase(req) });
    res.json(out);
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    throw e;
  }
}));

// ── Baza hajmi (Atlas bepul tarifi 512 MB) — faqat o'qish ──
// Nomzod hujjatida PDF (fileData) va rasm (photo) base64 bo'lib yotadi; ular qancha joy
// egallashini bilmasdan alohida kolleksiyaga ko'chirish (katta migratsiya) kerakmi — aytib bo'lmaydi.
// So'rov vaqtlari (utils/perf — xotirada, oxirgi 2000 ta): Mini App sekinligini o'lchash. ?min=60
// Nazorat (2026-12-15): mijozlar ("kelmadi" ulushi, 3 kunda bo'shatish, haq to'lamaslik) va 2+ marta kelmagan nomzodlar
router.get('/integrity', guard, asyncHandler(async (req, res) => {
  res.json(await require('../services/integrity').report(req.user.restaurantId,
    { days: Math.min(365, Math.max(7, +req.query.days || 60)) }));
}));

router.get('/perf', guard, asyncHandler(async (req, res) => {
  const perf = require('../utils/perf');
  const r = perf.report(Math.min(24 * 60, Math.max(1, +req.query.min || 60)));
  r.dbPingMs = await perf.dbPing().catch(e => ({ error: e.message }));
  res.json(r);
}));

// Mini App arizalar ro'yxatini (GET /api/ma/applications) shu mijoz uchun BIR XIL kod bilan yig'ib, bosqichlar vaqtini
// qaytaradi (ma'lumotning o'zi emas). ?client=<id> — mijozni ochmasdan sekinlik qayerdaligini o'lchash (2026-12-10)
router.get('/perf/apps', guard, asyncHandler(async (req, res) => {
  const Client = require('../models/Client');
  const client = await Client.findOne({ agencyId: req.user.restaurantId, id: String(req.query.client || '') });
  if (!client) return res.status(404).json({ error: 'Mijoz topilmadi' });
  const tm = [], t0 = Date.now();
  const out = await require('./miniapp').applicationsFor(client, 'uz', tm);
  res.json({ ms: Date.now() - t0, items: out.length, kb: Math.round(JSON.stringify(out).length / 1024), steps: tm });
}));

// Nomzod rasmi va PDF'ini alohida kolleksiyaga (models/CandidateBlob) ko'chirish — services/blobs.move.
// apply:false — qancha qolgani va hajmi (ko'chirish ketayotgan bo'lsa — uning holati); apply:true — serverda FONDA
// bittadan ko'chirishni boshlaydi (so'rov kutmaydi), holat shu endpoint bilan kuzatiladi.
// Hajm o'smaydi: har nomzod avval blob'ga yoziladi, keyin Candidate'da bo'shatiladi (bir paytda bittasi ikki joyda).
router.post('/storage/move-blobs', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  res.json(await require('../services/blobs').move({ apply: b.apply === true, stop: b.stop === true }));
}));

router.get('/storage', guard, asyncHandler(async (req, res) => {
  const mongoose = require('mongoose');
  const db = mongoose.connection.db;
  const MB = 1024 * 1024, r1 = n => Math.round((n || 0) / MB * 10) / 10;
  const st = await db.stats();
  const cols = [];
  for (const c of await db.listCollections({}, { nameOnly: true }).toArray()) {
    let size = null, storage = null, idx = null, count = null;
    try {
      const [s] = await db.collection(c.name).aggregate([{ $collStats: { storageStats: {} } }]).toArray();
      const ss = (s && s.storageStats) || {};
      size = ss.size; storage = ss.storageSize; idx = ss.totalIndexSize; count = ss.count;
    } catch (e) { count = await db.collection(c.name).estimatedDocumentCount().catch(() => null); }
    cols.push({ name: c.name, count, dataMB: size == null ? null : r1(size), storageMB: storage == null ? null : r1(storage), indexMB: idx == null ? null : r1(idx) });
  }
  cols.sort((a, b) => (b.dataMB || 0) - (a.dataMB || 0));
  const [heavy] = await Candidate.aggregate([{ $group: { _id: null, n: { $sum: 1 },
    fileData: { $sum: { $strLenBytes: { $ifNull: ['$fileData', ''] } } },
    photo: { $sum: { $strLenBytes: { $ifNull: ['$photo', ''] } } },
    rawText: { $sum: { $strLenBytes: { $ifNull: ['$rawText', ''] } } },
    withFile: { $sum: { $cond: [{ $gt: [{ $strLenBytes: { $ifNull: ['$fileData', ''] } }, 0] }, 1, 0] } } } }]);
  // Klasterdagi boshqa bazalar ham kvotaga kiradi (2026-12-09: yozuv bloklandi) — ruxsat bo'lsa ko'rsatamiz
  let dbs = null;
  try { dbs = ((await db.admin().listDatabases()).databases || []).map(d => ({ name: d.name, sizeMB: r1(d.sizeOnDisk) })); } catch (e) { dbs = null; }
  let server = null;
  try { server = await require('../services/dbHealth').measure(); } catch (e) { server = null; }
  res.json({
    server, dbs,
    dataMB: r1(st.dataSize), storageMB: r1(st.storageSize), indexMB: r1(st.indexSize),
    usedMB: r1((st.dataSize || 0) + (st.indexSize || 0)),
    candidates: heavy ? { count: heavy.n, withFile: heavy.withFile, fileDataMB: r1(heavy.fileData), photoMB: r1(heavy.photo), rawTextMB: r1(heavy.rawText) } : null,
    collections: cols
  });
}));

// Muqova birinchi urinishidagi kesilgan rasmlar (models/Cutout) — keraksiz, qayta yasaladi. Atlas joyi to'lganda
// (2026-12-09, yozuv bloklandi) kolleksiyani butunlay o'chirish diskni darhol bo'shatadi (oddiy delete bo'shatmaydi).
// { apply:false } — nima o'chishini ko'rsatadi, { apply:true } — o'chiradi (Anas tasdig'i bilan).
router.post('/storage/drop-cutouts', guard, asyncHandler(async (req, res) => {
  const db = require('mongoose').connection.db;
  const MB = 1024 * 1024, r1 = n => Math.round((n || 0) / MB * 10) / 10;
  let count = 0, storageMB = 0;
  try {
    const [s] = await db.collection('cutouts').aggregate([{ $collStats: { storageStats: {} } }]).toArray();
    count = (s && s.storageStats && s.storageStats.count) || 0; storageMB = r1(s && s.storageStats && s.storageStats.storageSize);
  } catch (e) { return res.json({ apply: false, exists: false }); }
  const apply = !!(req.body && req.body.apply === true);
  if (apply) await db.dropCollection('cutouts').catch(e => { if (!/ns not found/i.test(e.message)) throw e; });
  res.json({ apply, count, storageMB, dropped: apply });
}));

// Atlas namuna bazasi "sample_mflix" (klaster yaratilganda Atlas yuklagan kinolar bazasi, ~130 MB) — ilovamiz uni hech
// qachon ishlatmagan, lekin bepul tarif kvotasiga (512 MB, hamma bazalar birga) kiradi. 2026-12-09: kvota to'lib, yozuv
// bloklandi. FAQAT shu nomdagi baza o'chiriladi. { apply:false } — ko'rsatadi, { apply:true } — o'chiradi.
router.post('/storage/drop-sample', guard, asyncHandler(async (req, res) => {
  const mongoose = require('mongoose');
  const NAME = 'sample_mflix';
  let found = null;
  try { found = ((await mongoose.connection.db.admin().listDatabases()).databases || []).find(d => d.name === NAME) || null; }
  catch (e) { return res.status(400).json({ error: 'Bazalar ro\'yxati o\'qilmadi: ' + e.message }); }
  if (!found) return res.json({ apply: false, exists: false });
  const apply = !!(req.body && req.body.apply === true);
  if (apply) await mongoose.connection.useDb(NAME, { useCache: false }).dropDatabase();
  res.json({ apply, exists: true, sizeMB: Math.round(found.sizeOnDisk / 1048576), dropped: apply });
}));

// ── ANALITIKA: nomzod yo'li (services/track) ─────────────────
// Bitta savolga javob: odamlar qayerda tushib qolyapti?
//   voronka (kohorta) · manba bo'yicha · anketaning qaysi savolida to'xtadi ·
//   qaysi lavozimni qidirishadi · vakansiyani kim/qachon ko'rdi · so'nggi harakatlar
// Telegram akkauntini ochish uchun (Anas, 2026-11-28): @username — t.me/<u> har doim ochiladi; username yo'q bo'lsa
// telefon — t.me/+998... (Telegram raqam bo'yicha ochadi, odam yopmagan bo'lsa). tg://user?id= ISHLAMAYDI: Telegram
// faqat "tanish" akkauntni ochadi, nomzod esa bot bilan yozishgan, agentlik bilan emas (jonli sinaldi).
// Manba: hodisalar (start/lang/role), nomzod profili (tgUsername, phone), anketa yozuvi (phone).
const phone12 = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 9) d = '998' + d; return /^998\d{9}$/.test(d) ? d : ''; };
async function tgContacts(agencyId, ids) {
  const Event = require('../models/Event');
  const SurveyResponse = require('../models/SurveyResponse');
  const tg = [...new Set(ids.map(String).filter(Boolean))];
  if (!tg.length) return {};
  const [evs, cands, resps] = await Promise.all([
    Event.aggregate([{ $match: { agencyId, tgUserId: { $in: tg }, username: { $gt: '' } } }, { $sort: { at: -1 } },
      { $group: { _id: '$tgUserId', u: { $first: '$username' } } }]),
    Candidate.find({ restaurantId: agencyId, tgChatId: { $in: tg } }, 'tgChatId tgUsername phone').lean(),
    SurveyResponse.find({ agencyId, tgUserId: { $in: tg }, phone: { $gt: '' } }, 'tgUserId phone').lean()
  ]);
  const out = {};
  const put = (id, k, v) => { if (v) (out[id] = out[id] || {})[k] = out[id][k] || v; };
  for (const e of evs) put(e._id, 'username', e.u);
  for (const c of cands) { put(String(c.tgChatId), 'username', c.tgUsername); put(String(c.tgChatId), 'phone', phone12(c.phone)); }
  for (const r of resps) put(String(r.tgUserId), 'phone', phone12(r.phone));
  return out;
}

// ── Suhbat takliflari hisoboti (2026-12-04, Anas: "faqat 2 tasi tasdiqladi — qolgani xabarni ko'rmaganmi?") ──
// Telegram botga "o'qildi" belgisini bermaydi. Eng yaqin signal: nomzod taklifdan KEYIN botda biror narsa qildimi
// (hodisa — track.Event, yoki botga yozdi — BotMessage 'in'). Faqat o'qiydi. ?days=14 (≤60)
router.get('/interviews', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const Interview = require('../models/Interview');
  const Event = require('../models/Event');
  const BotMessage = require('../models/BotMessage');
  const days = Math.max(1, Math.min(+req.query.days || 14, 60));
  const ivs = await Interview.find({ agencyId, createdAt: { $gte: new Date(Date.now() - days * 864e5) } })
    .sort({ createdAt: -1 }).limit(400).lean();
  const [cls, cds, vcs] = await Promise.all([
    Client.find({ agencyId, id: { $in: [...new Set(ivs.map(x => x.clientId))] } }, 'id name phone').lean(),
    Candidate.find({ restaurantId: agencyId, id: { $in: [...new Set(ivs.map(x => x.candidateId))] } },
      'id fullName phone tgChatId tgState lang').lean(),
    require('../models/Vacancy').find({ agencyId, id: { $in: [...new Set(ivs.map(x => x.vacancyId).filter(Boolean))] } }, 'id title').lean()
  ]);
  const VT = Object.fromEntries(vcs.map(x => [x.id, x.title]));
  const C = Object.fromEntries(cls.map(x => [x.id, x])), K = Object.fromEntries(cds.map(x => [x.id, x]));
  const chats = cds.map(c => String(c.tgChatId || '')).filter(Boolean);
  const [evs, msgs] = await Promise.all([
    Event.aggregate([{ $match: { agencyId, tgUserId: { $in: chats } } }, { $group: { _id: '$tgUserId', at: { $max: '$at' } } }]),
    BotMessage.aggregate([{ $match: { restaurantId: agencyId, direction: 'in', candidateId: { $in: cds.map(c => c.id) } } },
      { $group: { _id: '$candidateId', at: { $max: '$createdAt' } } }])
  ]);
  const evAt = Object.fromEntries(evs.map(x => [x._id, x.at])), msgAt = Object.fromEntries(msgs.map(x => [x._id, x.at]));
  const rows = ivs.map(iv => {
    const k = K[iv.candidateId] || {};
    const last = [evAt[String(k.tgChatId || '')], msgAt[k.id]].filter(Boolean).map(d => new Date(d)).sort((a, b) => b - a)[0] || null;
    const sent = iv.offeredAt || iv.createdAt;
    return {
      id: iv.id, client: (C[iv.clientId] || {}).name || '', candidate: k.fullName || '', phone: k.phone || '',
      candidateId: iv.candidateId, vacancy: VT[iv.vacancyId] || '',
      // Analitika "Suhbat takliflari" (2026-12-07): javob va natija uchun
      scheduledAt: iv.scheduledAt || null, declinedAt: iv.declinedAt || null, seenAt: iv.seenAt || null, deliveredAt: iv.deliveredAt || null,
      deliverFail: !!iv.deliverFail, agencyAnswer: iv.agencyAnswer || '', clientSaid: iv.clientSaid || '', nudgeAt: iv.nudgeAt || null, onWayAt: iv.onWayAt || null,
      escalatedAt: iv.escalatedAt || null, lang: k.lang || '',
      arrivedAt: iv.arrivedAt || null, refunded: !!iv.refundedAt, clientPhone: (C[iv.clientId] || {}).phone || '',
      status: iv.status, mode: iv.mode, slots: (iv.slots || []).length, at: iv.at, offeredAt: sent,
      remindedAt: iv.offerRemindAt || iv.r24At || null, confirmedAt: iv.confirmedAt || null, candSaid: iv.candSaid || '',
      bot: !!(k.tgChatId && !['blocked', 'stopped'].includes(k.tgState)), tgState: k.tgState || '',
      lastActiveAt: last, activeAfterOffer: !!(last && sent && last > new Date(sent))
    };
  });
  const counts = {};
  rows.forEach(r => { counts[r.status] = (counts[r.status] || 0) + 1; });
  res.json({ days, total: rows.length, counts, rows });
}));

// HR qo'ng'iroq qilib suhbat javobini yozadi (interviews.agencyAnswer): { went: true|false }
router.post('/interviews/:id/answer', guard, asyncHandler(async (req, res) => {
  try {
    res.json(await require('../services/interviews').agencyAnswer({ agencyId: req.user.restaurantId, id: req.params.id,
      went: !!(req.body || {}).went, appBase: `${req.protocol}://${req.get('host')}` }));
  } catch (e) { res.status(400).json({ error: e.message }); }
}));

// Suhbat natijasi: mijoz javob bermagan yoki ikki xil javob (interviews.agencyResult): { came: true|false }
router.post('/interviews/:id/result', guard, asyncHandler(async (req, res) => {
  try {
    res.json(await require('../services/interviews').agencyResult({ agencyId: req.user.restaurantId, id: req.params.id,
      came: (req.body || {}).came === true, appBase: require('../utils/publicBase').publicBase(req) }));
  } catch (e) { res.status(400).json({ error: e.message }); }
}));

// "Bugun" sahifasi: bajariladigan ishlar ro'yxati (services/todo)
router.get('/tasks', guard, asyncHandler(async (req, res) => { res.json(await require('../services/todo').build(req.user.restaurantId)); }));

// Javobsiz nomzodga qayta eslatish (interviews.remindNow, 2026-12-07) — Analitika "Suhbat takliflari"
router.post('/interviews/:id/remind', guard, asyncHandler(async (req, res) => {
  try { res.json(await require('../services/interviews').remindNow({ agencyId: req.user.restaurantId, id: req.params.id })); }
  catch (e) { res.status(400).json({ error: e.message }); }
}));

// Avto-ariza tiklash (survey.autoBackfill): { since: 'YYYY-MM-DD', apply: false } — avval ro'yxat, Anas tasdig'idan keyin apply:true
router.post('/auto-apply/backfill', guard, asyncHandler(async (req, res) => {
  const since = new Date((req.body && req.body.since) || '2026-12-04T00:00:00+05:00');
  if (isNaN(since)) return res.status(400).json({ error: 'since noto\'g\'ri' });
  const apply = !!(req.body && req.body.apply === true);
  const rows = await require('../services/survey').autoBackfill({ agencyId: req.user.restaurantId, since, apply });
  res.json({ apply, since, count: rows.length, apps: rows.reduce((s, r) => s + (apply ? r.applied : r.vacancies.length), 0), rows });
}));

// Xato yaratilgan arizalarni qaytarish: { ids: [...], apply: false } — faqat hal qilinmagan (new/seen) arizalar;
// tanlangan/rad etilganiga tegilmaydi. apply:false — ro'yxat, apply:true — o'chiradi (Anas tasdig'idan keyin)
router.post('/applications/undo', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const ids = [...new Set(((req.body && req.body.ids) || []).map(String))].slice(0, 200);
  const apply = !!(req.body && req.body.apply === true);
  const apps = await Application.find({ agencyId, id: { $in: ids }, state: { $in: ['new', 'seen'] } }, 'id candidateId vacancyId state createdAt').lean();
  const [cands, vacs] = await Promise.all([
    Candidate.find({ restaurantId: agencyId, id: { $in: apps.map(a => a.candidateId) } }, 'id fullName').lean(),
    Vacancy.find({ agencyId, id: { $in: apps.map(a => a.vacancyId) } }, 'id title').lean()
  ]);
  const nm = Object.fromEntries(cands.map(c => [c.id, c.fullName])), vt = Object.fromEntries(vacs.map(v => [v.id, v.title]));
  let deleted = 0;
  if (apply && apps.length) deleted = (await Application.deleteMany({ agencyId, id: { $in: apps.map(a => a.id) }, state: { $in: ['new', 'seen'] } })).deletedCount;
  res.json({ apply, found: apps.length, deleted, skipped: ids.length - apps.length,
    rows: apps.map(a => ({ id: a.id, name: nm[a.candidateId] || '', vacancy: vt[a.vacancyId] || '', state: a.state })) });
}));

router.get('/analytics', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const days = [1, 7, 30, 90].includes(+req.query.days) ? +req.query.days : 7;
  const track = require('../services/track');
  const survey = require('../services/survey');
  const SurveyResponse = require('../models/SurveyResponse');
  const Survey = require('../models/Survey');
  const { roleLabel, isValidRole } = require('../data/roles');
  const since = track.periodStart(days);

  const [funnel, roles, vacs, recent, drops, surveys] = await Promise.all([
    track.funnel(agencyId, days),
    track.roles(agencyId, days),
    track.vacancies(agencyId, days),
    track.recent(agencyId, 40),
    // Tugatilmagan anketalar oxirgi qaysi savolga javob bergan
    SurveyResponse.aggregate([
      { $match: { agencyId, status: 'started', isTest: { $ne: true }, startedAt: { $gte: since } } },
      { $group: { _id: '$step', n: { $sum: 1 } } }, { $sort: { n: -1 } }
    ]),
    Survey.find({ agencyId }, 'questions').lean()
  ]);

  // Savol nomi: standart savol — katalogdagi qisqa nom; o'z savoli — matni
  const qName = {};
  for (const sv of surveys) for (const q of sv.questions || []) {
    qName[q.id] = (survey.CATALOG[q.id] && survey.CATALOG[q.id].field) || (q.text && q.text.uz) || q.id;
  }
  const vIds = [...new Set(vacs.map(v => v.vacancyId).concat(
    recent.filter(e => (e.kind === 'view' || e.kind === 'apply') && e.ref).map(e => e.ref)))];
  const vRows = vIds.length ? await Vacancy.find({ agencyId, id: { $in: vIds } }, 'id title clientId status').lean() : [];
  const cRows = await Client.find({ agencyId, id: { $in: [...new Set(vRows.map(v => v.clientId))] } }, 'id name').lean();
  const cName = Object.fromEntries(cRows.map(c => [c.id, c.name]));
  const vById = Object.fromEntries(vRows.map(v => [v.id, v]));
  const tgC = await tgContacts(agencyId, recent.map(e => e.tgUserId));
  const chLabel = ch => survey.CHANNELS[ch] || (ch ? ch : 'Belgisiz');
  const refLabel = e => e.kind === 'role' ? (isValidRole(e.ref) ? roleLabel(e.ref) : e.ref)
    : (e.kind === 'view' || e.kind === 'apply') ? ((vById[e.ref] || {}).title || 'Vakansiya')
    : e.kind === 'lang' ? (e.ref === 'ru' ? 'Ruscha' : "O'zbekcha") : '';

  res.json({
    days,
    funnel: funnel.total,
    channels: funnel.channels.map(c => Object.assign({ label: chLabel(c.channel) }, c)),
    dropAt: drops.map(d => ({ step: d._id || '', label: d._id ? (qName[d._id] || d._id) : 'Birinchi savolgacha', n: d.n })),
    roles: roles.map(r => ({ role: r.role, label: isValidRole(r.role) ? roleLabel(r.role) : r.role, n: r.n })),
    vacancies: vacs.map(v => Object.assign({}, v, {
      title: (vById[v.vacancyId] || {}).title || '(o\'chirilgan)',
      client: cName[(vById[v.vacancyId] || {}).clientId] || '',
      closed: (vById[v.vacancyId] || {}).status === 'closed'
    })),
    recent: recent.map(e => ({ tgUserId: e.tgUserId, name: e.name, username: (tgC[e.tgUserId] || {}).username || '', phone: (tgC[e.tgUserId] || {}).phone || '', kind: e.kind, label: track.KINDS[e.kind],
      ref: refLabel(e), channel: e.channel ? chLabel(e.channel) : '', candidateId: e.candidateId, at: e.at }))
  });
}));

// Bitta odamning yo'li — "So'nggi harakatlar" dan bosilganda
router.get('/analytics/user/:tg', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const track = require('../services/track');
  const { roleLabel, isValidRole } = require('../data/roles');
  const evs = await track.timeline(agencyId, req.params.tg);
  const vIds = [...new Set(evs.filter(e => e.ref && (e.kind === 'view' || e.kind === 'apply' || e.kind === 'start')).map(e => e.ref))];
  const vRows = vIds.length ? await Vacancy.find({ agencyId, id: { $in: vIds } }, 'id title').lean() : [];
  const vT = Object.fromEntries(vRows.map(v => [v.id, v.title]));
  const candId = (evs.find(e => e.candidateId) || {}).candidateId || '';
  const cand = candId ? await Candidate.findOne({ restaurantId: agencyId, id: candId }, 'id fullName phone role status').lean() : null;
  const tgC = (await tgContacts(agencyId, [req.params.tg]))[String(req.params.tg)] || {};
  res.json({
    name: (evs.find(e => e.name) || {}).name || '',
    tgUserId: String(req.params.tg), username: tgC.username || '', phone: tgC.phone || '',
    candidate: cand,
    events: evs.map(e => ({ kind: e.kind, label: track.KINDS[e.kind], at: e.at, channel: e.channel,
      ref: e.kind === 'role' ? (isValidRole(e.ref) ? roleLabel(e.ref) : e.ref) : (vT[e.ref] || '') }))
  });
}));

// ── "Lavozimingiz bo'yicha yangi ishlar" xabari (services/jobPost.digest) ──
// apply:false — nechta nomzodga, qaysi lavozimlarga va xabar namunasi; apply:true — fonda yuboradi (Anas tasdig'i bilan).
// GET — yuborish holati (yuborildi / yetmadi).
router.post('/job-digest', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const { publicBase } = require('../utils/publicBase');
  res.json(await require('../services/jobPost').digest(req.user.restaurantId,
    { days: b.days, apply: b.apply === true, news: b.news === true, appBase: process.env.APP_URL || publicBase(req) }));
}));
router.get('/job-digest', guard, (req, res) => res.json(require('../services/jobPost').DIGEST));

// ── Lavozimlarni ajratish (2026-11-29, Anas: "administratorlar va savdo vakillari menejerga kirib ketgan") ──
// data/roles.js ga 'administrator' va 'sotuvchi' qo'shildi. Bu endpoint mavjud nomzod va vakansiyalarni qayta
// belgilaydi: faqat menejer/boshqa/operator bo'lganlar va guessRole yangi ikki lavozimdan birini topsa.
// apply:false — nima o'zgarishini ko'rsatadi; apply:true — yozadi (Anas tasdig'i bilan).
router.post('/roles-split', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const apply = !!(req.body && req.body.apply === true);
  const { guessRole } = require('../data/roles');
  const FROM = ['menejer', 'boshqa', 'operator', '', null], TO = ['administrator', 'sotuvchi'];
  const cands = await Candidate.find({ restaurantId: agencyId, role: { $in: FROM } }, 'id fullName role desiredPosition workHistory').lean();
  const cCh = [];
  for (const c of cands) {
    const to = guessRole(c.desiredPosition || '') || guessRole(((c.workHistory || [])[0] || {}).position || '');
    if (TO.includes(to) && to !== c.role) cCh.push({ id: c.id, from: c.role, to, text: c.desiredPosition });
  }
  const vacs = await Vacancy.find({ agencyId, role: { $in: FROM } }, 'id title role status').lean();
  const vCh = vacs.map(v => ({ id: v.id, from: v.role, to: guessRole(v.title), title: v.title, status: v.status }))
    .filter(x => TO.includes(x.to) && x.to !== x.from);
  if (apply) {
    if (cCh.length) await Candidate.bulkWrite(cCh.map(x => ({ updateOne: { filter: { restaurantId: agencyId, id: x.id, role: x.from }, update: { $set: { role: x.to } } } })));
    if (vCh.length) await Vacancy.bulkWrite(vCh.map(x => ({ updateOne: { filter: { agencyId, id: x.id, role: x.from }, update: { $set: { role: x.to } } } })));
  }
  const count = arr => arr.reduce((m, x) => (m[`${x.from || '-'}→${x.to}`] = (m[`${x.from || '-'}→${x.to}`] || 0) + 1, m), {});
  res.json({ apply, candidates: { n: cCh.length, byChange: count(cCh), sample: cCh.slice(0, 15) },
    vacancies: { n: vCh.length, open: vCh.filter(x => x.status === 'open').length, byChange: count(vCh), list: vCh.slice(0, 40) } });
}));

// ── Ish tajribasidagi lavozim yozuvlarini tozalash (2026-12-06, Anas: "xato yozib tashlashyapti — Ofitsant, Xostes...") ──
// workHistory[].position: ro'yxatdagi nomga (I18N.canonPos) to'g'ri kelsa — to'g'ri yozuvga. Ro'yxatda yo'q kasb — tegilmaydi.
// apply:false — nima o'zgarishini ko'rsatadi; apply:true — yozadi (Anas tasdig'i bilan).
router.post('/positions-fix', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const apply = !!(req.body && req.body.apply === true);
  const I18N = require('../../public/js/th-i18n');
  const cands = await Candidate.find({ restaurantId: agencyId, 'workHistory.0': { $exists: true } }, 'id workHistory').lean();
  const ch = [], pairs = {};
  for (const c of cands) {
    const wh = (c.workHistory || []).map(w => {
      const p = String((w && w.position) || '').trim(); if (!p) return w;
      const cp = I18N.canonPos(p); if (!cp) return w;
      const to = cp.k ? I18N.t(/[а-яё]/i.test(p) ? 'ru' : 'uz', 'role.' + cp.k) : (/[а-яё]/i.test(p) ? cp.t.ru : cp.t.uz);
      if (to === p) return w;
      pairs[p + ' → ' + to] = (pairs[p + ' → ' + to] || 0) + 1;
      return Object.assign({}, w, { position: to });
    });
    if (wh.some((w, i) => w !== c.workHistory[i])) ch.push({ id: c.id, wh });
  }
  if (apply && ch.length) await Candidate.bulkWrite(ch.map(x => ({ updateOne: { filter: { restaurantId: agencyId, id: x.id }, update: { $set: { workHistory: x.wh } } } })));
  res.json({ apply, candidates: ch.length, changes: Object.entries(pairs).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ change: k, n })) });
}));

module.exports = router;
