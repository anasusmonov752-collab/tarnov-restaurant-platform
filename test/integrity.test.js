// ── Nazorat (services/integrity, 2026-12-15): mijoz bayroqlari faqat yetarli namunada, nomzod — 2+ marta kelmagan ──
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, integ;
const A = 'agIN';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Interview', 'Placement', 'Shortlist', 'Client', 'Candidate']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  integ = require('../src/services/integrity');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

let n = 0;
const iv = (clientId, candidateId, o = {}) => M.Interview.create(Object.assign({ id: 'iv' + (++n), agencyId: A, clientId, candidateId,
  shortlistId: 's', status: 'done', clientSaid: 'came' }, o));

test('"kelmadi" ko\'p bosgan mijoz bayroqlanadi; kam namunali mijoz — yo\'q; 3 kunda bo\'shatish va haq to\'lamaslik', async () => {
  await M.Client.create([{ id: 'c1', agencyId: A, name: 'Yaxshi' }, { id: 'c2', agencyId: A, name: 'Shubhali' }, { id: 'c3', agencyId: A, name: 'Kichik' }]);
  await M.Candidate.create([{ id: 'k1', restaurantId: A, fullName: 'Ali' }, { id: 'k2', restaurantId: A, fullName: 'Vali' }]);
  for (let i = 0; i < 8; i++) await iv('c1', 'kx' + i);                                       // hammasi keldi
  await iv('c1', 'k9', { clientSaid: 'noshow', status: 'noshow' });
  for (let i = 0; i < 6; i++) await iv('c2', 'ky' + i, { clientSaid: 'noshow', status: 'noshow' });   // 6/6 "kelmadi"
  await iv('c3', 'kz', { clientSaid: 'noshow', status: 'noshow' });                          // bitta — namuna kam
  const now = Date.now(), D = 864e5;
  await M.Placement.create([
    { id: 'p1', agencyId: A, clientId: 'c2', candidateId: 'a', shortlistId: 's', hiredAt: new Date(now - 5 * D), leftAt: new Date(now - 4 * D), leftBy: 'client', status: 'left' },
    { id: 'p2', agencyId: A, clientId: 'c2', candidateId: 'b', shortlistId: 's', hiredAt: new Date(now - 5 * D), leftAt: new Date(now - 3 * D), leftBy: 'client', status: 'left', payOk: 'no' }
  ]);
  // Nomzod k1 — ikki marta kelmagan
  await iv('c1', 'k1', { status: 'noshow', clientSaid: '', candSaid: 'missed' });
  await iv('c3', 'k1', { status: 'noshow', clientSaid: 'noshow' });
  const r = await integ.report(A);
  const by = Object.fromEntries(r.clients.map(c => [c.clientId, c]));
  assert.deepEqual(by.c2.flags.sort(), ['fired3d', 'noshow', 'unpaid']);
  assert.deepEqual(by.c1.flags, []);
  assert.deepEqual(by.c3.flags, [], 'namuna kam — bayroq yo\'q');
  assert.equal(r.clients[0].clientId, 'c2', 'bayroqlilar tepada');
  assert.deepEqual(r.candidates.map(k => [k.candidateId, k.missed]), [['k1', 2]]);
});

test('solishtiradigan boshqa mijoz yo\'q — "kelmadi" bayrog\'i qo\'yilmaydi (yagona mijoz)', async () => {
  const B = 'agIN2';
  await M.Client.create({ id: 'solo', agencyId: B, name: 'Yagona' });
  for (let i = 0; i < 10; i++) await M.Interview.create({ id: 'sv' + i, agencyId: B, clientId: 'solo', candidateId: 'q' + i, shortlistId: 's',
    status: i < 6 ? 'noshow' : 'done', clientSaid: i < 6 ? 'noshow' : 'came' });
  const r = await integ.report(B);
  assert.deepEqual(r.clients[0].flags, []);
  assert.equal(r.clients[0].noshowRate, 60);
});
