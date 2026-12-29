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
const ovoz = require('./ovoz');
const I18N = require('../../public/js/th-i18n');

const KEYS = ['last', 'left', 'rus', 'late', 'long', 'sal', 'start'];     // tayyor savollar — matni aq.q.<key>
const MAX_OPEN = 2;             // javobsiz savol: bir nomzodga bittadan ko'p mijoz ham yozadi — bosim bo'lmasin
const MAX_WEEK = 5;             // bir mijozdan bir nomzodga haftada
const MAX_DAY = 20;             // bir mijozdan bir kunda jami
const MAX_XABAR = 900, MAX_XHAFTA = 7, MAX_XKUN = 150;      // HR xabari (savol emas): uzunligi; bir nomzodga haftada; bir mijozdan kunda
const MAX_IN = 3;               // bir nomzodga bir kunda hamma mijozdan javobsiz: oshsa — botga emas, HR'ga
const MIN = 60e3;
const T = (lang, k, v) => I18N.t(lang, k, v);
const langCa = c => I18N.resolve(c && c.lang, c && c.tgLang);
const reachable = c => !!(c && c.tgChatId && !['blocked', 'stopped'].includes(c.tgState));
const textOf = (a, lang) => (ovoz.isKey(a.key) ? ovoz.textOf(a.key, lang) : a.key ? T(lang, 'aq.q.' + a.key) : a.text);
// Matnsiz ovozli javob: yozuvda bo'sh, ko'rinishda «Ovozli javob»
const ansOf = (a, lang) => a.answer || (a.voiceFileId ? T(lang, 'ov.javob') : '');
const fail = (lang, k) => Object.assign(new Error(T(lang, k)), { status: 400 });

/** Nomzod ismi ham javobdan olib tashlanadi ("Men Aziza Karimova...") — kontakt ochilmagan */
function clean(s, name = '') {
  let out = hideContacts(String(s || '').replace(/\s+/g, ' ').trim()).replace(/(?:https?:\/\/|t\.me\/|www\.)\S+/gi, '•••');
  for (const w of String(name).split(/[^\p{L}]+/u).filter(x => x.length >= 3)) out = out.replace(new RegExp(w, 'giu'), '•••');
  return out;
}

async function create({ client, candidateId, vacancyId = '', key = '', text = '', lang = 'uz', now = new Date(), xabar = false }) {
  const agencyId = client.agencyId;
  const ov = ovoz.isKey(key);                     // «Ovozini so'rash»
  key = ov || KEYS.includes(key) ? key : '';
  // Xabar uzunroq bo'ladi va qatorlari saqlanadi; savol — bitta qator
  const raw = xabar ? String(text || '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_XABAR) : String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!key && raw.length < 3) throw fail(lang, 'aq.empty');
  const pair = { agencyId, clientId: client.id, candidateId };
  // O'z e'lonidan kelgan odam: telefoni kompaniyada baribir ochiq, xabarda raqam yozsa ham bo'ladi (2026-12-27)
  const own = (await require('./contactView').ownIds({ agencyId, clientId: client.id, candidateIds: [candidateId] })).has(candidateId);
  if (!key && !own && clean(raw) !== raw.replace(/\s+/g, ' ')) throw fail(lang, 'aq.noContact');
  const day = new Date(now - 864e5);
  const [open, week, today, inbox, cand] = await Promise.all([
    Ask.countDocuments({ ...pair, status: 'sent', xabar: { $ne: true }, createdAt: { $gte: new Date(now - 3 * 864e5) } }),
    Ask.countDocuments({ ...pair, xabar: xabar ? true : { $ne: true }, createdAt: { $gte: new Date(now - 7 * 864e5) } }),
    Ask.countDocuments({ agencyId, clientId: client.id, xabar: xabar ? true : { $ne: true }, createdAt: { $gte: day } }),
    Ask.countDocuments({ agencyId, candidateId, status: 'sent', xabar: { $ne: true }, createdAt: { $gte: day } }),
    Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'id restaurantId publicCode role tgChatId tgState lang tgLang').lean()
  ]);
  if (!cand) throw fail(lang, 'aq.gone');
  // Ovoz: bir odamdan bir kompaniya ikki haftada bir marta so'raydi; botda bo'lmasa yoki bugun ko'p savol olgan bo'lsa — HR'ga tushmaydi, ochiq aytiladi
  if (ov && await Ask.exists({ ...pair, voice: true, createdAt: { $gte: new Date(now - 14 * 864e5) } })) throw fail(lang, 'ov.soralgan');
  if (ov && !reachable(cand)) throw fail(lang, 'ov.botda');
  if (ov && inbox >= MAX_IN) throw fail(lang, 'ov.ertaga');
  if (xabar && !reachable(cand)) throw fail(lang, 'ov.botda');
  if (xabar && week >= MAX_XHAFTA) throw fail(lang, 'aq.xMax');
  if (xabar && today >= MAX_XKUN) throw fail(lang, 'aq.xDay');
  if (!xabar && open >= MAX_OPEN) throw fail(lang, 'aq.wait');
  if (!xabar && week >= MAX_WEEK) throw fail(lang, 'aq.max');
  if (!xabar && today >= MAX_DAY) throw fail(lang, 'aq.day');
  // Vakansiya aytilmagan bo'lsa — shu nomzodning shu mijozga oxirgi arizasi: nomzod nima haqida so'ralayotganini bilsin
  if (!vacancyId) vacancyId = ((await Application.findOne({ agencyId, clientId: client.id, candidateId }, 'vacancyId').sort({ createdAt: -1 }).lean()) || {}).vacancyId || '';
  const v = vacancyId ? await Vacancy.findOne({ agencyId, id: vacancyId, clientId: client.id }).lean() : null;
  const a = { id: uuidv4(), ...pair, vacancyId: v ? v.id : '', key, text: key ? '' : raw, own, voice: ov, ...(xabar ? { xabar: true } : {}), createdAt: now };

  if (xabar) {
    const L = langCa(cand), bosh = v ? T(L, 'aq.xabarV', { c: client.name, v: vac.titleFor(v, L) }) : T(L, 'aq.xabar', { c: client.name });
    const m = await tg.sendMessage(tg.platformToken(), cand.tgChatId, bosh + '\n\n' + raw, { reply_markup: { inline_keyboard: [[{ text: T(L, 'aq.bReply'), callback_data: 'aq:r:' + a.id }]] } })
      .catch(e => { console.error('[ASK] xabar ketmadi:', e.message); return null; });
    if (!m) throw fail(lang, 'ov.botda');
    return view(await Ask.create({ ...a, status: 'sent', tgMessageId: m.message_id || null }), lang);
  }
  if (reachable(cand) && inbox < MAX_IN) {
    const L = langCa(cand);
    // Yuborilmasa (bot bloklangan) — savol HR'ga
    const old = ov && await ovoz.last(cand);
    const m = await tg.sendMessage(tg.platformToken(), cand.tgChatId, ov
      ? T(L, v ? 'ov.toCandV' : 'ov.toCand', { v: v ? vac.titleFor(v, L) : '', q: textOf(a, L) })
      : (v ? T(L, 'aq.toCandV', { v: vac.titleFor(v, L) }) : T(L, 'aq.toCand')) + '\n\n' + textOf(a, L) + '\n\n' + T(L, 'aq.toCandHow'),
      { reply_markup: { inline_keyboard: [[{ text: T(L, 'aq.bReply'), callback_data: 'aq:r:' + a.id }],
        ...(old ? [[{ text: T(L, 'ov.eski'), callback_data: 'aq:o:' + a.id }]] : [])] } })
      .catch(e => { console.error('[ASK] nomzodga ketmadi:', e.message); return null; });
    if (m) return view(await Ask.create({ ...a, status: 'sent', tgMessageId: m.message_id || null }), lang);
    if (ov) throw fail(lang, 'ov.botda');
  }
  const chat = require('./chat');
  const th = await chat.ensureThread({ agencyId, clientId: client.id, kind: 'ca' });
  await chat.post({ agencyId, threadId: th.id, from: 'client',
    text: T(lang, 'aq.hrMsg', { c: [T(lang, 'role.' + (cand.role && cand.role !== 'boshqa' ? cand.role : 'candidate')), cand.publicCode].filter(Boolean).join(' '), q: textOf(a, lang) }) });
  return view(await Ask.create({ ...a, status: 'hr' }), lang);
}

/** Bot tugmasi: aq:r:<id> — "Javob berish", aq:o:<id> — "Oldingi ovozimni yuborish" */
const CB_RE = /^aq:([ro]):([0-9a-f-]{36})$/;
async function handleCallback({ data, chatId, appBase = '', now = new Date() }) {
  const m = CB_RE.exec(String(data || ''));
  const a = m && await Ask.findOne({ id: m[2] }).lean();
  if (!a) return { ok: false, text: '' };
  const cand = await Candidate.findOne({ restaurantId: a.agencyId, id: a.candidateId }, 'id restaurantId tgChatId lang tgLang voiceIntro').lean();
  const L = langCa(cand);
  if (!cand || String(cand.tgChatId) !== String(chatId)) return { ok: false, text: T(L, 'ivx.notYours'), alert: true };
  if (a.status === 'answered') return { ok: true, text: T(L, 'aq.already'), alert: true };
  if (m[1] === 'o') {
    const o = await ovoz.last(cand), up = o && await saveVoice(a, o, now);
    if (!up) return { ok: false, text: '' };
    const t = ovoz.thanks({ cand, src: 'q', id: up.id, appBase });
    return { ok: true, text: '✓', edit: t.text, keyboard: t.keyboard.length ? t.keyboard : undefined };
  }
  await Ask.updateOne({ _id: a._id }, { $set: { replyAt: now } });
  return { ok: true, text: T(L, a.voice ? 'ov.yoz' : 'aq.write'), alert: true };
}

/** Nomzodning yozgani shu yerdagi savolga javobmi: savolning o'ziga «javob berish» qilgan, «Javob yozish»ni bosgan yoki savol Layloning oxirgi gapidan keyin kelgan */
async function kutadi({ cand, replyTo = null, now = new Date() }) {
  const base = { agencyId: cand.restaurantId, candidateId: cand.id, status: 'sent' };
  if (await Ask.exists({ ...base, $or: [{ replyAt: { $gte: new Date(now - 30 * MIN) } }, ...(replyTo ? [{ tgMessageId: replyTo }] : [])] })) return true;
  const a = await require('../models/Application').findOne({ agencyId: cand.restaurantId, candidateId: cand.id, 'rek.vaz.h': 'gap' }, 'rek.lastAt').lean();
  return !!(a && await Ask.exists({ ...base, createdAt: { $gt: new Date(Math.max(+new Date(a.rek.lastAt), now - 60 * MIN)) } }));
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

/** Ovozning o'zi javob: matnga aylantirilmaydi */
async function saveVoice(a, voice, now = new Date()) {
  const up = await Ask.findOneAndUpdate({ _id: a._id, status: 'sent' }, { $set: { status: 'answered', answeredAt: now, voiceFileId: voice.file_id, voiceDur: Math.min(600, Number(voice.duration) || 0) } }, { new: true }).lean();
  if (up) await notifyClient(up).catch(e => console.error('[ASK] mijozga ketmadi:', e.message));
  return up;
}
/**
 * Ovozli xabar qaysi savolga: direct — savolga reply yoki «Javob berish» bosilgan (30 daqiqa); aks holda ovoz kutilayotgan oxirgi savol (3 kun).
 * any — matnga aylantirib bo'lmadi: oddiy savol ham ovoz bilan yopiladi, javob yo'qolmaydi.
 */
async function takeVoice({ cand, voice, replyTo = null, direct = false, any = false, now = new Date() }) {
  if (!cand || !voice || !voice.file_id) return null;
  const base = { agencyId: cand.restaurantId, candidateId: cand.id, status: 'sent', ...(any ? {} : { voice: true }) }, bosdi = { replyAt: { $gte: new Date(now - 30 * MIN) } };
  const a = replyTo && await Ask.findOne({ ...base, tgMessageId: replyTo }).lean() || await Ask.findOne({ ...base, ...bosdi }).sort({ replyAt: -1 }).lean()
    || !direct && await Ask.findOne({ ...base, createdAt: { $gte: new Date(now - (any ? 60 * MIN : 3 * 864e5)) } }).sort({ createdAt: -1 }).lean();
  return a ? saveVoice(a, voice, now) : null;
}

async function notifyClient(a) {
  const cl = await Client.findOne({ agencyId: a.agencyId, id: a.clientId }, 'tgChatId tgTeam lang tgLang').lean();
  if (!cl) return;
  const L = I18N.resolve(cl.lang, cl.tgLang), base = String(process.env.APP_URL || '').replace(/\/$/, '');
  const cand = await Candidate.findOne({ restaurantId: a.agencyId, id: a.candidateId }, 'role desiredPosition').lean();
  const text = T(L, 'aq.toClient', { r: cand && cand.role && cand.role !== 'boshqa' ? T(L, 'role.' + cand.role) : (cand && cand.desiredPosition) || T(L, 'role.candidate') }) + '\n\n— ' + textOf(a, L) + '\n— ' + ansOf(a, L);
  const opts = base ? { reply_markup: { inline_keyboard: [[{ text: T(L, 'aq.bOpen'), web_app: { url: `${base}/miniapp.html?ask=${encodeURIComponent(a.candidateId)}` } }]] } } : {};
  await Promise.all(Client.chatsOf(cl).map(ch => tg.sendMessage(tg.platformToken(), ch, text, opts).catch(e => console.error('[ASK] mijoz:', e.message))));
}

const view = (a, lang) => ({ id: a.id, q: textOf(a, lang), a: ansOf(a, lang), st: a.status, key: a.key || '', at: a.createdAt });

/** Kartalar uchun: { candidateId: [savol-javob, eskisi birinchi] } — faqat SHU mijozniki */
async function forCandidates(agencyId, clientId, ids, lang) {
  const out = {};
  if (!ids.length) return out;
  for (const a of await Ask.find({ agencyId, clientId, candidateId: { $in: ids } }).sort({ createdAt: 1 }).lean()) (out[a.candidateId] = out[a.candidateId] || []).push(view(a, lang));
  return out;
}

module.exports = { KEYS, MAX_OPEN, MAX_WEEK, MAX_IN, create, langCa, reachable, handleCallback, kutadi, takeAnswer, takeVoice, textOf, forCandidates, clean, CB_RE };
