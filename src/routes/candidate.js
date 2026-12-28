// ── NOMZOD KABINETI ──────────────────────────────────────────
// Nomzod o'z profilini ko'radi va tahrirlaydi.
//
// Nega alohida route oilasi: bu yerda nomzod O'Z yozuvini o'zgartiradi.
// Agentlik route'lari (recruitment) bilan aralashtirsak, bir kun nomzod
// boshqa nomzodning ma'lumotini ko'rib qolishi mumkin. Chegara
// arxitektura darajasida.
//
// Avtorizatsiya: cookie emas, Telegram initData imzosi. Nomzod tgChatId
// bo'yicha topiladi — ya'ni u faqat o'zi bo'la oladi.

const express = require('express');
const rateLimit = require('express-rate-limit');
const { asyncHandler } = require('../middleware/errorHandler');
const Candidate = require('../models/Candidate');
const Shortlist = require('../models/Shortlist');
const Vacancy = require('../models/Vacancy');
const Application = require('../models/Application');
const Client = require('../models/Client');
const Restaurant = require('../models/Restaurant');
const Survey = require('../models/Survey');
const SurveyResponse = require('../models/SurveyResponse');
const vac = require('../services/vacancy');
const initData = require('../services/tgInitData');
const photoToken = require('../utils/photoToken');
const { isValidRole } = require('../data/roles');
const chat = require('../services/chat');
const contactView = require('../services/contactView');
const applyReveal = require('../services/applyReveal');
const ChatThread = require('../models/ChatThread');
const botRelay = require('../services/botRelay');
const applications = require('../services/applications');
const { publicBase } = require('../utils/publicBase');
const telefon = require('../services/telefon');
const { validPhone } = require('../services/applyReveal');
const appLife = require('../services/appLife');
const interviews = require('../services/interviews');
const Interview = require('../models/Interview');
const distance = require('../services/distance');
const yol = require('../services/yol');
const birinchiKun = require('../services/birinchiKun');
const profileStyle = require('../services/profileStyle');
const survey = require('../services/survey');
const I18N = require('../../public/js/th-i18n');

const router = express.Router();

// ── Til ── (miniapp.js bilan bir xil qoida)
// Avval imzosiz initData'dan — guard yoki limiter rad etsa ham xato
// o'qiladigan tilda chiqsin; guard keyin nomzodning tanlovi (Candidate.lang)
// bilan almashtiradi. Servis xatolari o'zbekcha — res.json ichida tarjima.
router.use((req, res, next) => {
  let code = '';
  try {
    const u = JSON.parse(new URLSearchParams(req.get('X-Telegram-Init-Data') || '').get('user') || 'null');
    code = (u && u.language_code) || '';
  } catch (e) { /* til taxmin qilinmaydi — o'zbekcha */ }
  req.tgCode = code;
  req.lang = I18N.fromTelegram(code);
  const json = res.json.bind(res);
  res.json = body => json(body && typeof body.error === 'string'
    ? Object.assign({}, body, { error: I18N.errText(req.lang, body.error) })
    : body);
  next();
});

router.use(rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator: initData.limitKey,        // odam bo'yicha, IP bo'yicha emas
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Juda ko\'p so\'rov' }
}));

// mehmon — anketasi yo'q odam: faqat ishlarni ko'radi va arizani boshlaydi (guestGuard); qolgan hamma yo'l — guard
const makeGuard = allowGuest => asyncHandler(async (req, res, next) => {
  const raw = req.get('X-Telegram-Init-Data') || (req.body && req.body.initData) || '';
  const v = initData.verify(raw);
  // expired — Mini App bir kundan ortiq ochiq turgan (initData 24 soat amal
  // qiladi). Kabinet "ilovani yopib qayta oching" deydi — ilgari xato
  // ko'rinmay, tugma jimgina qaytib qolardi (2026-10-22, ariza berilmadi).
  if (!v.ok) {
    console.warn('[CAND] kirish rad etildi:', v.error);
    const expired = v.error === 'imzo eskirgan';
    return res.status(401).json({ error: I18N.t(req.lang, expired ? 'auth.expired' : 'auth.bad'), code: expired ? 'expired' : 'auth' });
  }

  res.set('X-Photo-Token', photoToken.sign(v.user.id));   // rasm havolasi uchun (utils/photoToken)
  const cand = await Candidate.findOne({ tgChatId: String(v.user.id) });
  if (!cand && allowGuest) {
    const def = await Survey.findOne({ isDefault: true, active: true }, 'agencyId').lean();
    if (!def) return res.status(403).json({ error: 'Profil topilmadi' });
    const uid = String(v.user.id);
    const open = await SurveyResponse.findOne({ agencyId: def.agencyId, tgUserId: uid, status: 'started' }, 'lang channel').sort({ updatedAt: -1 }).lean();
    // Til: sahifada tanlagani > botda tanlagani > Telegram taxmini
    const picked = I18N.LANGS.includes(req.query.lang) ? req.query.lang : '';
    if (picked || (open && I18N.LANGS.includes(open.lang))) req.lang = picked || open.lang;
    req.tgUser = v.user;
    req.guest = true;
    req.cand = { restaurantId: def.agencyId, id: '', tgChatId: uid, savedVac: [], fullName: v.user.first_name || '',
      channel: (open && open.channel) || 'bot', isTest: (await require('../services/testMode').modeOf(uid)) === 'candidate' };
    return next();
  }
  if (!cand) return res.status(403).json({ error: 'Profil topilmadi' });
  if (cand.tgState === 'blocked' || cand.tgState === 'stopped') {
    return res.status(403).json({ error: 'Profil faol emas' });
  }
  req.cand = cand;
  if (I18N.LANGS.includes(cand.lang)) req.lang = cand.lang;
  // Telegram tili — bot xabarlari uchun; faqat o'zgarganda yoziladi
  const tgLang = (v.user && v.user.language_code) || '';
  if (tgLang && tgLang !== cand.tgLang) {
    cand.tgLang = tgLang;
    Candidate.updateOne({ _id: cand._id }, { $set: { tgLang } }).catch(() => {});
  }
  next();
});

const guard = makeGuard(false), guestGuard = makeGuard(true);

// Nomzodga qaytariladigan maydonlar. Ichki narsalar (fitScore, rawText,
// notes, shownToClients) KO'RSATILMAYDI — ular agentlikning ishchi
// ma'lumoti, nomzod ko'rishi shart emas va noto'g'ri tushuniladi.
function profileOf(c) {
  return {
    fullName: c.fullName, phone: c.phone, email: c.email,
    desiredPosition: c.desiredPosition, role: c.role,
    age: c.age, location: c.location, shift: c.shift,
    home: distance.has(c.home) ? { lat: c.home.lat, lng: c.home.lng } : null,      // o'zi belgilagan hudud — faqat o'ziga
    experienceYears: c.experienceYears, experienceMonths: c.experienceMonths || 0, experienceSummary: c.experienceSummary,
    education: c.education, salaryExpectation: c.salaryExpectation,
    languages: c.languages || [], skills: c.skills || [],
    workHistory: (c.workHistory || []).map(w => ({
      company: w.company, position: w.position, period: w.period
    })),
    // Tahrir oynasi uchun xom qatorlar (anketadagi savol bilan bir xil shakl)
    work: survey.workRows(c),
    workNone: !!c.workNone,
    maxJobs: Math.max(survey.MAX_JOBS, (c.workHistory || []).length),
    hasPhoto: !!c.hasPhoto,
    photoAt: c.photoAt ? +new Date(c.photoAt) : 0,
    phoneVerified: telefon.confirmed(c),   // ism yonidagi tasdiq belgisi (odam tasdiqlangan)
    tgPhone: telefon.other(c),             // Telegramdagi raqami, qo'ng'iroq raqamidan boshqa bo'lsa
    style: profileStyle.view(c),
    source: c.source,
    // "O'zingiz haqingizda" matnini TIZIM yozganmi (anketa yoki ish tarixi
    // yangilanganda) — qoida bitta joyda: services/survey.isAutoSummary.
    // Shunday bo'lsa kabinet uni "o'zi yozgan matn" sifatida ko'rsatmaydi.
    aboutAuto: survey.isAutoSummary(c),
    jobStatus: c.jobStatus,
    sanitaryBook: c.sanitaryBook,
    sanitaryBookUntil: c.sanitaryBookUntil,
    confirmedAt: c.jobStatusAt
  };
}

// Profil to'ldirilganligi. Nomzodni oxirigacha olib borish uchun —
// "70% to'ldirilgan" ko'rsatkichi bo'sh joyni ko'rsatadi va odam uni
// yopgisi keladi. Og'irlik muhimlikka qarab: telefon va sanitar
// kitobcha restoran uchun hal qiluvchi.
const WEIGHTS = [
  ['fullName',          12],
  ['phone',             18],
  ['desiredPosition',   10],
  ['location',           8],
  ['age',                5],
  ['shift',              7],
  ['salaryExpectation',  7],
  // Ish tajribasi va foto — restoran aynan shularga qaraydi (2026-11-13):
  // "rezyumeda deyarli hech narsa yo'q, filtr qilib bo'lmaydi"
  ['work',              14],
  ['photo',              9],
  ['experienceSummary',  6],
  ['languages',          6]
  // Sanitar kitobcha hozircha hisobga olinmaydi — O'zbekistonda
  // amalda har doim ham talab qilinmayapti. Maydon modelda qoldi,
  // kerak bo'lsa shu ro'yxatga qaytariladi.
];

function completeness(c) {
  let got = 0, total = 0;
  const missing = [];
  for (const [k, w] of WEIGHTS) {
    total += w;
    let filled;
    if (k === 'languages') filled = (c.languages || []).length > 0;
    else if (k === 'sanitaryBook') filled = !!c.sanitaryBook;
    // "Tajribam yo'q" ham javob: to'ldirilgan hisoblanadi
    else if (k === 'work') filled = !!c.workNone || (c.workHistory || []).length > 0;
    else if (k === 'photo') filled = !!c.hasPhoto;
    else filled = !!c[k];
    if (filled) got += w; else missing.push(k);
  }
  return { percent: Math.round((got / total) * 100), missing };
}

router.get('/me', guestGuard, asyncHandler(async (req, res) => {
  const c = req.cand;
  if (req.guest) {
    return res.json({ guest: true, lang: req.lang, bot: (await require('../services/telegram').platformUsername().catch(() => '')) || 'TalentHubUzBot' });
  }
  await profileStyle.syncTelegram(c);    // boshlang'ich rang — Telegram profilidan (bir marta)

  // Nomzodga ko'rsatiladigan statistika. Faqat HAQIQIY o'lchanadigan
  // narsalar: necha restoran uni tanlovga kiritgan va nechtasiga
  // kontakti ochilgan. "Ko'rishlar" ni hisoblamayapmiz — raqam
  // to'qib chiqarilmasin.
  const rows = await Shortlist.find(
    { agencyId: c.restaurantId, 'items.candidateId': c.id },
    'items'
  ).lean();

  let opened = 0;
  for (const r of rows) {
    for (const it of r.items) {
      // revealedAt bo'yicha, holat bo'yicha EMAS: mijoz "suhbat belgilandi"
      // yoki "ishga oldim" qo'ygach holat o'zgaradi, kontakt esa ochiqligicha
      // qoladi (mijoz kabinetidagi 3c6caca tuzatishi bilan bir xil mantiq)
      if (it.candidateId === c.id && require('../services/contactView').isOpen(it)) opened++;   // ta'rif YAGONA
    }
  }

  // "Do'stingni olib kel": shaxsiy kod (birinchi ochilishda), taklif qilganlar soni
  if (!c.refCode) {
    for (let i = 0; i < 5 && !c.refCode; i++) {
      const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
      try { await Candidate.updateOne({ _id: c._id, refCode: { $exists: false } }, { $set: { refCode: code } }); c.refCode = code; }
      catch (e) { if (e.code !== 11000) throw e; }
    }
  }
  const invited = await Candidate.countDocuments({ restaurantId: c.restaurantId, referredBy: c.id });

  res.json(Object.assign(profileOf(c), {
    lang: req.lang,                       // kabinet tili (tanlangan yoki Telegram'dan)
    stats: { picked: rows.length, opened },
    completeness: completeness(c),
    ref: { code: c.refCode || '', invited, rewards: c.refRewards || 0, reward: +(process.env.REFERRAL_REWARD || 50000) },
    // Videotanishuv holati (services/videoIntro) — fayl emas, faqat holat
    video: c.videoIntro && c.videoIntro.fileId ? { status: c.videoIntro.status, dur: c.videoIntro.dur, why: c.videoIntro.rejectWhy || '' } : null,
    // Vakansiyani ulashish havolasi uchun (t.me/<bot>?start=v_<id>_ref)
    bot: (await require('../services/telegram').platformUsername().catch(() => '')) || 'TalentHubUzBot'
  }));
}));

// ── Videotanishuv: botga 3 savol yuboriladi, nomzod botda dumaloq video yozadi (services/videoIntro) ──
router.post('/video/start', guard, asyncHandler(async (req, res) => {
  if (!req.cand.tgChatId) return res.status(400).json({ error: 'Avval botga ulaning', code: 'no_bot' });
  await require('../services/videoIntro').start(req.cand);
  res.json({ ok: true });
}));
router.delete('/video', guard, asyncHandler(async (req, res) => {
  await require('../services/videoIntro').remove(req.cand);
  res.json({ ok: true });
}));

// ── Profilni tahrirlash ──
// Faqat ro'yxatdagi maydonlar. Qolgani (rol tasnifi, AI bahosi, manba)
// o'zgarmaydi: ular agentlikning tahlili, nomzod qo'li tegmasin.
const TEXT = {
  fullName: 120, phone: 40, desiredPosition: 120, location: 80,
  shift: 40, salaryExpectation: 60, education: 200, experienceSummary: 1500
};
const LIST = { languages: 12, skills: 30 };
const JOB_STATUS = ['active', 'considering', 'not_looking'];

// ── Profil kartasi rangi ──
router.patch('/style', guard, asyncHandler(async (req, res) => {
  let s;
  try { s = profileStyle.clean(req.body || {}); }
  catch (e) { return res.status(400).json({ error: e.message }); }
  const c = req.cand;
  const set = {};
  for (const [k, v] of Object.entries(s)) { set['profileStyle.' + k] = v; c.set('profileStyle.' + k, v); }
  if (Object.keys(set).length) await Candidate.updateOne({ _id: c._id }, { $set: set });
  res.json(profileStyle.view(c));
}));

router.patch('/me', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const c = req.cand;

  // Telefon alohida (services/telefon): boshqa raqam yozilsa tasdiq belgisi turib qolmaydi, Telegram raqami saqlanadi.
  // Chala raqam saqlanmaydi — ish beruvchi unga qo'ng'iroq qila olmaydi
  const tel = b.phone === undefined ? undefined : String(b.phone).trim();
  if (tel !== undefined && !telefon.same(tel, c.phone) && tel !== (c.phone || '')) {
    if (!validPhone(tel)) return res.status(400).json({ error: I18N.t(req.lang, 'ank.err.phone'), code: 'phone' });
    telefon.own(c, tel);
  }
  for (const [k, max] of Object.entries(TEXT)) {
    if (k !== 'phone' && b[k] !== undefined) c[k] = String(b[k]).trim().slice(0, max);
  }
  for (const [k, maxLen] of Object.entries(LIST)) {
    if (Array.isArray(b[k])) {
      c[k] = b[k].map(x => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, maxLen);
    }
  }
  if (b.age !== undefined) {
    const n = parseInt(b.age, 10);
    c.age = Number.isFinite(n) && n >= 14 && n <= 80 ? n : null;
  }
  if (b.experienceYears !== undefined) {
    const n = parseInt(b.experienceYears, 10);
    c.experienceYears = Number.isFinite(n) && n >= 0 && n <= 60 ? n : 0;
  }
  if (b.role !== undefined && isValidRole(b.role)) c.role = b.role;
  // Til — kabinetdagi UZ | RU; bot xabarlari ham shu tilda (appLife.notify)
  if (b.lang !== undefined && (b.lang === '' || I18N.LANGS.includes(b.lang))) c.lang = b.lang;

  if (b.jobStatus !== undefined && JOB_STATUS.includes(b.jobStatus)) {
    c.jobStatus = b.jobStatus;
    c.jobStatusAt = new Date();
  }
  if (b.sanitaryBook !== undefined && ['', 'yes', 'no', 'expired'].includes(b.sanitaryBook)) {
    c.sanitaryBook = b.sanitaryBook;
  }
  if (b.sanitaryBookUntil !== undefined) {
    const d = b.sanitaryBookUntil ? new Date(b.sanitaryBookUntil) : null;
    c.sanitaryBookUntil = d && !isNaN(d.getTime()) ? d : null;
  }

  // Nomzod o'zi tahrirlagan profil - endi "tasdiqlangan" hisoblanadi
  // (faqat til almashtirish — tahrir emas)
  if (!c.jobStatusAt && Object.keys(b).some(k => k !== 'lang')) c.jobStatusAt = new Date();
  c.updatedAt = new Date();
  await c.save();

  res.json({ ok: true, profile: profileOf(c) });
}));

// ── Anketani tuzatish: hozirgi ma'lumoti bilan to'ldirilgan anketa ochiladi (services/tuzat) ──
router.post('/refill', guard, asyncHandler(async (req, res) => {
  const r = await require('../services/tuzat').open(req.cand, { lang: req.lang });
  res.json({ rid: r.id });
}));

// ── Yashaydigan hududi: xaritadagi doira (services/distance). { clear: true } — olib tashlash ──
router.put('/home', guard, asyncHandler(async (req, res) => {
  const c = req.cand, b = req.body || {};
  const home = distance.cleanHome(b);
  if (!home && !b.clear) return res.status(400).json({ error: I18N.t(req.lang, 'mp.fail'), code: 'option' });
  await Candidate.updateOne({ _id: c._id }, { $set: { home: home || { lat: null, lng: null, at: null } } });
  if (home) await require('../services/prescreen').homeSaved(Object.assign(c.toObject ? c.toObject() : Object.assign({}, c), { home }))
    .catch(e => console.error('[PS] hududdan keyin:', e.message));
  res.json({ ok: true, home: home ? { lat: home.lat, lng: home.lng } : null });
}));

// ── Ish tajribasi (rezyume kartalari) ──
// Anketadagi savol bilan BITTA qoida — services/survey.js:
// cleanWork (tekshirish) -> workSet (maydonlar). Tajriba yillari va oylari
// ro'yxatdan qayta hisoblanadi; nomzod o'zi yozgan "o'zim haqimda" matni
// saqlanadi (workSet → isAutoSummary).
router.put('/work', guard, asyncHandler(async (req, res) => {
  const c = req.cand;
  const raw = (req.body || {}).jobs;
  let jobs;
  try {
    // max: rezyumeda 3 tadan ko'p ish joyi bo'lsa tahrirda yo'qolmasin
    jobs = survey.cleanWork(raw === '' ? [] : raw, { max: (c.workHistory || []).length });
  } catch (e) {
    return res.status(400).json({ error: I18N.t(req.lang, 'ank.err.work'), code: e.code || 'work' });
  }
  const set = survey.workSet(c, jobs === '' ? [] : jobs);
  set.updatedAt = new Date();
  if (!c.jobStatusAt) set.jobStatusAt = new Date();
  await Candidate.updateOne({ _id: c._id }, { $set: set });
  c.set(set);
  res.json({ ok: true, profile: profileOf(c) });
}));

// ── Foto ──
// Brauzer 800px gacha kichraytirib JPEG yuboradi; qoida anketa savoli
// bilan bir xil (survey.cleanPhoto). photoAt — rasm havolasidagi ?v=:
// GET /photo javobi bir soat keshlanadi, aks holda eski rasm turib qolardi.
router.put('/photo', guard, asyncHandler(async (req, res) => {
  const c = req.cand;
  let photo;
  try { photo = survey.cleanPhoto((req.body || {}).photo); }
  catch (e) { return res.status(400).json({ error: I18N.t(req.lang, 'ank.err.photo'), code: 'photo' }); }
  const at = new Date();
  await Candidate.updateOne({ _id: c._id }, { $set: { photo, hasPhoto: true, photoAt: at, updatedAt: at } });
  c.set({ photo, hasPhoto: true, photoAt: at });
  res.json({ ok: true, hasPhoto: true, photoAt: +at });
}));

router.delete('/photo', guard, asyncHandler(async (req, res) => {
  const c = req.cand;
  const at = new Date();
  await Candidate.updateOne({ _id: c._id }, { $set: { photo: '', hasPhoto: false, photoAt: at, updatedAt: at } });
  c.set({ photo: '', hasPhoto: false, photoAt: at });
  res.json({ ok: true, hasPhoto: false, photoAt: +at });
}));

// ══ ISH O'RINLARI ════════════════════════════════════════════
// Nomzod ochiq vakansiyalarni ko'radi va ariza beradi.
//
// Restoran nomi KO'RINMAYDI — faqat "Chilonzorda restoran". Nomzod
// nomni bilsa to'g'ridan-to'g'ri borib ishga kiradi va vositachilik
// ma'nosini yo'qotadi. Bu mijozni ham himoya qiladi: u nomzod ismini
// faqat kontakt ochilgach ko'radi. Ikki tomon ham teng anonim.

// ── Kimlik qoidasi nomzod tomonida ──
// Mijoz tomonidagi whoOf() ning juftligi: kontakt ochilgan mijozning
// vakansiyasi — kompaniya NOMI bilan; ochilmagan — faqat hudud
// ("Chilonzorda restoran"). Ro'yxatlar shundan o'tadi.
async function openClientIds(c) {
  if (!c.id) return new Set();                 // mehmon
  const pairs = await contactView.openPairs({ agencyId: c.restaurantId, candidateId: c.id });
  return new Set(pairs.map(p => p.clientId));
}
function vacFor(v, cl, openSet, lang) {
  const out = vac.forCandidate(v, cl, lang);
  const open = !!(cl && openSet.has(cl.id));
  if (open && cl.name) out.place = [cl.name, v.location || cl.location].filter(Boolean).join(' · ');
  out.companyOpen = open;
  out.clientId = open ? cl.id : '';           // kompaniya kartasini ochish uchun
  return out;
}

// Vakansiya sahifasi ochildi — analitika uchun (services/track; 30 daqiqada bir marta)
router.post('/vacancies/:id/view', guestGuard, asyncHandler(async (req, res) => {
  const c = req.cand;
  const v = await Vacancy.exists({ agencyId: c.restaurantId, id: String(req.params.id) });
  if (v) require('../services/track').track('view', { agencyId: c.restaurantId, tgUserId: c.tgChatId,
    ref: String(req.params.id), candidateId: c.id, name: c.fullName, channel: c.channel, isTest: !!c.isTest,
    via: (req.body || {}).via === 'story' ? 'story' : '' });
  res.json({ ok: true });
}));

// Mehmon lavozim bo'limini ochdi — "qaysi ishni qidirishyapti" (bot tugmasi bosilgandagi bilan bitta hodisa)
router.post('/look', guestGuard, asyncHandler(async (req, res) => {
  const role = String((req.body || {}).role || '');
  if (req.guest && isValidRole(role)) require('../services/track').track('role', { agencyId: req.cand.restaurantId, tgUserId: req.cand.tgChatId,
    ref: role, channel: req.cand.channel, name: req.cand.fullName, username: req.tgUser.username, isTest: req.cand.isTest });
  res.json({ ok: true });
}));

// Mehmon: tanlagan ishiga ariza (id) yoki ishsiz umumiy anketa ('any'). mode: 'form' — anketa.html, 'voice' — botda ovozli xabar
router.post('/vacancies/:id/start', guestGuard, asyncHandler(async (req, res) => {
  if (!req.guest) return res.status(409).json({ error: 'Profilingiz bor — ilovani qayta oching', code: 'has_profile' });
  const c = req.cand, b = req.body || {}, any = req.params.id === 'any';
  const lang = I18N.LANGS.includes(b.lang) ? b.lang : '';
  const who = { tgUserId: c.tgChatId, isTest: c.isTest, lang, tgLang: req.tgCode };
  let r;
  if (any) {
    const def = await survey.ensureDefault(c.restaurantId);
    r = await survey.openResponse(Object.assign({ agencyId: c.restaurantId, surveyId: def.id, resume: true }, who));
  } else {
    const v = await Vacancy.findOne({ agencyId: c.restaurantId, id: String(req.params.id), status: 'open', listed: { $ne: false },
      ...(c.isTest ? {} : { isTest: { $ne: true } }) }).lean();
    if (!v) return res.status(404).json({ error: 'Bu vakansiya yopilgan yoki o\'chirilgan', code: 'closed' });
    r = await survey.openForVacancy(Object.assign({ v }, who));
  }
  if (b.mode === 'voice') {
    await require('../services/voiceIntake').handleCallback({ data: 'vi:go:' + r.id, chatId: c.tgChatId, from: req.tgUser, appBase: publicBase(req) });
  } else if (r.mode === 'voice') { r.mode = ''; r.vstep = ''; await r.save(); }
  res.json({ ok: true, rid: r.id });
}));

router.get('/vacancies', guestGuard, asyncHandler(async (req, res) => {
  const c = req.cand;
  if (req.guest) require('../services/track').track('look', { agencyId: c.restaurantId, tgUserId: c.tgChatId, channel: c.channel,
    name: c.fullName, username: req.tgUser.username, isTest: c.isTest });

  // Eskirganlarini ko'rsatmaymiz: tasdiqlanmagan vakansiya katta
  // ehtimol allaqachon to'lgan. Soxta e'lon muammosi shunday yopiladi.
  const fresh = new Date(Date.now() - vac.STALE_DAYS * 864e5);
  // Diqqat: Candidate'da maydon `restaurantId`, Vacancy'da esa `agencyId` —
  // ikkalasi ham bitta agentlikni bildiradi.
  const rows = await Vacancy.find({
    agencyId: c.restaurantId,
    status: 'open',
    listed: { $ne: false },            // avtomatik (yopiq) vakansiyalar ko'rinmaydi
    confirmedAt: { $gte: fresh },
    ...(c.isTest ? {} : { isTest: { $ne: true } })      // sinov mijozining vakansiyasi — faqat sinov nomzodiga
  }).sort({ confirmedAt: -1 }).limit(60).lean();

  if (!rows.length) return res.json([]);

  // Hudud uchun mijoz ma'lumoti; NOM faqat kontakt ochilgan mijozda (vacFor)
  const cids = [...new Set(rows.map(r => r.clientId))];
  const [clients, openSet] = await Promise.all([
    Client.find({ agencyId: c.restaurantId, id: { $in: cids } }, 'id name location status showName isTest managed note places').lean(),
    openClientIds(c)
  ]);
  const byId = Object.fromEntries(clients.map(x => [x.id, x]));

  // Qaysilariga allaqachon ariza berganini belgilaymiz
  // O'zi qaytarib olgani (reason 'withdrawn') — "ariza berilgan" emas: qayta topshira oladi
  // (applications.submit o'sha yozuvni qayta ochadi)
  const mine = await Application.find(
    { agencyId: c.restaurantId, candidateId: c.id }, 'vacancyId state reason').lean();
  const appMap = Object.fromEntries(mine.filter(a => !(a.state === 'rejected' && a.reason === 'withdrawn'))
    .map(a => [a.vacancyId, a.state]));

  // Ish beruvchi reytingi (services/employerRating): "Ishchilar tasdiqlagan: maosh va'da qilinganidek"
  const rating = await require('../services/employerRating').forClients(c.restaurantId, cids);
  // Talab: shu ishga nechta odam ariza bergan (sinov arizalari sanalmaydi) — tartib va "Eng ko'p so'ralgan"
  const popRows = await Application.aggregate([
    { $match: { agencyId: c.restaurantId, vacancyId: { $in: rows.map(v => v.id) }, isTest: { $ne: true } } },
    { $group: { _id: '$vacancyId', n: { $sum: 1 } } }
  ]);
  const pop = Object.fromEntries(popRows.map(x => [x._id, x.n]));
  const ms = require('../services/matchScore');
  const cand = c.toObject ? c.toObject() : c;
  const tez = await yol.replyDays(c.restaurantId, cids);
  const TOP = vac.topIds(rows);                 // TOP status — lavozim bo'yicha cheklov bilan (vacancy.topIds)
  const out = rows.map(v => {
    const m = ms.forCandidate(cand, v);         // "Sizga mos" — yagona qoida (services/matchScore.forCandidate)
    return Object.assign(vacFor(v, byId[v.clientId], openSet, req.lang), {
      employerOk: !!(rating[v.clientId] && rating[v.clientId].ok),
      applied: !!appMap[v.id],
      appState: appMap[v.id] || '',
      saved: (c.savedVac || []).includes(v.id),
      popular: pop[v.id] || 0,
      km: (distance.nearest(cand, distance.pointsOf(v, byId[v.clientId])) || {}).km || null,       // uyidan necha km
      hasPoint: distance.pointsOf(v, byId[v.clientId]).length > 0,
      pt: mapPoint(cand, v, byId[v.clientId], openSet),            // "Uyingizdan" xaritasi
      reply: tez[v.clientId] || 0,                                  // restoran odatda necha kunda javob beradi
      match: m.match, matchWhy: m.why, matchScore: m.score,
      // Asosiy mijoz (faol, sinov emas — hozir Tarnov): Anas, 2026-11-29 "Tarnov vakansiyalarini ajratib qo'y,
      // ko'proq ariza yig'aylik — u yagona haqiqiy mijoz". Ro'yxat tepasida alohida blok.
      primary: vac.isPrimary(byId[v.clientId]),
      top: TOP.has(v.id)
    });
  });

  // Asosiy mijoz birinchi, keyin mos kelganlari, keyin eng ko'p ariza berilgani (xostess tepada), keyin yangisi
  // TOP (pullik/bepul status) — eng tepada; keyin asosiy mijoz, mos, ko'p so'ralgan, yangi
  // 2026-12-03 (Anas): "Tarnovni tepadan olib tashla, hammasi bir xil; yangilari alohida" — asosiy mijoz ustunligi yo'q,
  // TOP (pullik status) -> yangi (vacancy.forCandidate isNew) -> mos -> ko'p so'ralgan -> yangiroq
  out.sort((a, b) => (b.top - a.top) || (b.isNew - a.isNew) || (b.match - a.match) || (b.popular - a.popular) || (a.freshDays - b.freshDays));
  res.json(out);
}));

// ♡ Saqlash / olib tashlash (100 tagacha — eng eskisi tushadi)
router.post('/vacancies/:id/save', guard, asyncHandler(async (req, res) => {
  const c = req.cand, id = String(req.params.id).slice(0, 64), on = !!(req.body || {}).on;
  if (on && !(await Vacancy.exists({ agencyId: c.restaurantId, id }))) return res.status(404).json({ error: 'Vakansiya topilmadi' });
  const list = (c.savedVac || []).filter(x => x !== id);
  if (on) list.push(id);
  await Candidate.updateOne({ _id: c._id }, { $set: { savedVac: list.slice(-100) } });
  res.json({ ok: true, saved: on });
}));

router.post('/vacancies/:id/apply', guard, asyncHandler(async (req, res) => {
  const c = req.cand;
  const v = await Vacancy.findOne({
    agencyId: c.restaurantId, id: req.params.id, status: 'open', listed: { $ne: false },
    ...(c.isTest ? {} : { isTest: { $ne: true } })
  }).lean();
  // code — kabinet xatoni tushunarli qilib ko'rsatadi va kerakli joyga yo'naltiradi
  if (!v) return res.status(404).json({ error: 'Bu vakansiya yopilgan yoki o\'chirilgan', code: 'closed' });

  // Ism va telefonsiz ariza befoyda — HR kimga qo'ng'iroq qilishini bilmaydi.
  // Format ham tekshiriladi: arizadan mijoz kontaktni o'zi ochadi (kredit
  // bilan) — bitta harf yozilgan "telefon" uchun pul ketmasin (audit #20).
  if (!String(c.fullName || '').trim()) {
    return res.status(400).json({ error: 'Avval profilingizga ismingizni yozing', code: 'no_name' });
  }
  if (!c.phone) {
    return res.status(400).json({ error: 'Avval profilingizga telefon raqamini kiriting', code: 'no_phone' });
  }
  if (!applyReveal.validPhone(c.phone)) {
    return res.status(400).json({ error: 'Telefon raqamingizni to\'g\'ri kiriting: +998 90 123 45 67', code: 'bad_phone' });
  }

  try {
    // Ariza, holat va ikki xabar — yagona yo'l (anketa ham shundan o'tadi)
    const a = await applications.submit({ cand: c, vacancy: v,
      message: (req.body || {}).message, appBase: publicBase(req), via: 'kabinet' });
    res.json({ ok: true, id: a.id, stageLabel: I18N.t(req.lang, 'al.sent') });
  } catch (e) {
    // unique indeks: takroriy ariza
    if (e.code === 11000) return res.status(409).json({ error: 'Bu vakansiyaga allaqachon ariza bergansiz', code: 'duplicate' });
    throw e;
  }
}));

// ── Arizalarim ── (bosqichlar — services/appLife)
router.get('/applications', guard, asyncHandler(async (req, res) => {
  const c = req.cand;
  const rows = await Application.find({ agencyId: c.restaurantId, candidateId: c.id })
    .sort({ createdAt: -1 }).limit(50).lean();
  if (!rows.length) return res.json([]);

  const vids = rows.map(r => r.vacancyId);
  const vs = await Vacancy.find({ agencyId: c.restaurantId, id: { $in: vids } }).lean();
  const vById = Object.fromEntries(vs.map(v => [v.id, v]));

  const cids = [...new Set(vs.map(v => v.clientId))];
  const [clients, openSet] = await Promise.all([
    Client.find({ agencyId: c.restaurantId, id: { $in: cids } }, 'id name location status showName isTest').lean(),
    openClientIds(c)
  ]);
  const clById = Object.fromEntries(clients.map(x => [x.id, x]));
  // Tanlovga o'tganlarining bosqichi (suhbat, natija) — Shortlist elementidan
  const sls = await Shortlist.find({ agencyId: c.restaurantId, id: { $in: rows.map(r => r.shortlistId).filter(Boolean) } }, 'id items').lean();
  const slById = Object.fromEntries(sls.map(s => [s.id, s]));
  // Faol suhbat (services/interviews) — botdagi tugmalar ilovada ham: vaqt, manzil, "Boraman"
  const ivs = await Interview.find({ agencyId: c.restaurantId, candidateId: c.id, status: { $in: interviews.ACTIVE } })
    .sort({ createdAt: -1 }).lean();
  const ivBySl = {};
  for (const iv of ivs) if (!ivBySl[iv.shortlistId]) ivBySl[iv.shortlistId] = iv;
  const ivClients = await Client.find({ agencyId: c.restaurantId, id: { $in: [...new Set(ivs.map(i => i.clientId))] } }, 'id name').lean();
  const ivClName = Object.fromEntries(ivClients.map(x => [x.id, x.name]));
  const tez = await yol.replyDays(c.restaurantId, [...new Set(rows.map(r => r.clientId).filter(Boolean))]);
  const bir = await birinchiKun.forCandidate(c);                  // ishga olingan: birinchi kun va hafta

  res.json(rows.map(a => {
    const v = vById[a.vacancyId];
    const vv = v ? vacFor(v, clById[v.clientId], openSet, req.lang) : null;
    const sl = slById[a.shortlistId];
    const item = sl ? (sl.items || []).find(i => i.candidateId === c.id) : null;
    const life = appLife.stepsFor(a, item, req.lang);
    const contactOpen = !!(vv && vv.companyOpen && !life.final);
    const iv = a.shortlistId && ivBySl[a.shortlistId];
    return {
      id: a.id,
      state: a.state,
      // Kontakt ochilgan bo'lsa — aniq holat; aks holda bosqichlar yo'li
      stateLabel: contactOpen ? I18N.t(req.lang, 'al.contactOpen') : life.stageLabel,
      stage: contactOpen ? 'contactOpen' : life.stage,
      // Keyin nima bo'ladi — nomzod kutishni bilsin (2026-11-18, Anas: "Сообщим о следующем шаге" noaniq)
      next: I18N.t(req.lang, 'al.next.' + (contactOpen ? 'contactOpen' : life.stage)),
      tone: life.tone,
      steps: life.steps,
      final: life.final,
      // Qaror qilinmagan ariza — nomzod o'zi qaytarib oladi (tanlovga o'tgani — HR orqali)
      canWithdraw: !life.final && a.state !== 'shortlisted' && a.state !== 'rejected',
      // Botdagi tekshiruv savollari (services/prescreen) javob kutyaptimi
      screen: screenPending(a.screen),
      interview: iv ? {
        id: iv.id, status: iv.status, at: iv.at, confirmed: !!iv.confirmedAt, onWay: !!iv.onWayAt, arrived: iv.candSaid === 'went',
        slots: iv.status === 'offered' ? (iv.slots || []).map((d, i) => ({ i, at: d })).filter(s => new Date(s.at).getTime() > Date.now() + 30 * 6e4) : [],
        place: ivClName[iv.clientId] || '', address: iv.address || '',
        // Ish joyi alohida qatorda (services/workPlace) — botdagi matn bilan bir xil
        lines: iv.workKind ? require('../services/workPlace').lines(iv, req.lang, I18N.t, I18N.place) : [],
        map: iv.address ? interviews.mapUrl(iv.address) : '',
        placeName: iv.placeName || '', geo: iv.geo && iv.geo.lat != null ? { lat: iv.geo.lat, lng: iv.geo.lng } : null, ...yol.forCandidate(iv, c)
      } : null,
      birinchi: (life.stage === 'hired' && bir[a.shortlistId]) || null,
      reply: life.final ? 0 : tez[a.clientId] || 0, decided: a.state === 'shortlisted' || a.state === 'rejected',
      message: a.message,
      createdAt: a.createdAt,
      vacancy: vv
    };
  }));
}));

// Xaritadagi nuqta: uyiga eng yaqin ish joyi. Kontakti ochilmagan ish beruvchi — ~1 km aniqlikda (nomi yashirin, joyi ham aniq chiqmaydi)
function mapPoint(cand, v, cl, openSet) {
  const L = distance.pointsOf(v, cl); if (!L.length) return null;
  const uy = distance.has(cand.home) ? cand.home : null;
  const p = uy ? L.slice().sort((a, b) => distance.kmBetween(uy, a) - distance.kmBetween(uy, b))[0] : L[0];
  const k = (v.geo && v.geo.lat != null) || (cl && (cl.showName || openSet.has(cl.id))) ? 1e3 : 1e2, r = x => Math.round(x * k) / k;
  return { lat: r(p.lat), lng: r(p.lng), n: L.length };
}
// Suhbat joyida kim kutadi: shu filial rahbari (services/hrBranch), bo'lmasa — hech kim aytilmaydi
async function kimKutadi(cl, iv) {
  try { return ((await require('../services/hrBranch').askers(cl, iv))[0] || {}).nom || ''; } catch (e) { return ''; }
}
// Botdagi tekshiruv: nechta savol qolgan (ovozli tanishuv — ixtiyoriy, alohida)
function screenPending(scr) {
  const step = scr && scr.step;
  if (!step || ['done', 'stopped'].includes(step)) return null;
  if (step === 'voice') return { left: 0, voice: true };
  const L = require('../services/prescreen').stepsOf(scr);
  const i = L.indexOf(step === 'fitWhy' ? 'fit' : step);
  return { left: i < 0 ? 1 : L.length - i, voice: false };
}

// ── "Javob berish": botdagi joriy savol chatning eng pastiga qayta yuboriladi (services/prescreen.resend) ──
router.post('/applications/:id/screen', guard, asyncHandler(async (req, res) => {
  const c = req.cand;
  const a = await Application.findOne({ agencyId: c.restaurantId, candidateId: c.id, id: String(req.params.id) }).lean();
  if (!a) return res.status(404).json({ error: 'not found', code: 'notFound' });
  const sent = await require('../services/prescreen').resend({ app: a, cand: c });
  res.json({ ok: true, sent });
}));

// ── Arizani qaytarib olish ── (faqat qaror qilinmagan; tanlovga o'tgan bo'lsa — HR orqali)
router.post('/applications/:id/withdraw', guard, asyncHandler(async (req, res) => {
  const c = req.cand;
  const now = new Date();
  const a = await Application.findOneAndUpdate(
    { agencyId: c.restaurantId, candidateId: c.id, id: String(req.params.id), state: { $nin: ['shortlisted', 'rejected'] } },
    { $set: { state: 'rejected', reason: 'withdrawn', decidedAt: now } }, { new: true }).lean();
  if (!a) return res.status(409).json({ error: I18N.t(req.lang, 'cb.wdLate'), code: 'decided' });
  // Botdagi tekshiruv savollari to'xtaydi (eslatma ham ketmaydi — prescreen.tick ro'yxatida yo'q)
  await Application.updateOne({ _id: a._id, 'screen.step': { $in: ['fit', 'fitWhy', 'start', 'commute', 'voice'] } },
    { $set: { 'screen.step': 'stopped' } });
  // Agentlikka — HR bu odamga qo'ng'iroq qilib vaqt sarflamasin
  const [ag, v] = await Promise.all([
    Restaurant.findOne({ id: c.restaurantId }, 'telegram').lean(),
    Vacancy.findOne({ agencyId: c.restaurantId, id: a.vacancyId }, 'title').lean()
  ]);
  const adm = ag && ag.telegram && ag.telegram.adminChatId;
  if (adm && !c.isTest) {
    const tg = require('../services/telegram');
    tg.sendMessage(tg.platformToken(), adm, `↩️ ${c.fullName || 'Nomzod'} «${(v && v.title) || 'vakansiya'}» arizasini qaytarib oldi`).catch(() => {});
  }
  res.json({ ok: true });
}));

// ── To'liq taklif sahifasi (2026-12-22): bot qisqa xabar yuboradi, hammasi shu yerda tushuntiriladi (interviews.inviteView)
router.get('/interviews/:id', guard, asyncHandler(async (req, res) => {
  const c = req.cand;
  const iv = await Interview.findOne({ agencyId: c.restaurantId, candidateId: c.id, id: String(req.params.id) }).lean();
  if (!iv) return res.status(404).json({ error: I18N.t(req.lang, 'iv.gone'), code: 'gone' });
  const [v, cl] = await Promise.all([
    iv.vacancyId ? Vacancy.findOne({ agencyId: c.restaurantId, id: iv.vacancyId }).lean() : null,
    Client.findOne({ agencyId: c.restaurantId, id: iv.clientId }).lean()]);
  if (!iv.seenAt) await Interview.updateOne({ _id: iv._id, seenAt: null }, { $set: { seenAt: new Date() } });
  const live = interviews.ACTIVE.includes(iv.status) && !iv.candSaid && (!iv.at || new Date(iv.at).getTime() > Date.now() - 36e5);
  const near = v ? distance.nearest(c, distance.pointsOf(v, cl)) : null;
  // Ish joyi tanlangan bo'lsa km faqat O'SHA joydan (boshqa filialdan o'lchangan raqam chalg'itadi)
  const km = near && (!iv.workName || iv.workKind === 'area' || distance.samePlace(near.name, iv.workName)) ? near.km : null;
  res.json({
    id: iv.id, live, status: iv.status, at: iv.at, confirmed: !!iv.confirmedAt, onWay: !!iv.onWayAt, arrived: iv.candSaid === 'went',
    placeName: iv.placeName || '', waits: await kimKutadi(cl, iv), ...yol.forCandidate(iv, c), dur: interviews.prefsOf(cl).dur,
    slots: live && iv.status === 'offered' ? (iv.slots || []).map((d, i) => ({ i, at: d })).filter(s => new Date(s.at).getTime() > Date.now() + 30 * 6e4) : [],
    client: (cl && cl.name) || '', clientId: iv.clientId, phone: (cl && cl.ivPhone) || '',
    work: { kind: iv.workKind || '', name: I18N.place(iv.workName || '', req.lang) }, km,
    address: iv.address || '', geo: iv.geo && iv.geo.lat != null ? { lat: iv.geo.lat, lng: iv.geo.lng } : null,
    map: iv.address ? interviews.mapUrl(iv.address) : '',
    vacancy: v ? vac.forCandidate(v, cl, req.lang) : null
  });
}));

// ── Necha daqiqada yetadi (2026-12-25, services/yol) ── Telefon joylashuvi FAQAT nomzod tugmani bosganda keladi, nuqta
// yozilmaydi: shu zahoti daqiqaga aylanadi. "Yo'lga chiqdim" deganidan keyin va suhbat yaqinida ishlaydi
router.post('/interviews/:id/loc', guard, asyncHandler(async (req, res) => {
  const c = req.cand, now = new Date();
  const iv = await Interview.findOne({ agencyId: c.restaurantId, candidateId: c.id, id: String(req.params.id), status: { $in: ['scheduled', 'confirmed'] }, candSaid: '', onWayAt: { $ne: null } }).lean();
  if (!iv || !iv.at || Math.abs(new Date(iv.at) - now) > 6 * 36e5) return res.status(409).json({ error: I18N.t(req.lang, 'cb.ivStale'), code: 'stale' });
  const r = yol.etaFromPoint(iv, req.body, now);
  if (!r) return res.status(400).json({ error: I18N.t(req.lang, 'yl.noEta'), code: 'far' });
  await Interview.updateOne({ _id: iv._id, candSaid: '' }, { $set: { eta: r.eta, updatedAt: now } });
  res.json({ ok: true, near: r.near, eta: r.eta });
}));

// ── Suhbatga javob (botdagi tugmalar bilan BIR XIL yo'l — services/interviews) ──
//   y — boraman · r — boshqa vaqt · x — umuman bormayman · p — vaqt tanlash ({slot}) · w — yo'ldaman · ar — yetib keldim
router.post('/interviews/:id/:op', guard, asyncHandler(async (req, res) => {
  const op = String(req.params.op);
  if (!['y', 'r', 'x', 'p', 'w', 'ar'].includes(op)) return res.status(400).json({ error: 'bad op', code: 'bad' });
  const slot = parseInt((req.body || {}).slot, 10);
  if (op === 'p' && !(slot >= 0 && slot < 50)) return res.status(400).json({ error: 'bad slot', code: 'bad' });
  const r = await interviews.handleCallback({
    data: `iv:${op}:${String(req.params.id)}${op === 'p' ? ':' + slot : ''}`,
    chatId: req.cand.tgChatId, appBase: publicBase(req), fromApp: true
  });
  if (r.ok === false) return res.status(409).json({ error: r.text || I18N.t(req.lang, 'cb.ivStale'), code: 'stale' });
  res.json({ ok: true, text: r.text || '' });
}));

// ── O'z fotosi ──
router.get('/photo', asyncHandler(async (req, res) => {
  const uid = photoToken.verify(req.query.t);
  if (!uid) return res.status(401).end();

  const c = await Candidate.findOne({ tgChatId: uid }, 'restaurantId id').lean();
  const ph = c && require('../services/blobs').decodePhoto(await require('../services/blobs').photo(c.restaurantId, c.id));
  if (!ph) return res.status(404).end();
  res.set('Content-Type', ph.type);
  res.set('Cache-Control', 'private, max-age=3600');
  res.send(ph.buf);
}));

// ══ SUHBATLAR ═══════════════════════════════════════════════
// Tepada qadalgan "TalentHub ✓", ostida kontaktini ochgan mijozlar.
//
// Qadalgan suhbat ChatThread'da EMAS — u mavjud Telegram yozishmasi
// (BotMessage). Shuning uchun id'si maxsus: chat.AGENCY_THREAD.
// Unga yozilgan xabar botRelay orqali admin chatiga boradi, ya'ni siz
// uni Telegramda ko'rasiz — yangi inbox kuzatish shart emas.

router.get('/chats', guard, asyncHandler(async (req, res) => {
  const agencyId = req.cand.restaurantId;
  // "TalentHub" suhbatining o'qilganlik chegarasi — birinchi ko'rishda qo'yiladi
  let seenAt = req.cand.supportSeenAt;
  if (!seenAt) {
    seenAt = new Date();
    await Candidate.updateOne({ restaurantId: agencyId, id: req.cand.id }, { $set: { supportSeenAt: seenAt } });
  }
  const rows = await chat.inboxForCandidate(agencyId, req.cand.id, seenAt, req.lang);

  // Mijozni NOMI bilan ko'rsatamiz: kontakt ochilgan, ya'ni tanishish
  // allaqachon bo'lgan. Anonimlik faqat kontaktgacha amal qiladi.
  const ids = rows.filter(r => r.clientId).map(r => r.clientId);
  const cl = ids.length
    ? await Client.find({ agencyId, id: { $in: ids } }, 'id name location logoAt').lean()   // logoAt — bor/yo'q (rasmning o'zi emas)
    : [];
  const by = Object.fromEntries(cl.map(c => [c.id, c]));

  // Kompaniya kartasi faqat ochiq kontaktda (kredit qaytarilmagan)
  const pairs = ids.length
    ? await contactView.openPairs({ agencyId, candidateId: req.cand.id })
    : [];
  const open = new Set(pairs.map(p => p.clientId));
  // Suhbat tepasida: qachon va qayerda (yozishmani titkilamasin)
  const ivs = ids.length ? await Interview.find({ agencyId, candidateId: req.cand.id, clientId: { $in: ids }, status: { $in: interviews.ACTIVE }, at: { $gte: new Date(Date.now() - 4 * 36e5) } }, 'id clientId at status address placeName').sort({ at: 1 }).lean() : [];
  const bir = ids.length ? Object.values(await birinchiKun.forCandidate(req.cand)) : [];

  res.json(rows.map(r => {
    if (!r.clientId) return r;
    const c = by[r.clientId] || {};
    return Object.assign({}, r, {
      title: c.name || I18N.t(req.lang, 'cb.employer'),
      subtitle: r.lastMsgText || c.location || '',
      open: open.has(r.clientId),
      iv: (iv => iv ? { id: iv.id, at: iv.at, joy: iv.placeName || iv.address || '' } : null)(ivs.find(x => x.clientId === r.clientId && x.status !== 'offered')),
      ish: !!bir.find(x => x.clientId === r.clientId),
      // Logotip faqat ochiq kontaktda (endpoint ham shuni tekshiradi)
      hasLogo: open.has(r.clientId) && !!c.logoAt, logoAt: open.has(r.clientId) ? c.logoAt : null
    });
  }));
}));

// ── Kompaniya logotipi — faqat kontakt ochilgan bo'lsa (kartadagi qoida) ──
// <img> sarlavha yubora olmaydi — rasm tokeni (?t=, utils/photoToken).
router.get('/companies/:clientId/logo', asyncHandler(async (req, res) => {
  const uid = photoToken.verify(req.query.t);
  if (!uid) return res.status(401).end();
  const cand = await Candidate.findOne({ tgChatId: uid }, 'id restaurantId').lean();
  if (!cand) return res.status(403).end();
  if (!await contactView.isOpenPair({ agencyId: cand.restaurantId, clientId: req.params.clientId, candidateId: cand.id })) {
    return res.status(403).end();
  }
  const cl = await Client.findOne({ agencyId: cand.restaurantId, id: req.params.clientId }, 'logo').lean();
  const m = cl && /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(cl.logo || '');
  if (!m) return res.status(404).end();
  res.set('Content-Type', m[1]);
  res.set('Cache-Control', 'private, max-age=86400');
  res.send(Buffer.from(m[2], 'base64'));
}));

// ── Kompaniya kartasi va vakansiya — faqat kontakt ochilgan bo'lsa ──
// Vakansiya tanlovdan olinadi: qidiruvdan kelgan tanlovda u avtomatik
// yaratilgan (vacancyAuto), arizadan kelganda — nomzod ariza bergani.
// Kontakt ochilgan, shuning uchun vakansiya yopiq (listed:false)
// bo'lsa ham ko'rsatiladi: u aynan shu nomzod uchun.
router.get('/companies/:clientId', guard, asyncHandler(async (req, res) => {
  const agencyId = req.cand.restaurantId;
  const pairs = (await contactView.openPairs({ agencyId, candidateId: req.cand.id }))
    .filter(p => p.clientId === req.params.clientId);
  if (!pairs.length) return res.status(403).json({ error: 'Kontakt ochilmagan' });

  const cl = await Client.findOne({ agencyId, id: req.params.clientId }).lean();
  if (!cl) return res.status(404).json({ error: 'Kompaniya topilmadi' });

  const vids = [...new Set(pairs.map(p => p.vacancyId).filter(Boolean))];
  const vs = vids.length
    ? await Vacancy.find({ agencyId, id: { $in: vids } }).lean()
    : [];

  res.json({
    company: contactView.companyOf(cl),
    // forCandidate ishlatamiz, lekin "place" endi nom bilan: kontakt ochilgan
    vacancies: vs.map(v => Object.assign(vac.forCandidate(v, cl, req.lang), {
      place: [cl.name, v.location || cl.location].filter(Boolean).join(' · '),
      closed: v.status === 'closed'
    }))
  });
}));

// Birinchi kun qanday o'tdi: { ok: true|false } — botdagi savol bilan bitta qoida (placements.candSays)
router.post('/hires/:id', guard, asyncHandler(async (req, res) => {
  const p = await require('../models/Placement').findOne({ agencyId: req.cand.restaurantId, candidateId: req.cand.id, id: String(req.params.id), status: 'active' }).lean();
  if (!p || typeof (req.body || {}).ok !== 'boolean') return res.status(404).json({ error: 'Topilmadi' });
  if (birinchiKun.nechanchi(p.hiredAt) < 1) return res.status(409).json({ error: 'Ish kuni hali boshlanmagan' });
  await require('../services/placements').candSays(p, req.body.ok);
  res.json({ ok: true });
}));

// ── O'qilmaganlar soni — pastki paneldagi belgi uchun ──
// Mijoz suhbatlari (ChatThread) + qadalgan "TalentHub" (BotMessage, vaqt bo'yicha)
router.get('/unread', guard, asyncHandler(async (req, res) => {
  const [r, sup] = await Promise.all([
    ChatThread.aggregate([
      { $match: { agencyId: req.cand.restaurantId, candidateId: req.cand.id, kind: 'cc', unreadCandidate: { $gt: 0 } } },
      { $group: { _id: null, n: { $sum: '$unreadCandidate' } } }
    ]),
    chat.supportUnread(req.cand.restaurantId, req.cand.id, req.cand.supportSeenAt)
  ]);
  res.json({ chats: ((r[0] && r[0].n) || 0) + sup });
}));

router.get('/chats/:id/messages', guard, asyncHandler(async (req, res) => {
  const agencyId = req.cand.restaurantId;

  if (req.params.id === chat.AGENCY_THREAD) {
    const msgs = await chat.messages({ agencyId, threadId: chat.AGENCY_THREAD, candidateId: req.cand.id });
    // Ochdi — o'qildi
    await Candidate.updateOne({ restaurantId: agencyId, id: req.cand.id }, { $set: { supportSeenAt: new Date() } });
    return res.json({ id: chat.AGENCY_THREAD, kind: 'ca', state: 'open', messages: msgs });
  }

  // candidateId shart: boshqa nomzodning suhbatini ocholmasin
  const th = await ChatThread.findOne({ agencyId, id: req.params.id, candidateId: req.cand.id });
  if (!th) return res.status(404).json({ error: 'Suhbat topilmadi' });

  const msgs = await chat.messages({ agencyId, threadId: th.id, side: 'candidate', lang: req.lang });
  await chat.markRead({ agencyId, threadId: th.id, side: 'candidate' });
  res.json({ id: th.id, kind: th.kind, state: th.state, messages: msgs });
}));

router.post('/chats/:id/messages', guard, asyncHandler(async (req, res) => {
  const agencyId = req.cand.restaurantId;
  const text = String((req.body || {}).text || '').trim();
  if (!text) return res.status(400).json({ error: 'Xabar bo\'sh' });

  // Agentlikka — Telegram webhook bilan BIR XIL yo'l: BotMessage yoziladi
  // (nomzod o'z xabarini suhbatda ko'radi) va adminMsgId saqlanadi
  // (admin reply qilsa javob shu nomzodga qaytadi)
  if (req.params.id === chat.AGENCY_THREAD) {
    const rest = await Restaurant.findOne({ id: agencyId });
    if (!rest) return res.status(404).json({ error: 'Agentlik topilmadi' });
    const m = await botRelay.receiveFromCandidate(rest, req.cand, text.slice(0, 3800),
      { sentBy: 'miniapp' });
    return res.json({ ok: true, id: m.id, createdAt: m.createdAt });
  }

  const th = await ChatThread.findOne({ agencyId, id: req.params.id, candidateId: req.cand.id });
  if (!th) return res.status(404).json({ error: 'Suhbat topilmadi' });

  try {
    const m = await chat.post({ agencyId, threadId: th.id, from: 'candidate', text,
      appBase: publicBase(req) });
    res.json({ ok: true, id: m.id, createdAt: m.createdAt });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}));

module.exports = router;
