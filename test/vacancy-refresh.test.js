// ── "Vakansiya hali ochiqmi?" (services/vacancyRefresh, 2026-12-17) ──
// Yashirinishiga 2 kun qolganda yoki yashiringan bo'lsa — mijozga BITTA xabar; "Ha" — yana 14 kun, "Yopish" — yopiladi.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, vr, sent = [];
const A = 'agVK', DAY = 864e5;
// Seshanba 12:00 Toshkent (07:00 UTC) — kunduzi
const NOW = new Date(Date.UTC(2026, 11, 15, 7, 0));
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Vacancy', 'Application', 'Candidate']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat, text, opts }); return { message_id: 1 }; };
  vr = require('../src/services/vacancyRefresh');
  await M.Client.create([
    { id: 'c1', agencyId: A, name: 'Rayhon', status: 'active', tgChatId: 'c100' },
    { id: 'c2', agencyId: A, name: 'Potensial', status: 'active', tgChatId: 'c200', managed: true }
  ]);
  const V = (id, days, o = {}) => Object.assign({ id, agencyId: A, clientId: 'c1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open',
    confirmedAt: new Date(NOW.getTime() - days * DAY) }, o);
  await M.Vacancy.create([
    V('11111111-1111-4111-8111-111111111111', 13),                  // 1 kun qoldi — so'raladi
    V('22222222-2222-4222-8222-222222222222', 20),                  // allaqachon yashirin — so'raladi
    V('33333333-3333-4333-8333-333333333333', 5),                   // yangi — yo'q
    V('44444444-4444-4444-8444-444444444444', 13, { source: 'ext' }),     // tashqi — manba tekshiradi
    V('55555555-5555-4555-8555-555555555555', 13, { clientId: 'c2' })    // potensial mijoz — agentlik paneli
  ]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

test('kunduzi: yaqinlashgan va yashiringan vakansiyaga bittadan xabar; tashqi, yangi, potensial — yo\'q; takror yo\'q', async () => {
  const r = await vr.tick(NOW);
  assert.equal(r.asked, 2);
  assert.ok(sent.some(x => x.chat === 'c100' && /1 kundan keyin/.test(x.text)));
  assert.ok(sent.some(x => x.chat === 'c100' && /ko'rinmayapti/.test(x.text)));
  assert.ok(!sent.some(x => x.chat === 'c200'));
  assert.equal((await vr.tick(new Date(NOW.getTime() + 3600e3))).asked, 0, 'bir marta');
  assert.equal((await vr.tick(new Date(Date.UTC(2026, 11, 15, 18, 0)))).asked, 0, 'kechasi yo\'q');
});

test('"Ha, ochiq" — yana 14 kun; "Yopish" — yopiladi; begona chat — rad', async () => {
  const id1 = '11111111-1111-4111-8111-111111111111', id2 = '22222222-2222-4222-8222-222222222222';
  assert.equal((await vr.handleCallback({ data: 'vk:y:' + id1, chatId: 'c200' })).ok, false);
  const r = await vr.handleCallback({ data: 'vk:y:' + id1, chatId: 'c100' });
  assert.match(r.edit, /yana 14 kun/);
  assert.ok(Date.now() - new Date((await M.Vacancy.findOne({ id: id1 }).lean()).confirmedAt).getTime() < 60e3);
  const r2 = await vr.handleCallback({ data: 'vk:n:' + id2, chatId: 'c100' });
  assert.match(r2.edit, /yopildi/);
  assert.equal((await M.Vacancy.findOne({ id: id2 }).lean()).status, 'closed');
});
