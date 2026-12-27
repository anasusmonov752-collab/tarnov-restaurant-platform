// ── NOMZOD OVOZI (2026-12-27, Anas: "barcha kandidatlardan qanday qilib ovozli ma'lumot ola olamiz?") ──
// O'lchov: "o'zingiz haqingizda 20–30 soniya gapiring" degan savolga 786 kishidan 168 tasi ovoz yuborgan (21%), 163 tasining ovozi bitta
// arizaning ichida qolib ketgan. Endi: (1) o'zi haqida emas, ishi haqida bitta aniq savol; (2) HR nomzodga qiziqsa — «Ovozini so'rash»;
// (3) bir marta bergan ovozi nomzod roziligi bilan profilga (Candidate.voiceIntro) saqlanadi va qayta so'ralmaydi.
// Sun'iy intellekt kerak emas: ovoz matnga aylantirilmaydi, HR o'zi eshitadi.
const Application = require('../models/Application');
const Ask = require('../models/Ask');
const Candidate = require('../models/Candidate');
const I18N = require('../../public/js/th-i18n');

const T = (lang, k, v) => I18N.t(lang, k, v);
const langOf = c => I18N.resolve(c && c.lang, c && c.tgLang);

// Har lavozimga ikkita savol: [o'zbekcha, ruscha]. Birinchisi — arizadan keyin bot so'raydigani
const SAVOL = Object.assign(Object.create(null), {
  ofitsiant: [['Mehmon kirib, stolga o‘tirdi. Unga nima deysiz?', 'Гость вошёл и сел за стол. Что вы ему скажете?'], ['Mehmon «Nima tavsiya qilasiz?» deb so‘radi. Nima deysiz?', 'Гость спросил: «Что посоветуете?» Что вы ответите?']],
  oshpaz: [['Eng yaxshi chiqadigan taomingiz qaysi, uni qanday tayyorlaysiz?', 'Какое блюдо у вас получается лучше всего и как вы его готовите?'], ['Birdan ko‘p buyurtma tushsa, ishni nimadan boshlaysiz?', 'Пришло сразу много заказов. С чего вы начнёте?']],
  salatchi: [['Qaysi salatni eng yaxshi tayyorlaysiz, ichiga nima solasiz?', 'Какой салат у вас получается лучше всего и что вы в него кладёте?'], ['Ish kunini nimani tayyorlashdan boshlaysiz?', 'С каких заготовок вы начинаете рабочий день?']],
  kassir: [['Mehmon hisobda xato borligini aytdi. Unga nima deysiz?', 'Гость говорит, что в счёте ошибка. Что вы ему скажете?'], ['Mehmon to‘lovga keldi. U bilan qanday gaplashasiz?', 'Гость подошёл оплатить. Как вы с ним поговорите?']],
  barmen: [['Eng yaxshi tayyorlaydigan ichimligingiz qaysi, uni qanday tayyorlaysiz?', 'Какой напиток у вас получается лучше всего и как вы его готовите?'], ['Mehmon nima ichishni bilmayapti. Unga nima deysiz?', 'Гость не знает, что выбрать. Что вы ему скажете?']],
  xostess: [['Mehmon kirib keldi. Uni qanday kutib olasiz?', 'Вошёл гость. Как вы его встретите?'], ['Bo‘sh stol yo‘q. Mehmonga nima deysiz?', 'Свободных столов нет. Что вы скажете гостю?']],
  yuvuvchi: [['Oldin qayerda ishlagansiz, u yerda nima qilgansiz?', 'Где вы работали раньше и что там делали?'], ['Idish juda ko‘p yig‘ilib qolsa, nimadan boshlaysiz?', 'Накопилось много посуды. С чего вы начнёте?']],
  menejer: [['Ikki xodim janjallashib qoldi. Nima qilasiz?', 'Два сотрудника поссорились. Что вы сделаете?'], ['Mehmon taomdan norozi. Unga nima deysiz?', 'Гость недоволен блюдом. Что вы ему скажете?']],
  administrator: [['Mehmon taomdan norozi. Unga nima deysiz?', 'Гость недоволен блюдом. Что вы ему скажете?'], ['Xodim bugun ishga kelmadi. Nima qilasiz?', 'Сотрудник сегодня не вышел. Что вы сделаете?']],
  operator: [['Mijoz qo‘ng‘iroq qildi. Go‘shakni olib, nima deysiz?', 'Звонит клиент. Что вы скажете, взяв трубку?'], ['Mijoz jahl bilan gapiryapti. Unga nima deysiz?', 'Клиент говорит с раздражением. Что вы ему скажете?']],
  sotuvchi: [['Xaridor kirdi. Unga nima deysiz?', 'Вошёл покупатель. Что вы ему скажете?'], ['Xaridor «Qimmat ekan» dedi. Unga nima deysiz?', 'Покупатель сказал: «Дорого». Что вы ответите?']],
  boshqa: [['Oxirgi ishingizda nima qilgansiz?', 'Что вы делали на последней работе?'], ['Bu ishda nimani yaxshi qilasiz?', 'Что в этой работе у вас получается хорошо?']]
});
// Kalit: ov.<lavozim>.<0|1> — savol matni bazaga yozilmaydi, nomzodga o'z tilida boradi
const KEY_RE = /^ov\.([a-z]+)\.([01])$/;
const parse = key => { const m = KEY_RE.exec(String(key || '')); return m && SAVOL[m[1]] ? SAVOL[m[1]][+m[2]] : null; };
const isKey = key => !!parse(key);
const textOf = (key, lang = 'uz') => { const q = parse(key); return q ? q[lang === 'ru' ? 1 : 0] : ''; };
const keyFor = v => 'ov.' + (SAVOL[require('./hr').kindOf(v && v.role, v && v.title)] ? require('./hr').kindOf(v.role, v.title) : 'boshqa') + '.0';
const list = lang => Object.fromEntries(Object.keys(SAVOL).map(k => [k, [0, 1].map(i => textOf(`ov.${k}.${i}`, lang))]));

const dur = v => Math.min(600, Number(v && v.duration) || 0);
const hasProfile = c => !!(c && c.voiceIntro && c.voiceIntro.fileId);

/** Nomzodning oxirgi ovozi (istalgan ish beruvchiga bergani) — «Oldingi ovozimni yuborish» uchun. Faqat nomzodning o'zi bosganda ishlatiladi */
async function last(cand) {
  const agencyId = cand.restaurantId, candidateId = cand.id;
  const [a, q] = await Promise.all([
    Application.findOne({ agencyId, candidateId, 'screen.voiceFileId': { $gt: '' } }, 'screen').sort({ 'screen.doneAt': -1 }).lean(),
    Ask.findOne({ agencyId, candidateId, voiceFileId: { $gt: '' } }, 'voiceFileId voiceDur key answeredAt').sort({ answeredAt: -1 }).lean()
  ]);
  const A = a && { file_id: a.screen.voiceFileId, duration: a.screen.voiceDur, q: a.screen.voiceQ || '', at: +new Date(a.screen.doneAt || 0) };
  const Q = q && { file_id: q.voiceFileId, duration: q.voiceDur, q: isKey(q.key) ? q.key : '', at: +new Date(q.answeredAt || 0) };
  return !A ? Q || null : !Q || A.at >= Q.at ? A : Q;
}

// ── Rozilik: ovoz boshqa ish beruvchilarga ham ko'rinsinmi ──
/** Ovoz qabul qilingandagi javob. src: a — ariza, q — HR savoli */
function thanks({ cand, src, id, appBase = '' }) {
  const L = langOf(cand), apps = appBase ? [[{ text: T(L, 'al.bApps'), web_app: { url: `${appBase}/profil.html#apps` } }]] : [];
  if (hasProfile(cand)) return { text: T(L, 'ps.voiceOk'), keyboard: apps };
  return { text: T(L, 'ps.voiceOk') + '\n\n' + T(L, 'ov.rozi'),
    keyboard: [[{ text: T(L, 'ov.ha'), callback_data: `ov:y:${src}:${id}` }], [{ text: T(L, 'ov.yoq'), callback_data: `ov:n:${src}:${id}` }]] };
}

const CB_RE = /^ov:([ynd]):([aq]):([0-9a-f-]{36})$/;
async function handleCallback({ data, chatId }) {
  const m = CB_RE.exec(String(data || ''));
  if (!m) return { ok: false, text: '' };
  const [, op, src, id] = m, x = src === 'a' ? await Application.findOne({ id }).lean() : await Ask.findOne({ id }).lean();
  const cand = x && await Candidate.findOne({ restaurantId: x.agencyId, id: x.candidateId }, 'id tgChatId lang tgLang voiceIntro').lean(), L = langOf(cand);
  if (!cand) return { ok: false, text: '' };
  if (String(cand.tgChatId) !== String(chatId)) return { ok: false, text: T(L, 'ivx.notYours'), alert: true };
  const fileId = src === 'a' ? (x.screen || {}).voiceFileId : x.voiceFileId;
  if (!fileId) return { ok: false, text: '' };
  if (op === 'y') {
    const d = src === 'a' ? x.screen.voiceDur : x.voiceDur, q = src === 'a' ? x.screen.voiceQ || '' : isKey(x.key) ? x.key : '';
    await Candidate.updateOne({ _id: cand._id }, { $set: { voiceIntro: { fileId, dur: d || 0, q } } });
    return { ok: true, text: '✓', edit: T(L, 'ov.saqlandi'), keyboard: [[{ text: T(L, 'ov.olish'), callback_data: `ov:d:${src}:${id}` }]] };
  }
  // d — fikridan qaytdi: faqat shu ovoz profildan olinadi, boshqasiga tegilmaydi
  if (op === 'd') await Candidate.updateOne({ _id: cand._id, 'voiceIntro.fileId': fileId }, { $set: { voiceIntro: { fileId: '', dur: 0, q: '' } } });
  return { ok: true, text: '✓', edit: T(L, op === 'd' ? 'ov.olindi' : 'ov.faqat') };
}

/**
 * Nomzod chatga ovoz yubordi: HR savoliga aniq javobmi (reply yoki «Javob berish»), arizaning oxirgi savoligami, yoki HR kutayotgan ovozmi.
 * @returns {null|{text, keyboard}} null — ovoz bularning hech biriga emas
 */
async function onVoice({ cand, voice, replyTo = null, appBase = '', now = new Date() }) {
  if (!cand || !voice || !voice.file_id) return null;
  const ask = require('./ask'), v = { file_id: voice.file_id, duration: dur(voice) };
  const q = await ask.takeVoice({ cand, voice: v, replyTo, direct: true, now });
  if (q) return thanks({ cand, src: 'q', id: q.id, appBase });
  const a = await require('./prescreen').saveVoice({ cand, voice: v, now });
  if (a) return thanks({ cand, src: 'a', id: a.id, appBase });
  const w = await ask.takeVoice({ cand, voice: v, now });
  return w ? thanks({ cand, src: 'q', id: w.id, appBase }) : null;
}

module.exports = { SAVOL, isKey, textOf, keyFor, list, last, hasProfile, thanks, handleCallback, onVoice, CB_RE };
