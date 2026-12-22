// ── "HALI ISH QIDIRYAPSIZMI?" — NOMZOD BAZASI TIRIK BO'LSIN ────
// Reja: avval nomzod bazasini yig'ish, keyin restoranlar bilan ishlash. Lekin ko'k
// yoqa nomzodi 1–2 haftada ish topadi: bir oy oldingi baza restoranga "o'lik"
// kontakt bo'lib ketadi (mijoz pul to'lab, "allaqachon ishlayapman" eshitadi).
// Botdagi 'cp'/'cn' tugmalari (routes/telegram) va jobStatus (mijoz qidiruvi
// 'not_looking' ni chiqarmaydi, applyReveal tasdiq sanasini hisobga oladi) bor edi —
// faqat savolni hech kim yubormasdi. Endi:
//   • Telegramga ulangan, sinov emas, ishga olinmagan/rad etilmagan, suhbat/sinovda emas;
//   • oxirgi tasdig'i (jobStatusAt, bo'lmasa ro'yxatdan o'tgan sana) 14 kundan eski;
//   • oxirgi 14 kunda ariza bermagan (ariza — o'zi faollik) va so'ralmagan;
//   • faqat kunduzi 10:00–20:00 (Toshkent), bir tick'da 20 ta — bot limitiga tegmaydi.
// lookAskedAt atomik qo'yiladi (ikki instansiya bir odamga ikki marta yozmaydi).
// Javob bermagan nomzod — o'zgarishsiz (14 kundan keyin yana so'raladi).

const Candidate = require('../models/Candidate');
const Application = require('../models/Application');
const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');
const { nameWord } = require('./outreach');

const DAY = 864e5;
const ASK_AFTER_D = 14;
const MAX_PER_TICK = 20;

const askHours = now => { const h = (now.getUTCHours() + 5) % 24; return h >= 10 && h < 20; };

/** Kimga so'rov kerak — yubormasdan */
async function due(now = new Date(), limit = MAX_PER_TICK) {
  const cut = new Date(now.getTime() - ASK_AFTER_D * DAY);
  const rows = await Candidate.find({
    tgState: 'linked', tgChatId: { $nin: ['', null] }, isTest: { $ne: true },
    // Suhbat / sinov bosqichidagidan "hali ish qidiryapsizmi?" deb so'ralmaydi — jarayon bizda
    jobStatus: { $ne: 'not_looking' }, status: { $nin: ['hired', 'rejected', 'interview', 'interview2', 'trial'] },
    createdAt: { $lte: cut },
    $and: [
      { $or: [{ jobStatusAt: null }, { jobStatusAt: { $lte: cut } }] },
      { $or: [{ lookAskedAt: null }, { lookAskedAt: { $lte: cut } }] }
    ]
  }, 'id restaurantId tgChatId fullName lang tgLang jobStatusAt').sort({ jobStatusAt: 1, createdAt: 1 }).limit(limit * 3).lean();
  if (!rows.length) return [];
  const recent = new Set(await Application.distinct('candidateId',
    { candidateId: { $in: rows.map(c => c.id) }, createdAt: { $gt: cut } }));
  return rows.filter(c => !recent.has(c.id)).slice(0, limit);
}

function messageFor(c) {
  const lang = I18N.resolve(c.lang, c.tgLang);
  const nm = nameWord(c.fullName);
  let text = I18N.t(lang, 'lk.ask', { name: nm ? nm + ', ' : '' });
  if (!nm) text = text.replace(/^(👋 )(\p{Ll})/u, (m, a, b) => a + b.toUpperCase());
  return { lang, text, markup: { inline_keyboard: [[
    { text: I18N.t(lang, 'lk.yes'), callback_data: 'cp' },
    { text: I18N.t(lang, 'lk.no'), callback_data: 'cn' }
  ]] } };
}

/** Taymer (server.js, har 2 daqiqa). @returns {{ sent:number }} */
async function tick(now = new Date(), { send } = {}) {
  const out = { sent: 0 };
  if (!askHours(now)) return out;
  const cut = new Date(now.getTime() - ASK_AFTER_D * DAY);
  const doSend = send || ((chat, text, opts) => tg.sendMessage(tg.platformToken(), chat, text, opts));
  for (const c of await due(now)) {
    const own = await Candidate.findOneAndUpdate(
      { _id: c._id, $or: [{ lookAskedAt: null }, { lookAskedAt: { $lte: cut } }] },
      { $set: { lookAskedAt: now } });
    if (!own) continue;
    const m = messageFor(c);
    try { await doSend(c.tgChatId, m.text, { reply_markup: m.markup }); out.sent++; }
    // 403 — telegram servisi nomzodni 'blocked' qiladi; qolganida jim (14 kundan keyin yana)
    catch (e) { console.error('[LOOK] xabar ketmadi:', e.message); }
  }
  return out;
}

// ── JAVOBSIZ ARIZA: "sizni unutmadik" (2026-12-22) ──
// Jonli o'lchov: 678 kutayotgan odamdan 566 tasi 7 kundan beri hech narsa eshitmagan, botga yozilgan 51 xabarning ko'pi "arizam nima
// bo'ldi?". Matnda "odatda bir necha kun ichida javob" va'da qilingan. 5 kundan oshsa — bitta halol xabar: qaysi arizalar hali
// ko'rib chiqilmoqda va "Hali ish qidiryapsizmi?" [Ha] [Yo'q — arizalari yopiladi]. 14 kunda bir martadan ko'p emas.
// Ko'p odamga ketadi — Restaurant.waitNotice yoqilgandagina (Anas qarori), kuniga ko'pi bilan WAIT_DAY kishi.
const WAIT_AFTER_D = 5, WAIT_DAY = 150;

async function dueWaiting(agencyId, now = new Date(), limit = MAX_PER_TICK) {
  const Vacancy = require('../models/Vacancy');
  const open = await Vacancy.distinct('id', { agencyId, status: { $in: ['open', 'paused'] } });
  const old = await Application.aggregate([
    { $match: { agencyId, isTest: { $ne: true }, state: { $in: ['new', 'seen'] }, vacancyId: { $in: open } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$candidateId', first: { $min: '$createdAt' }, vacs: { $push: '$vacancyId' } } },
    { $match: { first: { $lte: new Date(now.getTime() - WAIT_AFTER_D * DAY) } } }, { $sort: { first: 1 } }
  ]);
  if (!old.length) return [];
  const cut = new Date(now.getTime() - ASK_AFTER_D * DAY), week = new Date(now.getTime() - 7 * DAY);
  const cs = await Candidate.find({ restaurantId: agencyId, id: { $in: old.map(x => x._id) }, tgState: 'linked', tgChatId: { $nin: ['', null] }, isTest: { $ne: true },
    jobStatus: { $ne: 'not_looking' }, status: { $nin: ['hired', 'interview', 'interview2', 'trial'] },
    $and: [{ $or: [{ waitAskedAt: null }, { waitAskedAt: { $lte: cut } }] }, { $or: [{ lookAskedAt: null }, { lookAskedAt: { $lte: week } }] }]
  }, 'id restaurantId tgChatId fullName lang tgLang').lean();
  const C = Object.fromEntries(cs.map(c => [c.id, c]));
  return old.filter(x => C[x._id]).slice(0, limit).map(x => ({ cand: C[x._id], vacs: x.vacs }));
}

async function waitMessage({ cand, vacs }) {
  const vac = require('./vacancy');
  const lang = I18N.resolve(cand.lang, cand.tgLang), nm = nameWord(cand.fullName);
  const v = await require('../models/Vacancy').findOne({ agencyId: cand.restaurantId, id: vacs[0] }).lean();
  let text = I18N.t(lang, 'lk.wait', { name: nm ? nm + ', ' : '', v: v ? vac.titleFor(v, lang) : '', more: vacs.length > 1 ? I18N.t(lang, 'lk.waitMore', { n: vacs.length - 1 }) : '' });
  if (!nm) text = text.replace(/^\p{Ll}/u, a => a.toUpperCase());
  return { text, markup: { inline_keyboard: [[
    { text: I18N.t(lang, 'lk.yes'), callback_data: 'cp' }, { text: I18N.t(lang, 'lk.no'), callback_data: 'cn' }]] } };
}

/** Taymer (server.js). @returns {{ sent:number }} */
async function waitTick(now = new Date(), { send } = {}) {
  const out = { sent: 0 };
  if (!askHours(now)) return out;
  const Restaurant = require('../models/Restaurant');
  const doSend = send || ((chat, text, opts) => tg.sendMessage(tg.platformToken(), chat, text, opts));
  for (const ag of await Restaurant.find({ kind: 'agency', waitNotice: true }, 'id').lean()) {
    const today = await Candidate.countDocuments({ restaurantId: ag.id, waitAskedAt: { $gte: new Date(now.getTime() - DAY / 2) } });
    if (today >= WAIT_DAY) continue;
    for (const x of await dueWaiting(ag.id, now, Math.min(MAX_PER_TICK, WAIT_DAY - today))) {
      const own = await Candidate.findOneAndUpdate({ _id: x.cand._id, $or: [{ waitAskedAt: null }, { waitAskedAt: { $lte: new Date(now.getTime() - ASK_AFTER_D * DAY) } }] },
        { $set: { waitAskedAt: now, lookAskedAt: now } });
      if (!own) continue;
      const m = await waitMessage(x);
      try { await doSend(x.cand.tgChatId, m.text, { reply_markup: m.markup }); out.sent++; }
      catch (e) { console.error('[WAIT] xabar ketmadi:', e.message); }
    }
  }
  return out;
}

module.exports = { dueWaiting, waitMessage, waitTick, WAIT_AFTER_D, tick, due, messageFor, ASK_AFTER_D };
