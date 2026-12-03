// Suhbatlar: nomzod <-> agentlik (BotMessage) — panelda ro'yxat, o'qish, javob (2026-12-03, Anas)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, router, sent = [];
const A = 'agNB';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Candidate', 'BotMessage', 'ChatThread', 'Client']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.sendMessage = async (tok, chat, text) => { sent.push({ chat, text }); return { message_id: 7 }; };
  router = require('../src/routes/chats');
  await M.Restaurant.create({ id: A, name: 'TalentHub', adminEmail: 'a@nb.uz', adminPassword: 'x'.repeat(10) });
  const old = new Date(Date.now() - 3600e3);
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Ergasheva Malika', desiredPosition: 'Ofitsiant', tgChatId: 'c1', tgState: 'linked', tgUnread: 2, tgLastMsgAt: new Date() },
    { id: 'k2', restaurantId: A, fullName: 'Karimov Javohir', tgChatId: 'c2', tgState: 'linked', tgUnread: 0, tgLastMsgAt: old },
    { id: 'k3', restaurantId: A, fullName: 'Yozmagan', tgChatId: 'c3', tgState: 'linked' }
  ]);
  await M.BotMessage.create([
    { id: 'm1', restaurantId: A, candidateId: 'k1', direction: 'in', text: 'Javob qachon?', createdAt: new Date(Date.now() - 60e3) },
    { id: 'm2', restaurantId: A, candidateId: 'k1', direction: 'in', text: 'Ish topildimi', createdAt: new Date() },
    { id: 'm3', restaurantId: A, candidateId: 'k2', direction: 'out', kind: 'system', text: 'Taklif', sentBy: 'system', createdAt: old }
  ]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

// guard'ni chetlab — oxirgi handler
function handler(method, pathTest) {
  const layer = router.stack.find(l => l.route && l.route.methods[method] && pathTest(l.route.path));
  const hs = layer.route.stack.map(s => s.handle);
  return hs[hs.length - 1];
}
const call = (h, req) => new Promise((resolve, reject) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, j }); } };
  h(Object.assign({ user: { restaurantId: A }, query: {}, params: {}, body: {} }, req), res, e => (e ? reject(e) : resolve({ code: 0 })));
});
const isNb = p => p instanceof RegExp && p.test('/nb%3Ak1/messages');

test('ro\'yxat: xabari bor nomzodlar (nb), javob kutayotgan tepada; unread filtri; nb yo\'li kodlangan id bilan ham', async () => {
  const list = handler('get', p => p === '/');
  const all = (await call(list, { query: {} })).j;
  assert.deepEqual(all.map(t => t.id), ['nb:k1', 'nb:k2'], 'k3 yozmagan — yo\'q');
  assert.equal(all[0].unread, 2);
  assert.equal(all[0].lastMsgText, 'Ish topildimi');
  assert.equal(all[0].lastMsgFrom, 'candidate');
  assert.equal(all[0].candidateName, 'Ergasheva Malika');
  assert.equal(all[1].lastMsgFrom, 'agency');
  const un = (await call(list, { query: { unread: '1' } })).j;
  assert.deepEqual(un.map(t => t.id), ['nb:k1']);
  const only = (await call(list, { query: { kind: 'nb' } })).j;
  assert.equal(only.length, 2);
  const cc = (await call(list, { query: { kind: 'cc' } })).j;
  assert.equal(cc.length, 0, 'mijoz suhbatlari filtrida nomzod yozishmasi yo\'q');
  assert.ok(/^\/nb(?::|%3A)/i.test('/nb%3Ak1/messages') && isNb(router.stack.find(l => l.route && isNb(l.route.path)).route.path));
});

test('o\'qish: xabarlar vaqt bo\'yicha, o\'qildi (tgUnread 0); avtomatik xabar — system', async () => {
  const get = handler('get', isNb);
  const r = (await call(get, { params: { 0: 'k1' } })).j;
  assert.deepEqual(r.messages.map(m => m.text), ['Javob qachon?', 'Ish topildimi']);
  assert.equal(r.messages[0].from, 'candidate');
  assert.equal((await M.Candidate.findOne({ id: 'k1' }).lean()).tgUnread, 0);
  const r2 = (await call(get, { params: { 0: 'k2' } })).j;
  assert.equal(r2.messages[0].kind, 'system');
  assert.equal((await call(get, { params: { 0: 'yoq' } })).code, 404);
});

test('javob: nomzodga Telegramda ketadi va BotMessage\'ga yoziladi; bo\'sh matn — 400', async () => {
  const post = handler('post', isNb);
  const r = await call(post, { params: { 0: 'k2' }, body: { text: 'Assalomu alaykum, arizangiz ko\'rib chiqilmoqda' } });
  assert.equal(r.j.ok, true);
  assert.deepEqual(sent.at(-1), { chat: 'c2', text: 'Assalomu alaykum, arizangiz ko\'rib chiqilmoqda' });
  const last = await M.BotMessage.findOne({ candidateId: 'k2', direction: 'out', sentBy: 'panel' }).lean();
  assert.ok(last);
  assert.equal((await call(post, { params: { 0: 'k2' }, body: { text: '  ' } })).code, 400);
});
