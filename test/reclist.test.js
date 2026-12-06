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

test('kartada arizalar va baza bosqichi arizalardan avtomatik: yuborilgan -> proposed, arizasiz -> bosqich yo\'q', async () => {
  const Application = require('../src/models/Application'), Vacancy = require('../src/models/Vacancy'), Client = require('../src/models/Client');
  await Client.create({ id: 'k1', agencyId: A, name: 'Tarnov', status: 'active' });
  await Vacancy.create({ id: 'v1', agencyId: A, clientId: 'k1', title: 'Ofitsiant', status: 'open' });
  await Vacancy.create({ id: 'v2', agencyId: A, clientId: 'k1', title: 'Kassir', status: 'open' });
  await Application.create({ id: 'a1', agencyId: A, candidateId: 'c0', vacancyId: 'v1', clientId: 'k1', state: 'new' });
  await Application.create({ id: 'a2', agencyId: A, candidateId: 'c0', vacancyId: 'v2', clientId: 'k1', state: 'shortlisted', decidedAt: new Date() });
  await Application.create({ id: 'a3', agencyId: A, candidateId: 'c1', vacancyId: 'v1', clientId: 'k1', state: 'rejected', reason: 'withdrawn' });
  const j = (await call({ limit: '7' })).j;
  const c0 = j.find(c => c.id === 'c0'), c1 = j.find(c => c.id === 'c1'), c2 = j.find(c => c.id === 'c2');
  assert.equal(c0.stage, 'proposed', 'eng ilg\'or ariza — ish beruvchiga yuborilgan');
  assert.deepEqual(c0.apps.map(a => [a.t, a.cl, a.st]).sort(), [['Kassir', 'Tarnov', 'sent'], ['Ofitsiant', 'Tarnov', 'new']]);
  assert.equal(c1.stage, 'closed', 'yagona arizasini qaytarib olgan');
  assert.equal(c1.apps[0].st, 'back');
  assert.equal(c2.stage, undefined, 'arizasiz — bosqich qo\'lda (sahifada)');
  assert.deepEqual(c2.apps, []);
});
