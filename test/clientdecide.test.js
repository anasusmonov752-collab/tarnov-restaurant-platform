// Mijoz: arizani sabab bilan rad etish va boshqa vakansiyaga o'tkazish (2026-12-03)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, router, sent = [], client;
const A = 'agCD';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Application']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.sendMessage = async (tok, chat, text) => { sent.push({ chat, text }); return { message_id: 1 }; };
  router = require('../src/routes/miniapp');
  client = await M.Client.create({ id: 'cl', agencyId: A, name: 'Tarnov', status: 'active', showName: true });
  await M.Vacancy.create([
    { id: 'v1', agencyId: A, clientId: 'cl', title: 'Ofitsiant', role: 'ofitsiant', status: 'open', confirmedAt: new Date() },
    { id: 'v2', agencyId: A, clientId: 'cl', title: 'Call-markaz operatori', role: 'operator', status: 'open', confirmedAt: new Date() },
    { id: 'v3', agencyId: A, clientId: 'boshqa', title: 'Begona', role: 'operator', status: 'open', confirmedAt: new Date() }
  ]);
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, tgChatId: 'c1', tgState: 'linked', lang: 'uz' },
    { id: 'k2', restaurantId: A, tgChatId: 'c2', tgState: 'linked', lang: 'uz' }
  ]);
  await M.Application.create([
    { id: 'a1', agencyId: A, clientId: 'cl', candidateId: 'k1', vacancyId: 'v1', state: 'new', recommendedAt: new Date() },
    { id: 'a2', agencyId: A, clientId: 'cl', candidateId: 'k2', vacancyId: 'v1', state: 'new', recommendedAt: new Date() },
    { id: 'a3', agencyId: A, clientId: 'cl', candidateId: 'k2', vacancyId: 'v2', state: 'new', recommendedAt: new Date() }
  ]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const handler = path => { const l = router.stack.find(x => x.route && x.route.path === path && x.route.methods.post);
  const hs = l.route.stack.map(s => s.handle); return hs[hs.length - 1]; };
const call = (h, params, body) => new Promise((resolve, reject) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, j }); } };
  h({ client, lang: 'uz', params, body, query: {}, get: () => 'localhost', protocol: 'https', headers: {} }, res, e => (e ? reject(e) : resolve({ code: 0 })));
});

test('o\'tkazish: shu mijozning ochiq vakansiyasiga, nomzodga ijobiy xabar; begona vakansiya va takror ariza — yo\'q', async () => {
  const mv = handler('/applications/:id/move');
  await M.Application.updateOne({ id: 'a1' }, { $set: { rek: { state: 'ready', why: 'Suhbat vaqtini tanladi', wish: new Date(Date.now() + 864e5) } } });
  const r = await call(mv, { id: 'a1' }, { vacancyId: 'v2' });
  assert.equal(r.code, 200);
  const a = await M.Application.findOne({ id: 'a1' }).lean();
  assert.equal(a.vacancyId, 'v2');
  assert.equal(a.movedFrom, 'v1');
  assert.ok(!(a.rek && a.rek.state), 'eski ish bo\'yicha AI xulosasi yangi ishga yopishib qolmaydi');
  const m = sent.find(x => x.chat === 'c1');
  assert.match(m.text, /«Tarnov» arizangizni ko'rib chiqdi va sizni «Call-markaz operatori» vakansiyasiga mosroq deb topdi/);
  assert.equal((await call(mv, { id: 'a2' }, { vacancyId: 'v3' })).code, 404, 'begona mijozning vakansiyasi');
  assert.equal((await call(mv, { id: 'a2' }, { vacancyId: 'v2' })).code, 400, 'nomzod v2 ga allaqachon yozgan');
});

test('rad etish: sabab bilan — nomzodga muloyim xabar, ish beruvchi nomi va sabab matni bilan', async () => {
  const act = handler('/applications/:id/:action');
  const r = await call(act, { id: 'a2', action: 'reject' }, { reason: 'sched' });
  assert.equal(r.code, 200);
  const a = await M.Application.findOne({ id: 'a2' }).lean();
  assert.equal(a.state, 'rejected');
  assert.equal(a.reason, 'sched');
  const m = sent.filter(x => x.chat === 'c2').pop();
  assert.match(m.text, /^«Tarnov» «Ofitsiant» vakansiyasi bo'yicha arizangizni diqqat bilan ko'rib chiqdi/);
  assert.match(m.text, /ish grafigi o'qishingiz yoki qulay vaqtingizga to'g'ri kelmaydi/);
});
