// ── YUBORILGAN ANKETANI TUZATISH (2026-12-28, Anas: "telefoni, tajribasi xato ketib qolsa — qayta to'ldirsin") ──
// Nomzodning HOZIRGI ma'lumoti bilan to'ldirilgan anketa ochiladi (anketa.html — savollar va tekshiruv o'sha-o'sha).
// Qoidalar:
//   1) faqat O'ZGARTIRILGAN javob yoziladi — tegilmagan maydon hech qachon ustidan yozilmaydi
//   1a) har javob DARROV nomzodga yoziladi: ilovani "Tayyor"ni bosmay yopib qo'ysa ham tuzatgani yo'qolmaydi
//   2) o'sha nomzodning o'zi yangilanadi: yangi nomzod, yangi ariza, "yangi anketa" xabari yo'q; berilgan arizalari turaveradi
//   3) statistika va "anketangiz chala" eslatmasiga kirmaydi (SurveyResponse.status: edit -> edited)

const { v4: uuidv4 } = require('uuid');
const SurveyResponse = require('../models/SurveyResponse');
const Survey = require('../models/Survey');
const Candidate = require('../models/Candidate');
const Restaurant = require('../models/Restaurant');
const telefon = require('./telefon');
const survey = require('./survey');
const { isValidRole } = require('../data/roles');
const I18N = require('../../public/js/th-i18n');

const QUIET_MS = 10 * 60e3;             // "Tayyor"ni bosmay chiqib ketgan — shuncha jim tursa tugagan deb olinadi
const dayOf = d => new Date(new Date(d).getTime() + 5 * 3600e3).toISOString().slice(0, 10);      // Toshkent kuni

/** Nomzoddagi ma'lumot -> anketa javoblari. now — variantga tushmaydigan yozuv (rezyumedan kelgan), faqat ko'rsatish uchun */
function answersOf(c, qs, last = {}, lang = 'uz') {
  const a = {}, now = {};
  const by = Object.fromEntries(qs.map(q => [q.id, q]));
  const keyOf = (id, text) => { const o = text && by[id] && (by[id].options || []).find(x => x.uz === text); return o ? o.key : ''; };
  const put = (id, v, text) => { if (!by[id]) return; if (v) a[id] = v; else if (text) now[id] = String(text); };

  put('role', isValidRole(c.role) || c.role === 'boshqa' ? c.role : '', c.desiredPosition);
  if (c.role === 'boshqa' && c.desiredPosition) now.role = c.desiredPosition;
  const jobs = survey.workRows(c);
  if (by.lastJob) { if (c.workNone) a.lastJob = 'none'; else if (jobs.length) a.lastJob = jobs; else if (c.experienceYears) now.lastJob = I18N.moText(c.experienceYears * 12, lang); }
  put('fullName', c.fullName);
  put('birthDate', c.birthDate ? dayOf(c.birthDate) : '', c.age ? I18N.t(lang, 'cb.ageVal', { n: c.age }) : '');
  put('gender', c.gender);
  put('location', keyOf('location', String(c.location || '').replace(/^Toshkent, /, '')), c.location);
  put('salary', keyOf('salary', c.salaryExpectation), c.salaryExpectation);
  put('startWhen', survey.START_DAYS[c.startWhen] != null ? c.startWhen : '');
  put('sanitary', c.sanitaryBook);
  put('shift', keyOf('shift', '') || (by.shift && (by.shift.options || []).some(o => o.key === c.shift) ? c.shift : ''));
  if (by.study) {
    const o = (by.study.options || []).find(x => (x.key === 'no' ? 'O\'qimaydi' : 'O\'qiydi (' + x.uz.replace(/^Ha, /, '') + ')') === c.education);
    put('study', o && o.key, /^O.q/.test(c.education || '') ? c.education : '');
  }
  // Til darajasi nomzodda saqlanmaydi (faqat "biladi") — oxirgi anketadagi javob shunga zid bo'lmasa, o'sha
  for (const [id, name] of [['russian', 'Rus'], ['english', 'Ingliz']]) {
    const knows = (c.languages || []).some(l => String(l).startsWith(name)), old = last[id];
    if (old && knows === ['fluent', 'medium'].includes(old)) put(id, old); else if (knows) put(id, '', I18N.t(lang, 'tz.knows'));
  }
  // Maydoni yo'q savollar (lavozimga xos va konstruktordan qo'shilgan) — oxirgi anketadagi javob
  for (const q of qs) if (!survey.CATALOG[q.id] && last[q.id] != null && last[q.id] !== '') a[q.id] = last[q.id];
  if (c.home && c.home.lat) a.home = { lat: c.home.lat, lng: c.home.lng };
  a.consent = true;
  return { a, now };
}

const lastOf = c => SurveyResponse.findOne({ agencyId: c.restaurantId, candidateId: c.id, status: 'done' }, 'answers').sort({ completedAt: -1 }).lean();

/** Tuzatish anketasini ochadi: bitta nomzodga bitta yozuv */
async function open(c, { lang = '' } = {}) {
  const s = await survey.ensureDefault(c.restaurantId);
  let r = await SurveyResponse.findOne({ agencyId: c.restaurantId, tgUserId: c.tgChatId, candidateId: c.id, status: { $in: ['edit', 'edited'] } }).sort({ updatedAt: -1 });
  if (r && r.status === 'edit' && r.touched.length) await finish(r).catch(e => { if (!e.already) throw e; });    // oldingisi yakunlanmay qolgan
  if (!r) r = new SurveyResponse({ id: uuidv4(), agencyId: c.restaurantId, surveyId: s.id, tgUserId: c.tgChatId, chatId: c.tgChatId, candidateId: c.id });
  const last = await lastOf(c);
  const { a } = answersOf(c, survey.visibleQuestions(s, ''), (last && last.answers) || {});
  telefon.keepTg(c);
  if (c.tgPhoneAt && c.tgPhone) { if (telefon.other(c)) a.callPhone = c.phone; } else if (c.phone) a.phone = c.phone;
  Object.assign(r, { surveyId: s.id, status: 'edit', touched: [], answers: a, photo: '', step: '', was: { phone: c.phone || '', exp: c.experienceSummary || '' }, lang: lang || c.lang || r.lang, isTest: !!c.isTest,
    phone: c.tgPhone || '', phoneVerifiedAt: c.tgPhoneAt || null, startedAt: new Date(), updatedAt: new Date(), completedAt: null });
  r.markModified('answers'); r.markModified('was');
  await r.save();
  return r;
}

/** Ro'yxatda ko'rsatish uchun: variantga tushmaydigan hozirgi yozuvlar va rasmi */
async function viewOf(r, qs, lang) {
  const c = await Candidate.findOne({ restaurantId: r.agencyId, id: r.candidateId }).lean();
  if (!c) return { now: {}, hasPhoto: false, photoAt: 0 };
  return { now: answersOf(c, qs, {}, lang).now, hasPhoto: !!c.hasPhoto, photoAt: c.photoAt ? +new Date(c.photoAt) : 0 };
}

// Savol -> nomzod maydonlari (survey.toFields natijasidan)
const FIELDS = {
  role: ['role', 'desiredPosition'], fullName: ['fullName'], birthDate: ['birthDate', 'age'], gender: ['gender'], location: ['location'],
  salary: ['salaryExpectation'], startWhen: ['startWhen', 'availableFrom'], sanitary: ['sanitaryBook'], shift: ['shift'], study: ['education', 'shift']
};
const LANG_OF = { russian: 'Rus', english: 'Ingliz' };

/** O'zgargan BITTA javobni nomzodga yozadi (r.answers yangilangan, hali saqlanmagan bo'lishi mumkin) */
async function apply(r, k) {
  const s = await Survey.findOne({ agencyId: r.agencyId, id: r.surveyId }).lean();
  const c = await Candidate.findOne({ restaurantId: r.agencyId, id: r.candidateId, tgChatId: r.tgUserId });
  if (!s || !c) throw Object.assign(new Error('Nomzod topilmadi'), { status: 404 });
  const a = r.answers || {}, qs = survey.visibleQuestions(s, ''), f = survey.toFields(a, s, '');

  if (k === 'home') c.home = require('./distance').cleanHome(a.home) || { lat: null, lng: null, at: null };
  else if (k === 'phone') {
    if (r.phoneVerifiedAt) telefon.shared(c, r.phone, r.phoneVerifiedAt, !a.callPhone);
    telefon.own(c, r.phoneVerifiedAt ? a.callPhone : a.phone);
  } else if (k === 'photo') { c.photo = r.photo; c.hasPhoto = true; c.photoAt = new Date(); r.photo = ''; }
  else if (k === 'lastJob') Object.assign(c, survey.workSet(c, a.lastJob));
  else if (LANG_OF[k]) {
    const rest = (c.languages || []).filter(l => !String(l).startsWith(LANG_OF[k]));
    c.languages = ['fluent', 'medium'].includes(a[k]) ? rest.concat(LANG_OF[k]) : rest;
  } else for (const x of FIELDS[k] || []) if (f[x] !== undefined) c[x] = f[x];

  // Qidiruv matni va maydoni yo'q savollar: faqat shu savolning qatori almashadi (rezyume matni saqlanadi)
  const q = qs.find(x => x.id === k), t = q && q.text.uz;
  if (t) {
    const line = String(f.rawText || '').split('\n').find(l => l.startsWith(t + ': '));
    const raw = String(c.rawText || '').split('\n').filter(Boolean), i = raw.findIndex(l => l.startsWith(t + ': '));
    if (line) { if (i >= 0) raw[i] = line; else raw.push(line); c.rawText = raw.join('\n'); }
    const x = !survey.CATALOG[k] && (f.extraAnswers || []).find(e => e.q === t);
    if (x) c.extraAnswers = (c.extraAnswers || []).filter(e => e.q !== t).concat(x);
  }
  c.updatedAt = new Date();
  await c.save();
  if (!r.touched.includes(k)) r.touched.push(k);
}

/** Tuzatish tugadi: nima o'zgargani nomzodga yozib qo'yiladi (HR ko'radi) va agentlikka BITTA xabar. @returns {string[]} */
async function finish(r) {
  const x = await SurveyResponse.findOneAndUpdate({ _id: r._id, status: 'edit' }, { $set: { status: 'edited', completedAt: new Date(), updatedAt: new Date() } }, { new: true });
  if (!x) throw Object.assign(new Error('already'), { status: 409, already: true });
  const keys = [...x.touched];
  if (!keys.length) return keys;
  const c = await Candidate.findOneAndUpdate({ restaurantId: x.agencyId, id: x.candidateId },
    { $push: { anketaEdits: { $each: [{ at: new Date(), keys }], $slice: -10 } } }, { new: true });
  if (c) await tell(x, c, keys, x.was || {}).catch(e => console.error('[TUZAT] agentlik xabari:', e.message));
  return keys;
}

/** Taymer: "Tayyor"ni bosmay yopib ketganlar (services/reminders bilan birga) */
async function tick(now = Date.now()) {
  const rows = await SurveyResponse.find({ status: 'edit', 'touched.0': { $exists: true }, updatedAt: { $lt: new Date(now - QUIET_MS) } }).limit(50);
  for (const r of rows) await finish(r).catch(e => { if (!e.already) console.error('[TUZAT]', e.message); });
  return rows.length;
}

/** Tuzatilgan maydonlar nomi: "telefon, ish tajribasi" */
const names = (keys, lang = 'uz') => [...new Set(keys.filter(k => k !== 'home' || !keys.includes('location')).map(k => I18N.t(lang, 'tz.k.' + (I18N.D.uz['tz.k.' + k] ? k : 'extra'))))];

// Agentlikka bitta xabar: nima tuzatilgani, telefon bo'lsa — eskisi va yangisi
async function tell(r, c, keys, was) {
  if (r.isTest) return;
  const ag = await Restaurant.findOne({ id: r.agencyId }, 'telegram').lean(), chat = ag && ag.telegram && ag.telegram.adminChatId;
  if (!chat) return;
  const tg = require('./telegram');
  const x = [`✏️ ${c.fullName || 'Nomzod'} anketasini tuzatdi: ${names(keys).join(', ')}`];
  if (keys.includes('phone') && !telefon.same(was.phone, c.phone)) x.push(`Telefon: ${was.phone || 'yo\'q edi'} → ${c.phone}`);
  if (keys.includes('lastJob') && was.exp !== c.experienceSummary) x.push(`Tajriba: ${was.exp || 'yo\'q edi'} → ${c.experienceSummary}`);
  await tg.sendMessage(tg.platformToken(), chat, x.join('\n'));
}

module.exports = { open, apply, finish, tick, viewOf, answersOf, names };
