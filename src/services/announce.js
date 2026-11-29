// ── TUGMALI E'LON: "📝 Anketa" tugmasi bilan post (2026-11-29) ─────────────
// Anas: "Telegramga e'lon berganimda pastda Anketa degan tugma bo'lsin, bossa botga kirsin."
// Telegram qoidasi: post ostidagi tugma faqat BOT yuborgan xabarda bo'ladi. Shuning uchun:
//   1. Agentlik admini botga e'lonni yuboradi (rasm/video + matn, matn, yoki forward). Matnli
//      e'lon uchun avval /elon (oddiy matn admin chatida — nomzod qidiruvi).
//   2. Bot o'sha xabarni copyMessage bilan ostida "📝 Anketa" tugmasi bilan qaytaradi —
//      tugma t.me/<bot>?start=a_<kod>_tg (umumiy anketa) yoki v_<vakansiya>_tg.
//   3. Boshqaruv xabari: anketani vakansiyaga bog'lash, "Kanalga joylash" (bot kanal admini —
//      Restaurant.telegram.jobChannel), "Boshqa chatga yuborish" (inline rejim: istalgan guruh,
//      kanal, odam — post tugmasi bilan boradi; BotFather /setinline yoqilgan bo'lsa).
// Albomga (bir nechta rasm) Telegram tugma qo'ymaydi — faqat birinchi rasm olinadi.

const crypto = require('crypto');
const Announcement = require('../models/Announcement');
const Restaurant = require('../models/Restaurant');
const Vacancy = require('../models/Vacancy');
const tg = require('./telegram');
const survey = require('./survey');
const testMode = require('./testMode');
const jobPost = require('./jobPost');

const BTN = '📝 Anketa';
const WAIT_MS = 15 * 60e3;
const waitFor = new Map();        // chatId -> ts: /elon dan keyingi xabar e'lon
const groupsSeen = new Map();     // media_group_id -> ts: albomning faqat 1-xabari
const html = s => String(s == null ? '' : s).replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
const CMD = /^\/(elon|e'lon|post)(@\w+)?$/i;

const newId = () => Array.from(crypto.randomBytes(6), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

// Bot inline so'rovlarni qabul qiladimi (BotFather /setinline) — 10 daqiqa kesh
let inlineCache = { at: 0, ok: false };
async function inlineOn() {
  if (Date.now() - inlineCache.at < 10 * 60e3) return inlineCache.ok;
  try { inlineCache = { at: Date.now(), ok: !!(await tg.getMe(tg.platformToken())).supports_inline_queries }; }
  catch (e) { inlineCache = { at: Date.now() - 9 * 60e3, ok: false }; }
  return inlineCache.ok;
}

/** Agentlik admini (test rejimida emas) bo'lsa — agentlik, aks holda null */
async function adminAgency(chatId) {
  const ag = await Restaurant.findOne({ 'telegram.adminChatId': String(chatId), active: true }).lean();
  if (!ag) return null;
  return (await testMode.modeOf(String(chatId))) === 'admin' ? ag : null;
}

/** Xabar e'lonmi — DB'siz tez tekshiruv (har xabarda chaqiriladi) */
function kindOf(msg, chatId) {
  if (!msg || msg.reply_to_message) return '';
  const t = String(msg.text || '').trim();
  if (CMD.test(t)) return 'cmd';
  if (msg.photo || msg.video || msg.animation) return 'media';
  if (msg.forward_origin || msg.forward_date) return 'fwd';
  const w = waitFor.get(String(chatId));
  if (w && Date.now() - w < WAIT_MS) {
    if (t.startsWith('/')) { waitFor.delete(String(chatId)); return ''; }
    if (t) return 'wait';
    if (msg.document || msg.sticker || msg.voice || msg.video_note) return 'bad';
  }
  return '';
}

async function anketaLink(e, channel) {
  const bot = await tg.platformUsername();
  if (e.vacancyId) return tg.deepLink(bot, survey.payloadFor({ vacancyId: e.vacancyId, channel }));
  const s = await survey.ensureDefault(e.agencyId);
  return tg.deepLink(bot, survey.payloadFor({ code: s.code, channel }));
}
const kb = url => ({ inline_keyboard: [[{ text: BTN, url }]] });

function postUrl(chat, msgId) {
  const c = String(chat);
  if (c.startsWith('@')) return `https://t.me/${c.slice(1)}/${msgId}`;
  if (/^-100\d+$/.test(c)) return `https://t.me/c/${c.slice(4)}/${msgId}`;
  return '';
}

async function openVacancies(agencyId) {
  return Vacancy.find({ agencyId, status: 'open', listed: { $ne: false }, isTest: { $ne: true } }, 'id title')
    .sort({ updatedAt: -1 }).limit(5).lean();
}

// ── Boshqaruv xabari: anketa qaysi, qayerga joylash ──
async function control(e, ag) {
  const chat = jobPost.normChannel(jobPost.channelOf(ag));
  const title = (ag.telegram && ag.telegram.jobChannelTitle) || chat;
  const vacs = await openVacancies(e.agencyId);
  const cur = e.vacancyId && (vacs.find(v => v.id === e.vacancyId) || await Vacancy.findOne({ agencyId: e.agencyId, id: e.vacancyId }, 'id title').lean());
  const inChannel = chat && (e.posts || []).find(p => p.chatId === chat);
  const inline = await inlineOn();

  const lines = ['✅ <b>E\'lon tayyor</b> — yuqorida, ostida «' + BTN + '» tugmasi bilan.',
    'Bosgan odam botga kiradi va anketa boshlanadi.', '',
    'Anketa: <b>' + (cur ? html(cur.title) : 'umumiy') + '</b>' + (cur ? ' — ariza shu vakansiyaga tushadi' : ' — lavozimni nomzod o\'zi tanlaydi')];
  if (inChannel) lines.push('', '📢 Kanalga joylandi: ' + html(inChannel.url || title));
  else if (!chat) lines.push('', 'Kanal ulanmagan: panel → Vakansiyalar → «Kanal» (bot kanalda admin bo\'lsin).');
  if (!inline) lines.push('', 'Boshqa guruh yoki kanalga: yuqoridagi xabarni <b>forward</b> qiling — tugmasi bilan boradi.' +
    ' «Forwarded» yozuvisiz yuborish uchun BotFather → /setinline → @' + html(await tg.platformUsername().catch(() => 'bot')) + ' ni yoqing.');

  const rows = [];
  if (chat && !inChannel) rows.push([{ text: '📢 Kanalga joylash — ' + String(title).slice(0, 28), callback_data: `el:ch:${e.id}` }]);
  if (inline) rows.push([{ text: '↗️ Boshqa chatga yuborish', switch_inline_query: e.id }]);
  if (vacs.length) {
    rows.push([{ text: (e.vacancyId ? '' : '✓ ') + 'Umumiy anketa', callback_data: `el:v:${e.id}:-` }]);
    vacs.forEach(v => rows.push([{ text: (v.id === e.vacancyId ? '✓ ' : '') + 'Anketa: ' + String(v.title || '').slice(0, 40), callback_data: `el:v:${e.id}:${v.id}` }]));
  }
  return { text: lines.join('\n'), opts: { parse_mode: 'HTML', reply_markup: { inline_keyboard: rows } } };
}

async function create(ag, msg, chatId) {
  const token = tg.platformToken();
  const media = msg.photo ? ['photo', msg.photo[msg.photo.length - 1].file_id]
    : msg.video ? ['video', msg.video.file_id] : msg.animation ? ['animation', msg.animation.file_id] : ['text', ''];
  const e = await Announcement.create({
    id: newId(), agencyId: ag.id, chatId, srcMsgId: msg.message_id, kind: media[0], fileId: media[1],
    text: String(msg.text || msg.caption || ''), entities: msg.entities || msg.caption_entities || null
  });
  let prev;
  try {
    prev = await tg.call(token, 'copyMessage', { chat_id: chatId, from_chat_id: chatId, message_id: msg.message_id,
      reply_markup: kb(await anketaLink(e, 'tg')) });
  } catch (err) {
    await Announcement.deleteOne({ id: e.id });
    await tg.sendMessage(token, chatId, 'E\'lonni ko\'chirib bo\'lmadi: ' + err.message +
      (/protect|copy/i.test(err.message) ? '\nKanal postni nusxalashni taqiqlagan — matnni o\'zingiz yuboring.' : ''));
    return;
  }
  e.previewMsgId = prev && prev.message_id;
  const c = await control(e, ag);
  if (msg.media_group_id) c.text += '\n\n⚠️ Albomga (bir nechta rasm) Telegram tugma qo\'ymaydi — faqat birinchi rasm olindi.';
  const sent = await tg.sendMessage(token, chatId, c.text, c.opts);
  await Announcement.updateOne({ id: e.id }, { $set: { previewMsgId: e.previewMsgId, ctlMsgId: sent && sent.message_id } });
}

/** Webhook xabari: e'lon bo'lsa — bajaradi va true; aks holda false (oddiy yo'l davom etadi) */
async function onMessage({ msg, chatId }) {
  const k = kindOf(msg, chatId);
  if (!k) return false;
  const ag = await adminAgency(chatId);
  if (!ag) return false;
  const token = tg.platformToken();
  if (k === 'cmd') {
    waitFor.set(String(chatId), Date.now());
    await tg.sendMessage(token, chatId, 'E\'lonni yuboring: rasm yoki video izohi bilan, yoki oddiy matn. ' +
      'Kanaldagi postni forward qilsangiz ham bo\'ladi.\n\nBot uni ostida «' + BTN + '» tugmasi bilan qaytaradi.');
    return true;
  }
  if (k === 'bad') {
    await tg.sendMessage(token, chatId, 'Bu turdagi xabarga tugma qo\'yib bo\'lmaydi. Rasm, video yoki matn yuboring.');
    return true;
  }
  if (msg.media_group_id) {
    const seen = groupsSeen.get(msg.media_group_id);
    groupsSeen.set(msg.media_group_id, Date.now());
    if (groupsSeen.size > 200) for (const [g, at] of groupsSeen) if (Date.now() - at > 3600e3) groupsSeen.delete(g);
    if (seen) return true;
  }
  waitFor.delete(String(chatId));
  await create(ag, msg, String(chatId));
  return true;
}

/** "el:..." tugmalari. true — bu callback shu yerniki edi */
async function onCallback(cq) {
  const data = String(cq.data || '');
  if (!data.startsWith('el:')) return false;
  const token = tg.platformToken();
  const chatId = String(cq.message && cq.message.chat && cq.message.chat.id);
  const answer = (t, alert) => tg.answerCallback(token, cq.id, t || '', !!alert).catch(() => {});
  const [, op, id, arg] = data.split(':');
  const e = await Announcement.findOne({ id, chatId });
  const ag = e && await adminAgency(chatId);
  if (!e || !ag) { await answer('E\'lon topilmadi', true); return true; }

  if (op === 'v') {
    const vid = arg === '-' ? '' : String(arg || '');
    if (vid && !(await Vacancy.exists({ agencyId: e.agencyId, id: vid }))) { await answer('Vakansiya topilmadi', true); return true; }
    e.vacancyId = vid;
    await Announcement.updateOne({ id: e.id }, { $set: { vacancyId: vid } });
    if (e.previewMsgId) await tg.call(token, 'editMessageReplyMarkup', { chat_id: chatId, message_id: e.previewMsgId,
      reply_markup: kb(await anketaLink(e, 'tg')) }).catch(() => {});
  } else if (op === 'ch') {
    const chat = jobPost.normChannel(jobPost.channelOf(ag));
    if (!chat) { await answer('Kanal ulanmagan: panel → Vakansiyalar → «Kanal»', true); return true; }
    // Band qilamiz — ikki bosish ikki post bermasin
    const claimed = await Announcement.findOneAndUpdate({ id: e.id, 'posts.chatId': { $ne: chat } },
      { $push: { posts: { chatId: chat, msgId: null, url: '', at: new Date() } } }, { returnDocument: 'after' });
    if (!claimed) { await answer('Bu kanalga allaqachon joylangan'); return true; }
    let sent;
    try {
      sent = await tg.call(token, 'copyMessage', { chat_id: chat, from_chat_id: chatId,
        message_id: e.srcMsgId || e.previewMsgId, reply_markup: kb(await anketaLink(e, 'vakuz')) });
    } catch (err) {
      await Announcement.updateOne({ id: e.id }, { $pull: { posts: { chatId: chat } } });
      await answer('Kanalga chiqmadi: ' + (err.fatal ? 'bot kanalda «Xabar joylash» huquqli admin emas' : err.message), true);
      return true;
    }
    const url = postUrl(chat, sent && sent.message_id);
    await Announcement.updateOne({ id: e.id, 'posts.chatId': chat }, { $set: { 'posts.$.msgId': sent && sent.message_id, 'posts.$.url': url } });
    e.posts = [{ chatId: chat, msgId: sent && sent.message_id, url }];
  } else { await answer(); return true; }

  await answer(op === 'ch' ? '📢 Kanalga joylandi' : '✓');
  const c = await control(e, ag);
  if (e.ctlMsgId) await tg.editMessageText(token, chatId, e.ctlMsgId, c.text, c.opts).catch(() => {});
  return true;
}

/** Inline so'rov (@bot <kod> — istalgan chatda): admin e'lonlari tugmasi bilan */
async function onInline(iq) {
  const token = tg.platformToken();
  const from = String(iq.from && iq.from.id);
  const ag = await Restaurant.findOne({ 'telegram.adminChatId': from, active: true }, 'id').lean();
  let results = [];
  if (ag) {
    const q = String(iq.query || '').trim().toUpperCase();
    const list = q ? await Announcement.find({ agencyId: ag.id, chatId: from, id: q }).lean()
      : await Announcement.find({ agencyId: ag.id, chatId: from }).sort({ createdAt: -1 }).limit(10).lean();
    for (const e of list) {
      const markup = kb(await anketaLink(e, 'tg'));
      const desc = e.text.replace(/\s+/g, ' ').slice(0, 90);
      const head = desc.slice(0, 40) || 'E\'lon';
      const ents = e.entities || undefined;
      if (e.kind === 'photo') results.push({ type: 'photo', id: e.id, photo_file_id: e.fileId, title: head, description: desc,
        caption: e.text, caption_entities: ents, reply_markup: markup });
      else if (e.kind === 'video') results.push({ type: 'video', id: e.id, video_file_id: e.fileId, title: head, description: desc,
        caption: e.text, caption_entities: ents, reply_markup: markup });
      else if (e.kind === 'animation') results.push({ type: 'mpeg4_gif', id: e.id, mpeg4_file_id: e.fileId, title: head,
        caption: e.text, caption_entities: ents, reply_markup: markup });
      else if (e.text) results.push({ type: 'article', id: e.id, title: head, description: desc, reply_markup: markup,
        input_message_content: { message_text: e.text, entities: ents, link_preview_options: { is_disabled: true } } });
    }
  }
  await tg.call(token, 'answerInlineQuery', { inline_query_id: iq.id, results, cache_time: 0, is_personal: true }).catch(err =>
    console.error('[EL] inline:', err.message));
}

module.exports = { onMessage, onCallback, onInline, kindOf, BTN, _reset: () => { waitFor.clear(); groupsSeen.clear(); inlineCache = { at: 0, ok: false }; } };
