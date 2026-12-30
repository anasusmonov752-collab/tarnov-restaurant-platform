// ── AI xarajati dollarda yoziladi; hisob yiqilsa ham ish to'xtamaydi ──
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), mongoose = require('mongoose'); let rs, s, A; const kim = { agencyId: 'a', clientId: 'c1' }, u = { input_tokens: 1000, cache_creation_input_tokens: 2000, cache_read_input_tokens: 10000, output_tokens: 500 };
before(async () => { s = require('../src/services/aiSarf'); A = require('../src/models/AiSarf'); });
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });
test('baza yo\'q bo\'lsa xato chiqmaydi; Sonnet narxi rasmiy narxga teng', async () => {
  await s.claude('claude-sonnet-5-6', u, kim); await s.claude('claude-sonnet-5-6', undefined, kim); assert.equal(+s.claudeUsd('claude-sonnet-5-6', u).toFixed(6), .013); assert.equal(s.claudeUsd('nomalum', u), 0);
});
test('kun, kompaniya va ish turi bo\'yicha yig\'iladi, boshqa agentlikniki aralashmaydi', async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server'); rs = await MongoMemoryServer.create(); await mongoose.connect(rs.getUri()); await A.syncIndexes();
  await Promise.all([s.claude('claude-sonnet-5-6', u, { ...kim, ish: 'laylo' }), s.claude('claude-sonnet-5-6', u, { ...kim, ish: 'laylo' }), s.claude('claude-sonnet-5-6', u, { agencyId: 'a', clientId: 'c2' }), s.ovoz(100, kim), s.eshitish(3600, kim), s.ovoz(100, { agencyId: 'b' })]);
  const h = await s.holat('a'); assert.deepEqual([h.ish.laylo.n, h.ish.laylo.usd, h.ish.nomzod.usd, h.ish.ovoz.kr, h.ish.eshitish.usd], [2, .026, .013, 100, .2]); assert.ok(h.mijoz.c1.usd > h.mijoz.c2.usd); assert.equal(h.bugun.n, h.oy.n); assert.equal(await A.countDocuments({ ish: 'laylo' }), 1);
});
