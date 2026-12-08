// Telegram Business avtomatik javob (2026-12-08): Anas akkauntiga yozgan odamga bot shu akkaunt nomidan BIR MARTA
// shaxsiy javob beradi (ism, vaqt, lavozim, anketa havolasi); egasi yozgan suhbatga aralashmaydi.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, sent = [], calls = [], hook, R = {};
const OWNER = 555, CONN = 'bc_1';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  R.BizChat = require('../src/models/BizChat'); await R.BizChat.syncIndexes();
  R.Restaurant = require('../src/models/Restaurant'); await R.Restaurant.syncIndexes();
  await R.Restaurant.create({ id: 'agB', name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'b@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true;
  tg.platformUsername = async () => 'TalentHubUzBot'; tg.ensureWebhook = async () => ({ ok: true });
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat: String(chat), text, opts: opts || {} }); return { message_id: 1 }; };
  tg.call = async (tok, method, payload) => {
    calls.push({ method, payload });
    if (method === 'getBusinessConnection') return { id: CONN, user: { id: OWNER, username: 'usmonvv99' }, user_chat_id: OWNER, is_enabled: true, rights: { can_reply: true } };
    return true;
  };
  const t = require('../src/routes/telegram');
  const l = t.stack.find(x => x.route && x.route.path === '/webhook/:secret');
  hook = l.route.stack[l.route.stack.length - 1].handle;
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const biz = require('../src/services/bizReply');
const m = (from, text, chat = from.id) => ({ business_connection_id: CONN, message_id: Math.floor(Math.random() * 1e6), chat: { id: chat, type: 'private' }, from, text, date: 1 });

test('lavozim kirill nomi bilan, salom vaqtga qarab, ism', () => {
  assert.equal(biz.roleOf('Официант керакми?'), 'Официант');
  assert.equal(biz.roleOf('salom, xostess ishiga'), 'Хостес');
  assert.equal(biz.roleOf('Zal menejeri vakansiyasi'), 'Зал менежери');
  assert.equal(biz.roleOf('salatchi kerakmi'), 'Салатчи');
  assert.equal(biz.roleOf('Ассалому алайкум'), '');
  assert.equal(biz.greeting(new Date('2026-12-08T03:00:00Z')), 'Хайрли тонг');     // 08:00 Toshkent
  assert.equal(biz.greeting(new Date('2026-12-08T09:00:00Z')), 'Ассалому алайкум'); // 14:00
  assert.equal(biz.greeting(new Date('2026-12-08T15:00:00Z')), 'Хайрли кеч');       // 20:00
  assert.equal(biz.nameOf({ first_name: 'Дилноза Каримова' }), 'Дилноза');
  assert.equal(biz.nameOf({ first_name: '🌸✨' }), '');
});

test('yangi suhbatdoshga bir marta shaxsiy javob, akkaunt nomidan (business_connection_id)', async () => {
  sent = [];
  const r = await biz.onMessage(m({ id: 701, first_name: 'Dilnoza <b>' }, 'Ofitsiant kerakmi?'), { delayMs: 0, now: new Date('2026-12-08T15:00:00Z') });
  assert.equal(r, 'replied');
  assert.equal(sent.length, 1);
  const s = sent[0];
  assert.equal(s.chat, '701');
  assert.equal(s.opts.business_connection_id, CONN);
  assert.equal(s.opts.parse_mode, 'HTML');
  assert.match(s.text, /^Хайрли кеч, Dilnoza! 👋/);
  assert.match(s.text, /Официант вакансиясига ёзганингиз учун раҳмат\./);
  assert.match(s.text, /<a href="https:\/\/t\.me\/TalentHubUzBot\?start=a_HMXT37_tg">Анкетани тўлдириш<\/a>/);
  // Takroriy xabar — jim
  assert.equal(await biz.onMessage(m({ id: 701, first_name: 'Dilnoza' }, 'javob bering'), { delayMs: 0 }), 'skip:seen');
  assert.equal(sent.length, 1);
  const row = await R.BizChat.findOne({ chatId: '701' }).lean();
  assert.ok(row.repliedAt); assert.equal(row.role, 'Официант');
});

test('egasi yozgan suhbatga bot aralashmaydi; lavozimsiz xabarga umumiy matn', async () => {
  sent = [];
  assert.equal(await biz.onMessage(m({ id: OWNER, first_name: 'Anas' }, 'Salom!', 702), { delayMs: 0 }), 'owner');
  assert.equal(await biz.onMessage(m({ id: 702, first_name: 'Sardor' }, 'Assalomu alaykum'), { delayMs: 0 }), 'skip:seen');
  assert.equal(sent.length, 0);
  assert.equal(await biz.onMessage(m({ id: 703, first_name: 'Akmal' }, 'Ассалому алайкум'), { delayMs: 0 }), 'replied');
  assert.match(sent[0].text, /Вакансиямизга ёзганингиз учун раҳмат\./);
});

test('webhook: business_message va business_connection yo\'naltiriladi', async () => {
  sent = [];
  const send = body => new Promise((resolve, reject) => {
    const res = { json() { return this; }, status() { return this; } };
    hook({ params: { secret: 's' }, body: { update_id: Math.floor(Math.random() * 1e9), ...body }, get: x => (x === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'),
      protocol: 'https', headers: {} }, res, e => (e ? reject(e) : resolve())).then(resolve, reject);
  });
  await send({ business_connection: { id: CONN, user: { id: OWNER, username: 'usmonvv99' }, user_chat_id: OWNER, is_enabled: true, rights: { can_reply: true }, date: 1 } });
  assert.match(sent.find(x => x.chat === '900').text, /Avtomatik javob ulandi: @usmonvv99/);
  sent = [];
  biz._conn.clear();
  // delayMs standart (2500) — webhook javobni kutmaydi, lekin test uchun tugashini kutamiz
  await send({ business_message: m({ id: 704, first_name: 'Nodira' }, 'xostess') });
  await new Promise(r => setTimeout(r, 2800));
  assert.equal(sent.filter(x => x.chat === '704').length, 1);
  assert.match(sent.find(x => x.chat === '704').text, /Хостес вакансиясига/);
  assert.ok(calls.some(c => c.method === 'sendChatAction' && c.payload.business_connection_id === CONN), '"yozmoqda..." ko\'rsatildi');
});
