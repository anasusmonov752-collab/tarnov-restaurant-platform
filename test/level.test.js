// ── Nomzod darajasi (services/level, 2026-12-15): S — 30+ kun ishlagan, B — telefon+rasm+ovoz, A — qolganlar ──
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, Application, level;
const A = 'agLV';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  Application = require('../src/models/Application');
  await Application.syncIndexes();
  level = require('../src/services/level');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const base = { phoneVerifiedAt: new Date(), hasPhoto: true };

test('qoida: S > B > A; B uchun telefon, rasm va ovoz uchalasi kerak', () => {
  assert.equal(level.of({ id: 'x' }, { stayed: true }), 'S', '30+ kun ishlagan — tekshiruvsiz ham S');
  assert.equal(level.of(Object.assign({ voiceIntro: { fileId: 'v' } }, base)), 'B');
  assert.equal(level.of(Object.assign({ videoIntro: { fileId: 'v', status: 'ok' } }, base)), 'B');
  assert.equal(level.of(Object.assign({ videoIntro: { fileId: 'v', status: 'pending' } }, base)), 'A', 'tasdiqlanmagan video hisoblanmaydi');
  assert.equal(level.of(base), 'A', 'ovozsiz');
  assert.equal(level.of({ hasPhoto: true, voiceIntro: { fileId: 'v' } }), 'A', 'telefon tasdiqlanmagan');
  assert.equal(level.of(null), 'A');
  assert.ok(level.rank('S') < level.rank('B') && level.rank('B') < level.rank('A'));
});

test('arizadagi ovozli javob ham B beradi (bitta so\'rovda)', async () => {
  await Application.create({ id: 'ap1', agencyId: A, vacancyId: 'v1', candidateId: 'k1', clientId: 'cl1', screen: { voiceFileId: 'f1' } });
  const cands = [Object.assign({ id: 'k1' }, base), Object.assign({ id: 'k2' }, base), { id: 'k3' }];
  const r = await level.forCandidates(A, cands, { k3: { stayed: true } });
  assert.deepEqual(r, { k1: 'B', k2: 'A', k3: 'S' });
});
