// ── MIJOZNING NOMZODGA SAVOLI (2026-12-22, Anas: "mijozda nomzodga nisbatan savol paydo bo'lsa-chi, nima qiladi?") ──
// Kartada "Suhbatga chaqirish" bor edi, xolos: savoli bor mijoz yo ko'r-ko'rona chaqirar, yo ketib qolardi.
// Endi savol bot orqali nomzodga boradi, javobi kartaga qaytadi. Kontakt OCHILMAYDI, kredit yechilmaydi — shuning uchun
// ikkala tomondagi telefon, @username, havola yashiriladi (anonymize.hideContacts), nomzod ismi ham.
// Nomzod botda bo'lmasa (hh) — savol HR'ga tushadi (mijoz ↔ agentlik suhbati), javobni HR yozadi.
//
// Nomzodning qaysi xabari JAVOB hisoblanadi: "Javob berish" bosilgandan keyin 30 daqiqa, savol xabariga reply,
// yoki savol kelganidan keyin 1 soat ichida yozilgani (savol bilan tugasa — bu botga savol, javob emas). Boshqasi — odatdagi yo'l (bot yordamchisi).
const { v4: uuidv4 } = require('uuid');
const Ask = require('../models/Ask');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const Vacancy = require('../models/Vacancy');
const Application = require('../models/Application');
const tg = require('./telegram');
const vac = require('./vacancy');
const { hideContacts } = require('./anonymize');
const I18N = require('../../public/js/th-i18n');

const KEYS = ['last', 'left', 'rus', 'late', 'long', 'sal', 'start'];     // tayyor savollar — matni aq.q.<key>
const MAX_OPEN = 2;             // javobsiz savol: bir nomzodga bittadan ko'p mijoz ham yozadi — bosim bo'lmasin
const MAX_WEEK = 5;             // bir mijozdan bir nomzodga haftada
const MAX_DAY = 20;             // bir mijozdan bir kunda jami
const MAX_IN = 3;               // bir nomzodga bir kunda hamma mijozdan javobsiz: oshsa — botga emas, HR'ga
const MIN = 60e3;
const T = (lang, k, v) => I18N.t(lang, k, v);
const langCa = c => I18N.resolve(c && c.lang, c && c.tgLang);
const reachable = c => !!(c && c.tgChatId && !['blocked', 'stopped'].includes(c.tgState));
const textOf = (a, lang) => (a.key ? T(lang, 'aq.q.' + a.key) : a.text);
const fail = (lang, k) => Object.assign(new Error(T(lang, k)), { status: 400 });

/** Nomzod ismi ham javobdan olib tashlanadi ("Men Aziza Karimova...") — kontakt ochilmagan */
function clean(s, name = '') {
  let out = hideContacts(String(s || '').replace(/\s+/g, ' ').trim()).replace(/(?:https?:\/\/|t\.me\/|www\.)\S+/gi, '•••');
  for (const w of String(name).split(/[^\p{L}]+/u).filter(x => x.length >= 3)) out = out.replace(new RegExp(w, 'giu'), '•••');
  return out;
}

async function create({ client, candidateId, vacancyId = '', key = '', text = '', lang = 'uz', now = new Date() }) {
  const agencyId = client.agencyId;
  key = KEYS.includes(key) ? key : '';
  const raw = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!key && raw.length < 3) throw fail(lang, 'aq.empty');
  const pair = { agencyId, clientId: client.id, candidateId };
  // O'z e'lonidan kelgan odam: telefoni kompaniyada baribir ochiq, xabarda raqam yozsa ham bo'ladi (2026-12-27)
  const own = (await require('./contactView').ownIds({ agencyId, clientId: client.id, candidateIds: [candidateId] })).has(candidateId);
  if (!key && !own && clean(raw) !== raw) throw fail(lang, 'aq.noContact');
  const day = new Date(now - 864e5);
  const [open, week, today, inbox, cand] = await Promise.all([
    Ask.countDocuments({ ...pair, status: 'sent', createdAt: { $gte: new Date(now - 3 * 864e5) } }),
    Ask.countDocuments({ ...pair, createdAt: { $gte: new Date(now - 7 * 864e5) } }),
    Ask.countDocuments({ agencyId, clientId: client.id, createdAt: { $gte: day } }),
    Ask.countDocuments({ agencyId, candidateId, status: 'sent', createdAt: { $gte: day } }),
    Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'id publicCode role tgChatId tgState lang tgLang').lean()
  ]);
  if (!cand) throw fail(lang, 'aq.gone');
  if (open >= MAX_OPEN) throw fail(lang, 'aq.wait');
  if (week >= MAX_WEEK) throw fail(lang, 'aq.max');
  if (today >= MAX_DAY) throw fail(lang, 'aq.day');
  // Vakansiya aytilmagan bo'lsa — shu nomzodning shu mijozga oxirgi arizasi: nomzod nima haqida so'ralayotganini bilsin
  if (!vacancyId) vacancyId = ((await Application.findOne({ agencyId, clientId: client.id, candidateId }, 'vacancyId').sort({ createdAt: -1 }).lean()) || {}).vacancyId || '';
  const v = vacancyId ? await Vacancy.findOne({ agencyId, id: vacancyId, clientId: client.id }).lean() : null;
  const a = { id: uuidv4(), ...pair, vacancyId: v ? v.id : '', key, text: key ? '' : raw, own, createdAt: now };

  if (reachable(cand) && inbox < MAX_IN) {
    const L = langCa(cand);
    // Yuborilmasa (bot bloklangan) — savol HR'ga
    const m = await tg.sendMessage(tg.platformToken(), cand.tgChatId,
      (v ? T(L, 'aq.toCandV', { v: vac.titleFor(v, L) }) : T(L, 'aq.toCand')) + '\n\n' + textOf(a, L) + '\n\n' + T(L, 'aq.toCandHow'),
      { reply_markup: { inline_keyboard: [[{ text: T(L, 'aq.bReply'), callback_data: 'aq:r:' + a.id }]] } })
      .catch(e => { console.error('[ASK] nomzodga ketmadi:', e.message); return null; });
    if (m) return view(await Ask.create({ ...a, status: 'sent', tgMessageId: m.message_id || null }), lang);
  }
  const chat = require('./chat');
  const th = await chat.ensureThread({ agencyId, clientId: client.id, kind: 'ca' });
  await chat.post({ agencyId, threadId: th.id, from: 'client',
    text: T(lang, 'aq.hrMsg', { c: [T(lang, 'role.' + (cand.role && cand.role !== 'boshqa' ? cand.role : 'candidate')), cand.publicCode].filter(Boolean).join(' '), q: textOf(a, lang) }) });
  return view(await Ask.create({ ...a, status: 'hr' }), lang);
}

/** Bot tugmasi: aq:r:<id> — "Javob berish" */
const CB_RE = /^aq:r:([0-9a-f-]{36})$/;
async function handleCallback({ data, chatId, now = new Date() }) {
  const m = CB_RE.exec(String(data || ''));
  const a = m && await Ask.findOne({ id: m[1] }).lean();
  if (!a) return { ok: false, text: '' };
  const cand = await Candidate.findOne({ restaurantId: a.agencyId, id: a.candidateId }, 'tgChatId lang tgLang').lean();
  const L = langCa(cand);
  if (!cand || String(cand.tgChatId) !== String(chatId)) return { ok: false, text: T(L, 'ivx.notYours'), alert: true };
  if (a.status === 'answered') return { ok: true, text: T(L, 'aq.already'), alert: true };
  await Ask.updateOne({ _id: a._id }, { $set: { replyAt: now } });
  return { ok: true, text: T(L, 'aq.write'), alert: true };
}

/** Nomzod botga yozdi (yoki ovozi matnga o'girildi). @returns {null | {text}} — null: savolga javob emas */
async function takeAnswer({ cand, text, voice = null, replyTo = null, now = new Date() }) {
  const said = String(text || '').trim();
  if (!cand || !said || said.startsWith('/')) return null;
  const or = [{ replyAt: { $gte: new Date(now - 30 * MIN) } }, { createdAt: { $gte: new Date(now - 60 * MIN) } }];
  if (replyTo) or.unshift({ tgMessageId: replyTo });
  const base = { agencyId: cand.restaurantId, candidateId: cand.id, status: 'sent' };
  const rows = await Ask.find({ ...base, $or: or }).sort({ createdAt: -1 }).limit(10).lean();
  if (!rows.length) return null;
  const direct = rows.find(x => replyTo && x.tgMessageId === replyTo)
    || rows.filter(x => x.replyAt && x.replyAt >= now - 30 * MIN).sort((x, y) => y.replyAt - x.replyAt)[0];
  if (!direct && /[?？]\s*$/.test(said)) return null;
  const a = direct || rows[0];
  const answer = (a.own ? said.replace(/\s+/g, ' ') : clean(said, cand.fullName)).slice(0, 600), ov = a.own && voice && voice.file_id ? { voiceFileId: voice.file_id, voiceDur: Math.min(600, Number(voice.duration) || 0) } : {};
  const up = await Ask.findOneAndUpdate({ _id: a._id, status: 'sent' }, { $set: { status: 'answered', answer, answeredAt: now, ...ov } }, { new: true }).lean();
  if (!up) return null;
  await notifyClient(up).catch(e => console.error('[ASK] mijozga ketmadi:', e.message));
  return { ask: up };
}

async function notifyClient(a) {
  const cl = await Client.findOne({ agencyId: a.agencyId, id: a.clientId }, 'tgChatId tgTeam lang tgLang').lean();
  if (!cl) return;
  const L = I18N.resolve(cl.lang, cl.tgLang), base = String(process.env.APP_URL || '').replace(/\/$/, '');
  const cand = await Candidate.findOne({ restaurantId: a.agencyId, id: a.candidateId }, 'role desiredPosition').lean();
  const text = T(L, 'aq.toClient', { r: cand && cand.role && cand.role !== 'boshqa' ? T(L, 'role.' + cand.role) : (cand && cand.desiredPosition) || T(L, 'role.candidate') }) + '\n\n— ' + textOf(a, L) + '\n— ' + a.answer;
  const opts = base ? { reply_markup: { inline_keyboard: [[{ text: T(L, 'aq.bOpen'), web_app: { url: `${base}/miniapp.html?ask=${encodeURIComponent(a.candidateId)}` } }]] } } : {};
  await Promise.all(Client.chatsOf(cl).map(ch => tg.sendMessage(tg.platformToken(), ch, text, opts).catch(e => console.error('[ASK] mijoz:', e.message))));
}

const view = (a, lang) => ({ id: a.id, q: textOf(a, lang), a: a.answer || '', st: a.status, key: a.key || '', at: a.createdAt });

/** Kartalar uchun: { candidateId: [savol-javob, eskisi birinchi] } — faqat SHU mijozniki */
async function forCandidates(agencyId, clientId, ids, lang) {
  const out = {};
  if (!ids.length) return out;
  for (const a of await Ask.find({ agencyId, clientId, candidateId: { $in: ids } }).sort({ createdAt: 1 }).lean()) (out[a.candidateId] = out[a.candidateId] || []).push(view(a, lang));
  return out;
}

module.exports = { KEYS, MAX_OPEN, MAX_WEEK, MAX_IN, create, reachable, handleCallback, takeAnswer, forCandidates, clean, CB_RE };
