// ── Birinchi kun (nomzod kabineti), birinchi hafta (mini app), forma hisobi, ochiq ishlar soni — 2026-12-25 ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');
const TOKEN = '1:test', A = 'agBH', DAY = 864e5;
let rs, srv, base, M = {}, bk, oi, sl;
const sign = id => { const p = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'T', language_code: 'uz' }) };
  p.hash = crypto.createHmac('sha256', crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest()).update(Object.keys(p).sort().map(k => `${k}=${p[k]}`).join('\n')).digest('hex'); return new URLSearchParams(p).toString(); };
const call = async (uid, path, body) => { const r = await fetch(base + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': sign(uid) } }); return { s: r.status, b: await r.json() }; };

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } }); await mongoose.connect(rs.getUri());
  const tg = require('../src/services/telegram'); tg.platformToken = () => TOKEN; tg.sendMessage = async () => ({ message_id: 1 });
  for (const n of ['Client', 'Candidate', 'Shortlist', 'CreditLedger', 'Vacancy', 'Placement', 'Interview', 'Restaurant', 'Application']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  bk = require('../src/services/birinchiKun'); oi = require('../src/services/ochiqIsh'); sl = require('../src/services/shortlist');
  const app = require('express')(); app.use(require('express').json()); app.use('/api/ma', require('../src/routes/miniapp')); app.use('/api/cand', require('../src/routes/candidate'));
  await new Promise(r => { srv = app.listen(0, r); }); base = 'http://127.0.0.1:' + srv.address().port;
});
after(async () => { srv.close(); await mongoose.disconnect(); await rs.stop(); });
const cand = (id, x) => ({ id, restaurantId: A, fullName: 'Sinov ' + id, phone: '+99890000000' + id.slice(1), publicCode: 'A-' + id, role: 'ofitsiant', jobStatus: 'active', ...x });
beforeEach(async () => {
  await Promise.all(Object.values(M).map(m => m.deleteMany({}))); oi.tozala();
  await M.Restaurant.create({ id: A, name: 'T', kind: 'agency', active: true, adminEmail: 'bh@test.uz', adminPassword: 'secret1', telegram: {} });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Bahor', credits: 5, status: 'active', tgChatId: '500', onboard: { time: '09:00', dress: 'Oq ko\'ylak', bring: 'pasport, 2 ta rasm' } });
  await M.Client.create({ id: 'cl2', agencyId: A, name: 'Boshqa', credits: 5, status: 'active', tgChatId: '501' });
  await M.Candidate.create([cand('k1', { tgChatId: '600', tgState: 'linked' }), cand('k2', { experienceYears: 3, salaryExpectation: '3 000 000', shift: 'kechki', tgChatId: '601', tgState: 'linked' }), cand('k3', { salaryExpectation: '9 000 000', shift: 'kunduzgi' })]);
  await M.Vacancy.create({ id: 'v1', agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open', listed: true });
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'cl1', vacancyId: 'v1', items: [{ candidateId: 'k1', state: 'candidate_ok' }] });
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k1' });
});
const ol = (d) => call(500, '/api/ma/shortlists/s1/items/k1', { state: 'hired', start: d });

test('necha kun: Toshkent kuni bo\'yicha, oldin 0 va manfiy', () => {
  const at = new Date('2026-12-25T04:00:00Z');
  assert.equal(bk.nechanchi(at, +new Date('2026-12-25T18:59:00Z')), 1); assert.equal(bk.nechanchi(at, +new Date('2026-12-25T19:01:00Z')), 2);
  assert.equal(bk.nechanchi(at, +new Date('2026-12-24T10:00:00Z')), 0); assert.deepEqual(bk.royxat('pasport, 2 ta rasm;\nkitobcha'), ['pasport', '2 ta rasm', 'kitobcha']);
});
test('nomzod: kun aytilgan bo\'lsa ko\'rinadi, aytilmagan bo\'lsa taxmin qilinmaydi', async () => {
  assert.equal((await ol(1)).s, 200); const c = await M.Candidate.findOne({ id: 'k1' }).lean();
  let r = (await bk.forCandidate(c)).s1; assert.equal(r.n, 0); assert.ok(r.at); assert.deepEqual(r.bring, ['pasport', '2 ta rasm']); assert.equal(r.time, '09:00');
  await M.Placement.updateOne({}, { $set: { startTold: null } }); r = (await bk.forCandidate(c)).s1; assert.equal(r.at, null);
  await M.Placement.updateOne({}, { $set: { startTold: new Date(), hiredAt: new Date(Date.now() - 7 * DAY) } }); assert.deepEqual(await bk.forCandidate(c), {});
});
test('nomzod: «yaxshi / muammo» — faqat o\'zi va ish kuni boshlangach', async () => {
  await ol(1); const p = await M.Placement.findOne({}).lean(), u = '/api/cand/hires/' + p.id;
  assert.equal((await call(600, u, { ok: true })).s, 409); await M.Placement.updateOne({}, { $set: { hiredAt: new Date() } });
  assert.equal((await call(601, u, { ok: true })).s, 404, 'boshqa nomzod'); assert.equal((await call(600, u, { ok: 'ha' })).s, 404);
  assert.equal((await call(600, u, { ok: false })).s, 200); assert.ok((await M.Placement.findOne({}).lean()).problemAt);
});
test('mijoz: birinchi hafta — ishda, kuni, ketdi; begona mijoz tegolmaydi', async () => {
  await ol(0); const u = '/api/ma/hires/s1/k1';
  assert.equal((await call(501, u, { ha: true })).s, 404); assert.equal((await M.Placement.findOne({}).lean()).clientOk, null);
  assert.equal((await call(500, u, { d: 2 })).s, 200); assert.equal((await call(500, u, { d: 5 })).s, 400); assert.equal((await call(500, u, {})).s, 400);
  assert.equal((await call(500, u, { ha: true })).s, 200); assert.ok((await M.Placement.findOne({}).lean()).clientOk);
  const pl = (await call(500, '/api/ma/shortlists')).b[0].items[0].pl; assert.equal(pl.kun, -1); assert.equal(pl.kunOz, true); assert.ok(pl.ok);
  assert.equal((await call(501, u, { ketdi: true })).s, 404); assert.equal((await call(500, u, { ketdi: true })).s, 200); assert.equal((await M.Placement.findOne({}).lean()).status, 'left');
});
test('mijoz: umuman kelmadi — ishga olindi bekor bo\'ladi', async () => {
  await ol(0); assert.equal((await call(500, '/api/ma/hires/s1/k1', { ha: false, reason: 'no_show' })).s, 200);
  assert.notEqual((await M.Shortlist.findOne({ id: 's1' }).lean()).items[0].state, 'hired');
});
test('forma hisobi: necha kishi mos va qaysi shart ko\'p odamni chiqaradi', async () => {
  const q = b => call(500, '/api/ma/vacancies/count', b).then(r => r.b);
  assert.deepEqual(await q({ role: 'ofitsiant' }), { n: 3, kes: null }); assert.equal((await q({ role: 'boshqa-narsa' })).n, null);
  assert.deepEqual(await q({ role: 'ofitsiant', minExp: 2 }), { n: 1, kes: { k: 'minExp', n: 2 } });
  assert.deepEqual(await q({ role: 'ofitsiant', salaryTo: '4 000 000' }), { n: 2, kes: { k: 'maxSalary', n: 1 } });
  assert.equal((await q({ role: 'ofitsiant', salaryTo: 200000, salaryPeriod: 'day' })).n, 3, 'kunlik maosh oylik talab bilan solishtirilmaydi');
});
test('ochiq ishlar: faqat ko\'rinadigan vakansiyalar, lavozim bo\'yicha', async () => {
  await M.Vacancy.create({ id: 'v2', agencyId: A, clientId: 'cl1', title: 'Yopiq', role: 'oshpaz', status: 'closed', listed: true });
  const L = oi.lavozimlar(await oi.ochiq(A, false)); assert.equal(L.n, 1); assert.deepEqual(L.roles, [{ role: 'ofitsiant', n: 1 }]);
});
