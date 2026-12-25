// Suhbatga yo'l, kim yo'lda, ish kuni jadvali, maosh taqsimoti (services/yol, public/js/th-dunyo, services/market), 2026-12-25
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const DN = require('../public/js/th-dunyo');

const A = 'agYL', H = 3600e3, NOW = new Date(Date.UTC(2026, 10, 9, 5, 0));       // Du 10:00 Toshkent
const JOY = { lat: 41.3247, lng: 69.2318 }, UY = { lat: 41.3400, lng: 69.2700 };
let rs, M = {}, iv, yol, sent = [];

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Shortlist', 'CreditLedger', 'Interview', 'Application']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chat, text) => { sent.push({ chat, text }); return {}; };
  tg.sendVenue = async () => ({});
  tg.platformToken = () => 'x';
  iv = require('../src/services/interviews'); yol = require('../src/services/yol');
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Bahor', credits: 5, status: 'active', tgChatId: 'c100', places: [{ id: 'p1', name: 'Sebzor', address: 'Sebzor 12', ...JOY }] });
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Aziza', publicCode: 'A-1', tgChatId: 'k200', tgState: 'linked', home: { ...UY, at: NOW } },
    { id: 'k2', restaurantId: A, fullName: 'Bek', publicCode: 'B-2', tgChatId: 'k300', tgState: 'linked' }]);
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'cl1', items: [{ candidateId: 'k1', state: 'candidate_ok' }, { candidateId: 'k2', state: 'candidate_ok' }] });
  const sl = require('../src/services/shortlist');
  for (const k of ['k1', 'k2']) await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: k });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

test('yo\'l vaqti: yaqin — piyoda, uzoq — transport; 5 daqiqaga yaxlitlanadi; masofa yo\'q — vaqt yo\'q', () => {
  assert.equal(DN.min(null), null); assert.equal(DN.min(NaN), null);
  assert.equal(DN.min(0), 5); assert.equal(DN.min(1), 20); assert.equal(DN.min(3.7), 25);
  for (let d = 1.3, p = 0; d < 40; d += .5) { const m = DN.min(d); assert.ok(m >= p && m % 5 === 0); p = m; }
});

test('chiqish vaqti: suhbatdan 15 daqiqa oldin yetib borsin, oldinga yaxlitlanadi', () => {
  assert.equal(yol.leaveAt(new Date('2026-11-09T07:00:00Z'), 25).toISOString(), '2026-11-09T06:20:00.000Z');
  assert.equal(yol.leaveAt(null, 25), null);
});

test('ish kuni: jadval matnidan; yozilmagani o\'ylab topilmaydi', () => {
  assert.deepEqual(DN.kun('6/1, 10:00–22:00').opts, [[600, 1320]]); assert.deepEqual(DN.kun('6/1, 10:00–22:00').naqsh, [6, 1]);
  assert.deepEqual(DN.kun('17:00-02:00').opts, [[1020, 1560]], 'yarim tundan o\'tadi');
  assert.equal(DN.kun(''), null); assert.equal(DN.kun('kelishiladi'), null);
  assert.equal(DN.kunlik({ salaryFrom: 4e6, salaryPeriod: 'month' }, null), null, 'ish kunlari noma\'lum — kunlik pul aytilmaydi');
  const k = DN.kunlik({ salaryFrom: 5200000, salaryPeriod: 'month' }, [6, 1]); assert.equal(k.taxminan, true); assert.ok(k.a >= 190 && k.a <= 210);
  assert.equal(DN.kunlik({ salaryFrom: 200000, salaryPeriod: 'day' }, null).taxminan, false);
});

test('"Yo\'lga chiqdim": uyi ma\'lum — taxminiy yetish vaqti; mijozga faqat vaqt, uy va nuqta yo\'q', async () => {
  const at = new Date(NOW.getTime() + 25 * H);
  for (const k of ['k1', 'k2']) await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: k, mode: 'fixed', at, place: 'p1', now: NOW });
  const bor = new Date(at.getTime() - H);
  for (const [k, chat] of [['k1', 'k200'], ['k2', 'k300']]) { const d = await M.Interview.findOne({ candidateId: k }).lean();
    await iv.handleCallback({ data: `iv:y:${d.id}`, chatId: chat, now: NOW }); await iv.handleCallback({ data: `iv:w:${d.id}`, chatId: chat, now: bor, fromApp: true }); }
  const a = await M.Interview.findOne({ candidateId: 'k1' }).lean(), b = await M.Interview.findOne({ candidateId: 'k2' }).lean();
  assert.ok(a.onWayAt && b.onWayAt); assert.equal(a.eta.src, 'home'); assert.ok(a.eta.at > bor); assert.ok(!b.eta || !b.eta.at, 'uyi noma\'lum — vaqt aytilmaydi');
  const v = iv.view(a), s = JSON.stringify(v);
  assert.deepEqual(Object.keys(v.eta), ['at']); assert.equal(v.placeName, 'Sebzor'); assert.ok(!s.includes(String(UY.lat)) && !s.includes('home'));
});

test('telefon joylashuvi: daqiqa hisoblanadi, nuqta saqlanmaydi; yonida — yetib kelgan; juda uzoq — hech narsa', async () => {
  const d = await M.Interview.findOne({ candidateId: 'k1' }).lean();
  const r = yol.etaFromPoint(d, { lat: 41.3300, lng: 69.2500 }, NOW); assert.equal(r.near, false); assert.equal(r.eta.src, 'gps'); assert.deepEqual(Object.keys(r.eta).sort(), ['at', 'on', 'src']);
  assert.equal(yol.etaFromPoint(d, JOY, NOW).near, true);
  assert.equal(yol.etaFromPoint(d, { lat: 39.65, lng: 66.96 }, NOW), null, 'Samarqand'); assert.equal(yol.etaFromPoint(d, { lat: 'x' }, NOW), null); assert.equal(yol.etaFromPoint(d, null, NOW), null);
  assert.equal(yol.etaFromPoint({ ...d, geo: null }, JOY, NOW), null, 'suhbat joyi xaritada yo\'q');
});

test('boshqa vaqt kelishilsa — eski yo\'l vaqti o\'chadi', async () => {
  const at = new Date(NOW.getTime() + 50 * H);
  await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, place: 'p1', now: new Date(NOW.getTime() + H) });
  const d = await M.Interview.findOne({ candidateId: 'k1' }).sort({ createdAt: -1 }).lean(); assert.ok(!d.eta || !d.eta.at); assert.ok(!d.onWayAt);
});

test('javob vaqti: 8 tadan kam qaror — hech narsa aytilmaydi; avtomatik yopilgani sanalmaydi', async () => {
  const T = Date.now(), ap = (i, kun, x = {}) => ({ id: 'ap' + i, agencyId: A, clientId: 'cl1', vacancyId: 'v' + i, candidateId: 'c' + i, state: 'rejected', createdAt: new Date(T - (kun + 5) * 24 * H), decidedAt: new Date(T - 5 * 24 * H), ...x });
  await M.Application.collection.insertMany([0, 1, 2, 3, 4, 5, 6].map(i => ap(i, 2)).concat([10, 11, 12].map(i => ap(i, 9, { reason: 'vac_closed' }))));
  assert.equal((await yol.replyDays(A, ['cl1'])).cl1, 0);
  yol._kesh.clear(); await M.Application.collection.insertOne(ap(20, 2)); assert.equal((await yol.replyDays(A, ['cl1'])).cl1, 2);
});

test('maosh taqsimoti: 10 tadan kam yozuv — berilmaydi; yig\'indi va qiymatlar to\'g\'ri', async () => {
  const market = require('../src/services/market');
  await M.Candidate.collection.insertMany(Array.from({ length: 9 }, (_, i) => ({ id: 'm' + i, restaurantId: A, role: 'ofitsiant', salaryExpectation: '4000000', jobStatus: 'active' })));
  assert.equal((await market.stats(A, { role: 'ofitsiant' })).want, null);
  await M.Candidate.collection.insertMany([{ id: 'm9', restaurantId: A, role: 'ofitsiant', salaryExpectation: '6000000', jobStatus: 'active' }]);
  const w = (await market.stats(A, { role: 'ofitsiant' })).want; assert.equal(w.reduce((s, x) => s + x[1], 0), 10); assert.deepEqual(w.find(x => x[0] === 6e6), [6e6, 1]);
});
