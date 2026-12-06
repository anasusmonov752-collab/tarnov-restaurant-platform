// ── VIP mijoz (services/vip, 2026-12-06): ochish bepul, "suhbatga keldi" sanaladi, oyiga cap tagacha ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, sl, iv, vip;
const A = 'agVIP';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Shortlist', 'CreditLedger', 'Interview', 'Restaurant', 'Placement']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async () => ({ message_id: 1 });
  tg.platformToken = () => 'x';
  sl = require('../src/services/shortlist');
  iv = require('../src/services/interviews');
  vip = require('../src/services/vip');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'v@test.uz', adminPassword: 'secret1' });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Tarnov Restaurant', credits: 0, status: 'active', vip: { on: true, cap: 2 } });
  const items = [];
  for (const k of ['k1', 'k2', 'k3']) {
    await M.Candidate.create({ id: k, restaurantId: A, fullName: 'Nomzod ' + k, phone: '+99890111' + k.slice(1).padStart(4, '0'), publicCode: k.toUpperCase() });
    items.push({ candidateId: k, state: 'candidate_ok' });
  }
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'cl1', items });
});
const bal = async () => (await M.Client.findOne({ id: 'cl1' }).lean()).credits;

test('VIP: balans 0 bo\'lsa ham ochiladi, kredit yechilmaydi; "keldi" sanaladi (bir marta)', async () => {
  const r = await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k1', quiet: true });
  assert.equal(r.already, false);
  assert.equal(await bal(), 0);
  const led = await M.CreditLedger.findOne({ reason: 'reveal', candidateId: 'k1' }).lean();
  assert.equal(led.delta, 0);
  assert.equal(led.note, 'VIP');
  await iv.markCame({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1' });
  await vip.countCame({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1' });      // takror — sanalmaydi
  const st = await vip.state(await M.Client.findOne({ id: 'cl1' }).lean());
  assert.deepEqual([st.used, st.cap, st.free], [1, 2, true]);
});

test('VIP: cap ga yetgach — oddiy kredit yo\'li (balans 0 — rad)', async () => {
  for (const k of ['k1', 'k2']) {
    await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: k, quiet: true });
    await iv.markCame({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: k });
  }
  const st = await vip.state(await M.Client.findOne({ id: 'cl1' }).lean());
  assert.equal(st.free, false);
  await assert.rejects(sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k3', quiet: true }));
  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 3 } });
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k3', quiet: true });
  assert.equal(await bal(), 2);
});

test('VIP: bepul ochilgan nomzod "kelmadi" — kredit QO\'SHILMAYDI', async () => {
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k1', quiet: true });
  await sl.refund({ agencyId: A, shortlistId: 's1', candidateId: 'k1', reason: 'no_show' });
  assert.equal(await bal(), 0);
  assert.equal(await M.CreditLedger.countDocuments({ reason: 'refund' }), 0);
});

test('VIP o\'chiq — oddiy: kredit yechiladi, "keldi" sanalmaydi', async () => {
  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 2, 'vip.on': false } });
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k1', quiet: true });
  assert.equal(await bal(), 1);
  await iv.markCame({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1' });
  assert.equal(await M.CreditLedger.countDocuments({ reason: 'vip_came' }), 0);
});
