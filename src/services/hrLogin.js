// ── TALENTHUB HR: KIRISH ─────────────────────────────────────
// Parol va alohida hisob yo'q: kompaniya botga allaqachon ulangan (Client.tgChatId / tgTeam). Tartib:
//   1. kompyuter ekranida havola (QR) va ikki xonali raqam chiqadi
//   2. odam havolani o'z Telegramida ochadi, bot uchta raqamdan ekrandagisini tanlatadi
//   3. brauzer cookie oladi (httpOnly, 30 kun)
// Raqam nega kerak: birov O'Z ekranining havolasini HR rahbariga «bosing» deb yuborsa, u ekrandagi raqamni bilmaydi —
// birovning kompyuteri ochilib qolmaydi. Noto'g'ri raqam havolani kuydiradi.
// A'zolik HAR so'rovda qayta tekshiriladi (routes/miniapp clientGuard): jamoadan chiqarilgan odam darhol chiqib ketadi.
const crypto = require('crypto');
const HrSession = require('../models/HrSession');
const Client = require('../models/Client');
const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');

const WAIT = 5 * 60e3, LIFE = 30 * 864e5;
const COOKIE = 'hr';
const HEADER = 'X-TH-HR';                       // cookie faqat shu sarlavha bilan ishlaydi: begona sayt formasi yubora olmaydi
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const rnd = () => crypto.randomBytes(24).toString('base64url');
const T = (l, k, v) => I18N.t(l, k, v);
const langOf = (cl, from) => I18N.resolve(cl && cl.lang, (cl && cl.tgLang) || (from && from.language_code));

/** Ekran uchun: { key, link, num } */
async function begin(now = new Date()) {
  const key = rnd(), token = crypto.randomBytes(12).toString('hex');
  const opts = new Set();
  while (opts.size < 3) opts.add(crypto.randomInt(10, 100));
  const list = [...opts], num = list[crypto.randomInt(0, 3)];
  await HrSession.create({ hash: sha(key), token, num, opts: list, state: 'wait', expiresAt: new Date(now.getTime() + WAIT) });
  return { key, num, link: tg.deepLink(await tg.platformUsername(), 'hr_' + token), sec: WAIT / 1000 };
}

/** Brauzer so'raydi: { state: wait | no | on, cookie? } */
async function poll(key, now = new Date()) {
  const s = await HrSession.findOne({ hash: sha(key || ''), state: { $ne: 'on' } }).lean();
  if (!s || s.expiresAt <= now) return { state: 'no' };
  if (s.state !== 'ok') return { state: s.state };
  // Kalit sahifa xotirasida turgan edi — cookie uchun yangisi beriladi. Atomik: ikki so'rov ikki sessiya ochmaydi
  const c = rnd();
  const up = await HrSession.findOneAndUpdate({ _id: s._id, state: 'ok' },
    { $set: { state: 'on', hash: sha(c), token: '', expiresAt: new Date(now.getTime() + LIFE) } });
  return up ? { state: 'on', cookie: c } : { state: 'no' };
}

async function sessionOf(cookie, now = new Date()) {
  if (!cookie || typeof cookie !== 'string' || cookie.length > 100) return null;
  return HrSession.findOne({ hash: sha(cookie), state: 'on', expiresAt: { $gt: now } }).lean();
}
const end = cookie => HrSession.deleteOne({ hash: sha(cookie || '') });
/** Jamoadan chiqarilgan odamning hamma kompyuteri */
const endFor = (clientId, chatId) => HrSession.deleteMany({ clientId, chatId: String(chatId) });

const cookieOpts = req => ({ httpOnly: true, sameSite: 'lax', secure: !!req.secure, maxAge: LIFE, path: '/' });

/** Bot: /start hr_<token> */
async function onStart({ token, chatId, from, now = new Date() }) {
  const s = await HrSession.findOne({ token, state: 'wait', expiresAt: { $gt: now } }).lean();
  const cl = await Client.findOne(Client.chatQ(chatId), 'id name status hr lang tgLang').lean();
  const L = langOf(cl, from);
  if (!s) return { text: T(L, 'hrl.old') };
  if (!cl || cl.status !== 'active') return { text: T(L, 'hrl.none') };
  if (!(cl.hr && cl.hr.on)) return { text: T(L, 'hrl.off') };
  return { text: T(L, 'hrl.ask', { c: cl.name }),
    keyboard: [s.opts.map(n => ({ text: String(n), callback_data: `hl:${s.token}:${n}` })), [{ text: T(L, 'hrl.notMe'), callback_data: `hl:${s.token}:0` }]] };
}

/** Bot tugmasi: hl:<token>:<raqam> — boshqa servislar bilan bir xil shakl */
async function handleCallback({ data, chatId, from, now = new Date() }) {
  const m = /^hl:([0-9a-f]{24}):(\d{1,2})$/.exec(String(data || ''));
  if (!m) return { ok: false, text: '' };
  const cl = await Client.findOne({ ...Client.chatQ(chatId), status: 'active', 'hr.on': true }, 'id agencyId name lang tgLang').lean();
  const L = langOf(cl, from);
  if (!cl) return { ok: false, text: T(L, 'hrl.none'), alert: true };
  const q = { token: m[1], state: 'wait', expiresAt: { $gt: now } };
  const ok = await HrSession.findOneAndUpdate({ ...q, num: +m[2] },
    { $set: { state: 'ok', chatId: String(chatId), agencyId: cl.agencyId, clientId: cl.id } });
  if (ok) return { ok: true, text: '✓', edit: T(L, 'hrl.ok', { c: cl.name }), keyboard: [] };
  const no = await HrSession.findOneAndUpdate(q, { $set: { state: 'no' } });
  return { ok: false, text: T(L, no ? 'hrl.no' : 'hrl.old'), alert: true, edit: T(L, no ? 'hrl.no' : 'hrl.old'), keyboard: [] };
}

module.exports = { COOKIE, HEADER, begin, poll, sessionOf, end, endFor, cookieOpts, onStart, handleCallback };
