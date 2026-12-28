// ── ARIZADAN KEYIN BOTDA DASTLABKI TEKSHIRUV ─────────────────
// HR har arizachiga qo'ng'iroq qilib "shartlar mosmi, qachon chiqasiz,
// yo'l qancha" deb so'rardi — nomzod boshiga 5-10 daqiqa. Endi bot o'zi:
//   1/3 shartlar (joy, smena, maosh) mosmi?   ✅ / 💬 maosh / ❌ (nima?)
//   2/3 qachondan chiqa olasiz?
//   3/3 yo'l qancha vaqt oladi?
//   + ixtiyoriy ovozli javob: ishi haqida bitta aniq savol, 10-15 soniya (services/ovoz). Profilida ovozi bor odamdan so'ralmaydi
// Javoblar Application.screen'ga, moslik bali (services/matchScore) shundan.
// Faqat Telegramdagi nomzod (anketa/bot orqali kelgan). Ariza oqimi
// yagona — services/applications.submit shu yerni chaqiradi.

const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Vacancy = require('../models/Vacancy');
const tg = require('./telegram');
const vac = require('./vacancy');
const ovoz = require('./ovoz');
const I18N = require('../../public/js/th-i18n');

const H = 3600e3;
const T = (lang, k, v) => I18N.t(lang, k, v);
const langOf = c => I18N.resolve(c && c.lang, c && c.tgLang);
const reachable = c => !!(c && c.tgChatId && !['blocked', 'stopped'].includes(c.tgState));
const kb = rows => ({ reply_markup: { inline_keyboard: rows } });
const cb = (op, a, val) => `ps:${op}:${a.id}` + (val ? ':' + val : '');
const send = (chatId, text, opts) => tg.sendMessage(tg.platformToken(), chatId, text, opts || {})
  .catch(e => { console.error('[PS] xabar ketmadi:', e.message); return null; });

// Shartlar qatori: joy · smena · maosh (vakansiyada bori)
function termsOf(v, lang) {
  const shift = v.shift ? T(lang, 'shift.' + v.shift) : '';
  return [[v.location, vac.tx(v, 'landmark', lang)].filter(Boolean).join(', '), shift, vac.salaryText(v, lang)].filter(Boolean).join(' · ');
}

// Savollar ro'yxati: anketada "qachondan" javob berilgan bo'lsa (startPre) — so'ralmaydi
// Uyi va ish joyi xaritada bo'lsa (geoPre) — yo'l ham so'ralmaydi: masofa aniq ma'lum (services/distance)
const stepsOf = scr => ['fit', 'start', 'commute'].filter(s => !(s === 'start' && scr && scr.startPre) && !(s === 'commute' && scr && scr.geoPre));
const numOf = (step, scr) => { const L = stepsOf(scr); return { i: L.indexOf(step) + 1, n: L.length }; };

// Anketadagi "qachondan" (Candidate.availableFrom) -> now | week | later
function startFromDate(d, now = new Date()) {
  if (!d) return '';
  const days = (new Date(d).getTime() - now.getTime()) / 864e5;
  return days <= 2 ? 'now' : days <= 8 ? 'week' : 'later';
}

/** Savol xabari (step bo'yicha) */
function question(step, a, v, lang) {
  const num = numOf(step, a.screen);
  if (step === 'fit') {
    const terms = termsOf(v, lang);
    return [T(lang, 'ps.q1', Object.assign({ t: terms || T(lang, 'ps.termsNone') }, num)),
      kb([[{ text: T(lang, 'ps.fitOk'), callback_data: cb('f', a, 'ok') }],
          [{ text: T(lang, 'ps.fitSal'), callback_data: cb('f', a, 'sal') }],
          [{ text: T(lang, 'ps.fitNo'), callback_data: cb('f', a, 'no') }]])];
  }
  if (step === 'fitWhy') {
    return [T(lang, 'ps.qWhy'), kb([
      [{ text: T(lang, 'ps.whySal'), callback_data: cb('w', a, 'sal') }, { text: T(lang, 'ps.whyFar'), callback_data: cb('w', a, 'far') }],
      [{ text: T(lang, 'ps.whyShift'), callback_data: cb('w', a, 'shift') }, { text: T(lang, 'ps.whyOther'), callback_data: cb('w', a, 'other') }]])];
  }
  if (step === 'start') {
    return [T(lang, 'ps.q2', num), kb([
      [{ text: T(lang, 'ps.stNow'), callback_data: cb('s', a, 'now') }, { text: T(lang, 'ps.stWeek'), callback_data: cb('s', a, 'week') }],
      [{ text: T(lang, 'ps.stLater'), callback_data: cb('s', a, 'later') }],
      [{ text: T(lang, 'ps.stBusy'), callback_data: cb('s', a, 'busy') }]])];
  }
  if (step === 'commute') {
    return [T(lang, 'ps.q3', num), kb([
      [{ text: T(lang, 'ps.c30'), callback_data: cb('c', a, '30') }, { text: T(lang, 'ps.c60'), callback_data: cb('c', a, '60') }],
      [{ text: T(lang, 'ps.c90'), callback_data: cb('c', a, '90') }, { text: T(lang, 'ps.cNa'), callback_data: cb('c', a, 'na') }],
      // Ish joyi xaritada bor — taxmin o'rniga aniq masofa (saqlangach savol o'zi yopiladi: homeSaved)
      ...(a._map ? [[{ text: T(lang, 'ps.map'), web_app: { url: a._map } }]] : [])])];
  }
  if (step === 'voice') {
    return [T(lang, 'ps.qVoice', { q: ovoz.textOf((a.screen || {}).voiceQ || ovoz.keyFor(v), lang) }), kb([
      ...(a._old ? [[{ text: T(lang, 'ov.eski'), callback_data: cb('v', a, 'old') }]] : []),
      [{ text: T(lang, 'ps.skip'), callback_data: cb('v', a, 'skip') }]])];
  }
  return [T(lang, 'ps.done'), {}];
}

// Ish joyining nuqtasi bor bo'lsa — yo'l savoliga "Xaritada belgilash" tugmasi qo'shiladi
async function ask(step, a, v, lang) {
  const base = String(process.env.APP_URL || '').replace(/\/$/, '');
  if (step === 'commute' && base && (await pointsFor(v, a)).length) a = Object.assign({}, a, { _map: base + '/profil.html?home=1' });
  if (step === 'voice' && await ovoz.last({ restaurantId: a.agencyId, id: a.candidateId })) a = Object.assign({}, a, { _old: true });
  return question(step, a, v, lang);
}
async function pointsFor(v, a) {
  const client = await require('../models/Client').findOne({ agencyId: a.agencyId, id: a.clientId }, 'places').lean();
  return require('./distance').pointsOf(v, client);
}

// Masofa aniqmi: nomzod hududini belgilagan VA vakansiyaning (yoki filialning) nuqtasi bor
async function wayKnown(cand, vacancy, app) {
  const D = require('./distance');
  if (!D.has(cand && cand.home)) return false;
  return !!D.nearest(cand, await pointsFor(vacancy, app));
}

/** Nomzod hududini belgiladi: "yo'l qancha" savoli ochiq turgan bo'lsa — javob ma'lum, keyingi savol yuboriladi */
async function homeSaved(cand) {
  const rows = await Application.find({ agencyId: cand.restaurantId, candidateId: cand.id, 'screen.step': 'commute' }).limit(5).lean();
  let n = 0;
  for (const a of rows) {
    const v = await Vacancy.findOne({ agencyId: a.agencyId, id: a.vacancyId }).lean();
    if (!v || !await wayKnown(cand, v, a)) continue;
    const bor = ovoz.hasProfile(cand) || await aiIsh(a);        // profilida ovozi bor yoki AI rekruter yozishadi — so'ralmaydi
    const up = await Application.findOneAndUpdate({ _id: a._id, 'screen.step': 'commute' }, { $set: { 'screen.geoPre': true, ...(bor ? { 'screen.step': 'done', 'screen.doneAt': new Date() } : { 'screen.step': 'voice', 'screen.voiceQ': ovoz.keyFor(v) }) } }, { new: true }).lean();
    if (!up) continue;
    n++;
    if (up.screen.step === 'done') rekruter(up);
    if (reachable(cand)) { const lang = langOf(cand), [q, opts] = await ask(up.screen.step, up, v, lang); await send(cand.tgChatId, q, opts); }
  }
  return n;
}

/** Ariza berilgach — birinchi savol. Yiqilsa jim: ariza allaqachon tushgan. */
async function start({ app, cand, vacancy, now = new Date() }) {
  try {
    if (!reachable(cand)) return false;
    // Bir vaqtda bitta tekshiruv (2026-12-22): 5 ta ariza bergan odam 5 xil "savollarga javob bering" va 5 ta eslatma olardi.
    // Oldingisi javobsiz tursa — yangisi boshlanmaydi (ariza baribir tushgan, savollar bo'sh qoladi)
    if (await Application.exists({ agencyId: app.agencyId, candidateId: app.candidateId, _id: { $ne: app._id },
      'screen.step': { $in: ['fit', 'fitWhy', 'start', 'commute', 'voice'] }, 'screen.startedAt': { $gte: new Date(now.getTime() - 12 * H) } })) return false;
    const pre = startFromDate(cand.availableFrom, now);
    const set = { 'screen.step': 'fit', 'screen.startedAt': now };
    if (pre) Object.assign(set, { 'screen.start': pre, 'screen.startPre': true });
    if (await wayKnown(cand, vacancy, app)) set['screen.geoPre'] = true;
    const up = await Application.findOneAndUpdate({ _id: app._id, 'screen.step': { $in: ['', null] } },
      { $set: set }, { new: true }).lean();
    if (!up) return false;
    const lang = langOf(cand);
    const [q, opts] = question('fit', up, vacancy, lang);
    await send(cand.tgChatId, T(lang, 'ps.intro', { v: vac.titleFor(vacancy, lang), n: stepsOf(up.screen).length }) + '\n\n' + q, opts);
    return true;
  } catch (e) { console.error('[PS] boshlanmadi:', e.message); return false; }
}

// AI rekruter ishlaydigan vakansiya: ovoz so'ralmaydi, qolganini AI yozib so'raydi. Ilgari odam shu savolda to'xtasa, AI unga umuman yozmasdi
async function aiIsh(a) {
  const c = await require('../models/Client').findOne({ agencyId: a.agencyId, id: a.clientId }, 'hr').lean();
  return !require('./rekruter').yoq(c, a.vacancyId) && require('./ai').isConfigured('suhbat');
}

// Savollar tugadi — AI rekruter davom ettiradi (yoqilgan bo'lsa, services/rekruter). Shartlarga rozi bo'lmaganga yozilmaydi
function rekruter(a) {
  if (a.screen.fit === 'no') return;
  setTimeout(() => require('./rekruter').boshla(a.id).catch(e => console.error('[REK] boshlanmadi:', e.message)), 1500).unref();
}

// Keyingi savol (step -> step)
const NEXT = { fit: 'start', fitWhy: 'done', start: 'commute', commute: 'voice', voice: 'done' };
const OPS = {
  f: { step: 'fit', field: 'fit', vals: ['ok', 'sal', 'no'] },
  w: { step: 'fitWhy', field: 'fitWhy', vals: ['sal', 'far', 'shift', 'other'] },
  s: { step: 'start', field: 'start', vals: ['now', 'week', 'later', 'busy'] },
  c: { step: 'commute', field: 'commute', vals: ['30', '60', '90', 'na'] },
  v: { step: 'voice', field: null, vals: ['skip', 'old'] }
};
const CB_RE = /^ps:([a-z]):([0-9a-f-]{36}):([a-z0-9]{1,6})$/;

/**
 * Bot tugmasi. @returns {{ok, text, alert?, edit?, keyboard?}} — iv bilan bir xil shakl
 */
async function handleCallback({ data, chatId, appBase = '', now = new Date() }) {
  const m = CB_RE.exec(String(data || ''));
  if (!m) return { ok: false, text: '' };
  const [, op, id, val] = m;
  const spec = OPS[op];
  if (!spec || !spec.vals.includes(val)) return { ok: false, text: '' };
  const a = await Application.findOne({ id }).lean();
  if (!a) return { ok: false, text: 'Topilmadi / Не найдено', alert: true };
  const cand = await Candidate.findOne({ restaurantId: a.agencyId, id: a.candidateId }, 'id restaurantId tgChatId tgState lang tgLang voiceIntro').lean();
  const lang = langOf(cand);
  if (!cand || String(cand.tgChatId) !== String(chatId)) return { ok: false, text: T(lang, 'ivx.notYours'), alert: true };
  if ((a.screen || {}).step !== spec.step) return { ok: true, text: '✓' };          // allaqachon javob bergan

  // Oldingi ovozini yubordi: shu arizaga ham yoziladi, keyin roziligi so'raladi
  if (op === 'v' && val === 'old') {
    const o = await ovoz.last(cand), s = o && await saveVoice({ cand, voice: o, appId: a.id, now });
    if (!s) return { ok: true, text: '✓' };
    const t = ovoz.thanks({ cand, src: 'a', id: s.id, appBase });
    return { ok: true, text: '✓', edit: t.text, keyboard: t.keyboard.length ? t.keyboard : undefined };
  }
  // "Mos emas" — sababini so'raymiz, keyin tugaydi (qolgan savollar ortiqcha)
  let next = NEXT[spec.step];
  if (op === 'f' && val === 'no') next = 'fitWhy';
  else if (next === 'start' && a.screen.startPre) next = 'commute';
  if (next === 'commute' && a.screen.geoPre) next = 'voice';
  if (next === 'voice' && (ovoz.hasProfile(cand) || await aiIsh(a))) next = 'done';                     // ovozi profilida bor — qayta so'ralmaydi
  const v = await Vacancy.findOne({ agencyId: a.agencyId, id: a.vacancyId }).lean() || {};
  const set = { 'screen.step': next };
  if (next === 'voice') set['screen.voiceQ'] = ovoz.keyFor(v);
  if (spec.field) set['screen.' + spec.field] = val;
  if (next === 'done') set['screen.doneAt'] = now;
  const up = await Application.findOneAndUpdate({ _id: a._id, 'screen.step': spec.step }, { $set: set }, { new: true }).lean();
  if (!up) return { ok: true, text: '✓' };

  if (next === 'done') rekruter(up);
  const [q, opts] = await ask(next, up, v, lang);
  let edit = q, keyboard = opts.reply_markup ? opts.reply_markup.inline_keyboard : undefined;
  if (next === 'done') {
    edit = T(lang, up.screen.fit === 'no' ? 'ps.doneNo' : 'ps.done');
    keyboard = appBase ? [[{ text: T(lang, 'al.bApps'), web_app: { url: `${appBase}/profil.html#apps` } }]] : undefined;
  }
  return { ok: true, text: '✓', edit, keyboard };
}

/**
 * Nomzod ovozli xabar yubordi — oxirgi savol "ovozli tanishuv" bo'lgan
 * arizaga yoziladi (48 soat ichida). @returns ariza yoki null
 */
async function saveVoice({ cand, voice, appId = '', now = new Date() }) {
  if (!cand || !voice || !voice.file_id) return null;
  const up = await Application.findOneAndUpdate(
    { agencyId: cand.restaurantId, candidateId: cand.id, 'screen.step': 'voice', ...(appId ? { id: appId } : { 'screen.startedAt': { $gte: new Date(now.getTime() - 48 * H) } }) },
    { $set: { 'screen.step': 'done', 'screen.doneAt': now, 'screen.voiceFileId': voice.file_id,
      'screen.voiceDur': Math.min(600, Number(voice.duration) || 0), ...(voice.q != null ? { 'screen.voiceQ': voice.q } : {}) } },
    { new: true, sort: { 'screen.startedAt': -1 } }).lean();
  if (up) rekruter(up);
  return up || null;
}
const takeVoice = async x => !!await saveVoice(x);

/** Mijozga ovozni Telegram chatiga yuborish (Mini App'da OGG har doim o'ynamaydi). */
async function sendVoiceTo({ app, chatId, caption = '' }) {
  const fid = app && app.screen && app.screen.voiceFileId;
  if (!fid) throw new Error('Ovozli tanishuv yo\'q');
  return tg.sendVoice(tg.platformToken(), chatId, fid, caption ? { caption } : {});
}

/** Javob bermagan nomzodga bitta eslatma (3 soatdan keyin, kunduzi) */
async function tick(now = new Date()) {
  const h = (now.getUTCHours() + 5) % 24;
  if (h < 9 || h >= 21) return { reminded: 0 };
  const t = now.getTime();
  let reminded = 0;
  const rows = await Application.find({ 'screen.step': { $in: ['fit', 'fitWhy', 'start', 'commute', 'voice'] },
    'screen.remindedAt': null, 'screen.startedAt': { $lte: new Date(t - 3 * H), $gte: new Date(t - 48 * H) } }).limit(50).lean();
  for (const a of rows) {
    const up = await Application.findOneAndUpdate({ _id: a._id, 'screen.remindedAt': null }, { $set: { 'screen.remindedAt': now } }, { new: true }).lean();
    if (!up) continue;
    const cand = await Candidate.findOne({ restaurantId: a.agencyId, id: a.candidateId }, 'id tgChatId tgState lang tgLang').lean();
    if (!reachable(cand)) continue;
    const v = await Vacancy.findOne({ agencyId: a.agencyId, id: a.vacancyId }).lean() || {};
    const lang = langOf(cand);
    const [q, opts] = await ask(up.screen.step, up, v, lang);
    await send(cand.tgChatId, T(lang, 'ps.remind', { v: vac.titleFor(v, lang) }) + '\n\n' + q, opts);
    reminded++;
  }
  return { reminded };
}

/**
 * Kabinetdagi "Javob berish" (2026-11-28, nomzod: "bossam kirmayapti"): eski savol xabari chat
 * tarixida ko'milib qoladi, Mini App ichidan botning o'z chatiga havola esa ko'p qurilmada hech
 * narsa qilmaydi. Joriy savol chatning ENG PASTIGA qayta yuboriladi, kabinet yopiladi.
 * Eski xabar tugmalari ham ishlaydi (handleCallback step'ni tekshiradi). 20 soniyada bir marta.
 */
async function resend({ app, cand, now = new Date() }) {
  const ACTIVE = ['fit', 'fitWhy', 'start', 'commute', 'voice'];
  if (!app || !ACTIVE.includes((app.screen || {}).step) || !reachable(cand)) return false;
  const up = await Application.findOneAndUpdate(
    { _id: app._id, 'screen.step': { $in: ACTIVE },
      $or: [{ 'screen.resentAt': null }, { 'screen.resentAt': { $lte: new Date(now.getTime() - 20e3) } }] },
    { $set: { 'screen.resentAt': now } }, { new: true }).lean();
  if (!up) return true;                                   // hozirgina yuborilgan — chat ochilaveradi
  const v = await Vacancy.findOne({ agencyId: up.agencyId, id: up.vacancyId }).lean() || {};
  const lang = langOf(cand);
  const [q, opts] = await ask(up.screen.step, up, v, lang);
  return !!(await send(cand.tgChatId, T(lang, 'ps.again', { v: vac.titleFor(v, lang) }) + '\n\n' + q, opts));
}

/** Mini App / panel uchun qisqa ko'rinish */
function view(scr = {}) {
  if (!scr || !scr.step) return null;
  const done = scr.step === 'done';
  return { done, waiting: !done && !!scr.startedAt && Date.now() - new Date(scr.startedAt).getTime() < 48 * H, fit: scr.fit || '', fitWhy: scr.fitWhy || '', start: scr.start || '',
    commute: scr.commute || '', voice: !!scr.voiceFileId, voiceDur: scr.voiceDur || 0 };
}

module.exports = { stepsOf, homeSaved, start, handleCallback, takeVoice, saveVoice, sendVoiceTo, tick, resend, view, termsOf, startFromDate, CB_RE };
