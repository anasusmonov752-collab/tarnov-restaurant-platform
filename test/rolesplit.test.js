// Administrator va Sotuvchi — alohida lavozim (2026-11-29): guessRole va /api/agency/roles-split (apply:false/true)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { guessRole, isValidRole } = require('../src/data/roles');

test('guessRole: administrator va sotuvchi menejerdan ajraldi; telefon orqali sotuv — operator', () => {
  assert.equal(guessRole('Administrator'), 'administrator');
  assert.equal(guessRole('Zal administratori'), 'administrator');
  assert.equal(guessRole('Менеджер ресторана'), 'menejer');
  assert.equal(guessRole('Savdo vakili'), 'sotuvchi');
  assert.equal(guessRole('Продавец-консультант'), 'sotuvchi');
  assert.equal(guessRole('Savdo menejeri (Call-center)'), 'operator');
  assert.ok(isValidRole('administrator') && isValidRole('sotuvchi'));
});

let rs, M = {}, split;
const A = 'agRS';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Candidate', 'Vacancy']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const r = require('../src/routes/agency');
  const l = r.stack.find(x => x.route && x.route.path === '/roles-split');
  split = l.route.stack[l.route.stack.length - 1].handle;
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = body => new Promise((resolve, reject) => {
  const res = { status() { return this; }, json(j) { resolve(j); } };
  split({ user: { restaurantId: A }, body }, res, e => (e ? reject(e) : resolve(null)));
});

test('roles-split: apply:false yozmaydi; apply:true faqat menejer/boshqa/operator dan ko\'chiradi', async () => {
  await M.Candidate.create([
    { id: 'c1', restaurantId: A, role: 'menejer', desiredPosition: 'Administrator' },
    { id: 'c2', restaurantId: A, role: 'menejer', desiredPosition: 'Restoran menejeri' },
    { id: 'c3', restaurantId: A, role: 'boshqa', desiredPosition: 'Savdo vakili' },
    { id: 'c4', restaurantId: A, role: 'ofitsiant', desiredPosition: 'Ofitsiant, administrator' }
  ]);
  await M.Vacancy.create([
    { id: 'v1', agencyId: A, clientId: 'x', title: 'Mehmonxona administratori', role: 'menejer' },
    { id: 'v2', agencyId: A, clientId: 'x', title: 'Sotuv menejeri', role: 'boshqa' },
    { id: 'v3', agencyId: A, clientId: 'x', title: 'Restoran menejeri', role: 'menejer' }
  ]);
  const dry = await call({});
  assert.equal(dry.candidates.n, 2);
  assert.equal(dry.vacancies.n, 2);
  assert.equal((await M.Candidate.findOne({ id: 'c1' }).lean()).role, 'menejer', 'ko\'rinishda yozilmaydi');
  await call({ apply: true });
  const role = async (m, id) => (await M[m].findOne({ id }).lean()).role;
  assert.equal(await role('Candidate', 'c1'), 'administrator');
  assert.equal(await role('Candidate', 'c2'), 'menejer');
  assert.equal(await role('Candidate', 'c3'), 'sotuvchi');
  assert.equal(await role('Candidate', 'c4'), 'ofitsiant', 'boshqa lavozimdagiga tegilmaydi');
  assert.equal(await role('Vacancy', 'v1'), 'administrator');
  assert.equal(await role('Vacancy', 'v2'), 'sotuvchi');
  assert.equal(await role('Vacancy', 'v3'), 'menejer');
});
