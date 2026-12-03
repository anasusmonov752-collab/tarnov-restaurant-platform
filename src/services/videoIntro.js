// ── VIDEOTANISHUV (nomzod story'si) — 2026-12-03, Anas ──────────
// Nomzod botda Telegram dumaloq videosini (video_note, 60 s gacha) yozadi: 3 ta aniq savol (hh tavsiyasi va
// tadqiqot: erkin gap emas, qisqa tuzilgan javoblar). Video IXTIYORIY — hech qachon filtr emas (LinkedIn va
// CareerBuilder videolari majburiy/kam foydali bo'lib yopilgan).
//
// Hayot yo'li: pending -> (agentlik panelda ko'radi) ok | rejected. Faqat "ok" video ish beruvchiga ko'rinadi —
// va faqat nomzod ariza bergan / tavsiya qilingan mijozga (Mini App, clientKnows). Ism va telefon kontakt
// ochilguncha yashirin; videoda kontakt aytilgan bo'lsa — rad (pullik kontakt ochish buzilmasin).
// 18 yoshga to'lmagan nomzod videosi tasdiqlanmaydi.
// Fayl Atlas'ga SAQLANMAYDI (joy cheklangan) — Telegram file_id; ko'rish oqimi routes/media.js orqali.

const Candidate = require('../models/Candidate');
const Restaurant = require('../models/Restaurant');
const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');

const MAX_SEC = 60;
const WHY = ['contact', 'quality', 'content', 'age', 'other'];
const T = (lang, k, v) => I18N.t(lang, k, v);
const langOf = c => I18N.resolve(c && c.lang, c && c.tgLang);
const kb = rows => ({ reply_markup: { inline_keyboard: rows } });
const send = (chatId, text, opts) => tg.sendMessage(tg.platformToken(), chatId, text, opts || {})
  .catch(e => { console.error('[VID] xabar ketmadi:', e.message); return null; });

/** Botga 3 savol va yozish yo'riqnomasi (kabinetdagi tugma yoki /video) */
async function start(cand) {
  if (!cand || !cand.tgChatId) return false;
  const lang = langOf(cand);
  await Candidate.updateOne({ _id: cand._id }, { $set: { videoAskAt: new Date() } });
  await send(cand.tgChatId, T(lang, 'vi2.ask'), { parse_mode: 'HTML' });
  return true;
}

/**
 * Bot xabari: video_note yoki oddiy video. Nomzod topilmasa — false (boshqa ishlovchilarga qoldiriladi).
 * Agentlik va mijoz chatlari bu yerga tushmaydi (routes/telegram tekshiradi).
 */
async function onMessage({ msg, chatId, appBase = '' }) {
  const vn = msg.video_note, vd = msg.video;
  if (!vn && !vd) return false;
  const cand = await Candidate.findOne({ tgChatId: chatId }).sort({ updatedAt: -1 });
  if (!cand) return false;
  const lang = langOf(cand);
  const f = vn || vd;
  const dur = +f.duration || 0;
  if (dur > MAX_SEC + 2) { await send(chatId, T(lang, 'vi2.long')); return true; }
  if (dur < 5) { await send(chatId, T(lang, 'vi2.short')); return true; }
  cand.videoIntro = { fileId: f.file_id, uniqueId: f.file_unique_id || '', dur, size: f.file_size || 0,
    kind: vn ? 'note' : 'video', at: new Date(), status: 'pending', reviewedAt: null, reviewedBy: '', rejectWhy: '',
    consentAt: new Date() };
  await cand.save();
  await send(chatId, T(lang, 'vi2.got'), kb([[{ text: T(lang, 'vi2.bRedo'), callback_data: 'vid:redo' },
    { text: T(lang, 'vi2.bDel'), callback_data: 'vid:del' }]]));
  // Agentlikka — tasdiqlash navbati
  try {
    const ag = await Restaurant.findOne({ id: cand.restaurantId }, 'telegram').lean();
    const chat = ag && ag.telegram && ag.telegram.adminChatId;
    if (chat) await send(chat, `🎥 Yangi videotanishuv: ${cand.fullName || 'Nomsiz'} (${dur} s)\nTasdiqlash: ${appBase}/video.html`);
  } catch (e) { console.error('[VID] agentlikka:', e.message); }
  return true;
}

async function onCallback({ data, chatId }) {
  const cand = await Candidate.findOne({ tgChatId: chatId }).sort({ updatedAt: -1 });
  if (!cand) return { text: '' };
  const lang = langOf(cand);
  if (data === 'vid:redo') { await start(cand); return { text: '' }; }
  if (data === 'vid:del') {
    await remove(cand);
    await send(chatId, T(lang, 'vi2.deleted'));
    return { text: T(lang, 'vi2.deletedShort') };
  }
  return { text: '' };
}

async function remove(cand) {
  await Candidate.updateOne({ _id: cand._id }, { $set: { videoIntro: { fileId: '', status: '' } } });
}

/**
 * Agentlik qarori (panel /video.html). ok — ish beruvchilar ko'ra oladi; rad — sabab shablon bilan nomzodga.
 * @returns {{ok:boolean, error?:string}}
 */
async function review({ agencyId, candidateId, ok, why = '', by = '' }) {
  const c = await Candidate.findOne({ restaurantId: agencyId, id: candidateId });
  if (!c || !c.videoIntro || !c.videoIntro.fileId) return { ok: false, error: 'Video topilmadi' };
  if (ok) {
    const age = require('./aiScreen').ageOf(c.toObject());
    if (age != null && age < 18) return { ok: false, error: `Nomzod ${age} yoshda — 18 yoshga to'lmagan nomzod videosi tasdiqlanmaydi` };
  } else if (!WHY.includes(why)) return { ok: false, error: 'Sababni tanlang' };
  c.videoIntro.status = ok ? 'ok' : 'rejected';
  c.videoIntro.reviewedAt = new Date();
  c.videoIntro.reviewedBy = String(by || '');
  c.videoIntro.rejectWhy = ok ? '' : why;
  c.markModified('videoIntro');
  await c.save();
  if (c.tgChatId && !['blocked', 'stopped'].includes(c.tgState)) {
    const lang = langOf(c);
    await send(c.tgChatId, ok ? T(lang, 'vi2.okMsg') : T(lang, 'vi2.noMsg', { w: T(lang, 'vi2.w.' + why) }));
  }
  return { ok: true };
}

// So'nggi 30 daqiqada /video yoki kabinetdagi "Video yozish" bosilganmi — admin/mijoz chatida ham video shu yerga tushadi
const ASK_WINDOW = 30 * 60e3;
async function askedRecently(chatId) {
  return !!(await Candidate.exists({ tgChatId: String(chatId), videoAskAt: { $gte: new Date(Date.now() - ASK_WINDOW) } }));
}

const visible = c => !!(c && c.videoIntro && c.videoIntro.fileId && c.videoIntro.status === 'ok');

module.exports = { askedRecently, start, onMessage, onCallback, review, remove, visible, WHY, MAX_SEC };
