// "O'zimda sinab ko'rish" (2026-12-01): potensial mijozning sinov nusxasi — admin o'z Telegramida mijoz ko'radigan
// hamma narsani ko'radi; haqiqiy nomzodlarga xabar yo'q, ariza yaratilmaydi; admin ulanishlari (Tarnov) qaytariladi.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, sent = [], R = {}, hook;
const A = 'agLT', VID = '66666666-6666-4666-8666-666666666666';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'CreditLedger', 'Shortlist', 'Interview', 'Offer', 'TestMode']) {
    M[n] = require('../src/models/' + n); await M[n].syncIndexes();
  }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true;
  tg.platformUsername = async () => 'TalentHubUzBot'; tg.ensureWebhook = async () => ({ ok: true });
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat: String(chat), text, opts }); return { message_id: 1 }; };
  tg.setChatMenuButton = async () => ({});
  const h = (r, m, p) => { const l = r.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  const ext = require('../src/routes/ext'), ma = require('../src/routes/miniapp'), t = require('../src/routes/telegram');
  R.test = h(ext, 'post', '/leads/:clientId/test');
  R.list = h(ma, 'get', '/applications'); R.act = h(ma, 'post', '/applications/:id/:action');
  hook = h(t, 'post', '/webhook/:secret');
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'lt@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Client.create([
    { id: 'tarnov', agencyId: A, name: 'Tarnov', status: 'active', tgChatId: '900' },          // admin'ning Telegrami Tarnovga ulangan
    { id: 'cl1', agencyId: A, name: 'TETTO Lounge', status: 'pending', managed: true }
  ]);
  await M.Vacancy.create({ id: VID, agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open',
    salaryFrom: 320000, salaryPeriod: 'day', schedule: '6/1, 15:00–03:00', location: 'Yunusobod', requirements: ['Rus tilini bilish'], duties: ['Xizmat'] });
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Hasan', phone: '+998901110001', role: 'ofitsiant', tgChatId: '701', tgState: 'linked' },
    { id: 'k2', restaurantId: A, fullName: 'Sardor', phone: '+998901110002', role: 'ofitsiant', tgChatId: '702', tgState: 'linked' },
    { id: 'h1', restaurantId: A, fullName: 'Malika', phone: '+998901110003', role: 'ofitsiant', source: 'hh' }
  ]);
  await M.Application.create([
    { id: 'a1', agencyId: A, clientId: 'cl1', candidateId: 'k1', vacancyId: VID, state: 'new', recommendedAt: new Date() },
    { id: 'a2', agencyId: A, clientId: 'cl1', candidateId: 'k2', vacancyId: VID, state: 'new', recommendedAt: new Date() }
  ]);
  await M.Offer.create({ id: 'of_x1', agencyId: A, clientId: 'cl1', vacancyId: VID, candidateId: 'h1', state: 'offered' });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = (fn, req) => new Promise((resolve, reject) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
  fn(Object.assign({ user: { restaurantId: A }, params: {}, body: {}, query: {}, headers: {}, lang: 'uz', get: () => 'test.local', protocol: 'https' }, req), res,
    e => (e ? reject(e) : resolve({ code: 0 })));
});
const start = (chat, payload) => new Promise((resolve, reject) => {
  const res = { json() { return this; }, status() { return this; } };
  hook({ params: { secret: 's' }, body: { update_id: Math.floor(Math.random() * 1e9), message: { message_id: 5, chat: { id: +chat, type: 'private' },
    from: { id: +chat, language_code: 'uz' }, text: '/start ' + payload } }, get: x => (x === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'),
    protocol: 'https', headers: {} }, res, e => (e ? reject(e) : resolve())).then(resolve, reject);
});

test('sinov nusxasi: admin ochadi, mijoz ko\'radigan hamma narsa; nomzodlarga xabar yo\'q; Tarnov ulanishi qaytariladi', async () => {
  const r = await call(R.test, { params: { clientId: 'cl1' } });
  assert.deepEqual([r.j.apps, r.j.extra], [2, 1]);
  assert.match(r.j.name, /SINOV · TETTO Lounge/);
  const token = r.j.link.split('client_')[1];

  // Admin bo'lmagan odam ocholmaydi
  sent = [];
  await start('555', 'client_' + token);
  assert.match(sent.find(x => x.chat === '555').text, /faqat agentlik admini/);

  // Admin (900): test rejimi — Tarnov uziladi (eslab qolinadi), nusxa ulanadi, nomi bilan salom
  sent = [];
  await start('900', 'client_' + token);
  const copy = await M.Client.findOne({ agencyId: A, isTest: true, managed: true }).lean();
  assert.equal(copy.tgChatId, '900');
  assert.equal((await M.Client.findOne({ id: 'tarnov' }).lean()).tgChatId, '', 'vaqtincha uzildi');
  assert.equal((await M.Client.findOne({ id: 'cl1' }).lean()).tgChatId || '', '', 'haqiqiy mijozga tegilmadi');
  const hello = sent.find(x => x.chat === '900' && /Bu — TalentHub/.test(x.text));
  assert.match(hello.text, /^Assalomu alaykum, 🧪 SINOV · TETTO Lounge!/);
  assert.match(hello.text, /Sizga eng mos 2 tasini tanladik/);

  // Mini App: 2 arizachi (oddiy ko'rinishda) + 1 qo'shimcha (o'z guruhida)
  const client = await M.Client.findOne({ id: copy.id });
  const list = (await call(R.list, { client })).j;
  assert.equal(list.length, 3);
  assert.equal(list.filter(x => x.offer).length, 1, 'qo\'shimcha nomzod alohida guruhda');
  assert.equal(list.filter(x => !x.offer && x.vacancyTitle === 'Ofitsiant').length, 2, 'arizachilar oddiy ko\'rinishda');

  // "Suhbatga chaqirish" / "Kerak emas" — haqiqiy nomzodlarga (701, 702) xabar YO'Q, ariza yaratilmaydi/o'zgarmaydi
  sent = [];
  const apps = list.filter(x => !x.offer);
  assert.equal((await call(R.act, { client, params: { id: apps[0].id, action: 'pick' } })).j.state, 'shortlisted');
  assert.equal((await call(R.act, { client, params: { id: apps[1].id, action: 'reject' } })).j.state, 'rejected');
  assert.ok(!sent.some(x => ['701', '702'].includes(x.chat)), 'nomzodlarga xabar ketmadi');
  assert.ok(sent.some(x => x.chat === '900' && /🧪 SINOV/.test(x.text)), 'agentlikka — SINOV belgisi bilan');
  assert.equal(await M.Application.countDocuments({}), 2);
  assert.deepEqual((await M.Application.find({}).lean()).map(a => a.state), ['new', 'new'], 'haqiqiy arizalar o\'zgarmadi');

  // /test -> Admin: Tarnov qaytadi
  await require('../src/services/testMode').setMode('900', 'admin', { id: 900 });
  assert.equal((await M.Client.findOne({ id: 'tarnov' }).lean()).tgChatId, '900');

  // Qayta bosish — nusxa noldan (eski tanlovlar o'chadi)
  const r2 = await call(R.test, { params: { clientId: 'cl1' } });
  assert.equal(r2.j.apps, 2);
  assert.equal(await M.Offer.countDocuments({ clientId: copy.id, state: 'offered' }), 3);
  assert.equal(await M.Client.countDocuments({ isTest: true, managed: true }), 1, 'nusxa bitta');
});

test('vakansiya tartibi: birinchi ochilgani (asosiy e\'lon) birinchi — arizasi kam bo\'lsa ham; nusxada ham', async () => {
  const VX = '77777777-7777-4777-8777-777777777777';
  await M.Vacancy.create({ id: VX, agencyId: A, clientId: 'cl1', title: 'Xostess', role: 'xostess', status: 'open', createdAt: new Date(Date.now() - 864e5),
    salaryFrom: 300000, salaryPeriod: 'day', schedule: '6/1', location: 'Yunusobod', requirements: ['Rus tili'], duties: ['Kutib olish'] });
  await M.Candidate.create({ id: 'x1', restaurantId: A, fullName: 'X1', phone: '+998902220001', role: 'xostess' });
  await M.Application.create({ id: 'ax1', agencyId: A, clientId: 'cl1', candidateId: 'x1', vacancyId: VX, state: 'new', recommendedAt: new Date() });
  const real = await M.Client.findOne({ id: 'cl1' });
  const rows = (await call(R.list, { client: real })).j;
  const ordOf = title => Math.min(...rows.filter(x => (x.offer ? x.offerVac : x.vacancyTitle) === title).map(x => x.vacOrder));
  assert.ok(ordOf('Xostess') < ordOf('Ofitsiant'), 'Xostess (avval ochilgan, 1 ariza) Ofitsiantdan (2 ariza) oldin');
  await call(R.test, { params: { clientId: 'cl1' } });
  const copy = await M.Client.findOne({ agencyId: A, isTest: true, managed: true });
  const cr = (await call(R.list, { client: copy })).j;
  const cOrd = title => Math.min(...cr.filter(x => (x.offer ? x.offerVac : x.vacancyTitle) === title).map(x => x.vacOrder));
  assert.ok(cOrd('Xostess') < cOrd('Ofitsiant'), 'nusxada ham shu tartib');
});

test('mijoz qadamlari (panel): Mini App ochildi (30 daqiqada bitta), rezyume ko\'rildi, "Tajribali" bosildi, qaror', async () => {
  const ma = require('../src/routes/miniapp'), ext = require('../src/routes/ext');
  const h = (r, m, p) => { const l = r.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  const me = h(ma, 'get', '/me'), ofs = h(ma, 'post', '/lead/offers'), seen = h(ma, 'post', '/applications/:id/seen'), leads = h(ext, 'get', '/leads');
  sent = [];
  let cl = await M.Client.findOne({ id: 'cl1' });
  await call(me, { client: cl });
  await new Promise(r => setTimeout(r, 50));
  cl = await M.Client.findOne({ id: 'cl1' });
  await call(me, { client: cl });                                   // darhol qayta — yangi ochilish emas
  await new Promise(r => setTimeout(r, 50));
  assert.ok(sent.some(x => x.chat === '900' && /nomzodlarni ko'ryapti/.test(x.text)), 'agentlikka birinchi ochilish xabari');
  assert.equal(sent.filter(x => /nomzodlarni ko'ryapti/.test(x.text)).length, 1, 'xabar bir marta');
  cl = await M.Client.findOne({ id: 'cl1' });
  await call(seen, { client: cl, params: { id: 'a1' } });
  await call(seen, { client: cl, params: { id: 'of_x1' } });
  await call(ofs, { client: cl });
  const row = (await call(leads, {})).j.items.find(x => x.id === 'cl1');
  const st = row.steps;
  assert.ok(st.appAt && st.ofAt);
  assert.equal(st.appOpens, 1);
  assert.equal(st.ofShown, 1); assert.equal(st.ofSeen, 1);
  assert.ok(st.shown >= 2 && st.seen >= 1);
  assert.equal(typeof st.picked, 'number');
});
