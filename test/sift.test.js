// Saralash (2026-12-22): arizalar faktlar bo'yicha mos / aniqlash / to'g'ri kelmaydi; tavsiya va yopish; suhbat natijasi; "Bugun" ishlari
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, S, sent = [];
const A = 'agSF', DAY = 864e5, NOW = new Date();
const ago = d => new Date(NOW - d * DAY);
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'Shortlist', 'Interview']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.isPlatformReady = () => true; tg.platformUsername = async () => 'TalentHubUzBot';
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat: String(chat), text, opts }); return { message_id: 1 }; };
  S = require('../src/services/sift');
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'sf@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Client.create({ id: 'c1', agencyId: A, name: 'Bahor', status: 'active', tgChatId: '700', tgLang: 'uz', credits: 3 });
  await M.Client.create({ id: 'c2', agencyId: A, name: 'Lola', status: 'pending', managed: true });
  await M.Client.create({ id: 'ct', agencyId: A, name: 'Sinov', status: 'active', isTest: true });
  const v = (id, clientId, x = {}) => M.Vacancy.create({ id, agencyId: A, clientId, title: 'Ofitsiant', role: 'ofitsiant', status: 'open', shift: 'kechki',
    requirements: ['Rus tilini bilish', '6 oy tajriba'], confirmedAt: NOW, ...x });
  await v('v1', 'c1'); await v('v2', 'c2'); await v('vt', 'ct'); await v('vx', 'c1', { status: 'closed' });
  const k = (id, x = {}) => M.Candidate.create({ id, restaurantId: A, fullName: 'N-' + id, phone: '+99890000' + id.replace(/\D/g, '').padStart(4, '0'), role: 'ofitsiant', desiredPosition: 'Ofitsiant',
    age: 22, tgChatId: 't' + id, tgState: 'linked', tgLang: 'uz', shift: 'kechki', languages: ['O\'zbek', 'Rus'], rawText: 'Rus tili: erkin gaplashaman', workRaw: [{ role: 'ofitsiant', place: 'Kafe', mo: 14 }], ...x });
  await k('k1'); await k('k2', { shift: 'kunduzgi' }); await k('k3', { workNone: true, workRaw: [] });
  await k('k4', { role: 'oshpaz', desiredPosition: 'Oshpaz', workRaw: [{ role: 'oshpaz', place: 'Kafe', mo: 30 }] });
  await k('k5', { jobStatus: 'not_looking' }); await k('k6'); await k('k7', { phone: '' }); await k('k8');
  const a = (n, x = {}) => M.Application.create({ id: 'a' + n, agencyId: A, clientId: 'c1', vacancyId: 'v1', candidateId: 'k' + n, state: 'new', createdAt: ago(1), ...x });
  for (const n of [1, 2, 3, 4, 5, 7]) await a(n);
  await a(6, { screen: { fit: 'no' } }); await a(8, { createdAt: ago(40) });
  await a('b', { candidateId: 'k3', vacancyId: 'v2', clientId: 'c2' });
  await a('t', { candidateId: 'k1', vacancyId: 'vt', clientId: 'ct' });
  await a('x', { candidateId: 'k1', vacancyId: 'vx' });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });
beforeEach(() => { sent = []; });

test('guruhlar faqat faktlar bo\'yicha va har biriga sabab yoziladi', async () => {
  const b = await S.board(A, 'v1', NOW), P = Object.fromEntries(b.people.map(p => [p.candId, p]));
  assert.equal(P.k1.g, 'fit'); assert.deepEqual(P.k1.why, []);
  assert.equal(P.k2.g, 'ask'); assert.match(P.k2.why[0].t, /kunduzgi/);
  assert.equal(P.k3.g, 'no'); assert.equal(P.k3.close, 'exp');
  assert.equal(P.k4.g, 'no'); assert.ok(P.k4.why.some(w => w.k === 'role'));
  assert.equal(P.k5.g, 'no'); assert.equal(P.k5.close, 'quiet');
  assert.equal(P.k6.g, 'no'); assert.equal(P.k6.close, 'cond');
  assert.equal(P.k7.g, 'ask'); assert.ok(P.k7.why.some(w => w.k === 'phone'));
  assert.equal(P.k8.g, 'ask'); assert.match(P.k8.why[0].t, /40 kun/);
  assert.deepEqual(b.n, { fit: 1, ask: 3, no: 4, sent: 0 });
  assert.equal('score' in P.k1, false);
});

test('umumiy ko\'rinish: sinov mijozi va yopilgan vakansiya kirmaydi, tashqi ish beruvchi alohida', async () => {
  S.invalidate(A);
  const o = await S.overview(A, NOW);
  assert.deepEqual(o.items.map(x => x.id).sort(), ['v1', 'v2']);
  assert.equal(o.items[0].client.managed, false);
  assert.equal(o.clientFit, 1); assert.equal(o.clientVacs, 1); assert.equal(o.leadReady, 0);
});

test('tavsiya: mijozga bitta xabar, nomzodga xabar yo\'q; begona vakansiya arizasi olinmaydi; qaytarib olish', async () => {
  const r = await S.send({ agencyId: A, vacancyId: 'v1', appIds: ['a1', 'a2', 'ab'] });
  assert.equal(r.changed, 2);
  assert.deepEqual(sent.map(m => m.chat), ['700']);
  assert.equal((await M.Application.findOne({ id: 'ab' }).lean()).recommendedAt, null);
  assert.equal((await S.board(A, 'v1', NOW)).n.sent, 2);
  sent = [];
  assert.equal((await S.send({ agencyId: A, vacancyId: 'v1', appIds: ['a2'], on: false })).changed, 1);
  assert.equal(sent.length, 0);
  await assert.rejects(() => S.send({ agencyId: A, vacancyId: 'v1', appIds: ['ab'] }), /tanlanmagan/);
});

test('yopish: sababiga mos bitta xabar; ish qidirmayotganga xabar yo\'q; bir kunda ikkinchi vakansiya — jim', async () => {
  const r = await S.close({ agencyId: A, vacancyId: 'v1', items: [{ appId: 'a3', why: 'exp' }, { appId: 'a4', why: 'unfit' }, { appId: 'a5', why: 'quiet' }] });
  assert.deepEqual(r, { done: 3, messages: 2 });
  assert.deepEqual(sent.map(m => m.chat).sort(), ['tk3', 'tk4']);
  assert.match(sent.find(m => m.chat === 'tk3').text, /tajribali xodim/);
  sent = [];
  assert.deepEqual(await S.close({ agencyId: A, vacancyId: 'v2', items: [{ appId: 'ab', why: 'exp' }] }), { done: 1, messages: 0 });
  assert.equal(sent.length, 0);
  assert.deepEqual(await S.close({ agencyId: A, vacancyId: 'v2', items: [{ appId: 'a1', why: 'exp' }] }), { done: 0, messages: 0 });     // boshqa vakansiyaniki
  assert.equal((await M.Application.findOne({ id: 'a1' }).lean()).state, 'new');
});

test('whereIs: nomzodning mos arizasi birinchi; ochiq arizasi yo\'q — null', async () => {
  assert.equal((await S.whereIs(A, 'k2')).vacancyId, 'v1');
  assert.equal(await S.whereIs(A, 'k3'), null);
});

test('suhbat natijasi: agentlik yozadi; ziddiyat hal bo\'ladi; "Bugun" ishlari kamayadi', async () => {
  const IV = require('../src/services/interviews'), todo = require('../src/services/todo');
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'c1', vacancyId: 'v1', status: 'in_progress', items: [
    { candidateId: 'k1', state: 'interview', revealedAt: ago(3) }, { candidateId: 'k2', state: 'interview', revealedAt: ago(3) }, { candidateId: 'k8', state: 'interview', revealedAt: ago(3) }] });
  const iv = (id, candidateId, x) => M.Interview.create({ id, agencyId: A, clientId: 'c1', candidateId, shortlistId: 's1', vacancyId: 'v1', status: 'confirmed', confirmedAt: ago(2), at: ago(1), ...x });
  await iv('ivaaaa1', 'k1'); await iv('ivaaaa2', 'k2', { status: 'conflict', clientSaid: 'noshow', candSaid: 'went', refundedAt: ago(1) });
  await iv('ivaaaa3', 'k8', { at: new Date(+NOW + DAY), confirmedAt: null, status: 'scheduled' });
  assert.equal(await todo.needResult(A, NOW), 2);
  let t = await todo.build(A, NOW);
  assert.equal(t.tasks.find(x => x.k === 'result').n, 2);
  assert.ok(t.tasks.some(x => x.k === 'sift' || x.k === 'wait'));
  await assert.rejects(() => IV.agencyResult({ agencyId: A, id: 'ivaaaa3', came: true }), /hali kelmagan/);
  assert.equal((await IV.agencyResult({ agencyId: A, id: 'ivaaaa1', came: true })).status, 'done');
  assert.equal((await IV.agencyResult({ agencyId: A, id: 'ivaaaa2', came: false })).status, 'noshow');
  await assert.rejects(() => IV.agencyResult({ agencyId: A, id: 'ivaaaa2', came: true }), /allaqachon/);
  assert.equal(await todo.needResult(A, NOW), 0);
  t = await todo.build(A, NOW);
  assert.equal(t.tasks.some(x => x.k === 'result'), false);
});
