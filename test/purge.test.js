// Nomzodni butunlay o'chirish (services/candidatePurge, 2026-12-03)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, P;
const A = 'agPG';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Candidate', 'Application', 'BotMessage', 'ChatThread', 'ChatMessage', 'Event', 'Shortlist', 'CreditLedger']) {
    M[n] = require('../src/models/' + n); await M[n].syncIndexes();
  }
  P = require('../src/services/candidatePurge');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

test('apply:false sanaydi va tegmaydi; apply:true — shaxsga tegishli hamma narsa o\'chadi, boshqa nomzod va pul jurnali qoladi', async () => {
  await M.Candidate.create([
    { id: 'del', restaurantId: A, fullName: 'Marjona T', tgChatId: '777' },
    { id: 'keep', restaurantId: A, fullName: 'Boshqa' }
  ]);
  await M.Application.create([{ id: 'a1', agencyId: A, clientId: 'c', candidateId: 'del', vacancyId: 'v' },
    { id: 'a2', agencyId: A, clientId: 'c', candidateId: 'keep', vacancyId: 'v' }]);
  await M.BotMessage.create({ id: 'b1', restaurantId: A, candidateId: 'del', direction: 'in', text: 'Profilimni o\'chiring' });
  await M.ChatThread.create({ id: 't1', agencyId: A, kind: 'cc', clientId: 'c', candidateId: 'del' });
  await M.ChatMessage.collection.insertOne({ id: 'm1', agencyId: A, threadId: 't1', text: 'salom' });
  await M.Event.collection.insertMany([{ agencyId: A, tgUserId: '777', kind: 'start' }, { agencyId: A, tgUserId: '888', kind: 'start' }]);
  await M.Shortlist.collection.insertOne({ id: 's1', agencyId: A, clientId: 'c', items: [{ candidateId: 'del' }, { candidateId: 'keep' }] });
  await M.CreditLedger.collection.insertOne({ agencyId: A, candidateId: 'del', delta: -1 });

  const dry = await P.purge(A, 'del');
  assert.equal(dry.apply, false);
  assert.equal(dry.counts.Application, 1);
  assert.equal(dry.counts.BotMessage, 1);
  assert.equal(dry.counts.ChatMessage, 1);
  assert.equal(dry.counts.Event, 1);
  assert.equal(dry.counts.ShortlistItems, 1);
  assert.ok(await M.Candidate.exists({ id: 'del' }), 'ko\'rinishda o\'chmaydi');

  const r = await P.purge(A, 'del', { apply: true });
  assert.equal(r.apply, true);
  assert.equal(await M.Candidate.exists({ id: 'del' }), null);
  assert.equal(await M.Application.countDocuments({ candidateId: 'del' }), 0);
  assert.equal(await M.BotMessage.countDocuments({ candidateId: 'del' }), 0);
  assert.equal(await M.ChatThread.countDocuments({ candidateId: 'del' }), 0);
  assert.equal(await M.ChatMessage.countDocuments({ threadId: 't1' }), 0);
  assert.equal(await M.Event.countDocuments({ tgUserId: '777' }), 0);
  assert.deepEqual((await M.Shortlist.collection.findOne({ id: 's1' })).items.map(i => i.candidateId), ['keep']);
  assert.ok(await M.Candidate.exists({ id: 'keep' }));
  assert.equal(await M.Application.countDocuments({ candidateId: 'keep' }), 1);
  assert.equal(await M.Event.countDocuments({ tgUserId: '888' }), 1);
  assert.equal(await M.CreditLedger.countDocuments({ candidateId: 'del' }), 1, 'pul jurnali qoladi');
  assert.equal((await P.purge(A, 'del')).ok, false);
});
