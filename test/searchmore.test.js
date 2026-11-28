// Mini App qidiruvi: "Yana ko'rsatish" (POST /search/:key/more) va kartada rasm/yosh (2026-11-28)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, R = {};
const A = 'agSM';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'SearchSession', 'Shortlist']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const ma = require('../src/routes/miniapp');
  const h = (p, m) => { const l = ma.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  R.search = h('/search', 'post'); R.more = h('/search/:key/more', 'post');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = (fn, req) => new Promise((resolve, reject) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
  fn(Object.assign({ params: {}, body: {}, query: {}, headers: {}, lang: 'uz', get: () => '' }, req), res, e => (e ? reject(e) : resolve({ code: 0 })));
});

test('qidiruv: 30 tadan keyin "Yana ko\'rsatish" — takrorsiz, seansga qo\'shiladi; rasm va yosh kartada', async () => {
  const client = await M.Client.create({ id: 'c1', agencyId: A, name: 'Rayhon', status: 'active', tgChatId: 'c100', credits: 3 });
  await M.Candidate.insertMany(Array.from({ length: 45 }, (_, i) => ({ id: 'k' + i, restaurantId: A, fullName: 'N ' + i,
    phone: '+99890000' + String(i).padStart(4, '0'), role: 'xostess', experienceYears: i % 7, age: 20 + (i % 10),
    hasPhoto: i % 2 === 0, location: 'Toshkent', fitScore: 100 - i })));
  const s = await call(R.search, { client, body: { criteria: { role: 'xostess' } } });
  assert.equal(s.j.candidates.length, 30);
  assert.equal(s.j.total, 45);
  assert.equal(s.j.candidates[0].hasPhoto, true, 'rasm belgisi kartada');
  assert.ok(s.j.candidates[0].age, 'yosh kartada');
  const m = await call(R.more, { client, params: { key: s.j.key }, body: { skip: 30, total: s.j.total } });
  assert.equal(m.j.candidates.length, 15);
  assert.equal(m.j.hasMore, false);
  const ids = new Set(s.j.candidates.map(c => c.id));
  assert.ok(m.j.candidates.every(c => !ids.has(c.id)), 'takror yo\'q');
  const ses = await M.SearchSession.findOne({ key: s.j.key }).lean();
  assert.equal(ses.candidateIds.length, 45);
  // Boshqa mijoz seansni davom ettira olmaydi
  const other = await M.Client.create({ id: 'c2', agencyId: A, name: 'X', status: 'active', tgChatId: 'c200' });
  const bad = await call(R.more, { client: other, params: { key: s.j.key }, body: {} });
  assert.equal(bad.code, 404);
});
