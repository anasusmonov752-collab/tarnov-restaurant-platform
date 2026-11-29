// Nomzodlar ro'yxati (GET /api/recruitment): tartib va sahifalash serverda — MongoDB sort xotirasi (32 MB) chegarasisiz (2026-11-29)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, Candidate, list;
const A = 'agRL';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  Candidate = require('../src/models/Candidate');
  await Candidate.syncIndexes();
  const r = require('../src/routes/recruitment');
  const l = r.stack.find(x => x.route && x.route.path === '/' && x.route.methods.get);
  list = l.route.stack[l.route.stack.length - 1].handle;
  const t0 = Date.now();
  await Candidate.insertMany(Array.from({ length: 7 }, (_, i) => ({ id: 'c' + i, restaurantId: A, fullName: 'Nomzod ' + 'GDAFBEC'[i],
    experienceYears: i % 3, createdAt: new Date(t0 - i * 3600e3), fileData: 'x'.repeat(1000) })));
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = query => new Promise((resolve, reject) => {
  const h = {};
  const res = { setHeader(k, v) { h[k] = v; }, status() { return this; }, json(j) { resolve({ j, h }); } };
  list({ user: { restaurantId: A }, query }, res, e => (e ? reject(e) : resolve(null)));
});

test('tartib: yangi birinchi; sahifalash skip/limit va X-Has-More; og\'ir maydon qaytmaydi', async () => {
  const a = await call({ limit: '3' });
  assert.deepEqual(a.j.map(c => c.id), ['c0', 'c1', 'c2']);
  assert.equal(a.h['X-Has-More'], '1');
  assert.equal(a.j[0].fileData, undefined, 'rezyume fayli ro\'yxatga chiqmaydi');
  const b = await call({ limit: '3', skip: '6' });
  assert.deepEqual(b.j.map(c => c.id), ['c6']);
  assert.equal(b.h['X-Has-More'], '0');
});

test('tartib: eski, ism, tajriba', async () => {
  assert.equal((await call({ sort: 'old' })).j[0].id, 'c6');
  assert.deepEqual((await call({ sort: 'name', limit: '2' })).j.map(c => c.fullName), ['Nomzod A', 'Nomzod B']);
  const e = (await call({ sort: 'exp' })).j.map(c => c.experienceYears);
  assert.deepEqual(e, e.slice().sort((x, y) => y - x));
});
