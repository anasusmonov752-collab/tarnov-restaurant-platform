// ── Tugmali e'lon (services/announce): admin botga e'lon yuboradi -> "📝 Anketa" tugmali nusxa,
// vakansiyaga bog'lash, kanalga joylash (bir marta), inline orqali istalgan chatga. Haqiqiy webhook yo'li.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, hook, calls = [], msgId = 500, inlineOk = false;
const A = 'agEL', ADM = '7001';
const VID = '22222222-2222-4222-8222-222222222222';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Vacancy', 'Announcement', 'Survey', 'Client', 'Candidate']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.platformSecret = () => 's3';
  tg.platformUsername = async () => 'TalentHubUzBot';
  tg.ensureWebhook = async () => ({ ok: true, action: 'none' });
  tg.getMe = async () => ({ id: 42, username: 'TalentHubUzBot', supports_inline_queries: inlineOk });
  tg.call = async (tok, method, p) => { calls.push({ method, p }); return { message_id: ++msgId }; };
  tg.sendMessage = async (tok, chat, text, opts) => { calls.push({ method: 'sendMessage', p: Object.assign({ chat_id: chat, text }, opts) }); return { message_id: ++msgId }; };
  tg.editMessageText = async (tok, chat, id, text, opts) => { calls.push({ method: 'editMessageText', p: Object.assign({ chat_id: chat, message_id: id, text }, opts) }); return {}; };
  tg.answerCallback = async (tok, id, text) => { calls.push({ method: 'answerCallback', p: { text } }); return {}; };
  const r = require('../src/routes/telegram');
  const l = r.stack.find(x => x.route && x.route.path === '/webhook/:secret');
  hook = l.route.stack[l.route.stack.length - 1].handle;

  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'el@test.uz', adminPassword: 'secret1',
    telegram: { adminChatId: ADM, jobChannel: '@vakuz_test', jobChannelTitle: 'Vakansiya.uz' } });
  await M.Vacancy.create({ id: VID, agencyId: A, clientId: 'cl1', title: 'HR menejer, Sergeli', role: 'boshqa', status: 'open', listed: true });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

let uid = 1;
const send = update => new Promise((resolve, reject) => {
  const res = { json() { return this; }, status() { return this; } };
  hook({ params: { secret: 's3' }, body: Object.assign({ update_id: uid++ }, update), get: h => (h === 'X-Telegram-Bot-Api-Secret-Token' ? 's3' : 'test.local'),
    protocol: 'https', headers: {} }, res, e => (e ? reject(e) : resolve())).then(resolve, reject);
});
const msg = (o, chat = ADM) => ({ message: Object.assign({ message_id: ++msgId, chat: { id: Number(chat), type: 'private' }, from: { id: Number(chat) } }, o) });
const last = m => calls.filter(c => c.method === m).pop();
const btnUrl = c => c.p.reply_markup.inline_keyboard[0][0].url;

test('rasmli e\'lon -> tugmali nusxa (umumiy anketa) + boshqaruv; vakansiyaga bog\'lash; kanalga bir marta', async () => {
  calls = [];
  await send(msg({ photo: [{ file_id: 'small' }, { file_id: 'BIG' }], caption: 'Ishga taklif! HR menejer kerak', caption_entities: [{ type: 'bold', offset: 0, length: 12 }] }));
  const copy = last('copyMessage');
  assert.ok(copy, 'nusxa yuborildi');
  assert.equal(copy.p.chat_id, ADM);
  assert.equal(copy.p.reply_markup.inline_keyboard[0][0].text, '📝 Anketa');
  assert.match(btnUrl(copy), /^https:\/\/t\.me\/TalentHubUzBot\?start=a_[A-Z2-9]{6}_tg$/, 'umumiy anketa, manba tg');
  const e = await M.Announcement.findOne({ agencyId: A }).lean();
  assert.equal(e.kind, 'photo'); assert.equal(e.fileId, 'BIG'); assert.equal(e.text, 'Ishga taklif! HR menejer kerak');
  const ctl = last('sendMessage');
  assert.match(ctl.p.text, /E'lon tayyor/);
  assert.match(ctl.p.text, /forward/, 'inline o\'chiq — forward yo\'li aytiladi');
  const rows = ctl.p.reply_markup.inline_keyboard.flat();
  assert.ok(rows.some(b => b.callback_data === `el:ch:${e.id}`), 'kanalga joylash tugmasi');
  assert.ok(!rows.some(b => b.switch_inline_query != null), 'inline yoqilmagan — tugma yo\'q');
  assert.ok(rows.some(b => b.callback_data === `el:v:${e.id}:${VID}`), 'ochiq vakansiya tanlovi');

  // Vakansiyaga bog'lash — nusxadagi tugma v_<id>_tg ga o'zgaradi
  calls = [];
  await send({ callback_query: { id: 'q1', data: `el:v:${e.id}:${VID}`, from: { id: Number(ADM) }, message: { message_id: e.ctlMsgId, chat: { id: Number(ADM) } } } });
  const mk = last('editMessageReplyMarkup');
  assert.equal(mk.p.message_id, e.previewMsgId);
  assert.equal(btnUrl(mk), `https://t.me/TalentHubUzBot?start=v_${VID}_tg`);
  assert.match(last('editMessageText').p.text, /HR menejer, Sergeli/);

  // Kanalga — vakuz manbasi bilan; ikkinchi bosish yangi post bermaydi
  calls = [];
  const cb = { id: 'q2', data: `el:ch:${e.id}`, from: { id: Number(ADM) }, message: { message_id: e.ctlMsgId, chat: { id: Number(ADM) } } };
  await send({ callback_query: cb });
  const post = last('copyMessage');
  assert.equal(post.p.chat_id, '@vakuz_test');
  assert.equal(post.p.message_id, e.srcMsgId);
  assert.equal(btnUrl(post), `https://t.me/TalentHubUzBot?start=v_${VID}_vakuz`);
  const after1 = await M.Announcement.findOne({ id: e.id }).lean();
  assert.equal(after1.posts.length, 1);
  assert.match(after1.posts[0].url, /^https:\/\/t\.me\/vakuz_test\/\d+$/);
  assert.match(last('editMessageText').p.text, /Kanalga joylandi/);
  calls = [];
  await send({ callback_query: Object.assign({}, cb, { id: 'q3' }) });
  assert.equal(calls.filter(c => c.method === 'copyMessage').length, 0, 'ikki marta joylanmaydi');
});

test('oddiy matn — qidiruv (e\'lon emas); /elon dan keyin — e\'lon; begona odam e\'lon qila olmaydi', async () => {
  const announce = require('../src/services/announce');
  assert.equal(announce.kindOf({ text: 'ofitsiant kerak' }, ADM), '', 'oddiy matn e\'lon emas');
  calls = [];
  await send(msg({ text: '/elon' }));
  assert.match(last('sendMessage').p.text, /E'lonni yuboring/);
  const before = await M.Announcement.countDocuments({});
  await send(msg({ text: 'Kassir kerak, Chilonzor. Maosh 5 mln' }));
  assert.equal(await M.Announcement.countDocuments({}), before + 1);
  assert.equal((await M.Announcement.findOne({}).sort({ createdAt: -1 }).lean()).kind, 'text');

  // Admin bo'lmagan odamning rasmi — e'lon yaratilmaydi
  await send(msg({ photo: [{ file_id: 'p' }], caption: 'x' }, '9999'));
  assert.equal(await M.Announcement.countDocuments({}), before + 1);

  // Albom: faqat birinchi rasm
  const n = await M.Announcement.countDocuments({});
  await send(msg({ photo: [{ file_id: 'g1' }], caption: 'Albom', media_group_id: 'G1' }));
  await send(msg({ photo: [{ file_id: 'g2' }], media_group_id: 'G1' }));
  assert.equal(await M.Announcement.countDocuments({}), n + 1);
  assert.match(last('sendMessage').p.text, /Albom/);
});

test('inline: faqat admin o\'z e\'lonlarini ko\'radi, natijada tugma; inline yoqilsa boshqaruvda "Boshqa chatga" tugmasi', async () => {
  const announce = require('../src/services/announce');
  calls = [];
  await send({ inline_query: { id: 'iq1', from: { id: Number(ADM) }, query: '' } });
  const ans = last('answerInlineQuery');
  assert.ok(ans.p.results.length >= 3);
  const ph = ans.p.results.find(r => r.type === 'photo' && r.photo_file_id === 'BIG');
  assert.ok(ph, 'rasmli e\'lon');
  assert.equal(ph.reply_markup.inline_keyboard[0][0].text, '📝 Anketa');
  assert.ok(ans.p.results.some(r => r.type === 'article' && /Kassir kerak/.test(r.input_message_content.message_text)));

  calls = [];
  await send({ inline_query: { id: 'iq2', from: { id: 9999 }, query: '' } });
  assert.deepEqual(last('answerInlineQuery').p.results, [], 'begona odamga hech narsa');

  inlineOk = true; announce._reset();
  calls = [];
  await send(msg({ video: { file_id: 'VID1' }, caption: 'Video e\'lon' }));
  const rows = last('sendMessage').p.reply_markup.inline_keyboard.flat();
  const e = await M.Announcement.findOne({ fileId: 'VID1' }).lean();
  assert.ok(rows.some(b => b.switch_inline_query === e.id), 'boshqa chatga yuborish');
  assert.doesNotMatch(last('sendMessage').p.text, /forward/);
});
