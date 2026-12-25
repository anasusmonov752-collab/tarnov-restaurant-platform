// ── TELEGRAM BOT API ─────────────────────────────────────────
// Kutubxona ishlatilmaydi — bizga atigi bir nechta metod kerak va Node 18+
// da `fetch` tayyor. Suhbat holati kerak bo'lganda (bot screening, suhbat
// belgilash) grammY qo'shiladi; hozir ortiqcha bog'liqlik bo'lardi.

const API = 'https://api.telegram.org/bot';

// Telegram xabar uzunligi chegarasi
const MAX_LEN = 4096;

// Nomzod botni bloklagan yoki chat o'chirilgan — qayta urinish befoyda
const FATAL_CODES = [400, 403];

class TelegramError extends Error {
  constructor(message, code, fatal) {
    super(message);
    this.code = code;
    this.fatal = fatal;   // true bo'lsa qayta urinilmaydi
  }
}

// 429 — Telegram "sekinroq" deydi va retry_after soniyani aytadi. Ilgari
// bu xato bo'lib qaytardi: adminga ketayotgan nomzod kartalari tsikli
// birinchi 429 da to'xtardi (2026-10-20 auditda topildi). Qisqa kutish
// (≤10 s) bo'lsa 2 martagacha qayta urinamiz; uzog'ida — xato.
async function call(token, method, payload, opts = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await callOnce(token, method, payload, opts);
    } catch (e) {
      const wait = e.code === 429 ? Number(e.retryAfter) || 1 : 0;
      if (!wait || wait > 10 || attempt >= 2) throw e;
      await new Promise(r => setTimeout(r, wait * 1000 + 200));
    }
  }
}

// Emoji va bezakli harflar (𝑨𝒍𝒊) ikki bo'lakdan iborat. Matn yoki ism slice() bilan kesilganda yarmi qolsa, Telegram
// butun xabarni rad etadi: "text must be encoded in UTF-8" — odam /start bosib JAVOBSIZ qolardi (2026-12-25, jonli).
// Shuning uchun yarim belgi shu yerda — har bir so'rovda, bitta joyda — olib tashlanadi.
const HALF = /\p{Surrogate}/gu;
const whole = s => s.replace(HALF, '');
const wholeJson = v => JSON.stringify(v, (k, x) => (typeof x === 'string' ? whole(x) : x));

// file — {field, name, type, data: Buffer}: fayl bilan (multipart) yuborish; qolgan
// maydonlar forma qatori bo'ladi (obyektlar — JSON). Har urinishda forma qaytadan yig'iladi.
function requestInit(payload, file) {
  if (!file) {
    return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: wholeJson(payload || {}) };
  }
  const fd = new FormData();
  for (const [k, v] of Object.entries(payload || {})) {
    if (v === undefined || v === null) continue;
    fd.append(k, typeof v === 'object' ? wholeJson(v) : whole(String(v)));
  }
  fd.append(file.field, new Blob([file.data], { type: file.type }), file.name);
  return { method: 'POST', body: fd };
}

async function callOnce(token, method, payload, { timeoutMs = 15000, file } = {}) {
  if (!token) throw new TelegramError('Bot tokeni sozlanmagan', 0, true);

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let res, body;
  try {
    res = await fetch(`${API}${token}/${method}`, { ...requestInit(payload, file), signal: ctl.signal });
    body = await res.json().catch(() => ({}));
  } catch (e) {
    throw new TelegramError(
      e.name === 'AbortError' ? 'Telegram javob bermadi (timeout)' : e.message,
      0, false                     // tarmoq xatosi — qayta urinish mumkin
    );
  } finally {
    clearTimeout(timer);
  }

  if (!body.ok) {
    const code = body.error_code || res.status;
    const err = new TelegramError(
      body.description || 'Telegram xatosi',
      code,
      FATAL_CODES.includes(code)
    );
    err.retryAfter = body.parameters && body.parameters.retry_after;
    // 403 shaxsiy chatda — odam botni bloklagan. Nomzod BITTA joyda belgilanadi (har yuboruvchi
    // o'zi qilmaydi): smena/ish xabarlari ro'yxatida u boshqalarning o'rnini egallamasin.
    // Qaytib yozsa — routes/telegram.js 'linked' ga qaytaradi.
    if (code === 403 && payload && /^\d+$/.test(String(payload.chat_id || ''))) {
      try {
        require('../models/Candidate').updateMany({ tgChatId: String(payload.chat_id), tgState: 'linked' },
          { $set: { tgState: 'blocked' } }).catch(() => {});
      } catch { /* model yuklanmagan (test) */ }
    }
    throw err;
  }
  return body.result;
}

// Matnni Telegram chegarasiga moslaymiz (4096 belgi)
function clamp(text) {
  const t = String(text == null ? '' : text);
  return t.length > MAX_LEN ? t.slice(0, MAX_LEN - 1) + '…' : t;
}

// ── Metodlar ──

function getMe(token) {
  return call(token, 'getMe');
}

// Shaxsiy chat ma'lumoti (profil rangi: profile_accent_color_id) — services/profileStyle
function getChat(token, chatId) {
  return call(token, 'getChat', { chat_id: chatId });
}

async function sendMessage(token, chatId, text, opts = {}) {
  return call(token, 'sendMessage', {
    chat_id: chatId,
    text: clamp(text),
    disable_web_page_preview: true,
    ...opts
  });
}

// Joy (xaritali kartochka): Telegram o'zi xarita ko'rsatadi, kattalashtiriladi, yo'l topiladi
async function sendVenue(token, chatId, { lat, lng, title, address }, opts = {}) {
  return call(token, 'sendVenue', {
    chat_id: chatId, latitude: lat, longitude: lng,
    title: String(title || '').slice(0, 64) || 'Ish joyi', address: String(address || '').slice(0, 120) || 'Toshkent',
    ...opts
  });
}

// Rasm + izoh (izoh ≤ 1024 belgi). photo — URL yoki file_id. firstTouch: brendli birinchi xabar
async function sendPhoto(token, chatId, photo, caption, opts = {}) {
  return call(token, 'sendPhoto', { chat_id: chatId, photo, caption: String(caption || '').slice(0, 1024), ...opts });
}
// Rasmli xabarning izohini (va tugmalarini) yangilash — editMessageText rasmli xabarda ishlamaydi
async function editMessageCaption(token, chatId, messageId, caption, opts = {}) {
  return call(token, 'editMessageCaption', { chat_id: chatId, message_id: messageId, caption: String(caption || '').slice(0, 1024), ...opts });
}
// Rasmning o'zini almashtirish (masalan, til o'zgarganda) — media: {type:'photo', media, caption, parse_mode}
async function editMessageMedia(token, chatId, messageId, media, opts = {}) {
  return call(token, 'editMessageMedia', { chat_id: chatId, message_id: messageId, media, ...opts });
}

// ── O'ZIMIZNING RASMLAR (public/img) ──
// Telegram'ga URL berilsa, rasmni u serverimizdan O'ZI yuklab oladi — bepul Render'da bu
// ishonchsiz (2026-11-17 jonli: "failed to get HTTP URL content", 6–11 s kutib, tugma
// bosilgani "ishlamadi"). Shuning uchun faylni o'zimiz yuklaymiz (multipart), javobdagi
// file_id xotirada qoladi — keyingi safar bayt emas, file_id ketadi (deploy'da yangilanadi).
const path = require('path');
const fs = require('fs');
const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');
const LOCAL_PHOTO = /^img\/[\w.-]+\.(jpe?g|png)$/;
const STALE_FILE = /file|identifier|media/i;       // eskirgan/yaroqsiz file_id
const photoIds = new Map();

function localKey(photo) {
  const key = String(photo || '').replace(/^\/+/, '').replace(/[?#].*$/, '');
  if (!LOCAL_PHOTO.test(key)) throw new TelegramError('Rasm yo\'li noto\'g\'ri: ' + key, 0, true);
  return key;
}
function keepPhoto(key, msg) {
  const p = msg && msg.photo;
  if (p && p.length) photoIds.set(key, p[p.length - 1].file_id);
  return msg;
}
async function photoFile(key) {
  return { field: 'photo', name: path.basename(key), type: key.endsWith('.png') ? 'image/png' : 'image/jpeg',
    data: await fs.promises.readFile(path.join(PUBLIC_DIR, key)) };
}

/** Bizning rasm ('img/bot-welcome-uz.jpg' — public/ ichidagi yo'l) + izoh */
async function sendLocalPhoto(token, chatId, photo, caption, opts = {}) {
  const key = localKey(photo);
  const id = photoIds.get(key);
  if (id) {
    try { return keepPhoto(key, await sendPhoto(token, chatId, id, caption, opts)); }
    catch (e) { if (!STALE_FILE.test(e.message)) throw e; photoIds.delete(key); }
  }
  return keepPhoto(key, await call(token, 'sendPhoto',
    { chat_id: chatId, caption: String(caption || '').slice(0, 1024), ...opts },
    { file: await photoFile(key), timeoutMs: 30000 }));
}

/** Rasmli xabarning rasmini ham, izohini ham almashtirish (bizning rasm) */
async function editLocalPhoto(token, chatId, messageId, photo, caption, opts = {}) {
  const key = localKey(photo);
  const { parse_mode, ...rest } = opts;
  const media = m => ({ type: 'photo', media: m, caption: String(caption || '').slice(0, 1024), ...(parse_mode ? { parse_mode } : {}) });
  const id = photoIds.get(key);
  if (id) {
    try { return keepPhoto(key, await editMessageMedia(token, chatId, messageId, media(id), rest)); }
    catch (e) { if (!STALE_FILE.test(e.message)) throw e; photoIds.delete(key); }
  }
  return keepPhoto(key, await call(token, 'editMessageMedia',
    { chat_id: chatId, message_id: messageId, media: media('attach://photo'), ...rest },
    { file: await photoFile(key), timeoutMs: 30000 }));
}

// Bot kanal/guruhda kim (administrator, can_post_messages) — services/jobPost
function getChatMember(token, chatId, userId) {
  return call(token, 'getChatMember', { chat_id: chatId, user_id: userId });
}

// Ovozli xabarni file_id bo'yicha qayta yuborish (shu botga kelgan fayl).
// Arizachining ovozli tanishuvi mijozga — services/prescreen.
async function sendVoice(token, chatId, fileId, opts = {}) {
  return call(token, 'sendVoice', { chat_id: chatId, voice: fileId, ...opts });
}

// Inline tugma bosilganda Telegram javob kutadi. Javob bermasak,
// tugmada aylanuvchi soat ~30 soniya osilib qoladi.
async function answerCallback(token, callbackQueryId, text = '', showAlert = false) {
  return call(token, 'answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text: clamp(text),
    show_alert: showAlert
  });
}

// Amal bajarilgandan keyin eski xabarni yangilaymiz — tugmalar
// o'chadi, natija o'rniga yoziladi. Shunda takror bosilmaydi.
async function editMessageText(token, chatId, messageId, text, opts = {}) {
  return call(token, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: clamp(text),
    disable_web_page_preview: true,
    ...opts
  });
}

// "yozmoqda…" ko'rsatkichi. AI javobi bir necha soniya olganda bot
// o'lgandek tuyulmasligi uchun. ~5 soniyada o'chadi.
function sendChatAction(token, chatId, action = 'typing') {
  return call(token, 'sendChatAction', { chat_id: chatId, action });
}

// Yozuv maydoni yonidagi doimiy tugma. Faqat MIJOZ chatiga qo'yiladi:
// nomzod va admin uchun kabinet yo'q, ularda tugma chalg'itadi.
async function setChatMenuButton(token, chatId, text, url) {
  return call(token, 'setChatMenuButton', {
    chat_id: chatId,
    menu_button: { type: 'web_app', text, web_app: { url } }
  });
}
// Chatning menyu tugmasini Telegram standartiga qaytarish (Mini App'siz)
function resetChatMenuButton(token, chatId) {
  return call(token, 'setChatMenuButton', { chat_id: chatId, menu_button: { type: 'default' } });
}

function setWebhook(token, url, secret, { drop = true } = {}) {
  return call(token, 'setWebhook', {
    url,
    secret_token: secret,
    // callback_query SHART: Telegram bu ro'yxatda bo'lmagan turdagi
    // yangilanishni umuman yubormaydi. Avval faqat 'message' edi va
    // botdagi HAMMA inline tugma jim turardi — bosilardi-yu, server
    // bexabar qolardi. web_app tugmalari ishlagani chalg'itgan: ular
    // Telegram tomonida ochiladi, serverga bormaydi.
    // inline_query — tugmali e'lonni istalgan chatga yuborish (services/announce)
    // business_* — Telegram Business: Anas akkauntiga yozganlarga avtomatik javob (services/bizReply)
    allowed_updates: ['message', 'callback_query', 'inline_query', 'business_connection', 'business_message'],
    drop_pending_updates: drop
  });
}

/**
 * Webhook to'g'ri ro'yxatdan o'tganini kafolatlaydi — server har ishga
 * tushganda chaqiriladi.
 *
 * Nega kerak: allowed_updates Telegram TOMONIDA saqlanadi. Koddagi
 * ro'yxatni o'zgartirish yetarli emas, setWebhook qayta chaqirilishi
 * shart. Aks holda kod to'g'ri, bot esa jim — sababini topish qiyin.
 *
 * @returns {Promise<{ok:boolean, action:string, error?:string}>}
 */
async function ensureWebhook(baseUrl) {
  if (!isPlatformReady() || !baseUrl) return { ok: false, action: 'skip' };
  const url = `${String(baseUrl).replace(/\/+$/, '')}/api/tg/webhook/${platformSecret()}`;

  try {
    const info = await getWebhookInfo(platformToken());
    const allowed = info.allowed_updates || [];
    // Telegram bo'sh ro'yxatni "hammasi (chat_member'dan tashqari)" deb
    // tushunadi — shuning uchun bo'sh bo'lsa ham to'g'ri hisoblanadi.
    const hasCb = !allowed.length || ['callback_query', 'inline_query', 'business_connection', 'business_message'].every(t => allowed.includes(t));

    if (info.url === url && hasCb) return { ok: true, action: 'none' };

    // Manzil o'sha, faqat ro'yxat yangilanadi — navbatdagi xabarlar tashlanmasin
    await setWebhook(platformToken(), url, platformSecret(), { drop: info.url !== url });
    return { ok: true, action: info.url === url ? 'updated' : 'registered' };
  } catch (e) {
    return { ok: false, action: 'error', error: e.message };
  }
}

function deleteWebhook(token) {
  return call(token, 'deleteWebhook', { drop_pending_updates: true });
}

function getWebhookInfo(token) {
  return call(token, 'getWebhookInfo');
}

// Deep link: t.me/<bot>?start=<payload>
// Payload cheklovi — 64 belgi, faqat A-Z a-z 0-9 _ -
function deepLink(botUsername, payload) {
  return `https://t.me/${botUsername}?start=${payload}`;
}

// ── Fayl yuklab olish ────────────────────────────────────────
// Ovozli xabar uchun: getFile -> file_path -> yuklab olish.
// Telegram Bot API orqali 20 MB gacha fayl olish mumkin; ovozli xabar
// odatda bir necha yuz KB, shuning uchun chegara qo'yamiz.
const MAX_DOWNLOAD = 20 * 1024 * 1024;

async function getFileBase64(token, fileId, { maxBytes = MAX_DOWNLOAD } = {}) {
  const info = await call(token, 'getFile', { file_id: fileId });
  if (!info || !info.file_path) throw new TelegramError('Fayl topilmadi', 0, true);
  if (info.file_size && info.file_size > maxBytes) {
    throw new TelegramError('Fayl juda katta', 0, true);
  }

  const url = `https://api.telegram.org/file/bot${token}/${info.file_path}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 30000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new TelegramError('Fayl yuklanmadi: ' + res.status, res.status, false);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) throw new TelegramError('Fayl juda katta', 0, true);
    return { base64: buf.toString('base64'), bytes: buf.length, path: info.file_path };
  } catch (e) {
    if (e instanceof TelegramError) throw e;
    throw new TelegramError(e.name === 'AbortError' ? 'Fayl yuklash timeout' : e.message, 0, false);
  } finally {
    clearTimeout(timer);
  }
}

// ── PLATFORMA BOTI ───────────────────────────────────────────
// Bitta bot (TalentHub) barcha mijoz restoranlarga xizmat qiladi.
// Token muhit o'zgaruvchisida — bazada saqlanmaydi, API javoblarida
// chiqmaydi, mijoz admini uni ko'rmaydi.

function platformToken()  { return process.env.TELEGRAM_BOT_TOKEN || ''; }
function platformSecret() { return process.env.TELEGRAM_WEBHOOK_SECRET || ''; }
function isPlatformReady() { return !!(platformToken() && platformSecret()); }

// Username deep link uchun kerak. Env'da berilmasa getMe'dan olinadi
// va xotirada saqlanadi (jarayon qayta ishga tushsa qayta so'raladi).
let cachedUsername = process.env.TELEGRAM_BOT_USERNAME || '';
async function platformUsername() {
  if (cachedUsername) return cachedUsername;
  const me = await getMe(platformToken());
  cachedUsername = me.username;
  return cachedUsername;
}

module.exports = {
  call, getMe, getChat, getChatMember, sendMessage, sendVoice, sendPhoto, sendVenue, editMessageCaption, editMessageMedia,
  sendLocalPhoto, editLocalPhoto, answerCallback, editMessageText, setChatMenuButton, resetChatMenuButton, sendChatAction,
  setWebhook, ensureWebhook, deleteWebhook, getWebhookInfo, getFileBase64,
  deepLink, TelegramError, MAX_LEN,
  platformToken, platformSecret, platformUsername, isPlatformReady
};
