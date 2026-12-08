// ── TELEGRAM BUSINESS: SHAXSIY AVTOMATIK JAVOB (2026-12-08, Anas) ─────────────
// Anas e'londa o'z akkauntini (@usmonvv99) beradi; odamlar u yerga yozadi. Akkauntga (Telegram Premium ->
// Business -> Chatbotlar) @TalentHubUzBot ulangan: yangi suhbatdosh yozsa, bot shu akkaunt NOMIDAN
// BIR MARTA javob beradi — xuddi o'sha odamga yozilgandek: ismi, Toshkent vaqtiga mos salom, yozgan
// lavozimi ("Официант вакансиясига ёзганингиз учун раҳмат") va anketa havolasi.
//
// Qoidalar:
//   • har suhbatga bitta javob (BizChat — noyob connectionId+chatId); takroriy xabarga jim
//   • akkaunt egasi suhbatda o'zi yozgan bo'lsa — bot aralashmaydi (ownerAt)
//   • faqat shaxsiy chat, bot emas; ulanish yoqilgan va "javob berish" ruxsati bo'lsa
//   • kimga javob berilishini (yangi chatlar, kontaktlarsiz) Telegram sozlamasi o'zi cheklaydi
// Matn — Anas tasdiqlagan qolip (2026-12-08); havola — Tarnov e'loni anketasi (a_HMXT37_tg — tg avto-ariza).

const tg = require('./telegram');
const BizChat = require('../models/BizChat');
const { guessRole } = require('../data/roles');

const ANKETA_PAYLOAD = 'a_HMXT37_tg';

// Kirill lavozim nomlari (matn kirillda). Avval e'londagi aniq lavozimlar, keyin umumiy guessRole.
const EXTRA = [
  [/zal\s*menej|зал\s*менедж|зал\s*менеж/i, 'Зал менежери'],
  [/salat|салат/i, 'Салатчи'],
  [/rekrut|рекрут|\bhr\b|кадр/i, 'Рекрутер'],
  [/runner|раннер|ranner/i, 'Раннер']
];
const CYR = { ofitsiant: 'Официант', barmen: 'Бармен', xostess: 'Хостес', oshpaz: 'Ошпаз', kassir: 'Кассир',
  menejer: 'Менежер', administrator: 'Администратор', operator: 'Оператор', sotuvchi: 'Сотувчи' };

function roleOf(text) {
  const t = String(text || '');
  for (const [re, label] of EXTRA) if (re.test(t)) return label;
  const k = guessRole(t);
  return k ? (CYR[k] || '') : '';
}

// Toshkent vaqti (UTC+5) bo'yicha salom
function greeting(now = new Date()) {
  const h = (now.getUTCHours() + 5) % 24;
  if (h >= 5 && h < 11) return 'Хайрли тонг';
  if (h >= 18 && h < 23) return 'Хайрли кеч';
  return 'Ассалому алайкум';
}

const esc = s => String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// Ism: Telegram profilidagi birinchi ism; harfi bo'lmasa (faqat emoji/belgi) — ismsiz
function nameOf(from) {
  const n = String((from && from.first_name) || '').trim().split(/\s+/)[0] || '';
  return /\p{L}/u.test(n) ? n.slice(0, 40) : '';
}

function text({ name, role, link, now }) {
  return [
    `${greeting(now)}${name ? ', ' + esc(name) : ''}! 👋`,
    role ? `${esc(role)} вакансиясига ёзганингиз учун раҳмат.` : 'Вакансиямизга ёзганингиз учун раҳмат.',
    '',
    'Анкетасиз ариза кўриб чиқилмайди — битта қадам қолди:',
    '',
    `👉 <a href="${link}">Анкетани тўлдириш</a>`,
    '',
    '✅ 3 дақиқа, телефондан',
    '✅ Резюме шарт эмас',
    '✅ Анкетангизни кўриб, ўзимиз боғланамиз'
  ].join('\n');
}

// Ulanish ma'lumoti (egasi, yoqilganmi, javob huquqi) — 10 daqiqa xotirada
const CONN = new Map();
async function connection(id) {
  const c = CONN.get(id);
  if (c && Date.now() - c.at < 10 * 60 * 1000) return c.v;
  const v = await tg.call(tg.platformToken(), 'getBusinessConnection', { business_connection_id: id });
  CONN.set(id, { v, at: Date.now() });
  return v;
}
function remember(conn) { if (conn && conn.id) CONN.set(conn.id, { v: conn, at: Date.now() }); }
const canReply = c => !!(c && c.is_enabled !== false && (c.can_reply || (c.rights && c.rights.can_reply)));

/** business_connection yangilanishi: ulandi/uzildi — xotiraga va agentlik adminiga xabar */
async function onConnection(conn) {
  remember(conn);
  try {
    const ag = await require('../models/Restaurant').findOne({ kind: 'agency', 'telegram.adminChatId': { $nin: ['', null] }, active: { $ne: false } }, 'telegram').lean();
    const chat = ag && ag.telegram && ag.telegram.adminChatId;
    if (!chat) return;
    const who = conn.user ? (conn.user.username ? '@' + conn.user.username : conn.user.first_name || '') : '';
    const line = conn.is_enabled === false ? `⏸ Avtomatik javob o'chirildi (${who})`
      : canReply(conn) ? `✅ Avtomatik javob ulandi: ${who}. Yangi yozganlarga bot shu akkaunt nomidan bir marta javob beradi.`
      : `⚠️ Bot ${who} akkauntiga ulandi, lekin "xabarlarga javob berish" ruxsati berilmagan — Telegram Business -> Chatbotlar'da yoqing.`;
    await tg.sendMessage(tg.platformToken(), chat, line).catch(() => {});
  } catch (e) { console.error('[BIZ] ulanish xabari:', e.message); }
}

/**
 * business_message: suhbatdosh yozsa — bir marta shaxsiy javob; egasi yozsa — suhbat belgilanadi (bot jim).
 * @returns {Promise<string>} natija (test va log uchun): 'replied' | 'owner' | 'skip:<sabab>'
 */
async function onMessage(msg, { delayMs = 2500, now = new Date() } = {}) {
  const connId = msg && msg.business_connection_id;
  if (!connId || !msg.chat || msg.chat.type !== 'private' || !msg.from) return 'skip:shape';
  let conn;
  try { conn = await connection(connId); } catch (e) { console.error('[BIZ] ulanish olinmadi:', e.message); return 'skip:conn'; }
  const ownerId = String((conn.user && conn.user.id) || conn.user_chat_id || '');
  const chatId = String(msg.chat.id);

  // Egasi o'zi yozdi — shu suhbatda bot endi aralashmaydi
  if (ownerId && String(msg.from.id) === ownerId) {
    await BizChat.updateOne({ connectionId: connId, chatId }, { $set: { ownerAt: now, ownerId }, $setOnInsert: { createdAt: now } }, { upsert: true });
    return 'owner';
  }
  if (msg.from.is_bot) return 'skip:bot';
  if (!canReply(conn)) return 'skip:rights';

  // Bitta suhbat — bitta javob (noyob indeks poyga holatida ham ikkinchisini to'xtatadi)
  if (await BizChat.exists({ connectionId: connId, chatId })) return 'skip:seen';
  const first = String(msg.text || msg.caption || '').trim();
  const role = roleOf(first);
  try {
    await BizChat.create({ connectionId: connId, chatId, ownerId, name: nameOf(msg.from), username: msg.from.username || '',
      firstText: first.slice(0, 200), role, createdAt: now });
  } catch (e) { if (e.code === 11000) return 'skip:seen'; throw e; }

  const link = `https://t.me/${await tg.platformUsername()}?start=${ANKETA_PAYLOAD}`;
  try {
    if (delayMs) {
      // Bir zum "yozmoqda..." — tirik odamdek, darhol emas
      await tg.call(tg.platformToken(), 'sendChatAction', { business_connection_id: connId, chat_id: chatId, action: 'typing' }).catch(() => {});
      await new Promise(r => setTimeout(r, delayMs));
    }
    await tg.sendMessage(tg.platformToken(), chatId, text({ name: nameOf(msg.from), role, link, now }),
      { business_connection_id: connId, parse_mode: 'HTML' });
    await BizChat.updateOne({ connectionId: connId, chatId }, { $set: { repliedAt: new Date() } });
    return 'replied';
  } catch (e) {
    console.error('[BIZ] javob ketmadi:', e.message);
    await BizChat.updateOne({ connectionId: connId, chatId }, { $set: { error: String(e.message).slice(0, 200) } });
    return 'skip:send';
  }
}

module.exports = { onConnection, onMessage, text, roleOf, greeting, nameOf, _conn: CONN };
