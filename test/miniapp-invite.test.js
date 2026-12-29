// ── Mini App: arizadan to'g'ridan-to'g'ri suhbatga chaqirish (2026-12-15) ──
// POST /api/ma/applications/:id/interview — 1 kredit yechiladi, ism ochiladi, telefon yopiq (2026-12-23).
// Yiqilsa (balans band, nomzod botda emas) — ariza va tanlov avvalgi holatiga qaytadi.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, R = {}, sent = [];
const A = 'agMI', VID = '44444444-4444-4444-8444-444444444444';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'CreditLedger', 'Shortlist', 'Interview']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat, text, opts }); return { message_id: 1 }; };
  tg.call = async () => ({});
  const ma = require('../src/routes/miniapp');
  const h = p => { const l = ma.stack.find(x => x.route && x.route.path === p && x.route.methods.post); return l.route.stack[l.route.stack.length - 1].handle; };
  R.inv = h('/applications/:id/interview');

  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'mi@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', status: 'active', credits: 1, tgChatId: 'c100', address: 'Chilonzor 9' });
  await M.Vacancy.create({ id: VID, agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open' });
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Aziza', phone: '+998901112233', role: 'ofitsiant', tgChatId: 'k200', tgState: 'linked' },
    { id: 'k2', restaurantId: A, fullName: 'Bekzod', phone: '+998901112244', role: 'ofitsiant', tgChatId: 'k300', tgState: 'linked' },
    { id: 'k3', restaurantId: A, fullName: 'Sardor', phone: '+998901112255', role: 'ofitsiant' }
  ]);
  await M.Application.create([
    { id: 'a1', agencyId: A, clientId: 'cl1', candidateId: 'k1', vacancyId: VID, state: 'new' },
    { id: 'a2', agencyId: A, clientId: 'cl1', candidateId: 'k2', vacancyId: VID, state: 'seen' },
    { id: 'a3', agencyId: A, clientId: 'cl1', candidateId: 'k3', vacancyId: VID, state: 'new' }
  ]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = async (fn, id, body = {}) => {
  const client = await M.Client.findOne({ id: 'cl1' });
  return new Promise((resolve, reject) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
    fn({ client, params: { id }, body, query: {}, headers: {}, lang: 'uz', get: () => 'test.local', protocol: 'https' }, res,
      e => (e ? reject(e) : resolve({ code: 0 })));
  });
};
const handler = (path, m) => { const l = require('../src/routes/miniapp').stack.find(x => x.route && x.route.path === path && x.route.methods[m]);
  return l.route.stack[l.route.stack.length - 1].handle; };
const bal = async () => (await M.Client.findOne({ id: 'cl1' }).lean()).credits;

test('chaqirish: taklif ketdi, 1 kredit yechildi, ism ochiq, telefon yopiq, ariza tanlovda', async () => {
  const r = await call(R.inv, 'a1', { mode: 'pick' });
  assert.equal(r.code, 200, JSON.stringify(r.j));
  assert.equal(r.j.iv.status, 'offered');
  assert.equal(r.j.iv.pendingCharge, false);
  assert.equal(await bal(), 0);
  const a = await M.Application.findOne({ id: 'a1' }).lean();
  assert.equal(a.state, 'shortlisted');
  assert.equal(a.shortlistId, r.j.shortlistId);
  const it = (await M.Shortlist.findOne({ id: r.j.shortlistId }).lean()).items.find(i => i.candidateId === 'k1');
  assert.ok(it.revealedAt); assert.equal(it.phoneClosed, true);
  assert.ok(sent.some(x => x.chat === 'k200'), 'nomzodga taklif');
  assert.equal(await M.CreditLedger.countDocuments({ reason: 'reveal' }), 1);
  // Mijoz ekrani: ism bor, telefon yo'q — ro'yxatda ham, rezyumeda ham
  const L = handler('/shortlists', 'get'), C = handler('/candidates/:id', 'get');
  const card = (await call(L, '')).j.flatMap(s => s.items).find(x => x.candidateId === 'k1');
  assert.ok(card.contact.fullName); assert.equal(card.contact.phone, ''); assert.equal(card.contact.phoneLocked, true);
  const rz = (await call(C, 'k1')).j;
  assert.ok(rz.fullName); assert.equal(rz.phone, ''); assert.equal(rz.phoneLocked, true);
});

test('balans band (javob kutilayotgan chaqiruv bor) — 400 noCredits, ariza va tanlov avvalgi holatiga qaytadi', async () => {
  const r = await call(R.inv, 'a2', { mode: 'pick' });
  assert.equal(r.code, 400);
  assert.equal(r.j.noCredits, true);
  const a = await M.Application.findOne({ id: 'a2' }).lean();
  assert.equal(a.state, 'seen');
  assert.equal(a.shortlistId, '');
  const sl = await M.Shortlist.findOne({ agencyId: A, clientId: 'cl1' }).lean();
  assert.ok(!sl.items.some(i => i.candidateId === 'k2'));
});

test('nomzod botda emas — 400 no_tg, ariza tegilmaydi', async () => {
  const r = await call(R.inv, 'a3', { mode: 'pick' });
  assert.equal(r.code, 400);
  assert.equal(r.j.code, 'no_tg');
  assert.equal((await M.Application.findOne({ id: 'a3' }).lean()).state, 'new');
});

test('bazadagi nomzod ("Mos nomzodlar" seansidan): chaqiriladi, 1 kredit; seansda yo\'q yoki vakansiyasiz — rad', async () => {
  const SearchSession = require('../src/models/SearchSession');
  const ma = require('../src/routes/miniapp');
  const l = ma.stack.find(x => x.route && x.route.path === '/search/:key/candidates/:id/interview');
  const fn = l.route.stack[l.route.stack.length - 1].handle;
  await M.Candidate.create({ id: 'k9', restaurantId: A, fullName: 'Nilufar', phone: '+998901119999', role: 'ofitsiant', tgChatId: 'k900', tgState: 'linked' });
  await M.Client.updateOne({ id: 'cl1' }, { $inc: { credits: 1 } });
  await SearchSession.create({ key: 'sk1', agencyId: A, clientId: 'cl1', candidateIds: ['k9'], vacancyId: VID });
  await SearchSession.create({ key: 'sk2', agencyId: A, clientId: 'cl1', candidateIds: ['k9'] });
  const callP = async (key, id) => {
    const client = await M.Client.findOne({ id: 'cl1' });
    return new Promise((resolve, reject) => {
      const res = { code: 200, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
      fn({ client, params: { key, id }, body: { mode: 'pick' }, query: {}, headers: {}, lang: 'uz', get: () => 'test.local', protocol: 'https' }, res,
        e => (e ? reject(e) : resolve({ code: 0 })));
    });
  };
  assert.equal((await callP('sk1', 'k1')).code, 404, 'seansda yo\'q nomzod');
  assert.equal((await callP('sk2', 'k9')).code, 400, 'vakansiyasiz qidiruv');
  const before = await bal();
  const r = await callP('sk1', 'k9');
  assert.equal(r.code, 200, JSON.stringify(r.j));
  assert.equal(await bal(), before - 1, 'chaqirganda yechildi');
  const it = (await M.Shortlist.findOne({ id: r.j.shortlistId }).lean()).items.find(i => i.candidateId === 'k9');
  assert.ok(it.revealedAt);
  assert.ok(sent.some(x => x.chat === 'k900'), 'nomzodga taklif');
});

// Kontaktni to'g'ridan-to'g'ri ochish yo'q (2026-12-23): eski ilova yuborsa — tushunarli javob, kredit va ariza tegilmaydi
test('"open" amali yopilgan', async () => {
  const before = await bal();
  const ma = require('../src/routes/miniapp');
  const l = ma.stack.find(x => x.route && x.route.path === '/applications/:id/:action');
  const fn = l.route.stack[l.route.stack.length - 1].handle;
  const client = await M.Client.findOne({ id: 'cl1' });
  const r = await new Promise((resolve, reject) => fn({ client, params: { id: 'a3', action: 'open' }, body: {}, query: {}, headers: {}, lang: 'uz', get: () => 't', protocol: 'https' },
    { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, j }); } }, e => (e ? reject(e) : resolve({ code: 0 }))));
  assert.equal(r.code, 400); assert.match(r.j.error, /suhbatga chaqiring/);
  assert.equal(await bal(), before);
  assert.equal((await M.Application.findOne({ id: 'a3' }).lean()).state, 'new');
});

// 2026-12-29 (Anas): bazadan topilgan xostessga "Vakansiya ochish: Xostess" chiqdi, vakansiyasi esa ochiq edi —
// qidiruvdan ochilganda ilova vakansiyalar ro'yxatini umuman yuklamagan edi
test('bazadan chaqirish: vakansiya tanlash va ro\'yxat yuklanmaguncha "vakansiya oching" deyilmasligi', () => {
  const h = require('fs').readFileSync(require('path').join(__dirname, '../public/miniapp.html'), 'utf8').replace(/\r\n/g, '\n');
  const vacsFor = new Function(h.match(/function vacsFor\(all, roles\)\{[\s\S]*?\n\}/)[0] + ' return vacsFor;')();
  const V = [{ id: 1, role: 'ofitsiant', status: 'open' }, { id: 2, role: 'xostess', status: 'open' }, { id: 3, role: 'xostess', status: 'closed' }, { id: 4, role: 'boshqa', status: 'open' }];
  const ids = r => r.map(v => v.id);
  assert.deepEqual([ids(vacsFor(V, [null, 'xostess'])), vacsFor(V, [null, 'xostess']).same], [[2], true]);
  assert.deepEqual(ids(vacsFor(V, ['xostess', 'ofitsiant'])), [2], 'qidirilgan lavozim nomzodnikidan ustun');
  assert.deepEqual([ids(vacsFor(V, [null, 'barista'])), vacsFor(V, [null, 'barista']).same], [[1, 2, 4], false], 'mosi yo\'q — boshqa ochiqlari tanlanadi');
  assert.deepEqual(ids(vacsFor([], ['xostess'])), []);
  assert.match(h, /free && !MANAGED && c\.tg && !vs\.same && vacHol !== 'ok'/, 'avval serverdan so\'raladi');
});
