// ── ANKETA (nomzod Mini App'i) ───────────────────────────────
// Nomzod hali bazada yo'q — shuning uchun candidate.js guard'i emas,
// faqat Telegram initData. To'ldirilish (SurveyResponse) shu Telegram
// foydalanuvchisiga tegishli bo'lishi shart: boshqa odam id bilan
// birovning anketasini ocholmasin.

const express = require('express');
const rateLimit = require('express-rate-limit');
const { asyncHandler } = require('../middleware/errorHandler');
const Survey = require('../models/Survey');
const SurveyResponse = require('../models/SurveyResponse');
const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const Restaurant = require('../models/Restaurant');
const initData = require('../services/tgInitData');
const tg = require('../services/telegram');
const vac = require('../services/vacancy');
const survey = require('../services/survey');
const { publicBase } = require('../utils/publicBase');
const I18N = require('../../public/js/th-i18n');

const ochiqIsh = require('../services/ochiqIsh');
const { track } = require('../services/track');
const tuzat = require('../services/tuzat');
const telefon = require('../services/telefon');
const photoToken = require('../utils/photoToken');
// Yuborilgan anketa yoki saqlangan tuzatish — endi yozilmaydi
const closed = r => r.status === 'done' || r.status === 'edited';
const router = express.Router();

router.use(rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  keyGenerator: initData.limitKey,        // odam bo'yicha, IP bo'yicha emas
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'net', code: 'net' }
}));

// Xatolar KOD bilan qaytadi — anketa o'z tilida ko'rsatadi (t('ank.err.<kod>'))
const fail = (res, status, code, extra) => res.status(status).json(Object.assign({ error: code, code }, extra));

const guard = asyncHandler(async (req, res, next) => {
  const v = initData.verify(req.get('X-Telegram-Init-Data') || '');
  if (!v.ok) return fail(res, 401, 'auth');
  let r = await SurveyResponse.findOne({ id: req.params.rid, tgUserId: String(v.user.id) });
  // Asosiysiga qo'shilgan takror yozuv (eski tugma) — asosiysi ochiladi
  if (r && r.status === 'merged' && r.mergedInto) {
    r = await SurveyResponse.findOne({ id: r.mergedInto, tgUserId: String(v.user.id) });
  }
  if (!r) return fail(res, 404, 'notFound');
  req.tgUser = v.user;
  req.resp = r;
  next();
});

async function contextOf(r) {
  const s = await Survey.findOne({ agencyId: r.agencyId, id: r.surveyId }).lean();
  const v = r.vacancyId ? await Vacancy.findOne({ agencyId: r.agencyId, id: r.vacancyId }).lean() : null;
  const presetRole = survey.presetRoleOf(r, s, v);
  return { s, v, presetRole };
}

// ── Anketa holati ──
router.get('/:rid', guard, asyncHandler(async (req, res) => {
  const r = req.resp;
  // ?g=1 — «Lavozimim ro'yxatda yo'q»: UMUMIY anketa. Oldin lavozim tanlagan bo'lsa
  // (yozuv lavozim anketasiga o'tgan), javobi hali yo'q yozuv umumiyga qaytadi
  if (req.query.g === '1' && !r.vacancyId && survey.isShell(r)) {
    const def = await survey.ensureDefault(r.agencyId);
    // Lavozim ro'yxatda yo'q — botda oldin tanlangan lavozim va ishlar ham bekor
    if (def && (r.surveyId !== def.id || r.role || (r.offerIds || []).length)) {
      Object.assign(r, { surveyId: def.id, role: '', offerIds: [], updatedAt: new Date() }); await r.save();
    }
  }
  const { s, v, presetRole } = await contextOf(r);
  if (!s) return fail(res, 404, 'notFound');
  // Nomzod yo'li: anketani ochdi (30 daqiqada bir marta — track.QUIET)
  const edit = r.status === 'edit';
  if (!closed(r) && !edit) track('open', { agencyId: r.agencyId, tgUserId: r.tgUserId, rid: r.id,
    channel: r.channel, name: req.tgUser && req.tgUser.first_name, isTest: r.isTest });
  const answers = Object.assign({}, r.answers || {});
  const ochiq = closed(r) || edit ? [] : await ochiqIsh.ochiq(r.agencyId, r.isTest);
  const qs = survey.withMeta(survey.visibleQuestions(s, presetRole));
  // Tuzatish: rasmi nomzodning o'zida, variantga tushmaydigan yozuvlar ko'rsatish uchun (services/tuzat)
  const lng = I18N.LANGS.includes(r.lang) ? r.lang : 'uz', cur = edit ? await tuzat.viewOf(r, qs, lng) : null;
  res.json({
    status: r.status,
    edit: cur && { now: cur.now, touched: r.touched, photoUrl: cur.hasPhoto && !r.photo ? `/api/cand/photo?t=${encodeURIComponent(photoToken.sign(r.tgUserId))}&v=${cur.photoAt}` : '' },
    // Kirish ekrani: hozir ochiq ishlar (haqiqiy son)
    ochiq: ochiqIsh.lavozimlar(ochiq),
    lang: r.lang || '',
    tgLang: I18N.fromTelegram(req.tgUser.language_code),
    answers,
    hasPhoto: !!r.photo || !!(cur && cur.hasPhoto),
    photoTried: !r.photo && !!r.photoTryAt,
    phone: r.phone || '',
    phoneVerified: !!r.phoneVerifiedAt,
    step: r.step,
    // Lavozim ma'lum bo'lsa — shartlar shu lavozim bo'yicha (savolning o'zi so'ralmaydi)
    presetRole,
    // bo'lim (sec) va ko'rsatish sharti (showIf) bilan — anketa.html shularni ko'rsatadi
    questions: qs,
    // Sarlavhada — nomzod qaysi ishga to'ldirayotganini ko'rsin (restoran nomisiz)
    vacancy: v ? {
      title: { uz: vac.titleFor(v, 'uz'), ru: vac.titleFor(v, 'ru') },
      salary: { uz: vac.salaryText(v, 'uz'), ru: vac.salaryText(v, 'ru') }
    } : null
  });
}));

// Kirish ekranida "Boshlash" bosildi — analitikada "ochdi, lekin boshlamadi" va "birinchi savolda
// to'xtadi" ajralsin (2026-11-27 tahlilida ikkalasi bitta "(boshlamagan)" edi). Faqat yozuv.
router.post('/:rid/begin', guard, asyncHandler(async (req, res) => {
  const r = req.resp;
  if (r.status === 'started') track('begin', { agencyId: r.agencyId, tgUserId: r.tgUserId, rid: r.id,
    channel: r.channel, name: req.tgUser && req.tgUser.first_name, isTest: r.isTest });
  res.json({ ok: true });
}));

router.post('/:rid/lang', guard, asyncHandler(async (req, res) => {
  const lang = String((req.body || {}).lang || '');
  if (!I18N.LANGS.includes(lang)) return fail(res, 400, 'option');
  req.resp.lang = lang;
  req.resp.updatedAt = new Date();
  await req.resp.save();
  res.json({ ok: true });
}));

// ── Bitta javob — har qadamda saqlanadi ──
// Ilova yopilib qolsa ham javoblar yo'qolmaydi, qaytib kelganda davom
// etadi; qaysi savolda to'xtagani (step) statistikaga kerak.
router.post('/:rid/answer', guard, asyncHandler(async (req, res) => {
  const r = req.resp;
  if (closed(r)) return fail(res, 409, 'already');
  const b = req.body || {};
  const { s, presetRole } = await contextOf(r);
  const q = survey.visibleQuestions(s, presetRole).find(x => x.id === b.q);
  if (!q) return fail(res, 400, 'option');

  // Telegram raqami tasdiqlangan, lekin ish beruvchi BOSHQA raqamga qo'ng'iroq qilsin (services/telefon).
  // O'sha raqamning o'zi yozilsa — Telegram raqami tanlangani
  if (q.type === 'contact' && r.phoneVerifiedAt && b.value) {
    let p; try { p = survey.checkAnswer(q, b.value); } catch (e) { return fail(res, 400, e.code || 'option'); }
    r.answers = Object.assign({}, r.answers || {}, { callPhone: telefon.same(p, r.phone) ? '' : p }); r.markModified('answers');
    if (r.status === 'edit') await tuzat.apply(r, q.id);
    r.step = q.id; r.updatedAt = new Date(); await r.save();
    return res.json({ ok: true });
  }
  // Telegram tasdiqlagan raqam bor — qo'lda kiritish shart emas
  if (q.type === 'contact' && r.phoneVerifiedAt && (b.value == null || b.value === '')) {
    r.step = q.id; r.updatedAt = new Date(); await r.save();
    return res.json({ ok: true });
  }

  // Rasm MAJBURIY (Anas, 2026-11-28): "Keyinroq qo'shaman" bekor — uni bosganlarning birortasi keyin
  // rasm qo'shmagan (5/54). Eski (keshdagi) sahifa 'later' yuborsa — rasm so'raladi
  if (q.type === 'photo' && b.value === 'later') return fail(res, 400, 'required', { q: q.id });

  let val;
  // Rezyumesida 3 tadan ko'p ish joyi bor odam tuzatsa — ular yo'qolmasin
  const was = (r.answers || {})[q.id];
  try { val = survey.checkAnswer(q, b.value, { maxJobs: r.status === 'edit' && Array.isArray(was) ? was.length : 0 }); }
  catch (e) { return fail(res, 400, e.code || 'option'); }

  if (q.type === 'photo') {
    r.photo = val || '';
    if (r.answers && r.answers.photoLater) { r.answers = Object.assign({}, r.answers, { photoLater: false }); r.markModified('answers'); }
  }
  else {
    r.answers = Object.assign({}, r.answers || {}, { [q.id]: val });
    r.markModified('answers');
  }
  // Tuzatish: o'zgargan javob darrov nomzodga yoziladi
  if (r.status === 'edit' && q.type !== 'consent' && (q.type === 'photo' || JSON.stringify(was) !== JSON.stringify(val))) await tuzat.apply(r, q.id);
  r.step = q.id;
  r.updatedAt = new Date();
  await r.save();
  res.json({ ok: true });
}));

// Shu paytgacha bergan javoblariga mos ochiq ishlar soni — anketadagi jonli karta
router.get('/:rid/mos', guard, asyncHandler(async (req, res) => {
  const r = req.resp, { s, presetRole } = await contextOf(r);
  if (!s) return fail(res, 404, 'notFound');
  const f = survey.toFields(r.answers || {}, s, presetRole);
  res.json({ n: f.role && f.role !== 'boshqa' ? ochiqIsh.mosSoni(await ochiqIsh.ochiq(r.agencyId, r.isTest), f) : 0 });
}));

// Nomzod galereya yoki tizim kamerasini ochyapti (ilova shu paytda yopilib qolishi mumkin — th-cam.js izohi).
// updateOne: bir vaqtda ketayotgan javob yozuvini ustidan yozmasin
router.post('/:rid/photo-try', guard, asyncHandler(async (req, res) => {
  const os = String((req.body || {}).os || '').toLowerCase();
  if (!closed(req.resp)) await SurveyResponse.updateOne({ _id: req.resp._id },
    { $set: { photoTryAt: new Date(), photoOs: /^[a-z_]{2,16}$/.test(os) ? os : '' } });
  res.json({ ok: true });
}));

// ── Yashaydigan hududi (xaritadagi doira, services/distance) — ixtiyoriy, "tuman" savolidan keyin ──
router.post('/:rid/home', guard, asyncHandler(async (req, res) => {
  const r = req.resp;
  if (closed(r)) return fail(res, 409, 'already');
  const home = require('../services/distance').cleanHome(req.body);
  // Tumanni almashtirib "Keyinroq" bosdi — eski nuqta boshqa tumanniki, qolmasin
  if (req.body && req.body.clear) { const a = Object.assign({}, r.answers || {}); delete a.home; r.answers = a; r.markModified('answers'); if (r.status === 'edit') await tuzat.apply(r, 'home'); await r.save(); return res.json({ ok: true }); }
  if (!home) return fail(res, 400, 'option');
  r.answers = Object.assign({}, r.answers || {}, { home });
  if (r.status === 'edit') await tuzat.apply(r, 'home');
  r.markModified('answers'); r.updatedAt = new Date();
  await r.save();
  res.json({ ok: true });
}));

// ── Yuborish ──
router.post('/:rid/submit', guard, asyncHandler(async (req, res) => {
  const r = req.resp;
  if (closed(r)) return fail(res, 409, 'already');

  // Ish beruvchi akkaunti nomzod bo'la olmaydi (bot /start bilan bir xil qoida)
  if (await Client.exists({ ...Client.chatQ(r.tgUserId) })) return fail(res, 403, 'isClient');

  // Yuborilgan anketani tuzatish: o'sha nomzod yangilanadi, ariza ham, rahmat xabari ham yo'q
  if (r.status === 'edit') {
    try { return res.json({ ok: true, edited: true, keys: await tuzat.finish(r) }); }
    catch (e) { if (e.already) return fail(res, 409, 'already'); throw e; }
  }

  const { s, presetRole } = await contextOf(r);
  const a = r.answers || {};
  // Faqat ko'rsatilgan savollar majburiy ("Tajribam yo'q" — oxirgi ish so'ralmaydi,
  // oshpazga xostess savoli chiqmaydi) — anketa.html bilan bir qoida
  for (const q of survey.shownQuestions(survey.visibleQuestions(s, presetRole), a, presetRole)) {
    if (!q.required) continue;
    const ok = q.type === 'contact' ? (r.phoneVerifiedAt || a.phone)
             : q.type === 'consent' ? a.consent === true
             : q.type === 'photo' ? !!r.photo
             : a[q.id] != null && a[q.id] !== '';
    if (!ok) return fail(res, 400, 'required', { q: q.id });
  }

  const appBase = publicBase(req);
  // Til tanlanmagan bo'lsa (eski havola, til ekrani o'tkazib yuborilgan) — rahmat qaysi tilda
  // yozilsa, nomzod ham shu tilda saqlanadi: aks holda rahmat ruscha, bot savollari o'zbekcha chiqardi
  if (!I18N.LANGS.includes(r.lang)) { r.lang = I18N.fromTelegram(req.tgUser.language_code); await r.save(); }
  let out;
  try { out = await survey.finalize(r, { appBase }); }
  catch (e) { if (e.already) return fail(res, 409, 'already'); throw e; }
  const lang = I18N.LANGS.includes(r.lang) ? r.lang : I18N.fromTelegram(req.tgUser.language_code);
  // Ovozli rezyumedan kelgan (yetishmaganini Mini App'da to'ldirdi — anketa.html?fill=1):
  // ovoz yozuvi, tavsif va "ovozni afzal ko'radi" ham yoziladi (bot yo'li bilan bir xil)
  const voice = r.mode === 'voice';
  if (voice) await require('../services/voiceIntake').applyVoice(r, out);
  // Rahmat (tugmali), agentlikka xabar, ochiq ishlar soni — ovozli anketa bilan bitta joy
  const { jobs, matches, next } = await require('../services/anketaDone').afterFinalize(r, out,
    { appBase, lang, via: voice ? 'voice' : undefined });

  res.json({ ok: true, created: out.created, applied: out.applied,
    vacancyTitle: out.vacancy ? vac.titleFor(out.vacancy, lang)
      : (out.appliedTo || []).length === 1 ? vac.titleFor(out.appliedTo[0], lang) : '',
    appliedN: out.vacancy ? (out.applied ? 1 : 0) : (out.appliedTo || []).length,
    jobs, matches, next });
}));

// ── Ish joyi nomi takliflari (tajriba qadami) ──
// Manba: shu agentlik nomzodlari yozgan joylar (kamida 2 marta — tasodifiy/xato yozuv chiqmaydi) va mijozlar nomi.
// "Ресторан", "Компания" kabi umumiy so'zlar va nom ichidagi muddat ("1 yil") tashlanadi. Agentlik bo'yicha 1 soat keshlanadi.
const PLACE_GENERIC = new Set(['restoran', 'restaran', 'restaranda', 'restoranda', 'kafe', 'kafeda', 'cafe', 'ресторан', 'кафе', 'компания', 'kompaniya',
  'firma', 'magazin', 'магазин', 'do\'kon', 'dokon', 'sex', 'sexda', 'ofis', 'office', 'milliy taomlar', 'milliy taom', 'fast food', 'fastfood', 'oshxona', 'yo\'q', 'yoq', 'нет']);
const placeKey = s => String(s || '').toLowerCase().replace(/[ʻʼ‘’`'"«»]/g, '').replace(/\s+/g, ' ').trim();
const placeClean = s => String(s || '').replace(/\s*\d+([.,]\d+)?\s*(yil|yildan|oy|oydan|год|года|лет|мес\.?|месяц\w*)\b.*$/i, '')
  .replace(/\s(ishlaganman|ishladim|работал\w*)\b.*$/i, '').replace(/[\s,.;:-]+$/, '').trim();
const PLACES = new Map();   // agencyId -> { at, list: [{ name, key, n }] }
async function placeList(agencyId) {
  const c = PLACES.get(agencyId);
  if (c && Date.now() - c.at < 36e5) return c.list;
  const Candidate = require('../models/Candidate');
  const [rows, clients] = await Promise.all([
    Candidate.aggregate([{ $match: { restaurantId: agencyId, 'workHistory.0': { $exists: true } } }, { $unwind: '$workHistory' },
      { $group: { _id: '$workHistory.company', n: { $sum: 1 } } }]),
    Client.find({ agencyId, isTest: { $ne: true } }, 'name').lean()
  ]);
  const by = new Map();
  const add = (raw, n, force) => {
    const name = placeClean(raw); const key = placeKey(name);
    if (key.length < 3 || key.length > 40 || PLACE_GENERIC.has(key) || /^\d+$/.test(key)) return;
    const cur = by.get(key) || { name, key, n: 0, force: false };
    cur.n += n; cur.force = cur.force || force; by.set(key, cur);
  };
  rows.forEach(r => add(r._id, r.n, false));
  clients.forEach(k => add(k.name, 1, true));
  const list = [...by.values()].filter(x => x.force || x.n >= 2).sort((a, b) => b.n - a.n);
  PLACES.set(agencyId, { at: Date.now(), list });
  return list;
}
router.get('/:rid/places', guard, asyncHandler(async (req, res) => {
  const q = placeKey(req.query.q).slice(0, 40);
  if (q.length < 2) return res.json({ items: [] });
  const list = await placeList(req.resp.agencyId);
  const items = list.filter(x => x.key.startsWith(q) || x.key.split(' ').some(w => w.startsWith(q))).slice(0, 6).map(x => x.name);
  res.json({ items });
}));

module.exports = router;
module.exports._placeClean = placeClean;   // test uchun
