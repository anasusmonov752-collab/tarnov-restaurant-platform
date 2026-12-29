// ── MINI APP (mijoz tomoni) ──────────────────────────────────
// ALOHIDA route oilasi. Sabab: bu yerdan FAQAT anonim ma'lumot
// chiqadi. Mijoz endpointlarini rekruting route'lari bilan aralashtirsak,
// bir kun kimdir to'liq nomzod obyektini qaytarib yuboradi va kontakt
// sizib chiqadi. Chegara arxitektura darajasida.
//
// Avtorizatsiya: cookie emas, Telegram initData imzosi.

const express = require('express');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const { asyncHandler } = require('../middleware/errorHandler');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const Restaurant = require('../models/Restaurant');
const SearchSession = require('../models/SearchSession');
const Shortlist = require('../models/Shortlist');
const initData = require('../services/tgInitData');
const photoToken = require('../utils/photoToken');
const hrLogin = require('../services/hrLogin');         // TalentHub HR (kompyuterdagi panel) kirishi
const blobs = require('../services/blobs');
const { steps: perfSteps } = require('../utils/perf');
const anonymize = require('../services/anonymize');
const tg = require('../services/telegram');
const shortlistSvc = require('../services/shortlist');
const credits = require('../services/credits');
const pipeline = require('../data/pipeline');
const Vacancy = require('../models/Vacancy');
const Application = require('../models/Application');
const vac = require('../services/vacancy');
const vacAuto = require('../services/vacancyAuto');
const contactView = require('../services/contactView');
const applyReveal = require('../services/applyReveal');
const { placeLabel, langsLabel } = require('../utils/labels');
const candidateSearch = require('../services/candidateSearch');
const relay = require('../services/botRelay');
const { isValidRole } = require('../data/roles');
const agent = require('../services/agent');
const hrActions = require('../services/hrActions');
const chat = require('../services/chat');
const ChatThread = require('../models/ChatThread');
const { publicBase } = require('../utils/publicBase');
const cardPay = require('../services/cardPay');
const appLife = require('../services/appLife');
const offers = require('../services/offers');            // qo'shimcha nomzodlar (agentlik taklifi)
const Offer = require('../models/Offer');
const voiceAudio = require('../services/voiceAudio');
const market = require('../services/market');
const ai = require('../services/ai');
const I18N = require('../../public/js/th-i18n');
const billing = require('../services/billing');
const PL = require('../data/plans');
const interviews = require('../services/interviews');
const distance = require('../services/distance');       // uyidan ish joyigacha km — mijozga faqat son chiqadi
const Ask = require('../models/Ask');
const ask = require('../services/ask');                 // mijozning nomzodga savoli (kontakt ochilmasdan)
const rank = require('../services/rank');               // kim tepada turadi, kartadagi ✓ lar (2026-12-22)
const prescreen = require('../services/prescreen');
const reliability = require('../services/reliability');
const level = require('../services/level');             // nomzod darajasi S/B/A (2026-12-15)
const placements = require('../services/placements');
const Interview = require('../models/Interview');

const videoIntro = require('../services/videoIntro');
const mediaToken = require('../utils/mediaToken');
const router = express.Router();
// Sinov nomzodining arizasi (test rejimi, hh nomzod) haqiqiy mijozga ko'rinmaydi
const noTestApps = client => (client && client.isTest ? {} : { isTest: { $ne: true } });
// Mijozga ko'rinadigan arizalar: sinovsiz + potensial mijozga faqat agentlik tavsiya qilganlari (vacancy.clientAppFilter)
const visibleApps = client => Object.assign(noTestApps(client), vac.clientAppFilter(client));

// ── Til ──
// req.lang — javobdagi matnlar (holat, rol, maosh, xato) shu tilda.
// Avval imzosiz initData'dan — FAQAT til uchun, limiter yoki guard rad
// etsa ham xato o'qiladigan tilda chiqsin. clientGuard keyin mijozning
// saqlangan tanlovi (Client.lang) bilan almashtiradi.
// Xatolar res.json ichida tarjima qilinadi: servislar o'zbekcha otadi
// (shortlist, credits, chat) va ularni har joyda ushlab o'tirmaymiz.
router.use((req, res, next) => {
  let code = '';
  try {
    const u = JSON.parse(new URLSearchParams(req.get('X-Telegram-Init-Data') || '').get('user') || 'null');
    code = (u && u.language_code) || '';
  } catch (e) { /* til taxmin qilinmaydi — o'zbekcha */ }
  req.lang = I18N.fromTelegram(code);
  const json = res.json.bind(res);
  res.json = body => json(body && typeof body.error === 'string'
    ? Object.assign({}, body, { error: I18N.errText(req.lang, body.error) })
    : body);
  next();
});
const tl = (req, key, vars) => I18N.t(req.lang, key, vars);

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Juda ko\'p so\'rov' }
});
// Rasmlar alohida hisobda: HR panelida ro'yxat varaqlansa, yuzlab rasm so'raladi va ish amallarini (chaqirish) siqib qo'yardi
const limRasm = rateLimit({ windowMs: 60 * 1000, max: 900, standardHeaders: true, legacyHeaders: false, message: { error: 'Juda ko\'p so\'rov' } });
router.use((req, res, next) => (req.method === 'GET' && /\/photo$/.test(req.path) ? limRasm : limiter)(req, res, next));

// initData'ni tekshirib, mijozni topadi. Har endpoint shundan boshlanadi.
// Kirish xatosi mijoz tilida va NIMA QILISH kerakligi bilan. Ilgari
// "Avtorizatsiya: imzo eskirgan" chiqardi — oddiy odamga tushunarsiz;
// eng ko'p uchraydigani — Mini App 24 soatdan ortiq ochiq turgani.
const AUTH_KEY = { 'imzo eskirgan': 'auth.expired', 'initData yo\'q': 'auth.none' };
const authText = (lang, err) => I18N.t(lang, AUTH_KEY[err] || 'auth.bad');

// Kim bosdi (clientGuard qo'yadi): asosiy akkaunt yoki jamoa a'zosi; guard'siz chaqiruvda — asosiy
const me = req => req.tgUid || (req.client && req.client.tgChatId) || '';

const clientGuard = asyncHandler(async (req, res, next) => {
  const raw = req.get('X-Telegram-Init-Data') || (req.body && req.body.initData) || '';
  // TalentHub HR (kompyuterdagi panel): Telegram o'rniga cookie, faqat o'z sarlavhasi bilan (services/hrLogin). Bir xil
  // endpointlar — bir xil qoida. A'zolik va hr.on har so'rovda qayta tekshiriladi.
  if (!raw && req.get(hrLogin.HEADER)) {
    const s = await hrLogin.sessionOf((req.cookies || {})[hrLogin.COOKIE]);
    const cl = s && await Client.findOne({ ...Client.chatQ(s.chatId), agencyId: s.agencyId, id: s.clientId, status: 'active', 'hr.on': true });
    if (!cl) return res.status(401).json({ error: 'Qaytadan kiring', code: 'auth' });
    res.set('X-Photo-Token', photoToken.sign(s.chatId));
    req.client = cl; req.tgUid = s.chatId; req.hrWeb = true; req.lang = 'uz';
    return next();
  }
  const v = initData.verify(raw);
  if (!v.ok) {
    // Asl sabab (masalan 'Bot sozlanmagan' — server muammosi) logda qoladi
    console.warn('[MA] kirish rad etildi:', v.error);
    return res.status(401).json({ error: authText(req.lang, v.error), code: 'auth' });
  }

  // Rasm havolalari uchun qisqa muddatli token (utils/photoToken)
  res.set('X-Photo-Token', photoToken.sign(v.user.id));
  const client = await Client.findOne({ ...Client.chatQ(String(v.user.id)) });
  if (!client) return res.status(403).json({ error: 'Mijoz topilmadi' });
  if (client.status !== 'active') {
    return res.status(403).json({
      error: client.status === 'blocked' ? 'Hisob to\'xtatilgan' : 'Hisob hali tasdiqlanmagan'
    });
  }
  req.client = client;
  req.tgUid = String(v.user.id);      // kim bosdi: asosiy yoki jamoa a'zosi (javob xabarlari SHUNGA)
  // Tanlagan bo'lsa — o'sha; aks holda Telegram tili (yuqoridagi taxmin)
  if (I18N.LANGS.includes(client.lang)) req.lang = client.lang;
  // Telegram tili — bot bildirishnomalari uchun (u yerda initData yo'q).
  // Faqat o'zgarganda yoziladi: har so'rovda bazaga yozmaymiz.
  const tgLang = (v.user && v.user.language_code) || '';
  if (tgLang && tgLang !== client.tgLang) {
    Client.updateOne({ agencyId: client.agencyId, id: client.id }, { $set: { tgLang } })
      .catch(e => console.error('[MA] tgLang yozilmadi:', e.message));
  }
  next();
});

// Pul bilan bog'liq amallar: TalentHub HR yoqilgan kompaniyada faqat HR rahbari (services/hr.canPay)
const payGuard = (req, res, next) => (require('../services/hr').canPay(req.client, req.tgUid) ? next() : res.status(403).json({ error: tl(req, 'hrl.payBoss') }));

// Kodi yo'q nomzodlarga qisqa kod beradi ("A-3F7C").
// Kod takrorlanmasligi kerak — unikal indeks yo'q, shuning uchun
// bandligini tekshirib, bir necha marta urinamiz.
async function assignCodes(agencyId, rows) {
  const need = rows.filter(r => !r.publicCode);
  if (!need.length) return;

  const taken = new Set(
    (await Candidate.find({ restaurantId: agencyId, publicCode: { $ne: '' } }, 'publicCode').lean())
      .map(c => c.publicCode)
  );

  for (const r of need) {
    let code = null;
    for (let i = 0; i < 12 && !code; i++) {
      const c = anonymize.makeCode();
      if (!taken.has(c)) code = c;
    }
    if (!code) continue;                       // juda kam ehtimol; kodsiz qoladi
    taken.add(code);
    r.publicCode = code;
    await Candidate.updateOne({ restaurantId: agencyId, id: r.id }, { $set: { publicCode: code } });
  }
}

// ── Qidiruv seansi: anonim kartalar ──
router.post('/session/:key', clientGuard, asyncHandler(async (req, res) => {
  const ses = await SearchSession.findOne({ key: req.params.key, clientId: req.client.id });
  if (!ses) return res.status(404).json({ error: 'Qidiruv topilmadi yoki muddati tugagan' });

  const rows = await Candidate.find(
    { restaurantId: ses.agencyId, id: { $in: ses.candidateIds } },
    '-fileData -photo -tgInviteToken'
  ).lean();
  const role = (ses.criteria && ses.criteria.role) || '';

  // Tartib seansdagidek bo'lsin — bot aytgan tartib saqlanadi
  const byId = {};
  for (const r of rows) byId[r.id] = r;
  const pts = await searchPoints(req.client, ses.vacancyId);
  for (const r of await candidateSearch.rankRows(rows, ses.agencyId, role, pts)) byId[r.id] = r;   // ✓ lar; tartib — seansniki
  const ordered = ses.candidateIds.map(id => byId[id]).filter(Boolean);

  res.json({
    summary: ses.summary,
    criteria: publicCriteria(ses.criteria),
    vacancyId: ses.vacancyId || '',
    credits: req.client.credits,
    clientName: req.client.name,
    lang: req.lang,
    candidates: await sessionCards(ses.agencyId, req.client, ordered, req.lang)
  });
}));

// Qidiruv kartalari — bot seansi ham, Mini App qidiruvi ham shundan.
// Anonim karta + kimlik qoidasi: oldin kontaktini ochgan nomzod qidiruvda
// yana chiqsa — ism bilan; bir xil yozuv (lavozim, Toshkent, tillar).
// picked — shu mijozning tanlovida allaqachon bor (qayta tanlanmaydi).
async function sessionCards(agencyId, client, ordered, lang) {
  // Qisqa kodni KO'RSATILGANDA beramiz — kod faqat ko'rilgan nomzodlarda
  await assignCodes(agencyId, ordered);
  const [ids, relBy, sls] = await Promise.all([
    identities(agencyId, client.id, ordered, lang),
    reliability.forCandidates(agencyId, ordered.map(c => c.id)),
    Shortlist.find({ agencyId, clientId: client.id, 'items.candidateId': { $in: ordered.map(c => c.id) } }, 'items.candidateId').lean()
  ]);
  const picked = new Set(sls.flatMap(s => s.items.map(i => i.candidateId)));
  const lvBy = await level.forCandidates(agencyId, ordered, relBy);
  const askBy = await ask.forCandidates(agencyId, client.id, ordered.map(c => c.id), lang);
  return anonymize.forClientList(ordered).map(card => Object.assign(card, ids[card.id], {
    rel: relBy[card.id] || null,                  // ishonchlilik tarixi (services/reliability)
    level: lvBy[card.id] || 'A',                  // daraja S/B/A (services/level)
    // Bot orqali to'g'ridan-to'g'ri suhbatga chaqirsa bo'ladimi (chat id chiqmaydi) — POST /search/:key/candidates/:id/interview
    tg: interviews.reachable(ordered.find(c => c.id === card.id)),
    roleLabel: ids[card.id].roleText,
    location: placeLabel(card.location, lang),
    languages: langsLabel(card.languages, lang),
    // Nega shu o'rinda turibdi (services/rank): "3 yil shu ishda", "rus tilini biladi"...
    checks: rankChecks(ordered.find(c => c.id === card.id).rank, lang),
    ...wayView(ordered.find(c => c.id === card.id)),
    asks: askBy[card.id] || [],
    picked: picked.has(card.id)
  }));
}

// Masofa mijozga: km (butun son) va qaysi filialdan; kmNeed — nomzod hududini belgilagan, ish joyi esa xaritada yo'q
const wayView = (c, v, client) => ({ kmPlace: !c.way && c.homeSet && v ? distance.missingOf(v, client) : '', km: c.way ? c.way.km : null, kmFrom: c.way ? c.way.name : '', kmNeed: !!(!c.way && c.homeSet) });
async function searchPoints(client, vacancyId) {
  const v = vacancyId ? await Vacancy.findOne({ agencyId: client.agencyId, clientId: client.id, id: vacancyId }, 'geo location').lean() : null;
  return distance.pointsOf(v, client);
}

const rankChecks = (r, lang) => (r ? rank.publicChecks(r.checks, (k, v) => I18N.t(lang, k, v)) : []);

// "Umumiy baza"da ko'rinmaydiganlar: shu mijozga ariza berganlar ("Ariza berganlar"da turibdi) va tanlovdagilar
async function mineIds(client) {
  const [ap, sl] = await Promise.all([
    Application.distinct('candidateId', Object.assign({ agencyId: client.agencyId, clientId: client.id }, visibleApps(client))),
    Shortlist.distinct('items.candidateId', { agencyId: client.agencyId, clientId: client.id })
  ]);
  return [...new Set(ap.concat(sl).map(String))];
}

// Kriteriyalar — mijoz tahrirlaydigan qismi (chiplar)
const publicCriteria = c => {
  c = c || {};
  return { role: c.role || null, minExp: c.minExp || null, location: c.location || null, shift: c.shift || null,
    languages: c.languages || [], keywords: c.keywords || [], maxSalary: c.maxSalary || null };
};
// Mijozdan kelgan (yoki AI ajratgan) kriteriyani tozalash — faqat ma'lum maydonlar
function cleanCriteria(b) {
  b = b || {};
  const c = Object.assign({}, candidateSearch.EMPTY, { languages: [], keywords: [] });
  if (isValidRole(b.role) && b.role !== 'boshqa') c.role = b.role;
  const e = parseInt(b.minExp, 10); if (e > 0 && e <= 10) c.minExp = e;
  if (typeof b.location === 'string' && b.location.trim()) c.location = b.location.trim().slice(0, 40);
  c.shift = candidateSearch.normalizeShift(b.shift) || null;
  const list = (v, n) => (Array.isArray(v) ? v : []).map(x => String(x || '').trim().slice(0, 24)).filter(Boolean).slice(0, n);
  c.languages = list(b.languages, 3);
  c.keywords = list(b.keywords, 3);
  const ms = parseInt(b.maxSalary, 10); if (ms >= 1e6 && ms <= 5e7) c.maxSalary = ms;
  return c;
}

// ── "Kim kerak?" — Mini App ichida bazadan qidiruv ──
// Matn -> AI kriteriyalar (candidateSearch.parseQuery, bot bilan BITTA) yoki
// mijoz chiplarda tahrirlagan kriteriyalar -> qidiruv (yumshatish bilan) ->
// seans (tanlov POST /shortlist va /photo/:key/:id shu seansdan ishlaydi) +
// jami son, bozor maoshi (services/market), toraytirish variantlari (facets).
router.post('/search', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {}, agencyId = req.client.agencyId;
  const text = String(b.text || '').trim().slice(0, 300);
  const audio = typeof b.audio === 'string' ? b.audio : '';
  let crit, summary = '', transcript = '', aiErr = null;
  if (audio) {
    // Mini App ichida yozilgan ovoz -> OGG -> AI (bot bilan bitta parseQuery)
    if (audio.length > 7e6) return res.status(400).json({ error: tl(req, 'sx.voiceFail') });
    let ogg;
    try { ogg = await voiceAudio.toOgg(Buffer.from(audio, 'base64')); }
    catch (e) { console.error('[MA] ovoz o\'girilmadi:', e.message); return res.status(400).json({ error: tl(req, 'sx.voiceFail') }); }
    try {
      const r = await candidateSearch.parseQuery({ audio: { mimeType: 'audio/ogg', data: ogg.toString('base64') } }, agencyId);
      crit = cleanCriteria(r); summary = String(r.summary || '').slice(0, 200); transcript = String(r.transcript || '').slice(0, 300);
    } catch (e) {
      console.error('[MA] ovozli qidiruv AI:', e.message);
      return res.status(ai.isBusy(e) ? 503 : 400).json({ error: tl(req, ai.isBusy(e) ? 'sx.aiBusy' : 'sx.voiceFail') });
    }
  } else if (text) {
    try {
      const r = await candidateSearch.parseQuery({ text }, agencyId);
      crit = cleanCriteria(r); summary = String(r.summary || '').slice(0, 200);
    } catch (e) {
      // AI ishlamasa ham qidiruv to'xtamasin: lavozimni matndan taniymiz
      console.error('[MA] qidiruv AI:', e.message);
      aiErr = e;
      crit = cleanCriteria({ role: vac.guessRole(text) });
    }
  } else crit = cleanCriteria(b.criteria);
  const base = b.base === true;             // "Umumiy baza" bo'limi: lavozimsiz ham ochiladi (hammasi, kuchlilari tepada)
  if (!base && !crit.role && !crit.keywords.length && !crit.location) {
    return res.status(aiErr && ai.isBusy(aiErr) ? 503 : 400).json({ error: tl(req, aiErr && ai.isBusy(aiErr) ? 'sx.aiBusy' : 'sx.needMore') });
  }

  crit.includeTest = !!req.client.isTest;    // sinov mijozi sinov nomzodini ham ko'radi (agent bilan bir xil)
  crit.limit = 30;
  if (base) crit.excludeIds = await mineIds(req.client);
  crit.points = await searchPoints(req.client, b.vacancyId ? String(b.vacancyId) : '');
  const found = await candidateSearch.search(crit, agencyId, { limit: 30 });
  const total = found.total || 0;
  const [facets, mk] = await Promise.all([
    found.rows.length ? candidateSearch.facets(crit, agencyId, total) : [],
    crit.role ? market.stats(agencyId, { role: crit.role, location: crit.location || '' }).catch(() => null) : null
  ]);

  // Vakansiyadan kelgan qidiruv shu vakansiyaga bog'lanadi (tanlov o'sha vakansiyaga)
  let vacancyId = '';
  if (b.vacancyId) {
    const v = await Vacancy.findOne({ agencyId, clientId: req.client.id, id: String(b.vacancyId) }, 'id').lean();
    if (v) vacancyId = v.id;
  }
  const key = relay.makeToken();
  await SearchSession.create({ key, agencyId, clientId: req.client.id, vacancyId,
    criteria: publicCriteria(crit), summary, candidateIds: found.rows.map(r => r.id),
    relaxFields: found.relaxFields || [], includeTest: crit.includeTest, base });

  res.json({
    key, vacancyId, summary, transcript,
    criteria: publicCriteria(crit),
    total, shown: found.rows.length,
    relaxed: found.relaxFields || [],
    facets: facets.map(f => ({ key: f.key, count: f.count, patch: f.patch })),
    market: mk && mk.median ? { median: mk.median, p25: mk.p25, p75: mk.p75, n: mk.n } : null,
    ...(base ? { roles: await candidateSearch.rolesIn({ includeTest: crit.includeTest, excludeIds: crit.excludeIds }, agencyId) } : {}),
    candidates: await sessionCards(agencyId, req.client, found.rows, req.lang)
  });
}));

// ── "Yana ko'rsatish" — qidiruvning keyingi 30 tasi (2026-11-28: "184 ta topildi, 30 tasi ko'rsatildi" —
// qolganini ko'rish yo'li yo'q edi). Yumshatish birinchi qidiruvdagidek (relaxFields), yangi nomzodlar
// seansga qo'shiladi — rasm (/photo/:key/:id) va tanlov (/shortlist) shu ro'yxat bilan ishlaydi.
router.post('/search/:key/more', clientGuard, asyncHandler(async (req, res) => {
  const ses = await SearchSession.findOne({ key: req.params.key, clientId: req.client.id });
  if (!ses) return res.status(404).json({ error: tl(req, 'sx.expired') });
  // Jonlida birinchi variant (page + skip) "Server xatosi" berdi (2026-11-28) — endi qidiruvning o'zi
  // (search), allaqachon ko'rsatilganlar chiqarib tashlanadi (excludeIds): bot va /search bilan bitta yo'l.
  // Har qadam alohida — xato bo'lsa alertda qaysi qadam ekani ko'rinadi.
  let step = 'crit';
  try {
    const shown = (ses.candidateIds || []).map(String);
    const crit = Object.assign(cleanCriteria(ses.criteria || {}), { includeTest: !!ses.includeTest, excludeIds: ses.base ? shown.concat(await mineIds(req.client)) : shown, limit: 30,
      points: await searchPoints(req.client, ses.vacancyId) });
    step = 'search';
    const found = await candidateSearch.search(crit, ses.agencyId, { limit: 30 });
    const have = new Set(shown);
    const rows = (found.rows || []).filter(x => !have.has(x.id));
    step = 'save';
    if (rows.length) await SearchSession.updateOne({ _id: ses._id }, { $push: { candidateIds: { $each: rows.map(x => x.id) } } });
    step = 'cards';
    const cards = await sessionCards(ses.agencyId, req.client, rows, req.lang);
    const total = Math.max(parseInt((req.body || {}).total, 10) || 0, shown.length + rows.length);
    res.json({ candidates: cards, hasMore: rows.length >= 30 && shown.length + rows.length < Math.min(total, 500), total });
  } catch (e) {
    e.message = `[more:${step}] ${e.message}`;
    require('../services/alert').report(`POST /api/ma/search/more (${step})`, e);
    res.status(500).json({ error: tl(req, 'sx.moreFail'), code: step });
  }
}));

// ══ HR YORDAMCHI (2026-11-29) ════════════════════════════════
// Anas: "Mini App ichida AI HR bo'lsin — Siri/Alisa kabi, mijoz gapirib og'rig'ini aytadi, u odam topadi".
// Miyasi — botdagi HR agenti (services/agent.handleClient: suhbat xotirasi, mezon, qidiruv, yumshatish).
// Mini App suhbati botdagidan alohida xotirada ('ma:<mijoz>'). Raqamlar va nomzodlar — bazadan, AI o'ylab topmaydi.

// Salomlashish — kunlik holat bazadan (AI'siz): javobsiz arizalar, ertangi suhbatlar, qo'ng'iroq kutayotganlar
router.get('/hr/hello', clientGuard, asyncHandler(async (req, res) => {
  const c = req.client, now = new Date();
  const L = tlocalDay(now);
  const [apps, ivs, sls] = await Promise.all([
    Application.countDocuments(Object.assign({ agencyId: c.agencyId, clientId: c.id, state: { $nin: ['shortlisted', 'rejected'] } }, visibleApps(c))),
    Interview.countDocuments({ agencyId: c.agencyId, clientId: c.id, status: { $in: ['scheduled', 'confirmed'] }, at: { $gte: now, $lt: L.dayAfter } }),
    Shortlist.find({ agencyId: c.agencyId, clientId: c.id, 'items.state': 'revealed' }, 'items.state').lean()
  ]);
  const calls = sls.reduce((n, s) => n + (s.items || []).filter(i => i.state === 'revealed').length, 0);
  const parts = [];
  if (apps) parts.push(tl(req, 'hr.hApps', { n: apps }));
  if (ivs) parts.push(tl(req, 'hr.hIv', { n: ivs }));
  if (calls) parts.push(tl(req, 'hr.hCalls', { n: calls }));
  res.json({
    text: (parts.length ? tl(req, 'hr.hi', { s: parts.join(', ') }) : tl(req, 'hr.hiEmpty')),
    voice: require('../services/tts').enabled(),
    hints: [tl(req, 'hr.ex1'), tl(req, 'hr.ex2'), tl(req, 'hr.ex3')]
  });
}));
// Toshkent bo'yicha bugun/ertaga chegarasi (ertangi kun oxirigacha)
function tlocalDay(now) {
  const t = new Date(now.getTime() + 5 * 3600e3); t.setUTCHours(0, 0, 0, 0);
  return { dayAfter: new Date(t.getTime() + 2 * 864e5 - 5 * 3600e3) };
}

// Gaplashish: matn yoki ovoz -> agent -> javob + nomzod kartalari (+ ixtiyoriy ovozli javob)
router.post('/hr', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {}, c = req.client;
  const text = String(b.text || '').trim().slice(0, 500);
  let input;
  if (typeof b.audio === 'string' && b.audio) {
    if (b.audio.length > 7e6) return res.status(400).json({ error: tl(req, 'sx.voiceFail') });
    let ogg;
    try { ogg = await voiceAudio.toOgg(Buffer.from(b.audio, 'base64')); }
    catch (e) { console.error('[HR] ovoz o\'girilmadi:', e.message); return res.status(400).json({ error: tl(req, 'sx.voiceFail') }); }
    input = { audio: { mimeType: 'audio/ogg', data: ogg.toString('base64') } };
  } else if (text) input = { text };
  else return res.status(400).json({ error: tl(req, 'sx.needMore') });

  let out;
  try { out = await agent.handleClient({ client: c, chatId: 'ma:' + c.id, input, lang: req.lang, persona: 'ma' }); }
  catch (e) {
    console.error('[HR] agent:', e.message);
    return res.status(ai.isBusy(e) ? 503 : 500).json({ error: tl(req, ai.isBusy(e) ? 'sx.aiBusy' : 'hr.fail') });
  }
  const L = out.lang || req.lang;
  // Vakansiya amali: qoralama + tasdiq kartasi (saqlanmaydi — /hr/action da mijoz tasdiqlaydi)
  if (out.vacancyIntent) {
    let d = { op: 'none' };
    try { d = await hrActions.draft({ client: c, text: out.userText, history: out.history, lang: L }); }
    catch (e) { console.error('[HR] qoralama:', e.message); }
    if (d.op === 'none') {
      return res.json({ reply: out.reply || I18N.t(L, 'hr.vacWhat'), transcript: out.transcript || '', lang: L, candidates: [] });
    }
    return res.json({
      reply: d.reply || out.reply || I18N.t(L, d.op === 'create' ? 'hr.draftNew' : 'hr.draftEdit'),
      transcript: out.transcript || '', lang: L, candidates: [], action: await hrPending(c, d, L)
    });
  }
  // Kartalar: seansning birinchi 5 tasi (to'liq ro'yxat — qidiruv sahifasi, openSx(key))
  let cands = [];
  if (out.searchKey) {
    const ses = await SearchSession.findOne({ key: out.searchKey, clientId: c.id }).lean();
    const ids = ((ses && ses.candidateIds) || []).slice(0, 5);
    const rows = await Candidate.find({ restaurantId: c.agencyId, id: { $in: ids } }, '-fileData -photo -tgInviteToken').lean();
    const by = Object.fromEntries((await candidateSearch.rankRows(rows, c.agencyId, (ses && ses.criteria && ses.criteria.role) || '',
      await searchPoints(c, ses && ses.vacancyId))).map(r => [r.id, r]));
    cands = await sessionCards(c.agencyId, c, ids.map(id => by[id]).filter(Boolean), L);
  }
  const reply = out.searchKey
    ? [out.reply, out.total ? I18N.t(L, 'ag.total', { n: out.total }) : I18N.t(L, 'hr.relaxed', { x: (out.relaxed || []).join(', ') || '—' })].filter(Boolean).join(' ')
    : (out.reply || out.text || '');
  // Ovozli javob BU YERDA tayyorlanmaydi (2026-11-29: ovoz xizmati navbatda 25 s gacha kutadi, matn + ovoz
  // birga kelganda iPhone so'rovni uzib "Load failed" berardi) — matn darhol, ovoz alohida /hr/tts so'rovida
  // draft — shu lavozimda ochiq vakansiyasi yo'q: ilova nomzodlarni ko'rsatib, keyin /hr/draft dan tayyor vakansiyani oladi
  const conv = out.searchKey ? await require('../models/Conversation').findOne({ chatId: 'ma:' + c.id }, 'criteria').lean() : null;
  const role = (conv && conv.criteria && conv.criteria.role) || '';
  const draft = !!role && !await Vacancy.exists({ agencyId: c.agencyId, clientId: c.id, role, status: 'open' });
  res.json({ reply, transcript: out.transcript || '', lang: L, key: out.searchKey || '', total: out.total || 0,
    pool: out.pool || 0, candidates: cands, draft });
}));

// Kutilayotgan amal kartasi: qoralama saqlanmaydi, /hr/action da mijoz tasdiqlaydi
async function hrPending(c, d, L) {
  const id = relay.makeToken();
  const prev = d.vacancy ? await Vacancy.findOne({ agencyId: c.agencyId, clientId: c.id, id: d.vacancy.id }).lean() : null;
  await require('../models/Conversation').updateOne({ chatId: 'ma:' + c.id },
    { $set: { pending: { id, op: d.op, vacancyId: prev ? prev.id : '', fields: d.fields, at: new Date() } } });
  return { id, op: d.op, vacancyId: prev ? prev.id : '', title: (prev && prev.title) || d.fields.title || '',
    rows: hrActions.rows(d.op, d.fields, prev, L), fields: d.fields };
}

// "Ofitsiant kerak, kechqurunga" — nomzodlar chiqqach, shu gapdan TAYYOR vakansiya (2026-12-23, Anas: "asosiy narsamiz
// mijozga vakansiya yozdirish emas"). Alohida so'rov: nomzodlar AI'ning ikkinchi javobini kutmaydi; yiqilsa — jim.
router.post('/hr/draft', clientGuard, asyncHandler(async (req, res) => {
  const c = req.client;
  const conv = await require('../models/Conversation').findOne({ chatId: 'ma:' + c.id }).lean();
  const turns = (conv && conv.turns) || [], i = turns.map(x => x.r).lastIndexOf('u');
  if (i < 0) return res.json({ action: null });
  const L = req.lang;
  let d = { op: 'none' };
  try { d = await hrActions.draft({ client: c, text: turns[i].t, history: agent.historyText(turns.slice(0, i)), lang: L, create: true }); }
  catch (e) { console.error('[HR] vakansiya qoralamasi:', e.message); }
  if (d.op !== 'create') return res.json({ action: null });
  res.json({ reply: I18N.t(L, 'hr.draftAlso'), action: await hrPending(c, d, L) });
}));

// Ovozli javob — matn chiqqandan KEYIN alohida; yiqilsa yoki kechiksa matn baribir turibdi
router.post('/hr/tts', clientGuard, asyncHandler(async (req, res) => {
  const tts = require('../services/tts');
  const text = String((req.body || {}).text || '').trim().slice(0, 400);
  const lang = (req.body || {}).lang === 'ru' ? 'ru' : 'uz';
  if (!text || !tts.enabled()) return res.json({ audio: null });
  try {
    const buf = await tts.synth(text, lang);
    const head = buf.slice(0, 4).toString('latin1');
    const mime = head === 'RIFF' ? 'audio/wav' : head === 'OggS' ? 'audio/ogg' : 'audio/mpeg';
    res.json({ audio: { mime, data: buf.toString('base64') } });
  } catch (e) { console.error('[HR] ovozli javob:', e.message); res.json({ audio: null }); }
}));

// Tasdiq: kartadagi "Joylash"/"Saqlash" (ok) yoki "Bekor qilish". Faqat oxirgi qoralama, 30 daqiqa ichida.
// Yozish — forma bilan BITTA yo'l (createVacancyFor / updateVacancyFor).
router.post('/hr/action', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {}, c = req.client;
  const Conversation = require('../models/Conversation');
  const conv = await Conversation.findOne({ chatId: 'ma:' + c.id });
  const p = conv && conv.pending;
  if (!p || p.id !== String(b.id || '') || Date.now() - new Date(p.at).getTime() > 30 * 60e3) {
    return res.status(409).json({ error: tl(req, 'hr.actOld') });
  }
  await Conversation.updateOne({ _id: conv._id }, { $set: { pending: null } });
  if (!b.ok) {
    conv.turns.push({ r: 'u', t: '[bekor qildi]' }, { r: 'b', t: tl(req, 'hr.actNo') });
    await Conversation.updateOne({ _id: conv._id }, { $set: { turns: conv.turns.slice(-16) } });
    return res.json({ ok: true, reply: tl(req, 'hr.actNo') });
  }
  try {
    const v = p.op === 'create' ? await createVacancyFor(c, p.fields) : await updateVacancyFor(c, p.vacancyId, p.fields, publicBase(req));
    const reply = tl(req, p.op === 'create' ? 'hr.actCreated' : (p.fields.status === 'closed' ? 'hr.actClosed' : 'hr.actSaved'), { t: vac.titleFor(v, req.lang) });
    conv.turns.push({ r: 'u', t: '[tasdiqladi]' }, { r: 'b', t: reply });
    await Conversation.updateOne({ _id: conv._id }, { $set: { turns: conv.turns.slice(-16) } });
    res.json({ ok: true, reply, vacancy: { id: v.id, title: vac.titleFor(v, req.lang), status: v.status } });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    throw e;
  }
}));

// Suhbatni boshidan boshlash (mezonlar unutiladi)
router.post('/hr/reset', clientGuard, asyncHandler(async (req, res) => {
  await require('../models/Conversation').deleteOne({ chatId: 'ma:' + req.client.id });
  res.json({ ok: true });
}));

// ── Nomzod fotosi ──
// Alohida endpoint: faqat shu mijozning seansidagi nomzod uchun.
router.get('/photo/:key/:id', asyncHandler(async (req, res) => {
  const uid = photoToken.verify(req.query.t);
  if (!uid) return res.status(401).end();

  const client = await photoClient(uid);
  if (!client) return res.status(403).end();

  const ses = await SearchSession.findOne({ key: req.params.key, clientId: client.id });
  if (!ses || !ses.candidateIds.includes(req.params.id)) return res.status(404).end();

  const c = { photo: await blobs.photo(ses.agencyId, req.params.id) };
  if (!c.photo) return res.status(404).end();

  const m = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(c.photo);
  if (!m) return res.status(404).end();
  res.set('Content-Type', m[1]);
  res.set('Cache-Control', 'private, max-age=21600');
  res.send(Buffer.from(m[2], 'base64'));
}));

// ── Tanlovni yuborish ──
// ── Bazadagi (ariza bermagan) mos nomzodni to'g'ridan-to'g'ri suhbatga chaqirish (2026-12-15, Anas) ──
// Faqat vakansiyadan ochilgan "Mos nomzodlar" seansidagi nomzod (mijoz boshqa id yubora olmaydi), o'z-o'ziga xizmat
// qiladigan mijoz, nomzod botda va ish qidiryapti. Kontakt ochilmaydi, kredit nomzod qabul qilganda (interviews.chargeDeferred).
// Taklif yiqilsa (balans band, vaqt noto'g'ri) — qo'shilgan element / yangi tanlov olib tashlanadi.
// Uchta amal (bazadan chaqirish, arizachini chaqirish, rad etish) alohida funksiya: telefon bittalab, HR paneli ko'pchilikka birdan ishlatadi
const amalX = (m, status = 400, x = {}) => Object.assign(new Error(m), { status, ...x });
const amal = f => asyncHandler(async (req, res) => {
  try { res.json(await f(req)); } catch (e) { if (!e.status) throw e; res.status(e.status).json({ error: e.message, ...(e.code !== undefined ? { code: e.code } : {}), ...(e.noCredits !== undefined ? { noCredits: e.noCredits } : {}) }); }
});
async function inviteBase(req, key, candId, body, jim) {
  if (vac.isManaged(req.client)) throw amalX(tl(req, 'ap.managedOnly'));
  const ses = await SearchSession.findOne({ key: String(key || ''), clientId: req.client.id }).lean();
  if (!ses) throw amalX('Qidiruv topilmadi yoki muddati tugagan', 404);
  const candidateId = String(candId || '');
  if (!ses.candidateIds.includes(candidateId)) throw amalX('Nomzod topilmadi', 404);
  const agencyId = ses.agencyId;
  // Umumiy bazadan (vakansiyasiz qidiruv) chaqirishda vakansiyani mijoz tanlaydi — nomzod aniq shartlarni ko'radi
  const vacId = ses.vacancyId || String((body || {}).vacancyId || '');
  const v = vacId ? await Vacancy.findOne({ agencyId, clientId: req.client.id, id: vacId, status: { $ne: 'closed' } }).lean() : null;
  if (!v) throw amalX('Nomzodni vakansiyadan qidiring («Mos nomzodlar»)');
  const cand = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'id tgChatId tgState jobStatus isTest').lean();
  if (!cand || cand.jobStatus === 'not_looking') throw amalX('Nomzod hozir ish qidirmayapti');
  if (!interviews.reachable(cand)) throw amalX('Nomzod Telegramda emas — vaqtni telefonda kelishing', 400, { code: 'no_tg' });

  let sl = await Shortlist.findOne({ agencyId, clientId: req.client.id, vacancyId: v.id, status: { $ne: 'done' } });
  const created = !sl;
  if (!sl) sl = await Shortlist.create({ id: uuidv4(), agencyId, clientId: req.client.id, vacancyId: v.id,
    summary: v.title || ses.summary || '', items: [], status: 'new' });
  const added = !sl.items.some(i => i.candidateId === candidateId);
  if (added) { sl.items.push({ candidateId, state: 'selected' }); sl.updatedAt = new Date(); await sl.save(); }

  const b = body || {};
  let iv;
  try {
    iv = await interviews.offer({ agencyId, clientId: req.client.id, shortlistId: sl.id, candidateId, jim,
      mode: b.mode === 'fixed' ? 'fixed' : 'pick', at: b.at || null, prefs: b.prefs || null,
      address: String(b.address || ''), place: String(b.place || ''), work: b.work, slots: Array.isArray(b.slots) ? b.slots.slice(0, 12) : null });
  } catch (e) {
    if (created) await Shortlist.deleteOne({ agencyId, id: sl.id, 'items.1': { $exists: false } });
    else if (added) await Shortlist.updateOne({ agencyId, id: sl.id }, { $pull: { items: { candidateId, state: 'selected' } } });
    throw amalX(e.message, 400, { code: e.code || '', noCredits: !!e.noCredits });
  }
  await Candidate.updateOne({ restaurantId: agencyId, id: candidateId }, { $addToSet: { shownToClients: req.client.id } });
  return { ok: true, iv, shortlistId: sl.id, candidateId, contact: await openedContact(agencyId, candidateId) };
}
router.post('/search/:key/candidates/:id/interview', clientGuard, amal(req => inviteBase(req, req.params.key, req.params.id, req.body)));

router.post('/shortlist', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const ses = await SearchSession.findOne({ key: String(b.key || ''), clientId: req.client.id });
  if (!ses) return res.status(404).json({ error: 'Qidiruv topilmadi yoki muddati tugagan' });

  // Faqat shu seansdagi nomzodlar — mijoz boshqa id yubora olmasin.
  // Takror id bitta tanlovda ikki element (ikki kredit) bo'lmasin.
  const picked = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))]
    .filter(id => ses.candidateIds.includes(id))
    .slice(0, 20);
  if (!picked.length) return res.status(400).json({ error: 'Nomzod tanlanmadi' });

  // Har tanlovning vakansiyasi bo'lsin — nomzod kontakt ochilgach
  // "qayerga, qanday shartda" ni ko'radi. Yiqilsa tanlov baribir saqlanadi.
  //   vakansiyadan qidiruv ("Mos nomzodlar") -> o'sha vakansiya
  //   bot qidiruvi                           -> topiladi yoki yasaladi
  let vacancyId = '', fromVacancy = null;
  try {
    // Umumiy bazadan: mijozning shu lavozimdagi ochiq vakansiyasi (b.vacancyId); bo'lmasa — qidiruvdan yasaladi
    const vacId = ses.vacancyId || String(b.vacancyId || '');
    if (vacId) {
      fromVacancy = await Vacancy.findOne({
        agencyId: ses.agencyId, clientId: req.client.id, id: vacId
      }).lean();
    }
    if (fromVacancy) {
      vacancyId = fromVacancy.id;
    } else {
      const crit = Object.assign({}, ses.criteria || {});
      if (!crit.role) crit.role = ((await Candidate.findOne({ restaurantId: ses.agencyId, id: picked[0] }, 'role').lean()) || {}).role || null;
      const v = await vacAuto.ensureFromSearch({
        agencyId: ses.agencyId, client: req.client, criteria: crit
      });
      vacancyId = v.id;
    }
  } catch (e) {
    console.error('[MA] tanlov vakansiyaga bog\'lanmadi:', e.message);
  }

  const sl = await Shortlist.create({
    id: uuidv4(),
    agencyId: ses.agencyId,
    clientId: req.client.id,
    vacancyId,
    summary: ses.summary || '',
    items: picked.map(candidateId => ({ candidateId, state: 'selected' })),
    status: 'new'
  });

  // Nomzodlarga "kimga ko'rsatilgan" belgisi — takror taklif qilmaslik uchun
  await Candidate.updateMany(
    { restaurantId: ses.agencyId, id: { $in: picked } },
    { $addToSet: { shownToClients: req.client.id } }
  );

  // Sizga xabar — TO'LIQ kontakt bilan (bu agentlik chati, mijoznikisi emas).
  //
  // Har nomzod ALOHIDA xabar bo'lib ketadi, chunki har biriga o'z tugmasi
  // kerak: tugma bosilgach o'sha xabarning o'zi natijaga almashtiriladi.
  // Hammasi bitta xabarda bo'lsa, bittasini bajargach qolganlari ham
  // yo'qolib ketardi.
  try {
    const agency = await Restaurant.findOne({ id: ses.agencyId });
    const adminChat = agency && agency.telegram && agency.telegram.adminChatId;
    if (adminChat) {
      const token = tg.platformToken();
      const cands = await Candidate.find(
        { restaurantId: ses.agencyId, id: { $in: picked } },
        'id fullName phone email desiredPosition publicCode age location experienceYears experienceMonths'
      ).lean();
      const byId = Object.fromEntries(cands.map(c => [c.id, c]));

      await tg.sendMessage(token, adminChat,
        `📋 ${req.client.name} — ${picked.length} ta nomzod tanladi\n` +
        `So'rov: ${ses.summary}\n` +
        `Balans: ${req.client.credits} kredit\n\n` +
        `Har nomzod bilan gaplashib, pastdagi tugmalar bilan belgilang.`);

      // Tartib mijoz tanlagandek qolsin
      for (const id of picked) {
        const c = byId[id];
        if (!c) continue;

        const parts = [
          `${c.fullName || 'Nomsiz'}  (${c.publicCode || '—'})`,
          c.desiredPosition || '',
          [c.age ? c.age + ' yosh' : '', c.location || '',
           c.experienceYears ? c.experienceYears + ' yil tajriba' : (c.experienceMonths ? '1 yilgacha tajriba' : '')]
            .filter(Boolean).join(' · '),
          '',
          `📞 ${c.phone || 'telefon yo\'q'}`,
          c.email ? `✉️ ${c.email}` : ''
        ].filter(Boolean);

        // Har karta alohida: bittasi yiqilsa (429 qayta urinishdan keyin
        // ham) qolganlari baribir yetib borsin — ular tugma bilan keladi
        try {
          await tg.sendMessage(token, adminChat, parts.join('\n'),
            { reply_markup: shortlistSvc.cbKeyboard(sl.id, c.id) });
        } catch (e) {
          console.error('[MA] nomzod kartasi ketmadi:', c.id, e.message);
        }
      }
    }
  } catch (e) {
    console.error('[MA] adminga xabar ketmadi:', e.message);   // tanlov baribir saqlangan
  }

  // Mijozdan vakansiya shartlarini so'raymiz — tanlovdan KEYIN.
  // Oldin so'rasak bu anketa bo'lardi; hozir esa tabiiy: odam tanladi,
  // endi "nima taklif qilasiz?" mantiqiy savol. Javob nomzodga
  // qo'ng'iroq qilganda kerak bo'ladi.
  //
  // Vakansiyadan qidirilgan va unda maosh bor bo'lsa — so'ramaymiz:
  // shartlar allaqachon yozilgan, ikkinchi marta so'rash bezovta qiladi.
  try {
    // Mijoz tilida (req.lang — Client.lang yoki Telegram tili)
    if (me(req)) {
      const accepted = tl(req, 'slb.accepted', { n: picked.length });
      if (fromVacancy && (fromVacancy.salaryFrom || fromVacancy.salaryTo)) {
        await tg.sendMessage(tg.platformToken(), me(req),
          `${accepted}\n\n${tl(req, 'slb.willTalk', { v: vac.titleFor(fromVacancy, req.lang) })}`);
      } else {
        await agent.askOffer(me(req), sl.id);
        await tg.sendMessage(tg.platformToken(), me(req),
          `${accepted}\n\n${tl(req, 'slb.askOffer')}`);
      }
    }
  } catch (e) {
    console.error('[MA] taklif so\'rovi yuborilmadi:', e.message);
  }

  res.json({ ok: true, shortlistId: sl.id, count: picked.length });
}));

// ══ MIJOZ KABINETI ═══════════════════════════════════════════
//
// DIQQAT — anonim chegarasi: bu fayldan odatda kontakt CHIQMAYDI.
// Yagona istisno quyida: `state === 'revealed'` bo'lgan nomzod. Mijoz
// uning uchun kredit to'lagan, siz nomzod bilan gaplashib tasdiqlagansiz.
// Boshqa hech qaysi holatda ism/telefon/email qaytarilmaydi.

// Ichki holat -> mijozga ko'rinadigan guruh. Yozuvi lug'atda: 'cs.<holat>'.
const CLIENT_STATE = {
  selected: 'waiting', contacting: 'waiting', candidate_ok: 'waiting',
  candidate_no: 'no', revealed: 'open', interview: 'open',
  hired: 'hired', not_fit: 'no', refunded: 'refunded'
};

// ── Potensial mijoz qadamlari (Client.lead, panel /tashqi.html): Mini App ochildi — /me har ochilishda keladi
// (qarorlardan keyin ham), shuning uchun 30 daqiqa ichidagisi bitta ochilish. Birinchi ochilishda agentlikka xabar —
// HR shu payt qo'ng'iroq qilishi mumkin ("ko'ryapti" — eng issiq lahza).
async function leadOpened(client) {
  const now = new Date(), L = client.lead || {};
  const fresh = !L.appLast || now - new Date(L.appLast) > 30 * 60000;
  const set = { 'lead.appLast': now };
  if (!L.appAt) set['lead.appAt'] = now;
  const r = await Client.updateOne({ _id: client._id }, fresh ? { $set: set, $inc: { 'lead.appOpens': 1 } } : { $set: set });
  if (L.appAt || !r.modifiedCount) return;
  const agm = await Restaurant.findOne({ id: client.agencyId }, 'telegram').lean();
  const chat = agm && agm.telegram && agm.telegram.adminChatId;
  if (chat && tg.isPlatformReady()) await tg.sendMessage(tg.platformToken(), chat,
    `${client.isTest ? '🧪 SINOV · ' : ''}👀 ${client.name} nomzodlarni ko'ryapti (Mini App birinchi marta ochildi)`).catch(() => {});
}
// "Tajribali nomzodlarni ko'rish" bosildi (ilmoq ishladimi — panelda ko'rinadi)
router.post('/lead/offers', clientGuard, asyncHandler(async (req, res) => {
  if (!vac.isManaged(req.client)) return res.json({ ok: true });
  await Client.updateOne({ _id: req.client._id, 'lead.ofAt': null }, { $set: { 'lead.ofAt': new Date() } });
  res.json({ ok: true });
}));

// ── Mijoz haqida: balans va qisqa statistika ──
router.get('/me', clientGuard, asyncHandler(async (req, res) => {
  // /me har qaror, to'lov va til almashishidan keyin chaqiriladi — faqat sanoq uchun kerakli maydonlar
  const rows = await Shortlist.find({ agencyId: req.client.agencyId, clientId: req.client.id },
    'createdAt items.state items.revealedAt').lean();

  let picked = 0, revealed = 0, hours = [];
  for (const r of rows) {
    for (const it of r.items) {
      picked++;
      if (it.state === 'revealed' && it.revealedAt) {
        revealed++;
        hours.push((new Date(it.revealedAt) - new Date(r.createdAt)) / 36e5);
      }
    }
  }
  const avg = hours.length ? hours.reduce((a, b) => a + b, 0) / hours.length : null;
  if (vac.isManaged(req.client)) leadOpened(req.client).catch(e => console.error('[lead] app:', e.message));

  res.json({
    name: req.client.name,
    showName: !!req.client.showName,     // nomzodga nom ko'rinadimi (rad xabari ko'rinishi uchun)
    credits: req.client.credits,
    // Agentlik boshqaradi: arizada faqat "Suhbatga chaqirish / Kerak emas" (kontaktni HR kelishadi)
    managed: vac.isManaged(req.client),
    plan: billing.planView(req.client),
    vip: await require('../services/vip').state(req.client),   // { on, cap, used, left, free }
    lang: req.lang,
    stats: {
      searches: rows.length,
      picked,
      revealed,
      avgHours: avg == null ? null : Math.round(avg * 10) / 10
    }
  });
}));

// ── Interfeys tili ──
// Mijozga yoziladi (brauzerga emas) — keyin bot xabarlari ham shu tilda.
router.patch('/lang', clientGuard, asyncHandler(async (req, res) => {
  const lang = String((req.body || {}).lang || '');
  if (!I18N.LANGS.includes(lang)) return res.status(400).json({ error: 'Amal noto\'g\'ri' });
  await Client.updateOne({ agencyId: req.client.agencyId, id: req.client.id }, { $set: { lang } });
  // Chatdagi "Kabinet" tugmasi ham yangi tilda
  if (me(req)) {
    tg.setChatMenuButton(tg.platformToken(), me(req), I18N.t(lang, 'bot.menu'),
      `${publicBase(req)}/miniapp.html`).catch(e => console.error('[MA] menyu tugmasi:', e.message));
  }
  res.json({ ok: true, lang });
}));

// ── Tanlovlarim ──
router.get('/shortlists', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  const rows = await Shortlist.find({ agencyId, clientId: req.client.id })
    .sort({ createdAt: -1 }).limit(50).lean();
  if (!rows.length) return res.json([]);

  res.json(await shortlistView(agencyId, req.client.id, rows, req.lang));
}));

// ── Tanlov elementlarining ko'rinishi ──
// Bitta joyda: "Tanlovlar" ekrani ham, vakansiya sahifasi ham shundan oladi —
// biri boshqacha ko'rsatib qo'ymasin.


// Lavozim — rezyumedagi xom matn ("Хостес") emas, rol bo'yicha bir xil
// lang — mijoz tili; rol yozuvi lug'atdan ('role.<kalit>')
function roleText(c, lang = 'uz') {
  if (isValidRole(c.role)) return I18N.t(lang, 'role.' + c.role);
  // Rol 'boshqa' — lavozimni rezyume matnidan taniymiz
  // ("Хостес" -> Xostess), aks holda mijozga xom ruscha matn chiqadi
  const g = vac.guessRole(c.desiredPosition);
  if (g) return I18N.t(lang, 'role.' + g);
  const d = String(c.desiredPosition || '').trim();
  return d ? d[0].toUpperCase() + d.slice(1) : I18N.t(lang, 'role.candidate');
}

// ── Nomzod "kimligi" — HAMMA JOYDA bitta qoida ──
// Kontakt ochilgan (contactView) — ism va telefon; aks holda null (anonim,
// kod). Lavozim — rol bo'yicha bir xil (roleText). Frontend whoOf() shundan
// sarlavha quradi: ochiq -> ism / lavozim, yopiq -> lavozim / kod.
// Ilgari Arizalar va qidiruv kartalari kontakt ochilgandan keyin ham
// kodni ko'rsatardi — har joy o'zicha anonim bo'lib qolgan edi.
async function identities(agencyId, clientId, cands, lang) {
  const ids = cands.map(c => c.id);
  if (!ids.length) return {};
  const [pairs, threads] = await Promise.all([
    contactView.openPairs({ agencyId, clientId, candidateIds: ids }),
    ChatThread.find({ agencyId, clientId, kind: 'cc', candidateId: { $in: ids } }, 'id candidateId').lean()
  ]);
  const open = new Set(pairs.map(p => p.candidateId)), phone = new Set(pairs.filter(p => p.phone).map(p => p.candidateId));
  const tBy = Object.fromEntries(threads.map(t => [t.candidateId, t.id]));
  const out = {};
  for (const c of cands) {
    const o = open.has(c.id);
    out[c.id] = {
      roleText: roleText(c, lang),
      contact: o ? contactView.contactOf(c, phone.has(c.id)) : null,
      threadId: o ? (tBy[c.id] || '') : ''
    };
  }
  return out;
}

// Voronka bosqichi (bosqichlar chizig'i uchun). Kontaktgacha — null.
const STAGE = { revealed: 'contact', interview: 'interview', hired: 'hired', not_fit: 'not_fit' };

async function shortlistView(agencyId, clientId, rows, lang = 'uz') {
  if (!rows.length) return [];
  const ids = [...new Set(rows.flatMap(r => r.items.map(i => i.candidateId)))];
  const vids = [...new Set(rows.map(r => r.vacancyId).filter(Boolean))];
  const [cands, vs, threads] = await Promise.all([
    Candidate.find({ restaurantId: agencyId, id: { $in: ids } },
      'id publicCode role desiredPosition age location experienceYears experienceMonths hasPhoto ' +
      'languages shift jobStatus fullName phone email tgChatId tgState phoneVerifiedAt tgPhoneAt source voiceIntro videoIntro startWhen home').lean(),
    // role/shift — avtomatik sarlavhani mijoz tilida ko'rsatish uchun (titleFor)
    vids.length ? Vacancy.find({ agencyId, id: { $in: vids } }, 'id title status role shift geo location').lean() : [],
    // "Yozish" tugmasi to'g'ridan-to'g'ri suhbatni ochishi uchun
    ChatThread.find({ agencyId, clientId, kind: 'cc', candidateId: { $in: ids } }, 'id candidateId').lean()
  ]);
  const byId = Object.fromEntries(cands.map(c => [c.id, c]));
  const vById = Object.fromEntries(vs.map(v => [v.id, v]));
  const tBy = Object.fromEntries(threads.map(t => [t.candidateId, t.id]));
  // Oxirgi suhbat (services/interviews) va ishga olingandan keyingi holat (services/placements)
  const pairs = rows.flatMap(r => r.items.map(i => [r.id, i.candidateId]));
  const [ivBy, plBy, relBy] = await Promise.all([
    interviews.latestFor(agencyId, clientId, pairs),
    placements.forItems(agencyId, clientId, pairs),
    reliability.forCandidates(agencyId, ids)
  ]);
  const lvBy = await level.forCandidates(agencyId, cands, relBy);
  const [clPl, askBy] = await Promise.all([Client.findOne({ agencyId, id: clientId }, 'places').lean(), ask.forCandidates(agencyId, clientId, ids, lang)]);

  return rows.map(r => ({
    id: r.id,
    summary: r.summary || I18N.t(lang, 'summary.default'),
    createdAt: r.createdAt,
    vacancyId: r.vacancyId || '',
    vacancyTitle: vById[r.vacancyId] ? vac.titleFor(vById[r.vacancyId], lang) : '',
    vacancyStatus: (vById[r.vacancyId] || {}).status || '',
    items: r.items.map(it => {
      const c = byId[it.candidateId] || {};
      const stKey = CLIENT_STATE[it.state] ? it.state : 'selected';
      // Kontakt kredit to'langandan keyin KO'RINIB TURAVERADI (3c6caca).
      // 'refunded' istisno — kredit qaytarilgan, kontakt ham qaytariladi.
      const open = contactView.isOpen(it);
      // Kechiktirilgan chaqiruv (2026-12-15): kontakt hali yopiq, lekin suhbat taklifi bor — holati ko'rinadi
      const ivRow = ivBy[r.id + ':' + it.candidateId] || null;
      const pend = !open && !!(ivRow && ivRow.pendingCharge);

      return {
        shortlistId: r.id,
        candidateId: it.candidateId,
        publicCode: c.publicCode || '',
        role: c.role || '',
        roleText: roleText(c, lang),
        desiredPosition: c.desiredPosition || '',
        age: c.age || null,
        location: placeLabel(c.location, lang),
        experienceYears: c.experienceYears || 0,
        experienceMonths: c.experienceMonths || 0,
        languages: c.languages || [],
        shift: c.shift || '',
        hasPhoto: !!c.hasPhoto,
        // Ishonch belgilari — arizalar ro'yxatidagi bilan bir xil (anonymize): tanlovga o'tganda yo'qolmasin
        phoneVerified: !!c.phoneVerifiedAt, fromAnketa: c.source === 'anketa',
        state: CLIENT_STATE[stKey],
        stateLabel: I18N.t(lang, contactView.reinvitable(it) && it.reason === 'client_cancel' ? 'cs.cancelled' : 'cs.' + stKey),
        stage: open ? (STAGE[it.state] || 'contact') : null,
        // Suhbatga kelmagan (kredit qaytgan, kontakt ochiq qoladi — contactView): "Qayta chaqirish" mumkin (2026-12-04)
        noShow: it.state === 'refunded' && it.reason === 'no_show',
        // again — kredit qaytgan, qayta chaqirish mumkin (kelmagan yoki mijoz bekor qilgan); credited — kredit qaytarilgan
        again: contactView.reinvitable(it), credited: !!it.refundedAt,
        // Lug'atda yo'q eski sabab bo'lsa — pipeline'dagi yozuv
        reason: !it.reason ? ''
          : (I18N.D.uz['reason.' + it.reason] ? I18N.t(lang, 'reason.' + it.reason) : pipeline.reasonLabel(it.reason)),
        interviewAt: it.interviewAt,
        canAct: ['revealed', 'interview'].includes(it.state) || contactView.reinvitable(it),
        iv: open || pend ? ivRow : null,
        pl: plBy[r.id + ':' + it.candidateId] || null,
        rel: relBy[it.candidateId] || null,
        level: lvBy[it.candidateId] || 'A',
        startWhen: c.startWhen || '',
        ...wayView({ way: distance.nearest(c, distance.pointsOf(vById[r.vacancyId], clPl)), homeSet: distance.has(c.home) }, vById[r.vacancyId], clPl),
        asks: askBy[it.candidateId] || [], askBot: ask.reachable(c),
        // Bot orqali avtomatik kelishish mumkinmi (chat id'ning o'zi chiqmaydi)
        tg: (open || pend) && interviews.reachable(c),
        revealedAt: it.revealedAt,
        since: r.createdAt,                       // "HR bog'lanmoqda · 3 soat"
        threadId: open ? (tBy[it.candidateId] || '') : '',
        // Ism FAQAT chaqirilganda, telefon — ishga olinganda (contactView)
        contact: open && c.id ? contactView.contactOf(c, contactView.phoneOpen(it)) : null
      };
    })
  }));
}

// ── Vakansiyadan qidiruv mezonlari ──
// AI'siz, to'g'ridan-to'g'ri maydonlardan. "Mos nomzodlar" ham, kartadagi
// "N mos" soni ham shundan — ikkalasi bir xil natija bersin.
function vacancyCriteria(v, excludeIds = []) {
  // EMPTY asosida: search() keywords/languages massiv bo'lishini kutadi
  return Object.assign({}, candidateSearch.EMPTY, {
    role: v.role,
    includeTest: !!v.isTest,           // sinov mijozining vakansiyasi — sinov nomzodi ham chiqadi
    minExp: v.minExp || null,
    languages: v.languages || [],
    location: v.location || null,
    shift: v.shift === 'kunduzgi' || v.shift === 'kechki' ? v.shift : null,
    maxSalary: v.salaryCurrency === 'usd' ? null : (v.salaryTo || null),
    excludeIds
  });
}

// ── Vakansiya voronkasi: mos · tanlangan · kontakt · ishga olindi ──
// "mos" — hali tanlanmagan, mezonga tushadigan nomzodlar (search bilan
// bir xil yumshatish). Faqat ochiq va lavozimi bor vakansiyada sanaladi.
async function funnelFor(agencyId, clientId, vacancies, appFilter = {}) {
  const ids = vacancies.map(v => v.id);
  if (!ids.length) return {};
  const [sls, apps] = await Promise.all([
    Shortlist.find({ agencyId, clientId, vacancyId: { $in: ids } }, 'vacancyId items').lean(),
    Application.aggregate([
      { $match: Object.assign({ agencyId, clientId, vacancyId: { $in: ids } }, appFilter) },
      { $group: { _id: '$vacancyId', n: { $sum: 1 }, fresh: { $sum: { $cond: [{ $eq: ['$state', 'new'] }, 1, 0] } } } }
    ])
  ]);
  const aBy = Object.fromEntries(apps.map(a => [a._id, a]));
  const out = {};
  // "N mos" sanoqlari PARALLEL (har biri bir nechta countDocuments) — ketma-ket 50 vakansiyada
  // Vakansiyalar bo'limi har ochilishda sekin edi
  const itemsOf = v => sls.filter(s => s.vacancyId === v.id).flatMap(s => s.items || []);
  const mosBy = Object.fromEntries(await Promise.all(vacancies.map(async v => {
    if (v.status !== 'open' || !isValidRole(v.role)) return [v.id, null];
    const picked = [...new Set(itemsOf(v).map(i => i.candidateId))];
    try { return [v.id, await candidateSearch.countRelaxed(vacancyCriteria(v, picked), agencyId)]; }
    catch (e) { console.error('[MA] mos sanog\'i:', e.message); return [v.id, null]; }
  })));
  for (const v of vacancies) {
    const items = itemsOf(v);
    const picked = [...new Set(items.map(i => i.candidateId))];
    const mos = mosBy[v.id];
    out[v.id] = {
      mos,
      picked: picked.length,
      contact: items.filter(contactView.isOpen).length,
      hired: items.filter(i => i.state === 'hired').length,
      apps: (aBy[v.id] || {}).n || 0,
      appsNew: (aBy[v.id] || {}).fresh || 0
    };
  }
  return out;
}

// ── Kabinetdagi nomzod fotosi ──
// Qidiruvdagi foto endpointi seans kalitiga bog'langan, seans esa 24 soatda
// o'chadi. Kabinetda tanlov umrbod turadi, shuning uchun tekshiruv ham
// tanlov bo'yicha: nomzod shu mijozning tanlovida bo'lishi shart.
router.get('/photo-sl/:shortlistId/:id', asyncHandler(async (req, res) => {
  const uid = photoToken.verify(req.query.t);
  if (!uid) return res.status(401).end();

  const client = await photoClient(uid);
  if (!client) return res.status(403).end();

  const sl = await Shortlist.findOne({
    agencyId: client.agencyId, id: req.params.shortlistId, clientId: client.id,
    'items.candidateId': req.params.id
  }).lean();
  if (!sl) return res.status(404).end();

  const c = { photo: await blobs.photo(client.agencyId, req.params.id) };
  if (!c.photo) return res.status(404).end();

  const m = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(c.photo);
  if (!m) return res.status(404).end();
  res.set('Content-Type', m[1]);
  res.set('Cache-Control', 'private, max-age=21600');
  res.send(Buffer.from(m[2], 'base64'));
}));

// ══ SUHBATGA CHAQIRISH (services/interviews) ═════════════════
// Nomzodga botda vaqtlar boradi, eslatmalar va "keldimi?" — avtomatik.
// ── Birinchi ish kuni ma'lumoti (services/onboard) — yangi xodimga bot yuboradi ──
router.get('/onboard', clientGuard, asyncHandler(async (req, res) => {
  res.json(require('../services/onboard').infoOf(req.client.toObject ? req.client.toObject() : req.client));
}));
router.put('/onboard', clientGuard, asyncHandler(async (req, res) => {
  const o = require('../services/onboard').clean(req.body || {});
  await Client.updateOne({ agencyId: req.client.agencyId, id: req.client.id }, { $set: { onboard: o } });
  res.json({ ok: true });
}));

// ── Smena bozori (services/shifts, beta) — bir martalik smenaga odam ──
router.get('/shifts', clientGuard, asyncHandler(async (req, res) => {
  res.json({ shifts: await require('../services/shifts').listFor(req.client, req.lang) });
}));
router.post('/shifts', clientGuard, asyncHandler(async (req, res) => {
  const r = await require('../services/shifts').create(req.client, req.body || {});
  if (r.error) return res.status(400).json({ error: r.error });
  res.json({ ok: true, id: r.shift.id, sent: r.sent });
}));
router.post('/shifts/:id/cancel', clientGuard, asyncHandler(async (req, res) => {
  const r = await require('../services/shifts').cancel(req.client, String(req.params.id));
  if (r.error) return res.status(404).json({ error: r.error });
  res.json({ ok: true });
}));
router.post('/shifts/:id/mark', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const r = await require('../services/shifts').mark(req.client, String(req.params.id), String(b.candidateId || ''), !!b.came);
  if (r.error) return res.status(400).json({ error: r.error });
  res.json({ ok: true });
}));

// ── Maosh va bozor tahlili (services/market) — vakansiya formasi va sahifasida ──
router.get('/market', clientGuard, asyncHandler(async (req, res) => {
  const st = await require('../services/market').stats(req.client.agencyId,
    { role: String(req.query.role || ''), location: String(req.query.location || req.client.location || '') });
  if (!st) return res.json({ ok: false });
  const offer = parseInt(req.query.offer, 10) || 0;
  res.json(Object.assign({ ok: true }, st, { advice: require('../services/market').advise(offer, st) }));
}));

// ── Filiallar lokatsiyasi (2026-12-03, Anas: "suhbatga chaqirsam, lokatsiyam borsin") ──
// { name, lat, lng } (telefon GPS — "Hozir shu yerdaman") yoki { name, link } (Google/Yandex havolasi, utils/mapLink).
// 12 tagacha. Suhbat taklifida tanlanadi — nomzodga Telegram xarita pini boradi (interviews.pin).
const placeView = p => ({ id: p.id, name: p.name, address: p.address || '', lat: p.lat, lng: p.lng });
router.get('/places', clientGuard, asyncHandler(async (req, res) => {
  res.json((req.client.places || []).map(placeView));
}));
router.post('/places', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 60);
  if (!name) return res.status(400).json({ error: tl(req, 'plc.noName') });
  let g = null;
  if (b.link) g = await require('../utils/mapLink').resolve(String(b.link).slice(0, 2000));
  else if (b.lat != null && b.lng != null) {
    const lat = Number(b.lat), lng = Number(b.lng);
    if (require('../utils/mapLink').inUz(lat, lng)) g = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  }
  if (!g) return res.status(400).json({ error: tl(req, req.body && req.body.link ? 'plc.noLink' : 'plc.noGeo') });
  const places = (req.client.places || []).map(p => (p.toObject ? p.toObject() : p));
  const i = b.id ? places.findIndex(p => p.id === b.id) : -1;
  const row = { id: i >= 0 ? places[i].id : uuidv4().slice(0, 8), name, address: String(b.address || '').trim().slice(0, 160), lat: g.lat, lng: g.lng };
  if (i >= 0) places[i] = row;
  else { if (places.length >= 12) return res.status(400).json({ error: tl(req, 'plc.max') }); places.push(row); }
  req.client.places = places;
  req.client.markModified && req.client.markModified('places');
  await req.client.save();
  res.json({ ok: true, place: placeView(row), places: places.map(placeView) });
}));
router.delete('/places/:id', clientGuard, asyncHandler(async (req, res) => {
  req.client.places = (req.client.places || []).filter(p => p.id !== req.params.id);
  req.client.markModified && req.client.markModified('places');
  await req.client.save();
  res.json({ ok: true, places: req.client.places.map(placeView) });
}));

// Suhbat davomiyligi (15/20/30 daq) — suhbat oynasida tanlanadi va saqlanadi; qolgan sozlamalar o'zgarmaydi
router.post('/interview-prefs', clientGuard, asyncHandler(async (req, res) => {
  const cur = interviews.prefsOf(req.client.toObject ? req.client.toObject() : req.client);
  req.client.ivPrefs = interviews.cleanPrefs(Object.assign({}, cur, { dur: (req.body || {}).dur }));
  req.client.markModified && req.client.markModified('ivPrefs');
  await req.client.save();
  res.json({ ok: true, dur: req.client.ivPrefs.dur });
}));

router.get('/interview-prefs', clientGuard, asyncHandler(async (req, res) => {
  // + band vaqtlar (suhbat oynasida o'sha soat o'chiq ko'rinadi: "12:00 — Sardor bilan suhbat")
  const ivs = await Interview.find({ agencyId: req.client.agencyId, clientId: req.client.id, status: { $in: ['scheduled', 'confirmed'] },
    at: { $gte: new Date() } }, 'at candidateId').sort({ at: 1 }).limit(40).lean();
  const names = ivs.length ? await Candidate.find({ restaurantId: req.client.agencyId, id: { $in: ivs.map(x => x.candidateId) } }, 'id fullName').lean() : [];
  const nm = Object.fromEntries(names.map(c => [c.id, String(c.fullName || '').split(' ')[0]]));
  res.json(Object.assign(interviews.prefsOf(req.client.toObject ? req.client.toObject() : req.client),
    { busy: ivs.map(x => ({ at: x.at, candidateId: x.candidateId, who: nm[x.candidateId] || '' })) }));
}));

// "Qayerda ishlaydi?" tanlovi (services/workPlace): vakansiya joylari + filiallar, nomzodning tumani
router.get('/interview-work', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId, clientId = req.client.id, q = req.query, s = x => String(x || '');
  let vacId = '', candId = '';
  if (q.app) { const a = await Application.findOne({ agencyId, clientId, id: s(q.app) }, 'vacancyId candidateId').lean(); if (a) { vacId = a.vacancyId; candId = a.candidateId; } }
  else if (q.sx) { const x = await SearchSession.findOne({ key: s(q.sx), clientId }, 'vacancyId candidateIds').lean();
    if (x) { vacId = x.vacancyId || s(q.vac); candId = x.candidateIds.includes(s(q.cand)) ? s(q.cand) : ''; } }
  else if (q.sl) { const l = await Shortlist.findOne({ agencyId, clientId, id: s(q.sl) }, 'vacancyId items.candidateId').lean();
    if (l) { vacId = l.vacancyId || ''; candId = l.items.some(i => i.candidateId === s(q.cand)) ? s(q.cand) : ''; } }
  const [v, c] = await Promise.all([
    vacId ? Vacancy.findOne({ agencyId, clientId, id: vacId }, 'location').lean() : null,
    candId ? Candidate.findOne({ restaurantId: agencyId, id: candId }, 'location').lean() : null]);
  res.json(Object.assign(require('../services/workPlace').options(v, req.client), { lives: (c && c.location) || '' }));
}));

router.post('/shortlists/:id/items/:candidateId/interview', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  try {
    const iv = await interviews.offer({
      agencyId: req.client.agencyId, clientId: req.client.id,
      shortlistId: req.params.id, candidateId: req.params.candidateId,
      mode: b.mode === 'fixed' ? 'fixed' : 'pick', at: b.at || null,
      prefs: b.prefs || null, address: String(b.address || ''), place: String(b.place || ''), work: b.work,
      slots: Array.isArray(b.slots) ? b.slots.slice(0, 12) : null
    });
    res.json({ ok: true, iv });
  } catch (e) {
    res.status(400).json({ error: e.message, code: e.code || '', noCredits: !!e.noCredits });
  }
}));

// ── Kim yo'lda (2026-12-25): bugungi suhbatlar holati, yengil so'rov (ekran ochiq turganda takrorlanadi) ──
router.get('/way', clientGuard, asyncHandler(async (req, res) => {
  const t = Date.now();
  const L = await Interview.find({ agencyId: req.client.agencyId, clientId: req.client.id, status: { $in: ['scheduled', 'confirmed', 'done', 'noshow', 'conflict'] },
    at: { $gte: new Date(t - 12 * 36e5), $lte: new Date(t + 24 * 36e5) } }).sort({ at: 1 }).limit(60).lean();
  res.json(Object.fromEntries(L.map(iv => [iv.id, interviews.view(iv)])));
}));

router.post('/interviews/:id/cancel', clientGuard, asyncHandler(async (req, res) => {
  try { res.json({ ok: true, iv: await interviews.cancel({ agencyId: req.client.agencyId, clientId: req.client.id, id: req.params.id }) }); }
  catch (e) { res.status(400).json({ error: e.message }); }
}));

// Mini App'dan "Keldi / Kelmadi" (botdagi tugma bilan bir xil qoida)
router.post('/interviews/:id/outcome', clientGuard, asyncHandler(async (req, res) => {
  const iv = await Interview.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, id: req.params.id }).lean();
  if (!iv) return res.status(404).json({ error: 'Faol suhbat topilmadi' });
  const r = await interviews.clientSays(iv, !!(req.body || {}).came, { appBase: publicBase(req) });
  if (!r.ok) return res.status(400).json({ error: r.text });
  res.json({ ok: true, status: r.status || '' });
}));

// Holat menyusidan "Suhbatga keldi" — suhbat qaysi holatda bo'lmasin (interviews.markCame)
router.post('/shortlists/:id/items/:candidateId/came', clientGuard, asyncHandler(async (req, res) => {
  try {
    res.json(await interviews.markCame({ agencyId: req.client.agencyId, clientId: req.client.id,
      shortlistId: req.params.id, candidateId: req.params.candidateId }));
  } catch (e) { res.status(400).json({ error: e.message }); }
}));

// ── Mijoz qarori: suhbat / ishga oldim / mos kelmadi ──
// Faqat kontakt ochilgandan keyin. "Ishga oldim" — butun tizimning
// yakuniy ko'rsatkichi: busiz necha foiz ishga joylashayotganini
// bilib bo'lmaydi.
router.post('/shortlists/:id/items/:candidateId', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  try {
    const row = await shortlistSvc.setClientState({
      agencyId: req.client.agencyId,
      shortlistId: req.params.id,
      clientId: req.client.id,
      candidateId: req.params.candidateId,
      state: String(b.state || ''),
      reason: String(b.reason || ''),
      interviewAt: b.interviewAt || null,
      appBase: publicBase(req)
    });
    // TalentHub HR ishga chiqish kunini shu so'rovning o'zida yuboradi (0 | 1 | 2 kundan keyin)
    if (b.state === 'hired' && [0, 1, 2].includes(b.start)) await placements.setStart({ agencyId: req.client.agencyId, clientId: req.client.id,
      shortlistId: req.params.id, candidateId: req.params.candidateId, d: b.start });

    // Sizga xabar — mijoz qaror qilganini bilishingiz kerak
    try {
      const agency = await Restaurant.findOne({ id: req.client.agencyId });
      const adminChat = agency && agency.telegram && agency.telegram.adminChatId;
      if (adminChat) {
        const c = await Candidate.findOne(
          { restaurantId: req.client.agencyId, id: req.params.candidateId },
          'fullName publicCode phone').lean();
        const who = (c && (c.fullName || c.publicCode)) || 'Nomzod';
        // Suhbat (nomzod Telegramda emas — Mini App vaqtni shu yo'l bilan saqlaydi): mijozga "TalentHub nomzodga
        // qo'ng'iroq qilib vaqtni kelishadi" deyiladi (2026-12-03, Anas) — jamoaga aniq vazifa: kim, telefon, qachon
        const when = b.interviewAt && !isNaN(new Date(b.interviewAt)) ? new Date(b.interviewAt).toLocaleString('uz-UZ',
          { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
        const txt = b.state === 'hired' ? `✅ ${req.client.name}: ${who} ISHGA OLINDI`
                  : b.state === 'interview' ? `📅 ${req.client.name}: ${who} suhbatga chaqirildi${when ? ' — ' + when : ''}\n` +
                    `📞 Nomzodga qo'ng'iroq qilib vaqtni tasdiqlang${c && c.phone ? ': ' + c.phone : ''}`
                  : `❌ ${req.client.name}: ${who} mos kelmadi` +
                    (b.reason ? ` — ${pipeline.reasonLabel(b.reason)}` : '');
        await tg.sendMessage(tg.platformToken(), adminChat, txt);
      }
    } catch (e) { console.error('[MA] qaror xabari ketmadi:', e.message); }

    res.json({ ok: true, shortlistId: row.id });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}));

// "Ishga oldim" xato bosilgan — bekor qilish (shortlist.undoHire): holat menyusidagi "Xato belgilangan"
// Ishga chiqish kuni (2026-12-15): { d: 0|1|2 } — kafolat (3/14 kun) va 1-kun savoli shu kundan (placements.setStart)
router.post('/shortlists/:id/items/:candidateId/start', clientGuard, asyncHandler(async (req, res) => {
  const at = await placements.setStart({ agencyId: req.client.agencyId, clientId: req.client.id, shortlistId: req.params.id,
    candidateId: req.params.candidateId, d: (req.body || {}).d });
  if (!at) return res.status(400).json({ error: 'Ishga olingan yozuv topilmadi yoki kuzatuv boshlangan' });
  res.json({ ok: true, at });
}));

// «Birinchi hafta»: ishda / chiqmadi / ketdi / kuni o'zgardi — HR paneli bilan bitta qoida (services/ishgaOldi)
router.post('/hires/:sl/:cid', clientGuard, asyncHandler(async (req, res) => {
  const r = await require('../services/ishgaOldi').ayt({ agencyId: req.client.agencyId, clientId: req.client.id, shortlistId: String(req.params.sl), candidateId: String(req.params.cid) }, req.body || {}, publicBase(req));
  if (r.err) return res.status(r.yoq ? 404 : 400).json({ error: r.err });
  res.json({ ok: true });
}));

router.post('/shortlists/:id/items/:candidateId/undo-hire', clientGuard, asyncHandler(async (req, res) => {
  const reason = String((req.body || {}).reason || 'other');
  try {
    const r = await shortlistSvc.undoHire({ agencyId: req.client.agencyId, shortlistId: req.params.id, clientId: req.client.id,
      candidateId: req.params.candidateId, reason, appBase: publicBase(req) });
    try {
      const agency = await Restaurant.findOne({ id: req.client.agencyId });
      const adminChat = agency && agency.telegram && agency.telegram.adminChatId;
      if (adminChat) {
        const c = await Candidate.findOne({ restaurantId: req.client.agencyId, id: req.params.candidateId }, 'fullName publicCode').lean();
        const who = (c && (c.fullName || c.publicCode)) || 'Nomzod';
        await tg.sendMessage(tg.platformToken(), adminChat, `↩️ ${req.client.name}: ${who} — «ishga olindi» bekor qilindi (xato belgilangan)` +
          `\nAslida: ${pipeline.reasonLabel(reason) || reason}${r.told ? '\nNomzodga tuzatish xabari ketdi' : ''}`);
      }
    } catch (e) { console.error('[MA] bekor xabari ketmadi:', e.message); }
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
}));

// ══ MIJOZNING VAKANSIYALARI ══════════════════════════════════
// Mijoz o'zi yaratadi va yangilaydi. Siz ham panel orqali kirita
// olasiz (/api/vacancies) — telefonda aytsa qo'lda yozasiz.

router.get('/vacancies', clientGuard, asyncHandler(async (req, res) => {
  const rows = await Vacancy.find({ agencyId: req.client.agencyId, clientId: req.client.id })
    .sort({ createdAt: -1 }).limit(50).lean();

  // Voronka raqamlari — mijozga "N tanlov" emas, natija kerak
  const fun = await funnelFor(req.client.agencyId, req.client.id, rows, visibleApps(req.client));
  res.json(rows.map(v => vac.full(v, { funnel: fun[v.id] }, req.lang)));
}));

// ── Vakansiya formasi: shu shartlarda necha kishi qoladi va qaysi shart eng ko'p odamni chiqarib tashlayapti ──
// Qat'iy sanoq (yumshatishsiz): forma ochiq turganda javob rostini aytsin
router.post('/vacancies/count', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {}, role = String(b.role || '');
  if (!isValidRole(role)) return res.json({ n: null });
  const v = b.id ? await Vacancy.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, id: String(b.id) }, 'languages isTest').lean() : null;
  const num = x => Math.max(0, parseInt(String(x || '').replace(/\D/g, ''), 10) || 0), oy = !b.salaryPeriod || b.salaryPeriod === 'month';
  const cr = vacancyCriteria({ role, minExp: num(b.minExp), shift: String(b.shift || ''), salaryTo: oy ? num(b.salaryTo) || num(b.salaryFrom) : 0, languages: (v && v.languages) || [], isTest: !!(v && v.isTest) });
  const sana = k => candidateSearch.countFor(k ? Object.assign({}, cr, { [k]: null }) : cr, req.client.agencyId);
  const K = [cr.minExp ? 'minExp' : '', cr.shift ? 'shift' : '', cr.maxSalary ? 'maxSalary' : ''].filter(Boolean);
  const [n, ...q] = await Promise.all([sana(), ...K.map(k => sana(k))]);
  const kes = K.map((k, i) => ({ k, n: q[i] - n })).filter(x => x.n > 0).sort((x, y) => y.n - x.n)[0] || null;
  res.json({ n, kes });
}));

// ── Vakansiya sahifasi: shablon + voronka + shu vakansiyaning nomzodlari ──
router.get('/vacancies/:id/detail', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  const v = await Vacancy.findOne({ agencyId, clientId: req.client.id, id: req.params.id }).lean();
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });

  const [fun, sls] = await Promise.all([
    funnelFor(agencyId, req.client.id, [v], visibleApps(req.client)),
    Shortlist.find({ agencyId, clientId: req.client.id, vacancyId: v.id }).sort({ createdAt: -1 }).lean()
  ]);
  const view = await shortlistView(agencyId, req.client.id, sls, req.lang);
  // Bir nomzod bir necha tanlovda bo'lsa — eng yangisi
  const seen = new Set();
  const items = view.flatMap(s => s.items).filter(it => !seen.has(it.candidateId) && seen.add(it.candidateId));

  res.json({ vacancy: vac.full(v, { funnel: fun[v.id] }, req.lang), items });
}));

// Formadagi avtomatik sarlavha mijoz tilida keladi ("Официант, вечерняя
// смена"). Bazaga o'zbekcha shakl yoziladi: aks holda PATCH uni "qo'lda
// o'zgartirilgan" deb source='manual' qilib qo'yardi va agentlik/bot
// xabarlarida ruscha chiqardi. Ko'rsatishda vac.full() o'quvchi tiliga qaytaradi.
function autoTitleUz(data, prev = {}) {
  // Sharoitlar ham: forma rus tilida "Питание · Форма" qaytaradi
  if (data.conditions) data.conditions = I18N.perksText(data.conditions, 'uz');
  if (!data.title) return;
  const role = data.role !== undefined ? data.role : prev.role;
  const shift = data.shift !== undefined ? data.shift : prev.shift;
  if (I18N.LANGS.some(l => data.title === I18N.vacTitle(role, shift, l))) {
    data.title = I18N.vacTitle(role, shift, 'uz');
  }
}

// Vakansiya yaratish va o'zgartirish — forma (POST/PATCH /vacancies) ham, HR yordamchi (/hr/action) ham
// SHU funksiyalardan o'tadi (2026-11-29): tekshiruv, sarlavha, agentlikka xabar, rus tarjimasi — bitta joyda.
async function createVacancyFor(client, body) {
  const data = vac.clean(body || {});
  if (!data.title) { const e = new Error('Vakansiya nomini yozing'); e.status = 400; throw e; }
  autoTitleUz(data);

  const v = await Vacancy.create(Object.assign({
    id: uuidv4(),
    agencyId: client.agencyId,
    clientId: client.id,
    location: data.location || client.location || ''
  }, data));

  // Sizga xabar — yangi vakansiya ochilganini bilishingiz kerak
  try {
    const agency = await Restaurant.findOne({ id: client.agencyId });
    // 'chat' deb atamaymiz — yuqorida chat SERVISI import qilingan,
    // bu yerda soyalab qo'yardi va keyin kimdir chat.post() yozsa yiqilardi.
    const adminChat = agency && agency.telegram && agency.telegram.adminChatId;
    if (adminChat) {
      await tg.sendMessage(tg.platformToken(), adminChat,
        `📋 Yangi vakansiya — ${client.name}\n\n` +
        `${v.title}\n` +
        (vac.salaryText(v) ? vac.salaryText(v) + '\n' : '') +
        (v.shift ? v.shift + ' smena\n' : '') +
        (v.headcount > 1 ? `${v.headcount} ta odam\n` : '') +
        `\nPanel -> Vakansiyalar`);
    }
  } catch (e) { console.error('[MA] vakansiya xabari ketmadi:', e.message); }

  vac.fillRu(v.toObject());                      // fonda — rus tilidagi nomzodlar uchun
  return v;
}

async function updateVacancyFor(client, id, body, appBase) {
  const v = await Vacancy.findOne({ agencyId: client.agencyId, clientId: client.id, id });
  if (!v) { const e = new Error('Vakansiya topilmadi'); e.status = 404; throw e; }

  const data = vac.clean(body || {}, v.toObject());
  autoTitleUz(data, v);
  // Mijoz sarlavhani o'zi o'zgartirsa — endi u qo'lda yozilgan vakansiya,
  // shablon keyingi taklifda sarlavhani qayta yasab, uni bosib ketmasin
  if (v.source === 'search' && data.title && data.title !== v.title) v.source = 'manual';
  const wasClosed = v.status === 'closed';
  Object.assign(v, data);
  v.updatedAt = new Date();
  await v.save();
  // Arizachilarga "o'rin yopildi" — FONDA: har biriga Telegram xabari, katta vakansiyada so'rov
  // vaqti tugab, vakansiya yopilgan bo'lsa ham mijoz xato ko'rardi
  if (!wasClosed && v.status === 'closed') appLife.closeForVacancy(client.agencyId, v.toObject(), { appBase })
    .catch(e => console.error('[MA] yopilish xabarlari:', e.message));
  else if (v.status !== 'closed') vac.fillRu(v.toObject());   // o'zgargan maydonning ruschasi clean() da o'chgan
  return v;
}

router.post('/vacancies', clientGuard, asyncHandler(async (req, res) => {
  try { res.json(vac.full(await createVacancyFor(req.client, req.body), {}, req.lang)); }
  catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e; }
}));

router.patch('/vacancies/:id', clientGuard, asyncHandler(async (req, res) => {
  try { res.json(vac.full(await updateVacancyFor(req.client, req.params.id, req.body, publicBase(req)), {}, req.lang)); }
  catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e; }
}));

// Tasdiqlash — "bu o'rin hali ochiq". Nomzod kartada "2 kun oldin
// tasdiqlangan" deb ko'radi, soxta e'lon muammosi shunday yopiladi.
// ── Mos nomzodlar — vakansiyadan qidiruv ──
// Botdagi qidiruvning teskari kirishi: u yerda gapdan vakansiya
// yasaladi, bu yerda vakansiyadan qidiruv. Ikkalasi bir xil seans va
// anonim kartalarga olib keladi, tanlov esa shu vakansiyaga bog'lanadi.
// Mezonlar AI'siz, to'g'ridan-to'g'ri vakansiya maydonlaridan olinadi.
router.post('/vacancies/:id/matches', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  const v = await Vacancy.findOne({ agencyId, clientId: req.client.id, id: req.params.id }).lean();
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });
  if (v.status === 'closed') return res.status(400).json({ error: 'Vakansiya yopilgan' });
  if (!isValidRole(v.role)) {
    return res.status(400).json({ error: 'Vakansiyada lavozim ko\'rsatilmagan — "Tahrirlash" orqali tanlang' });
  }

  // Shu vakansiyaga allaqachon tanlanganlar qayta chiqmasin
  const prev = await Shortlist.find({ agencyId, clientId: req.client.id, vacancyId: v.id }, 'items.candidateId').lean();
  const excludeIds = [...new Set(prev.flatMap(s => (s.items || []).map(i => i.candidateId)))];

  const criteria = vacancyCriteria(v, excludeIds);
  const result = await candidateSearch.search(criteria, agencyId, { limit: 20 });
  if (!result.rows.length) {
    return res.json({ key: '', count: 0,
      message: tl(req, excludeIds.length ? 'match.noneNew' : 'match.noneYet') });
  }

  // Yumshatilgan bo'lsa ochiq aytamiz — shartni jimgina yo'qotmaymiz.
  // Seans xulosasi mijoz tilida saqlanadi (seans 24 soat yashaydi).
  const relaxed = (result.relaxFields || []).map(f => tl(req, 'relax.' + f));
  const note = relaxed.length ? tl(req, 'match.relaxed', { x: relaxed.join(', ') }) : '';
  const key = relay.makeToken();
  await SearchSession.create({
    key, agencyId, clientId: req.client.id,
    criteria: { role: criteria.role, minExp: criteria.minExp, languages: criteria.languages,
                location: criteria.location, shift: criteria.shift, maxSalary: criteria.maxSalary, keywords: [] },
    summary: vac.titleFor(v, req.lang) + note,
    candidateIds: result.rows.map(r => r.id),
    vacancyId: v.id
  });
  res.json({ key, count: result.rows.length, relaxed: result.relaxed });
}));

router.post('/vacancies/:id/confirm', clientGuard, asyncHandler(async (req, res) => {
  const v = await Vacancy.findOneAndUpdate(
    { agencyId: req.client.agencyId, clientId: req.client.id, id: req.params.id },
    { $set: { confirmedAt: new Date(), updatedAt: new Date() } },
    { new: true }
  );
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });
  res.json(vac.full(v, {}, req.lang));
}));

// ══ VAKANSIYAGA KELGAN ARIZALAR ══════════════════════════════
// Arizachi ham qidiruvdagidek ANONIM ko'rinadi. Tanlangach oddiy
// tanlov oqimiga quyiladi: siz tekshirasiz, kontakt ochiladi, kredit
// yechiladi. Arizaga alohida pul modeli yaratmadik.

router.get('/vacancies/:id/applications', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  const v = await Vacancy.findOne({ agencyId, clientId: req.client.id, id: req.params.id }).lean();
  if (!v) return res.status(404).json({ error: 'Vakansiya topilmadi' });

  const apps = await Application.find(Object.assign({ agencyId, vacancyId: v.id }, visibleApps(req.client)))
    .sort({ createdAt: -1 }).limit(100).lean();
  res.json({ vacancy: vac.full(v, {}, req.lang), items: await appsView(agencyId, req.client.id, apps, req.lang) });
}));

// ── Barcha arizalar — "Arizalar" bo'limi ──
// Har kuni ishlatiladi, shuning uchun alohida tab (Balans o'rnida).
// Vakansiya bo'yicha guruhlash frontend'da; bu yerda vakansiya nomi beriladi.
// Bosqichlar vaqti (2026-12-10: /applications median 20 s — qayerda turib qolishini o'lchash). tm — [[bosqich, ms]]
const stepTimer = tm => { let t = Date.now(); return label => { if (tm) { const n = Date.now(); tm.push([label, n - t]); t = n; } }; };

// Ro'yxat keshi (2026-12-10). O'lchov: bepul Atlas kanali ~90 KB/s (haftalik trafik chegarasi) — Tarnov ro'yxati har safar
// ~2 MB Atlas'dan tortib 20 s olardi. Endi kichik "imzo" (arizalar holati bo'yicha son, oxirgi ariza/qaror, takliflar)
// so'raladi: o'zgarmagan bo'lsa va 5 daqiqa o'tmagan — tayyor ro'yxat xotiradan. Mijozning har qarori imzoni o'zgartiradi.
const APPS_CACHE = new Map();
async function appsSig(client) {
  const q = Object.assign({ agencyId: client.agencyId, clientId: client.id }, visibleApps(client));
  const [a, o, k, g, cl] = await Promise.all([
    Application.aggregate([{ $match: q }, { $group: { _id: '$state', n: { $sum: 1 }, c: { $max: '$createdAt' }, d: { $max: '$decidedAt' },
      r: { $max: '$recommendedAt' }, rn: { $sum: { $cond: [{ $ifNull: ['$recommendedAt', false] }, 1, 0] } }, sl: { $addToSet: '$shortlistId' } } }]),
    Offer.aggregate([{ $match: { agencyId: client.agencyId, clientId: client.id } }, { $group: { _id: '$state', n: { $sum: 1 } } }]),
    // Savolga javob keldi / ish joyi nuqtasi belgilandi — ro'yxat eski qolmasin (2026-12-22, test topdi)
    Ask.aggregate([{ $match: { agencyId: client.agencyId, clientId: client.id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Vacancy.find({ agencyId: client.agencyId, clientId: client.id, 'geo.lat': { $ne: null } }, 'id geo.lat geo.lng -_id').sort({ id: 1 }).lean(),
    Client.findOne({ agencyId: client.agencyId, id: client.id }, 'places -_id').lean()
  ]);
  const norm = rows => rows.map(x => [x._id, x.n, x.c, x.d, x.r, x.rn || 0, (x.sl || []).length]).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
  return JSON.stringify([norm(a), norm(o), norm(k), g, (cl && cl.places) || []]);
}
router.get('/applications', clientGuard, asyncHandler(async (req, res) => {
  const tm = [], t0 = Date.now();
  const key = req.client.agencyId + ':' + req.client.id + ':' + req.lang;
  const sig = await appsSig(req.client).catch(() => null);
  const hit = APPS_CACHE.get(key);
  if (sig && hit && hit.sig === sig && Date.now() - hit.at < 5 * 60e3) {
    perfSteps('/api/ma/applications', Date.now() - t0, [['cache', Date.now() - t0]]);
    return res.json(hit.data);
  }
  const out = await applicationsFor(req.client, req.lang, tm);
  if (sig) { if (APPS_CACHE.size > 300) APPS_CACHE.clear(); APPS_CACHE.set(key, { sig, at: Date.now(), data: out }); }
  perfSteps('/api/ma/applications', Date.now() - t0, tm);
  res.json(out);
}));

async function applicationsFor(client, lang, tm) {
  const T = stepTimer(tm);
  const req = { client, lang };          // quyidagi kod req.client / req.lang / tl(req) bilan yozilgan
  const agencyId = req.client.agencyId;
  // 2026-12-04 (Anas: "Tarnovga ariza topshirganlarning hammasi ko'rinyaptimi?"): limit 200 edi — Tarnovda 280+ ariza,
  // 80 tasi (68 tasi hal qilinmagan) Mini App'da umuman ko'rinmasdi. Endi: hal qilinmaganlar HAMMASI, hal qilinganlar
  // (tanlangan / rad etilgan) — oxirgi 400 tasi (Arxiv uchun yetarli, ro'yxat og'irlashmaydi)
  const baseQ = Object.assign({ agencyId, clientId: req.client.id }, visibleApps(req.client));
  const [openApps, doneApps] = await Promise.all([
    Application.find(Object.assign({}, baseQ, { state: { $nin: ['shortlisted', 'rejected'] } })).sort({ createdAt: -1 }).limit(2000).lean(),
    Application.find(Object.assign({}, baseQ, { state: { $in: ['shortlisted', 'rejected'] } })).sort({ createdAt: -1 }).limit(400).lean()
  ]);
  T('apps:' + (openApps.length + doneApps.length));
  const apps = openApps.concat(doneApps).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const vids = [...new Set(apps.map(a => a.vacancyId))];
  const vs = vids.length ? await Vacancy.find({ agencyId, id: { $in: vids } }, 'id title status role shift').lean() : [];
  T('vacancies');
  const vBy = Object.fromEntries(vs.map(v => [v.id, v]));
  const items = await appsView(agencyId, req.client.id, apps, req.lang, tm);
  T('appsView');
  // Qo'shimcha nomzodlar (agentlik taklifi, services/offers) — arizachilardan KEYIN, o'z guruhida ("ilmoq").
  // Ariza emas, lekin karta va tugmalar bir xil; id 'of_' bilan — amallar offers.decide ga boradi
  const pseudo = await offers.pseudoApps(req.client);
  const ofVids = [...new Set(pseudo.map(o => o.vacancyId))].filter(id => !vBy[id]);
  if (ofVids.length) (await Vacancy.find({ agencyId, id: { $in: ofVids } }, 'id title status role shift').lean()).forEach(v => { vBy[v.id] = v; });
  T('offers:' + pseudo.length);
  const ofItems = pseudo.length ? await appsView(agencyId, req.client.id, pseudo, req.lang) : [];
  T('offersView');
  // Sinov nusxasida arizachi o'rnidagi yozuvlar (kind 'app') — oddiy arizadek ko'rinadi (id 'of_' — amallar baribir offers.decide)
  const asApp = new Set(pseudo.filter(o => o.kind === 'app').map(o => o.id));
  // Vakansiyalar tartibi (tablar va guruhlar, 2026-12-02 Anas: TETTO'da "birinchi hostess"): birinchi ochilgani —
  // mijozning asosiy e'loni — birinchi. Bot salomi va taklif matni ham shu tartibda (vacancy.byOpened)
  const ord = Object.fromEntries(vac.byOpened(await Vacancy.find({ agencyId, clientId: req.client.id }, 'id createdAt').lean())
    .map((v, i) => [v.id, i]));
  const plain = it => Object.assign(it, {
    vacancyTitle: vBy[it.vacancyId] ? vac.titleFor(vBy[it.vacancyId], req.lang) : tl(req, 'vacancy.default'),
    vacancyStatus: (vBy[it.vacancyId] || {}).status || '', vacOrder: ord[it.vacancyId] ?? 999
  });
  T('order');
  return (items.map(plain).concat(ofItems.filter(it => asApp.has(it.id)).map(it => Object.assign(plain(it), { instant: false })))
    .concat(ofItems.filter(it => !asApp.has(it.id)).map(it => Object.assign(it, {
    offer: true, instant: false, why: '', offerVac: vBy[it.vacancyId] ? vac.titleFor(vBy[it.vacancyId], req.lang) : '',
    vacancyTitle: tl(req, 'of.group', { v: vBy[it.vacancyId] ? vac.titleFor(vBy[it.vacancyId], req.lang) : '' }),
    vacancyStatus: (vBy[it.vacancyId] || {}).status || '', vacOrder: ord[it.vacancyId] ?? 999
  }))));
}

// applyReveal sababi mijoz tilida (kod -> lug'at 'why.<kod>')
const whyText = (lang, el) => el.code
  ? I18N.t(lang, 'why.' + el.code, { n: applyReveal.FRESH_DAYS })
  : (el.why || '');

// Ariza elementlarining ko'rinishi — ikkala endpoint uchun bitta.
// Arizachi ANONIM (anonymize). Ochilganda 'new' -> 'seen' bo'ladi:
// nomzod "Ko'rildi" holatini ko'radi, mijozdagi qizil belgi o'chadi.
async function appsView(agencyId, clientId, apps, lang = 'uz', tm = null) {
  if (!apps.length) return [];
  const T = stepTimer(tm);
  const cands = await Candidate.find(
    { restaurantId: agencyId, id: { $in: apps.map(a => a.candidateId) } },
    '-fileData -photo -tgInviteToken'   // rawText — til darajasi (rank); mijozga chiqmaydi (anonymize oq ro'yxati)
  ).lean();
  T('v.cands:' + cands.length);
  await assignCodes(agencyId, cands);
  T('v.codes:' + cands.filter(c => !c.publicCode).length);
  const byId = Object.fromEntries(cands.map(c => [c.id, c]));
  // Tartib va ✓ lar uchun vakansiyalar (services/rank — har safar hisoblanadi)
  const vacs = await Vacancy.find({ agencyId, id: { $in: [...new Set(apps.map(a => a.vacancyId))] } },
    'id title role minExp salaryFrom salaryTo salaryPeriod salaryCurrency location landmark shift schedule requirements duties geo').lean();
  const [clPl, askBy] = await Promise.all([
    Client.findOne({ agencyId, id: clientId }, 'places').lean(), ask.forCandidates(agencyId, clientId, cands.map(c => c.id), lang)]);
  const vacBy = Object.fromEntries(vacs.map(v => [v.id, v]));

  // "Ko'rildi" bu yerda QO'YILMAYDI: ro'yxat Mini App ochilishi bilan yuklanadi va hamma ariza
  // ko'rilmay turib "Ko'rildi" bo'lib qolardi. Mijoz nomzod sahifasini ochganda — POST .../seen.

  const anon = Object.fromEntries(
    anonymize.forClientList(cands.filter(Boolean)).map(c => [c.publicCode, c])
  );
  T('v.vacs+anon');
  const ids = await identities(agencyId, clientId, cands, lang);
  T('v.identities');
  const relBy = await reliability.forCandidates(agencyId, cands.map(c => c.id));
  const lvBy = await level.forCandidates(agencyId, cands, relBy);
  T('v.reliability');

  return apps.map(a => {
    const c = byId[a.candidateId];
    // Kontaktni o'zi ocha oladimi (applyReveal). Faqat qaror qilinmagan
    // arizada; "why" — nega oddiy yo'l (HR tekshiradi) ekanini aytadi.
    const open = a.state !== 'shortlisted' && a.state !== 'rejected';
    const el = open && c ? applyReveal.eligibility(a, c) : { ok: false, why: '' };
    const ac = c && anon[c.publicCode] ? Object.assign({}, anon[c.publicCode]) : null;      // nusxa: masofa har vakansiyada boshqa
    const way = c ? distance.nearest(c, distance.pointsOf(vacBy[a.vacancyId], clPl)) : null;
    // Bir xil yozuv + kimlik qoidasi (kontakt ochilgan bo'lsa — ism, chat)
    if (ac) {
      Object.assign(ac, ids[c.id], { rel: relBy[c.id] || null, level: lvBy[c.id] || 'A' });
      ac.location = placeLabel(ac.location, lang); ac.languages = langsLabel(ac.languages, lang); ac.roleLabel = ac.roleText;
      Object.assign(ac, wayView({ way, homeSet: distance.has(c.home) }, vacBy[a.vacancyId], clPl), { asks: askBy[c.id] || [] });
    }
    return {
      id: a.id,
      vacancyId: a.vacancyId,
      state: a.state === 'new' ? 'seen' : a.state,
      withdrawn: a.state === 'rejected' && a.reason === 'withdrawn',   // nomzod o'zi qaytarib olgan
      vacClosed: a.state === 'rejected' && a.reason === 'vac_closed', // vakansiya yopilgani uchun yakunlangan
      // Mijoz tanlagan rad sababi (appLife.RJ_KEYS) — "Rad etilganlar" ro'yxatida ko'rinadi
      rejReason: a.state === 'rejected' && require('../services/appLife').RJ_KEYS.includes(a.reason) ? a.reason : '',
      rejectedAt: a.state === 'rejected' ? (a.decidedAt || null) : null,
      rec: !!a.recommendedAt,              // agentlik tavsiya qilgan (panel "Saralash") — ro'yxatda birinchi, belgisi bilan
      isNew: a.state === 'new',            // shu ochilishda birinchi marta ko'rildi
      message: a.message,
      createdAt: a.createdAt,
      instant: el.ok,
      // Bot orqali suhbatga chaqirish mumkin — kontakt ochmasdan, kredit nomzod qabul qilganda (2026-12-15)
      tg: !!(c && interviews.reachable(c)),
      why: el.ok ? '' : whyText(lang, el),
      candidate: ac,
      // Videotanishuv (services/videoIntro): faqat agentlik tasdiqlagani; havola imzolangan (utils/mediaToken)
      video: c && videoIntro.visible(c) ? { url: mediaToken.url(c.id, c.videoIntro.uniqueId || ''), dur: c.videoIntro.dur } : null,
      ...matchView(c, vacBy[a.vacancyId], a, relBy[c && c.id], lang, way)
    };
  });
}

// Ball + sabablar (mijoz tilida) + botdagi javoblar
// 2026-12-22 (Anas: foizli ball — "sun'iy"): foiz o'rniga aniq ✓ lar va ular soni (services/rank) — tartib ham shundan
function matchView(c, v, a, rel, lang, way = null) {
  const scr = a.screen;
  if (!c || !v) return { fit: null, checks: [], screen: prescreen.view(scr) };
  const r = rank.forVacancy(c, v, a, rel, new Date(), way);
  const checks = rankChecks(r, lang);
  if (scr && scr.fit === 'no' && scr.fitWhy) checks.filter(x => x.k === 'fitNo').forEach(x => { x.t += ': ' + I18N.t(lang, 'ms.w.' + scr.fitWhy); });
  return { fit: { g: r.g, n: r.n, of: r.of, mo: r.mo }, checks, screen: prescreen.view(scr) };
}

// ── Arizachining ovozli tanishuvi — mijozning Telegram chatiga ──
// Mini App ichida OGG (Telegram ovozi) iOS'da har doim o'ynamaydi; Telegram
// o'zining pleyerida ochadi. Nomzod tekshiruvda rozilik bergan ("ish beruvchi
// ovozingizni eshitadi").
router.post('/applications/:id/voice', clientGuard, asyncHandler(async (req, res) => {
  const a = await Application.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, id: req.params.id, ...vac.clientAppFilter(req.client) }).lean();
  if (!a) return res.status(404).json({ error: 'Ariza topilmadi' });
  if (!me(req)) return res.status(400).json({ error: 'Telegram ulanmagan' });
  const [c, v] = await Promise.all([
    Candidate.findOne({ restaurantId: a.agencyId, id: a.candidateId }, 'publicCode').lean(),
    Vacancy.findOne({ agencyId: a.agencyId, id: a.vacancyId }, 'title role shift').lean()
  ]);
  try {
    await prescreen.sendVoiceTo({ app: a, chatId: me(req),
      caption: tl(req, 'ps.voiceCaption', { c: (c && c.publicCode) || '', v: v ? vac.titleFor(v, req.lang) : '' }) });
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
}));

// ── Ariza ko'rildi — mijoz nomzod sahifasini ochdi (nomzod "Ko'rildi" ni ko'radi) ──
router.post('/applications/:id/seen', clientGuard, asyncHandler(async (req, res) => {
  // Qo'shimcha nomzod (Offer) — faqat analitika uchun (panel: "rezyumelarni ko'rdi N/M")
  if (offers.isOfferId(req.params.id)) {
    const o = await Offer.updateOne({ agencyId: req.client.agencyId, clientId: req.client.id, id: req.params.id, seenAt: null }, { $set: { seenAt: new Date() } });
    return res.json({ ok: true, changed: !!o.modifiedCount });
  }
  const r = await Application.updateOne({ agencyId: req.client.agencyId, clientId: req.client.id, id: req.params.id, ...vac.clientAppFilter(req.client), state: 'new' },
    { $set: { state: 'seen', seenAt: new Date() } });
  res.json({ ok: true, changed: !!r.modifiedCount });
}));

// ── Arizani boshqa vakansiyaga o'tkazish (2026-12-03, Anas: "ofitsiantlikka yozgan, call-operatorlikka mos — o'tkazay") ──
// Faqat shu mijozning ochiq vakansiyasiga, qaror qilinmagan ariza. Nomzod shu vakansiyaga allaqachon yozgan bo'lsa —
// rad (bitta odam bitta vakansiyaga bitta ariza). AI bahosi eski vakansiyaga edi — tozalanadi. Nomzodga ijobiy xabar.
router.post('/applications/:id/move', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  const a = await Application.findOne({ agencyId, clientId: req.client.id, id: req.params.id, ...vac.clientAppFilter(req.client) });
  if (!a) return res.status(404).json({ error: tl(req, 'mv.noApp') });
  if (['shortlisted', 'rejected'].includes(a.state)) return res.status(400).json({ error: tl(req, 'mv.decided') });
  const to = String((req.body || {}).vacancyId || '');
  if (!to || to === a.vacancyId) return res.status(400).json({ error: tl(req, 'mv.pick') });
  const v = await Vacancy.findOne({ agencyId, clientId: req.client.id, id: to, status: 'open' }).lean();
  if (!v) return res.status(404).json({ error: tl(req, 'mv.noVac') });
  if (await Application.exists({ vacancyId: to, candidateId: a.candidateId })) return res.status(400).json({ error: tl(req, 'mv.dup') });
  const from = a.vacancyId;
  await Application.updateOne({ _id: a._id }, { $set: { vacancyId: to, movedFrom: from, movedAt: new Date(), updatedAt: new Date() }, $unset: { ai: '' } });
  const rc = await Candidate.findOne({ restaurantId: agencyId, id: a.candidateId }, 'id tgChatId tgState lang tgLang').lean();
  await appLife.notifyMoved(rc, { vacancy: v, client: req.client, appBase: publicBase(req) });
  // AI rekruter: yangi ishda ham ishlasa, bilganlari bilan davom etadi; aks holda eski ishning xulosasi yangisiga yopishib qolmaydi
  if (a.rek && a.rek.state) {
    const rk = require('../services/rekruter');
    if (rk.yoq(req.client, to)) await Application.updateOne({ _id: a._id }, { $unset: { rek: 1 } });
    else await rk.davom(a.id).catch(e => console.error('[REK] ko\'chirilgan ariza:', e.message));
  }
  res.json({ ok: true, vacancyId: to, vacancyTitle: v.title });
}));

// ── Arizadan to'g'ridan-to'g'ri suhbatga chaqirish (2026-12-15, Anas: "Ko'k yoqa biznes modeli") ──
// Kontakt OCHILMAYDI, kredit yechilmaydi: nomzod vaqtni tanlasa / "Boraman" desa / kelsa — interviews.chargeDeferred.
// Bitta so'rovda: ariza band qilinadi -> tanlovga qo'shiladi -> taklif yuboriladi; taklif yiqilsa (balans band, nomzod
// botda emas, vaqt noto'g'ri) — hammasi avvalgi holatiga qaytadi (ariza "qaror qilingan" bo'lib osilib qolmasin).
// Generic '/applications/:id/:action' dan OLDIN — aks holda "interview" amal deb o'qilardi.
/** Chaqirilgan nomzodning ismi (telefon yopiq — contactView) */
const openedContact = async (agencyId, id) => contactView.contactOf(await Candidate.findOne({ restaurantId: agencyId, id }, 'fullName phone email').lean(), false);

async function inviteApp(req, id, body, jim) {
  const agencyId = req.client.agencyId;
  if (vac.isManaged(req.client) || offers.isOfferId(id)) throw amalX(tl(req, 'ap.managedOnly'));
  const a = await Application.findOne({ agencyId, clientId: req.client.id, id, ...vac.clientAppFilter(req.client) });
  if (!a) throw amalX('Ariza topilmadi', 404);
  if (a.state === 'shortlisted' || a.state === 'rejected') throw amalX('Bu ariza bo\'yicha qaror qabul qilingan');
  const cand = await Candidate.findOne({ restaurantId: agencyId, id: a.candidateId }, 'id phone jobStatus jobStatusAt tgChatId tgState').lean();
  // O'z arizachisi: kompaniya uning raqamini baribir ko'radi, «TalentHub tekshiradi» bosqichi yo'q
  const el = a.src === 'own' && cand && cand.jobStatus !== 'not_looking' ? { ok: true } : applyReveal.eligibility(a, cand);
  if (!el.ok) throw amalX(whyText(req.lang, el));
  if (!interviews.reachable(cand)) throw amalX('Nomzod Telegramda emas — vaqtni telefonda kelishing', 400, { code: 'no_tg' });

  const prevAppState = a.state;
  const lock = await Application.findOneAndUpdate({ _id: a._id, state: { $nin: ['shortlisted', 'rejected'] } },
    { $set: { state: 'shortlisted', decidedAt: new Date() } }, { new: true });
  if (!lock) throw amalX('Bu ariza bo\'yicha qaror qabul qilingan');

  const v = await Vacancy.findOne({ agencyId, id: a.vacancyId }).lean();
  let sl = await Shortlist.findOne({ agencyId, clientId: req.client.id, vacancyId: a.vacancyId, status: { $ne: 'done' } });
  if (!sl) sl = await Shortlist.create({ id: uuidv4(), agencyId, clientId: req.client.id, vacancyId: a.vacancyId,
    summary: (v && v.title) || 'Arizalar', items: [], status: 'new' });
  const added = !sl.items.some(i => i.candidateId === a.candidateId);
  if (added) { sl.items.push({ candidateId: a.candidateId, state: 'selected' }); sl.updatedAt = new Date(); await sl.save(); }

  const b = body || {};
  // Vaqtni nomzodning o'zi AI rekruterga aytgan, HR endi tasdiqladi: «kela olasizmi?» deb qayta so'ralmaydi
  const tanlagan = b.mode === 'fixed' && a.rek && a.rek.wish && +new Date(a.rek.wish) === +new Date(b.at);
  let iv;
  try {
    iv = await interviews.offer({ agencyId, clientId: req.client.id, shortlistId: sl.id, candidateId: a.candidateId, jim, kelishgan: !!req.kelishgan || !!tanlagan,
      mode: b.mode === 'fixed' ? 'fixed' : 'pick', at: b.at || null, prefs: b.prefs || null,
      address: String(b.address || ''), place: String(b.place || ''), work: b.work, slots: Array.isArray(b.slots) ? b.slots.slice(0, 12) : null });
  } catch (e) {
    await Application.updateOne({ _id: a._id }, { $set: { state: prevAppState, shortlistId: '', decidedAt: null } });
    if (added) await Shortlist.updateOne({ agencyId, id: sl.id }, { $pull: { items: { candidateId: a.candidateId, state: 'selected' } } });
    throw amalX(e.message, 400, { code: e.code || '', noCredits: !!e.noCredits });
  }
  await Application.updateOne({ _id: a._id }, { $set: { shortlistId: sl.id } });
  await Candidate.updateOne({ restaurantId: agencyId, id: a.candidateId }, { $addToSet: { shownToClients: req.client.id } });
  return { ok: true, iv, shortlistId: sl.id, candidateId: a.candidateId, contact: await openedContact(agencyId, a.candidateId) };
}
router.post('/applications/:id/interview', clientGuard, amal(req => inviteApp(req, req.params.id, req.body)));

// ── Arizachini tanlash yoki rad etish ──
router.post('/applications/:id/:action', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  const act = req.params.action;
  // pick   — tanlash, agentlik tekshiradi (oddiy yo'l)
  // open   — 2026-12-23 dan YO'Q: kontakt to'g'ridan-to'g'ri ochilmaydi, suhbatga chaqiriladi (telefon — ishga olinganda).
  //          Eski ochiq turgan ilova yuborsa — tushunarli javob
  // reject — rad etish
  if (act === 'open') return res.status(400).json({ error: tl(req, vac.isManaged(req.client) ? 'ap.managedOnly' : 'ap.openGone') });
  if (!['pick', 'reject'].includes(act)) return res.status(400).json({ error: 'Amal noto\'g\'ri' });
  // Qo'shimcha nomzod (agentlik taklifi) — ariza emas: faqat tanlash yoki "Kerak emas"
  if (offers.isOfferId(req.params.id)) {
    try { return res.json(await offers.decide({ client: req.client, offerId: req.params.id, action: act })); }
    catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
  }

  const a = await Application.findOne({ agencyId, clientId: req.client.id, id: req.params.id, ...vac.clientAppFilter(req.client) });
  if (!a) return res.status(404).json({ error: 'Ariza topilmadi' });
  if (a.state === 'shortlisted' || a.state === 'rejected') {
    return res.status(400).json({ error: 'Bu ariza bo\'yicha qaror qabul qilingan' });
  }
  // Arizani ATOMIK band qilamiz: ikki marta bosish (yoki ikki so'rov) ikkita tanlov yaratardi
  // (2026-11-20 tekshiruvi). Ikkinchisi shu yerda to'xtaydi.
  const lock = await Application.findOneAndUpdate(
    { _id: a._id, state: { $nin: ['shortlisted', 'rejected'] } },
    { $set: { state: act === 'reject' ? 'rejected' : 'shortlisted', decidedAt: new Date() } },
    { new: true }
  );
  if (!lock) return res.status(400).json({ error: 'Bu ariza bo\'yicha qaror qabul qilingan' });

  if (act === 'reject') {
    // Sabab (2026-12-03): Mini App ro'yxatdan tanlaydi (appLife.RJ_KEYS) — nomzodga shu sabab bilan muloyim xabar
    const why = String((req.body || {}).reason || '').slice(0, 60);
    a.state = 'rejected';
    a.reason = why;
    a.decidedAt = new Date();
    await a.save();
    const rv = await Vacancy.findOne({ agencyId, id: a.vacancyId }, 'title role shift ru').lean();
    const rc = await Candidate.findOne({ restaurantId: agencyId, id: a.candidateId }, 'id tgChatId tgState lang tgLang').lean();
    if (appLife.RJ_KEYS.includes(why)) await appLife.notifyClientReject(rc, { vacancy: rv, client: req.client, why, appBase: publicBase(req) });
    // Sababsiz (eski ilova) — avvalgidek umumiy yumshoq xabar
    else await appLife.notify(rc, 'rejected', { vacancy: rv, vacTitle: rv && rv.title, appBase: publicBase(req) });
    return res.json({ ok: true, state: a.state });
  }

  // Shu vakansiya bo'yicha ochiq tanlov bormi — bo'lsa unga qo'shamiz,
  // aks holda yangisini ochamiz. Har arizaga alohida tanlov yaratsak,
  // sizda o'nlab mayda tanlov yig'ilib ketardi.
  const v = await Vacancy.findOne({ agencyId, id: a.vacancyId }).lean();
  let sl = await Shortlist.findOne({
    agencyId, clientId: req.client.id, vacancyId: a.vacancyId, status: { $ne: 'done' }
  });

  if (!sl) {
    sl = await Shortlist.create({
      id: uuidv4(), agencyId, clientId: req.client.id,
      vacancyId: a.vacancyId,
      summary: (v && v.title) || 'Arizalar',
      items: [], status: 'new'
    });
  }
  if (!sl.items.some(i => i.candidateId === a.candidateId)) {
    sl.items.push({ candidateId: a.candidateId, state: 'selected' });
    sl.updatedAt = new Date();
    await sl.save();
  }

  a.state = 'shortlisted';
  a.shortlistId = sl.id;
  a.decidedAt = new Date();
  await a.save();

  await Candidate.updateOne(
    { restaurantId: agencyId, id: a.candidateId },
    { $addToSet: { shownToClients: req.client.id } }
  );

  // Tanlov saqlandi — mijozga darhol javob; nomzod va admin xabarlari undan keyin (Telegram'ni kutmaydi)
  res.json({ ok: true, state: a.state, shortlistId: sl.id });

  // Nomzodga: arizasi ish beruvchiga o'tdi
  try {
    const pc = await Candidate.findOne({ restaurantId: agencyId, id: a.candidateId }, 'id tgChatId tgState lang tgLang').lean();
    await appLife.notify(pc, 'proposed', { vacancy: v, vacTitle: v && v.title, appBase: publicBase(req) });
  } catch (e) { console.error('[MA] nomzodga tanlov xabari ketmadi:', e.message); }

  // Sizga to'liq kontakt bilan xabar
  try {
    const agency = await Restaurant.findOne({ id: agencyId });
    // 'chat' deb atamaymiz — yuqorida chat SERVISI import qilingan.
    const adminChat = agency && agency.telegram && agency.telegram.adminChatId;
    if (adminChat) {
      const c = await Candidate.findOne({ restaurantId: agencyId, id: a.candidateId },
        'fullName phone desiredPosition publicCode').lean();
      if (c) {
        await tg.sendMessage(tg.platformToken(), adminChat,
          `${req.client.name} arizachini tanladi\n` +
          `Vakansiya: ${(v && v.title) || '—'}\n` +
          `${'—'.repeat(22)}\n\n` +
          `${c.fullName || 'Nomsiz'} (${c.publicCode || '—'})\n` +
          `${c.desiredPosition || ''}\n📞 ${c.phone || 'telefon yo\'q'}`,
          { reply_markup: shortlistSvc.cbKeyboard(sl.id, a.candidateId) });
      }
    }
  } catch (e) { console.error('[MA] ariza xabari ketmadi:', e.message); }
}));

// ── Kredit tarixi ──
router.get('/credits', clientGuard, asyncHandler(async (req, res) => {
  const rows = await credits.history(req.client.agencyId, req.client.id, 100);
  res.json(rows.map(r => ({
    delta: r.delta, reason: r.reason, balanceAfter: r.balanceAfter, cand: r.candidateId || '', sl: r.shortlistId || '',
    note: r.note, createdAt: r.createdAt
  })));
}));

// (/topup — eski "kredit so'rash" o'chirildi 2026-11-20: tariflar to'lovi bor, Mini App
// chaqirmasdi, istalgan mijoz uni admin chatini to'ldirish uchun ishlata olardi)

// ── Tariflar: ro'yxat, holat, ulangan to'lov usullari ──
// providers bo'sh — to'lov tizimi hali ulanmagan: Mini App qo'lda so'rov yuboradi
router.get('/plans', clientGuard, asyncHandler(async (req, res) => {
  const Order = require('../models/Order');
  const sub = require('../services/paymeSubscribe');
  const [pending, guarantee, card, history] = await Promise.all([
    Order.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, status: 'pending', provider: { $in: ['manual', 'invoice', 'card'] } },
      'id code planKey provider createdAt claimedAt rejectedAt status').sort({ createdAt: -1 }).lean(),
    billing.planView(req.client).key ? billing.guaranteeProgress(req.client) : null,
    cardPay.getCard(req.client.agencyId),
    // Hisob bo'limidagi "To'lovlar" tarixi — oxirgi 20 ta
    Order.find({ agencyId: req.client.agencyId, clientId: req.client.id },
      'id code planKey provider amount status createdAt paidAt claimedAt rejectedAt auto').sort({ createdAt: -1 }).limit(20).lean()
  ]);
  const cur = billing.planView(req.client);
  // Oxirgi hisob-faktura rekvizitlari: qayta yozdirmaymiz
  const inv = await Order.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, provider: 'invoice' }, 'invoiceCompany invoiceInn').sort({ createdAt: -1 }).lean();
  const p = req.client.plan || {};
  res.json({
    plans: PL.PLAN_KEYS.map(k => PL.PLANS[k]),
    trial: PL.TRIAL,
    // startedAt — muddat chizig'i (necha foizi o'tgan) uchun
    current: Object.assign(cur, { startedAt: cur.key ? p.startedAt : null }),
    history: history.map(o => ({ id: o.id, code: o.code, planKey: o.planKey, provider: o.provider, amount: o.amount,
      createdAt: o.createdAt, paidAt: o.paidAt, auto: !!o.auto,
      state: o.status === 'pending' ? (o.provider === 'card' ? cardPay.status(o) : 'waiting') : o.status })),
    credits: req.client.credits,
    providers: billing.providers(),
    invoice: inv ? { company: inv.invoiceCompany, inn: inv.invoiceInn } : null,
    guarantee,
    auto: billing.autoView(req.client),
    // Karta formasi Payme'ga to'g'ridan-to'g'ri yuboradi (kassa id ochiq ma'lumot)
    cardForm: sub.enabled() ? { merchantId: process.env.PAYME_MERCHANT_ID, api: sub.apiUrl() } : null,
    // Kartaga o'tkazma yoqilganmi (rekvizitning o'zi faqat buyurtma ochilganda beriladi)
    card: !!card,
    pendingManual: pending ? { id: pending.id, code: pending.code, planKey: pending.planKey, provider: pending.provider,
      createdAt: pending.createdAt, state: pending.provider === 'card' ? cardPay.status(pending) : '' } : null
  });
}));

// ── Kartaga o'tkazma: buyurtma holati, "To'ladim", bekor qilish ──
router.get('/orders/:id', clientGuard, asyncHandler(async (req, res) => {
  try { res.json(await cardPay.getForClient(req.client, req.params.id)); }
  catch (e) { res.status(e.status || 400).json({ error: e.message }); }
}));
router.post('/orders/:id/claim', clientGuard, payGuard, asyncHandler(async (req, res) => {
  try { res.json(await cardPay.claim(req.client, req.params.id, (req.body || {}).payer)); }
  catch (e) { res.status(e.status || 400).json({ error: e.message }); }
}));
router.post('/orders/:id/cancel', clientGuard, payGuard, asyncHandler(async (req, res) => {
  try { res.json(await cardPay.cancelByClient(req.client, req.params.id)); }
  catch (e) { res.status(e.status || 400).json({ error: e.message }); }
}));

// ── Avto-yangilash: karta tokeni (Payme'dan) / yoqish-o'chirish / olib tashlash ──
router.post('/card', clientGuard, payGuard, asyncHandler(async (req, res) => {
  try { res.json(await billing.saveCard(req.client, String((req.body || {}).token || ''))); }
  catch (e) { res.status(e.status || 400).json({ error: e.message }); }
}));
router.post('/autorenew', clientGuard, payGuard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  try { res.json(await billing.setAutoRenew(req.client, b.remove ? 'remove' : !!b.on)); }
  catch (e) { res.status(e.status || 400).json({ error: e.message }); }
}));

// ── Tavsiya dasturi: havola va natija ──
router.get('/referral', clientGuard, asyncHandler(async (req, res) => {
  const bot = (await tg.platformUsername().catch(() => '')) || 'TalentHubUzBot';
  res.json(await billing.referralLink(req.client, bot));
}));

// ── Tarif sotib olish: buyurtma + to'lov havolasi (yoki qo'lda so'rov) ──
router.post('/orders', clientGuard, payGuard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  if (b.provider === 'card') {
    try { return res.json(await cardPay.startOrder(req.client, String(b.plan || ''), publicBase(req))); }
    catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
  }
  try {
    const o = await billing.createOrder({ client: req.client, planKey: String(b.plan || ''), provider: String(b.provider || 'manual'),
      invoice: b.invoice });
    // To'lovdan keyin — botga qaytadi: u yerda "tarif yoqildi" xabari turadi
    const back = req.hrWeb ? publicBase(req) + '/hr.html' : 'https://t.me/' + ((await tg.platformUsername().catch(() => '')) || 'TalentHubUzBot');
    res.json({ id: o.id, code: o.code, provider: o.provider, amount: o.amount, url: billing.checkoutUrl(o, back) });
  } catch (e) { res.status(e.status || 400).json({ error: e.message }); }
}));

// ── Bepul sinov: 1 kredit, 7 kun (bir marta) ──
router.post('/trial', clientGuard, payGuard, asyncHandler(async (req, res) => {
  try { const r = await billing.startTrial(req.client); res.json({ ok: true, balance: r.balance, endsAt: r.endsAt }); }
  catch (e) { res.status(e.status || 400).json({ error: e.message }); }
}));

// ══ SUHBATLAR ═══════════════════════════════════════════════
// Tepada qadalgan "TalentHub ✓" (agentlik), ostida kontakt ochilgan
// nomzodlar. Suhbat kontakt ochilganda avtomatik ochiladi — mijoz
// o'zi boshlay olmaydi, chunki to'lanmagan nomzodga yozib bo'lmaydi.

router.get('/chats', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  const rows = await chat.inboxForClient(agencyId, req.client.id, req.lang);

  // Kontakt ochilgan nomzod — ISM va foto bilan (contactView qoidasi).
  // Kredit qaytarilgan bo'lsa kod qoladi: kontakt ham qaytarilgan.
  const ids = rows.filter(r => r.candidateId).map(r => r.candidateId);
  const [cands, pairs] = ids.length ? await Promise.all([
    Candidate.find({ restaurantId: agencyId, id: { $in: ids } },
      'id publicCode desiredPosition fullName hasPhoto').lean(),
    contactView.openPairs({ agencyId, clientId: req.client.id, candidateIds: ids })
  ]) : [[], []];
  const by = Object.fromEntries(cands.map(c => [c.id, c]));
  const open = new Set(pairs.map(p => p.candidateId));
  // Yozishma tepasida: suhbat qachon va qayerda yoki ishga olingani
  const [ivs, pls] = ids.length ? await Promise.all([
    Interview.find({ agencyId, clientId: req.client.id, candidateId: { $in: ids }, status: { $in: interviews.ACTIVE.filter(s => s !== 'offered') }, at: { $gte: new Date(Date.now() - 4 * 36e5) } }, 'id candidateId at address placeName').sort({ at: 1 }).lean(),
    require('../models/Placement').find({ agencyId, clientId: req.client.id, candidateId: { $in: ids }, status: 'active', hiredAt: { $gte: new Date(Date.now() - 8 * 864e5) } }, 'candidateId shortlistId').lean()]) : [[], []];

  res.json(rows.map(r => {
    // Qadalgan agentlik: xabar bo'lmasa taklif matni — mijoz tilida
    if (!r.candidateId) {
      return r.pinned && !r.lastMsgText ? Object.assign({}, r, { subtitle: tl(req, 'chat.helpPrompt') }) : r;
    }
    const c = by[r.candidateId] || {};
    const isOpen = open.has(r.candidateId);
    return Object.assign({}, r, {
      title: (isOpen && c.fullName) || c.publicCode || '—',
      subtitle: r.lastMsgText || c.desiredPosition || '',
      position: c.desiredPosition || '',
      open: isOpen,
      iv: isOpen ? (x => x ? { at: x.at, joy: x.placeName || x.address || '' } : null)(ivs.find(x => x.candidateId === r.candidateId)) : null,
      ish: isOpen && pls.some(x => x.candidateId === r.candidateId),
      hasPhoto: isOpen && !!c.hasPhoto
    });
  }));
}));

// Mijoz bu nomzodni ko'rishga haqlimi: tanlovida bor yoki uning
// vakansiyasiga ariza bergan. Boshqa nomzodni id bilan ochib bo'lmasin.
// ── Rasm so'rovlari keshi (2026-12-10, o'lchov: 9 daqiqada 268 rasm, har biri ~9 s navbatda) ──
// Har rasm so'rovi ilgari 6 ta baza so'rovi edi (mijoz + 4 ta "tanishmi" + rasm), Render->Atlas ~70 ms. Endi mijoz
// 60 s, "tanish" (faqat HA javobi) 10 daqiqa xotirada. Rad javobi keshlanmaydi — yangi ariza darhol ko'rinadi.
const PH_CLIENT = new Map(), KNOWS = new Map();
const cacheGet = (m, k) => { const v = m.get(k); if (v && v.exp > Date.now()) return v.val; if (v) m.delete(k); return undefined; };
const cacheSet = (m, k, val, ms) => { if (m.size > 5000) m.clear(); m.set(k, { val, exp: Date.now() + ms }); };
async function photoClient(uid) {
  const hit = cacheGet(PH_CLIENT, uid);
  if (hit !== undefined) return hit;
  const c = await Client.findOne({ ...Client.chatQ(uid), status: 'active' }, 'id agencyId status').lean();
  cacheSet(PH_CLIENT, uid, c || null, 60e3);
  return c || null;
}

async function clientKnows(agencyId, clientId, candidateId) {
  const key = agencyId + ':' + clientId + ':' + candidateId;
  if (cacheGet(KNOWS, key)) return true;
  const ok = await clientKnowsDb(agencyId, clientId, candidateId);
  if (ok) cacheSet(KNOWS, key, true, 10 * 60e3);
  return ok;
}
async function clientKnowsDb(agencyId, clientId, candidateId) {
  // + so'nggi 24 soatdagi qidiruv seansi (TTL): mijoz shu nomzodning anonim
  // kartasini qidiruvda ko'rgan — anonim rezyume, foto va ovoz ham shu darajada
  // + agentlik taklif qilgan qo'shimcha nomzod (services/offers)
  // + shu mijoz savol bergan nomzod (javobi ertasi kuni ham kelishi mumkin — seans esa 24 soatlik)
  const [s, a, q, o, k] = await Promise.all([
    Shortlist.exists({ agencyId, clientId, 'items.candidateId': candidateId }),
    Application.exists({ agencyId, clientId, candidateId }),
    SearchSession.exists({ agencyId, clientId, candidateIds: candidateId }),
    Offer.exists({ agencyId, clientId, candidateId }),
    Ask.exists({ agencyId, clientId, candidateId })
  ]);
  return !!(s || a || q || o || k);
}

// ── Nomzodga savol (services/ask): kontakt ochilmaydi, kredit yechilmaydi ──
router.post('/ask', clientGuard, asyncHandler(async (req, res) => {
  const b = req.body || {}, id = String(b.candidateId || '');
  if (!id || !await clientKnows(req.client.agencyId, req.client.id, id)) return res.status(404).json({ error: tl(req, 'aq.gone') });
  try {
    res.json({ ok: true, ask: await ask.create({ client: req.client, candidateId: id, vacancyId: String(b.vacancyId || ''),
      key: String(b.key || ''), text: String(b.text || ''), lang: req.lang }) });
  } catch (e) { if (!e.status) throw e; res.status(e.status).json({ error: e.message }); }
}));

// "Nomzodni ochish" (javob keldi xabari): nomzod arizachilar va tanlovlar ro'yxatida bo'lmasa (umumiy bazadan) —
// bitta kartali yangi seans, "Suhbatga chaqirish" ishlayveradi. Faqat o'zi savol bergan nomzod
router.post('/ask/open', clientGuard, asyncHandler(async (req, res) => {
  const { agencyId, id: clientId } = req.client, candidateId = String((req.body || {}).candidateId || '');
  const a = await Ask.findOne({ agencyId, clientId, candidateId }).sort({ createdAt: -1 }).lean();
  if (!a) return res.status(404).json({ error: tl(req, 'aq.gone') });
  const key = relay.makeToken();
  await SearchSession.create({ key, agencyId, clientId, vacancyId: a.vacancyId || '', criteria: {}, summary: '', candidateIds: [candidateId], includeTest: !!req.client.isTest });
  res.json({ key });
}));

// ── Nomzod rezyumesi ──
// Kontakt ochilgan — to'liq (ism, telefon). Ungacha — ANONIM, qidiruv
// kartasi bilan bir xil: anonymize'dan o'tadi (ism yo'q, matnlardagi ism
// kod bilan almashtirilgan). Mijoz kimni tanlaganini ko'rib turadi.
// Bitta nomzod rezyumesi mijozga (null — ko'rish huquqi yo'q yoki topilmadi). GET /candidates/:id va muqova
// to'plami (POST /candidates/batch) — BITTA qoida
async function resumeFor(req, id) {
  const agencyId = req.client.agencyId;
  const pairs = await contactView.openPairs({ agencyId, clientId: req.client.id, candidateId: id }), open = pairs.length > 0;
  if (!open && !await clientKnows(agencyId, req.client.id, id)) return null;
  const c = await Candidate.findOne({ restaurantId: agencyId, id },
    '-fileData -photo -tgInviteToken').lean();
  if (!c) return null;
  const rus = require('../services/matchScore').rusOf(c);      // rus tili darajasi anketa matnida turadi; matnning o'zi mijozga chiqmaydi
  delete c.rawText;
  // Bir xil yozuv: lavozim rol bo'yicha, "Toshkent", tillar o'zbekcha —
  // rezyume hh'dan ruscha kelsa ham mijozga aralash til chiqmasin
  const same = { roleText: roleText(c, req.lang), location: placeLabel(c.location, req.lang),
                 languages: langsLabel(c.languages, req.lang), rus,
                 // Ovozli rezyume bormi (fayl id'si chiqmaydi — POST .../voice yuboradi)
                 voice: !!(c.voiceIntro && c.voiceIntro.fileId), voiceDur: (c.voiceIntro && c.voiceIntro.dur) || 0 };
  if (open) return Object.assign(contactView.resumeOf(c, pairs.some(p => p.phone)), same, { open: true });

  await assignCodes(agencyId, [c]);
  const a = anonymize.forClient(c);
  // AI bahosi (fitScore/fitReason) agentlikning ichki fikri — rezyumega kirmaydi
  delete a.fitScore; delete a.fitReason;
  a.rel = (await reliability.forCandidates(agencyId, [c.id]))[c.id] || null;
  a.level = (await level.forCandidates(agencyId, [c], { [c.id]: a.rel }))[c.id] || 'A';
  return Object.assign(a, same, { open: false });
}

router.get('/candidates/:id', clientGuard, asyncHandler(async (req, res) => {
  const r = await resumeFor(req, req.params.id);
  if (!r) return res.status(404).json({ error: 'Nomzod topilmadi' });
  res.json(r);
}));

// Muqova uchun bir nechta rezyume BITTA so'rovda (2026-12-10: har karta alohida so'rov edi — har biri ~0,6 s tarmoq).
// Har biri GET /candidates/:id bilan aynan bir xil (resumeFor); + mask — Qatlam niqobi bormi (Cutout v>=3)
router.post('/candidates/batch', clientGuard, asyncHandler(async (req, res) => {
  const ids = [...new Set((Array.isArray((req.body || {}).ids) ? req.body.ids : []).map(String))].slice(0, 25);
  const Cutout = require('../models/Cutout');
  const [rows, cuts] = await Promise.all([
    Promise.all(ids.map(id => resumeFor(req, id).catch(() => null))),
    Cutout.find({ restaurantId: req.client.agencyId, candidateId: { $in: ids }, state: 'ok', v: { $gte: Cutout.MASK_V } }, 'candidateId').lean()
  ]);
  const M = new Set(cuts.map(x => x.candidateId));
  const items = {};
  ids.forEach((id, i) => { if (rows[i]) items[id] = Object.assign(rows[i], { mask: M.has(id) }); });
  res.json({ items });
}));

// Ovozli rezyume — mijozning Telegram chatiga (nomzod ovozli anketada rozilik bergan:
// "ovozli xabarim ish beruvchilarga ko'rsatiladi"). Rezyume qoidasi bilan bir xil.
router.post('/candidates/:id/voice', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId, id = req.params.id;
  const known = await contactView.isOpenPair({ agencyId, clientId: req.client.id, candidateId: id })
    || await clientKnows(agencyId, req.client.id, id);
  if (!known) return res.status(404).json({ error: 'Nomzod topilmadi' });
  const c = await Candidate.findOne({ restaurantId: agencyId, id }, 'publicCode voiceIntro').lean();
  if (!c || !c.voiceIntro || !c.voiceIntro.fileId) return res.status(400).json({ error: 'Ovozli tanishuv yo\'q' });
  if (!me(req)) return res.status(400).json({ error: 'Telegram ulanmagan' });
  await tg.sendVoice(tg.platformToken(), me(req), c.voiceIntro.fileId,
    { caption: tl(req, 'rz.voiceCaption', { c: c.publicCode || '' }) });
  res.json({ ok: true });
}));

// ── Nomzod fotosi (chat, rezyume, arizalar uchun) ──
// Kabinetdagi photo-sl tanlov id'siga bog'liq; chat va arizada tanlov
// yo'q. Foto qidiruv kartasida ham ko'rinadi (anonim emas), shuning uchun
// shart: nomzod shu mijozning tanlovida yoki unga ariza bergan.
router.get('/candidates/:id/photo', asyncHandler(async (req, res) => {
  const uid = photoToken.verify(req.query.t);
  if (!uid) return res.status(401).end();
  const client = await photoClient(uid);
  if (!client) return res.status(403).end();
  if (!await clientKnows(client.agencyId, client.id, req.params.id)) return res.status(403).end();

  const c = { photo: await blobs.photo(client.agencyId, req.params.id) };
  if (!c.photo) return res.status(404).end();
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(c.photo);
  if (!m) return res.status(404).end();
  res.set('Content-Type', m[1]);
  res.set('Cache-Control', 'private, max-age=21600');
  res.send(Buffer.from(m[2], 'base64'));
}));

// ── Muqova "Qatlam" niqobi (models/Cutout v>=3) — oddiy rasm bilan BIR XIL ruxsat (photoToken + clientKnows).
// Yo'q bo'lsa 404 — raqam rasm ustida qoladi
router.get('/candidates/:id/mask', asyncHandler(async (req, res) => {
  const uid = photoToken.verify(req.query.t);
  if (!uid) return res.status(401).end();
  const client = await photoClient(uid);
  if (!client) return res.status(403).end();
  if (!await clientKnows(client.agencyId, client.id, req.params.id)) return res.status(403).end();
  const Cutout = require('../models/Cutout');
  const k = await Cutout.findOne({ restaurantId: client.agencyId, candidateId: req.params.id, state: 'ok', v: { $gte: Cutout.MASK_V } }, 'data').lean();
  const m = k && /^data:(image\/png);base64,(.+)$/.exec(k.data || '');
  if (!m) return res.status(404).end();
  res.set('Content-Type', m[1]);
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'private, max-age=86400');
  res.send(Buffer.from(m[2], 'base64'));
}));

// ── Ovozni Mini App ichida eshitish (services/voiceAudio: OGG -> m4a) ──
// <audio src> sarlavha yubora olmaydi — rasm kabi photoToken bilan. Ruxsat
// POST .../voice (chatga yuborish) bilan bir xil: nomzod shu mijozga
// tanish (tanlovida yoki unga ariza bergan) yoki kontakt ochilgan.
async function voiceClient(req, res) {
  const uid = photoToken.verify(req.query.t);
  if (!uid) { res.status(401).end(); return null; }
  const client = await photoClient(uid);
  if (!client) { res.status(403).end(); return null; }
  return client;
}
async function sendVoiceFile(req, res, fileId) {
  if (!fileId) return res.status(404).end();
  try { voiceAudio.send(req, res, await voiceAudio.m4a(fileId)); }
  catch (e) { console.error('[MA] ovoz:', e.message); if (!res.headersSent) res.status(502).end(); }
}
router.get('/candidates/:id/voice.m4a', asyncHandler(async (req, res) => {
  const client = await voiceClient(req, res); if (!client) return;
  const agencyId = client.agencyId, id = req.params.id;
  const known = await contactView.isOpenPair({ agencyId, clientId: client.id, candidateId: id })
    || await clientKnows(agencyId, client.id, id);
  if (!known) return res.status(403).end();
  const c = await Candidate.findOne({ restaurantId: agencyId, id }, 'voiceIntro').lean();
  await sendVoiceFile(req, res, c && c.voiceIntro && c.voiceIntro.fileId);
}));
router.get('/applications/:id/voice.m4a', asyncHandler(async (req, res) => {
  const client = await voiceClient(req, res); if (!client) return;
  const a = await Application.findOne({ agencyId: client.agencyId, clientId: client.id, id: req.params.id }, 'screen').lean();
  if (!a) return res.status(404).end();
  await sendVoiceFile(req, res, a.screen && a.screen.voiceFileId);
}));

// Savolga ovozli javob: o'z arizachisiniki — darhol, TalentHub nomzodiniki — chaqirilgandan keyin (services/ask, services/ovoz)
router.get('/ask/:id/voice.m4a', asyncHandler(async (req, res) => {
  const client = await voiceClient(req, res); if (!client) return;
  const a = await Ask.findOne({ agencyId: client.agencyId, clientId: client.id, id: req.params.id }, 'voiceFileId own candidateId').lean();
  if (a && !a.own && !await contactView.isOpenPair({ agencyId: client.agencyId, clientId: client.id, candidateId: a.candidateId })) return res.status(404).end();
  await sendVoiceFile(req, res, a && a.voiceFileId);
}));

// Laylo topshirig'iga ovozli javob (services/topshiriq): faqat topshiriq bergan kompaniya, darhol
router.get('/topshiriq/:id/:ov/voice.m4a', asyncHandler(async (req, res) => {
  const client = await voiceClient(req, res); if (!client) return;
  const a = await Application.findOne({ agencyId: client.agencyId, clientId: client.id, id: req.params.id }, 'rek.vaz').lean();
  await sendVoiceFile(req, res, require('../services/topshiriq').ovozF(a, req.params.ov));
}));

// ── O'qilmaganlar soni — pastki paneldagi qizil nuqta uchun ──
// Yengil: inbox'ni (backfill, nomzodlar) yuklamaydi, faqat sanaydi.
// Mini App'ning o'z push'i yo'q — kirganda darhol ko'rinadigan nuqta
// odamni suhbatga qaytaradi.
router.get('/unread', clientGuard, asyncHandler(async (req, res) => {
  const [r, apps, iz] = await Promise.all([
    ChatThread.aggregate([
      { $match: { agencyId: req.client.agencyId, clientId: req.client.id, unreadClient: { $gt: 0 } } },
      { $group: { _id: null, n: { $sum: '$unreadClient' } } }
    ]),
    // Qaror kutayotgan arizalar — "Nomzodlar" tugmasidagi son. Ro'yxatdagi "Yangi" bo'limi bilan BIR XIL
    // (2026-11-28: tugmada 45 — faqat ko'rilmaganlar, bo'limda 63 — mijoz qaysi biri to'g'ri ekanini bilmasdi)
    Application.countDocuments(Object.assign({ agencyId: req.client.agencyId, clientId: req.client.id,
      state: { $nin: ['shortlisted', 'rejected'] } }, visibleApps(req.client))),
    require('../services/iz').belgi(req.client)      // web-panelda chaqirilgan, rad etilgan odam shu ekranda ham darrov ko'rinsin
  ]);
  res.json({ chats: (r[0] && r[0].n) || 0, apps, iz });
}));

router.get('/chats/:id/messages', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  // clientId shart: boshqa mijozning suhbatini id bilan ocholmasin
  const th = await ChatThread.findOne({ agencyId, id: req.params.id, clientId: req.client.id });
  if (!th) return res.status(404).json({ error: 'Suhbat topilmadi' });

  const msgs = await chat.messages({ agencyId, threadId: th.id, side: 'client', lang: req.lang });
  await chat.markRead({ agencyId, threadId: th.id, side: 'client' });
  res.json({ id: th.id, kind: th.kind, state: th.state, messages: msgs });
}));

router.post('/chats/:id/messages', clientGuard, asyncHandler(async (req, res) => {
  const agencyId = req.client.agencyId;
  const th = await ChatThread.findOne({ agencyId, id: req.params.id, clientId: req.client.id });
  if (!th) return res.status(404).json({ error: 'Suhbat topilmadi' });

  try {
    const m = await chat.post({ agencyId, threadId: th.id, from: 'client',
      text: (req.body || {}).text, appBase: publicBase(req) });
    res.json({ ok: true, id: m.id, createdAt: m.createdAt });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}));

module.exports = router;
module.exports.applicationsFor = applicationsFor;
// routes/hr — bitta kirish va bitta vakansiya qoidasi
Object.assign(module.exports, { clientGuard, createVacancyFor, updateVacancyFor, vacancyCriteria, visibleApps, inviteBase, inviteApp, clientKnows });
