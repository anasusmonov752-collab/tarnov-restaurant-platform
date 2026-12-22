// Masofa (services/distance) va mijozning nomzodga savoli (services/ask) — 2026-12-22
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const D = require('../src/services/distance');
const rank = require('../src/services/rank');

const HOME = { lat: 41.300, lng: 69.285 }, WORK = { lat: 41.2925, lng: 69.2767 }, FAR = { lat: 41.200, lng: 69.100 };
const A = 'agAD', VID = '77777777-7777-4777-8777-777777777777';

test('masofa: vakansiya nuqtasi ustun, keyin nomi mos filial, keyin eng yaqini; O\'zbekistondan tashqari nuqta olinmaydi', () => {
  const cand = { home: HOME }, client = { places: [{ name: 'Sergeli', ...FAR }, { name: 'Mirobod', ...WORK }, { name: 'Nuqtasiz' }] };
  assert.deepEqual(D.nearest(cand, D.pointsOf({ location: 'Toshkent, Sergeli' }, client)), { km: Math.round(D.kmBetween(HOME, FAR)), name: 'Sergeli' });
  assert.deepEqual(D.nearest(cand, D.pointsOf({ location: 'Toshkent' }, client)), { km: 1, name: 'Mirobod' });
  assert.equal(D.nearest(cand, D.pointsOf({ location: 'Sergeli', geo: WORK }, client)).km, 1);
  // Yozilgan filial xaritada yo'q — boshqa filialdan o'lchangan yolg'on km chiqmaydi (Tarnov, 2026-12-22)
  const one = { places: [{ name: 'Sebzor', ...WORK }] };
  assert.deepEqual(D.pointsOf({ location: 'Chorsu' }, one), []);
  assert.deepEqual(D.pointsOf({ location: 'Sebzor, Drujba, Chorsu' }, one), []);
  assert.equal(D.missingOf({ location: 'Sebzor, Drujba, Chorsu' }, one), 'Drujba');
  assert.equal(D.pointsOf({ location: 'Sebzor' }, one).length, 1);
  assert.equal(D.pointsOf({ location: 'Mirobod tumani' }, client).length, 1);
  assert.equal(D.missingOf({ location: 'Toshkent' }, one), '');
  assert.equal(D.nearest({}, D.pointsOf({}, client)), null);
  assert.equal(D.nearest(cand, D.pointsOf({}, {})), null);
  for (const b of [null, {}, { lat: '', lng: '' }, { lat: 'x', lng: 1 }, { lat: 55.75, lng: 37.61 }]) assert.equal(D.cleanHome(b), null);
  assert.deepEqual([D.cleanHome({ lat: 41.299912, lng: 69.284567 }).lat, D.cleanHome({ lat: 41.299912, lng: 69.284567 }).lng], [41.3, 69.285]);
});
test('tartib: aniq masofa "yo\'lim 1 soat" javobidan ustun', () => {
  const NOW = new Date(), v = { role: 'ofitsiant', title: 'Ofitsiant' }, c = { role: 'ofitsiant', age: 22 };
  const a = { createdAt: NOW, screen: { fit: 'ok', start: 'now', commute: '90' } };
  const ks = way => rank.forVacancy(c, v, a, null, NOW, way).checks;
  assert.ok(ks(null).some(x => x.k === 'far' && x.ok === false));
  assert.ok(ks({ km: 3 }).some(x => x.k === 'kmNear' && x.ok === true));
  assert.ok(!ks({ km: 3 }).some(x => x.k === 'far'));
  assert.ok(ks({ km: 20 }).some(x => x.k === 'kmFar' && x.ok === false));
  assert.ok(ks({ km: 10 }).some(x => x.k === 'kmMid' && x.ok === null));
});

let rs, M = {}, R = {}, ask, ps, sent = [];
before(async () => {
  process.env.APP_URL = 'https://app.test';
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'Shortlist', 'SearchSession', 'Ask', 'ChatThread', 'ChatMessage']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.call = async () => ({});
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat: String(chat), text, opts }); return { message_id: 100 + sent.length }; };
  ask = require('../src/services/ask'); ps = require('../src/services/prescreen');
  const pick = (r, p, m) => { const l = r.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  const ma = require('../src/routes/miniapp'), ca = require('../src/routes/candidate');
  R = { ask: pick(ma, '/ask', 'post'), open: pick(ma, '/ask/open', 'post'), apps: pick(ma, '/applications', 'get'), search: pick(ma, '/search', 'post'), one: pick(ma, '/candidates/:id', 'get'),
    session: pick(ma, '/session/:key', 'post'), home: pick(ca, '/home', 'put'), jobs: pick(ca, '/vacancies', 'get') };
});
after(async () => { delete process.env.APP_URL; await mongoose.disconnect(); if (rs) await rs.stop(); });
beforeEach(async () => {
  sent = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'ad@test.uz', adminPassword: 'secret1' });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', status: 'active', credits: 2, tgChatId: 'c1', places: [{ id: 'p1', name: 'Mirobod', ...WORK }] });
  await M.Client.create({ id: 'cl2', agencyId: A, name: 'Boshqa', status: 'active', credits: 2, tgChatId: 'c2' });
  await M.Vacancy.create({ id: VID, agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open', location: 'Toshkent', confirmedAt: new Date() });
  const c = (id, x) => ({ id, restaurantId: A, fullName: 'Aziza Karimova', phone: '+99890111000' + id.slice(1), role: 'ofitsiant', source: 'anketa', ...x });
  await M.Candidate.create([c('k1', { tgChatId: 't1', tgState: 'linked', home: HOME }), c('k2', { source: 'hh', tgState: 'none', fullName: 'Hh Odam' }), c('k3', { tgChatId: 't3', tgState: 'linked', fullName: 'Uchinchi Odam', home: HOME })]);
  for (const k of ['k1', 'k2']) await M.Application.create({ id: 'a-' + k, agencyId: A, clientId: 'cl1', candidateId: k, vacancyId: VID, state: 'new' });
});
const run = (fn, req) => new Promise((resolve, reject) => {
  const res = { code: 200, headersSent: false, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
  fn(Object.assign({ params: {}, body: {}, query: {}, headers: {}, lang: 'uz', get: () => 'test.local', protocol: 'https' }, req), res, e => (e ? reject(e) : resolve({ code: 0 })));
});
const cl = async (fn, body = {}, x = {}, id = 'cl1') => run(fn, Object.assign({ client: await M.Client.findOne({ id }), body }, x));
const cd = async (fn, body = {}, id = 'k1') => run(fn, { cand: await M.Candidate.findOne({ id }), body });

test('mijoz kartasida faqat km: nuqta hech qayerda chiqmaydi (arizalar, qidiruv, rezyume)', async () => {
  const a = await cl(R.apps), s = await cl(R.search, { base: true }), o = await cl(R.one, {}, { params: { id: 'k1' } });
  const one = a.j.find(x => x.id === 'a-k1');
  assert.equal(one.candidate.km, 1);
  assert.ok(one.checks.some(x => x.k === 'kmNear' && /1 km/.test(x.t)));
  assert.equal(a.j.find(x => x.id === 'a-k2').candidate.km, null);
  assert.equal(s.j.candidates.find(x => x.id === 'k3').km, 1);
  for (const r of [a, s, o]) assert.ok(!/"home"|69\.285|41\.3\b/.test(JSON.stringify(r.j)), 'uy nuqtasi mijozga chiqmaydi');
  await M.Client.updateOne({ id: 'cl1' }, { $set: { places: [] } });
  const b = (await cl(R.apps)).j.find(x => x.id === 'a-k1').candidate;
  assert.deepEqual([b.km, b.kmNeed], [null, true]);
});
test('nomzod: hududini belgilaydi, ishlarda masofa chiqadi, ish joyining nuqtasi boshqa mijozniki aralashmaydi', async () => {
  assert.equal((await cd(R.home, { lat: 55.7, lng: 37.6 })).code, 400);
  const r = await cd(R.home, { lat: 41.2004, lng: 69.1001 });
  assert.deepEqual(r.j.home, { lat: 41.2, lng: 69.1 });
  const v = (await cd(R.jobs)).j.find(x => x.id === VID);
  assert.ok(v.km >= 15, 'km ' + v.km); assert.equal(v.hasPoint, true);
  await cd(R.home, { clear: true });
  assert.equal((await cd(R.jobs)).j.find(x => x.id === VID).km, null);
});
test('tekshiruv: masofa ma\'lum bo\'lsa yo\'l so\'ralmaydi; botdan xaritani belgilasa — savol o\'zi yopiladi', async () => {
  const v = await M.Vacancy.findOne({ id: VID }).lean();
  const go = async () => ps.start({ app: await M.Application.findOne({ id: 'a-k1' }), cand: await M.Candidate.findOne({ id: 'k1' }).lean(), vacancy: v });
  await go();
  let a = await M.Application.findOne({ id: 'a-k1' }).lean();
  assert.equal(a.screen.geoPre, true);
  assert.deepEqual(ps.stepsOf(a.screen), ['fit', 'start']);
  await M.Application.updateOne({ id: 'a-k1' }, { $set: { screen: { step: '' } } });
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { home: { lat: null, lng: null } } });
  await go();
  a = await M.Application.findOne({ id: 'a-k1' }).lean();
  assert.ok(!a.screen.geoPre);
  await M.Application.updateOne({ id: 'a-k1' }, { $set: { 'screen.step': 'start' } });
  const real = '88888888-8888-4888-8888-888888888888';
  await M.Application.updateOne({ id: 'a-k1' }, { $set: { id: real } });
  const q = await ps.handleCallback({ data: `ps:s:${real}:now`, chatId: 't1' });
  assert.ok(q.keyboard.flat().some(b => b.web_app && /profil\.html\?home=1$/.test(b.web_app.url)), 'xarita tugmasi');
  sent = [];
  await cd(R.home, HOME);
  a = await M.Application.findOne({ id: real }).lean();
  assert.deepEqual([a.screen.step, a.screen.geoPre], ['voice', true]);
  assert.equal(sent.filter(x => x.chat === 't1').length, 1);
});

test('savol: nomzodga botda, javob mijozga; ism va telefon yashirin; kredit va kontakt o\'zgarmaydi', async () => {
  const r = await cl(R.ask, { candidateId: 'k1', key: 'left' });
  assert.equal(r.code, 200, JSON.stringify(r.j));
  assert.equal(r.j.ask.st, 'sent');
  const m = sent.find(x => x.chat === 't1');
  assert.ok(/«Ofitsiant»/.test(m.text) && /nega ketgansiz/.test(m.text), m.text);
  assert.ok(!/Rayhon/.test(m.text), 'mijoz nomi ochilmaydi');
  const data = m.opts.reply_markup.inline_keyboard[0][0].callback_data;
  assert.ok(data.length <= 64);
  assert.equal((await ask.handleCallback({ data, chatId: 'begona' })).ok, false);
  assert.equal((await ask.handleCallback({ data, chatId: 't1' })).ok, true);
  const cand = await M.Candidate.findOne({ id: 'k1' }).lean();
  sent = [];
  const got = await ask.takeAnswer({ cand, text: 'Men Aziza, kafe yopildi. +998 90 111 22 33, @aziza_k, t.me/aziza' });
  assert.ok(got);
  const c = sent.find(x => x.chat === 'c1');
  assert.ok(/kafe yopildi/.test(c.text));
  assert.ok(!/Aziza|aziza|111 22 33/.test(c.text), c.text);
  assert.ok(/miniapp\.html\?ask=k1$/.test(c.opts.reply_markup.inline_keyboard[0][0].web_app.url));
  assert.equal(await ask.takeAnswer({ cand, text: 'yana gap' }), null, 'javob bir marta');
  const card = (await cl(R.apps)).j.find(x => x.id === 'a-k1').candidate;
  assert.deepEqual([card.asks.length, card.asks[0].st], [1, 'answered']);
  assert.equal((await M.Client.findOne({ id: 'cl1' }).lean()).credits, 2);
  assert.equal((await cl(R.apps, {}, {}, 'cl2')).j.length, 0);
});
test('savol: kontakt so\'rab yoki yozib bo\'lmaydi, begona nomzodga yo\'q, javobsiz 2 tadan ortiq yo\'q', async () => {
  assert.equal((await cl(R.ask, { candidateId: 'k1', text: 'Menga yozing @menejer_uz' })).code, 400);
  assert.equal((await cl(R.ask, { candidateId: 'k1', text: 'Raqamim +998 90 123 45 67' })).code, 400);
  assert.equal((await cl(R.ask, { candidateId: 'k1', text: ' ' })).code, 400);
  assert.equal((await cl(R.ask, { candidateId: 'k1', key: 'left' }, {}, 'cl2')).code, 404);
  assert.equal((await cl(R.ask, { candidateId: 'k1', key: 'left' })).code, 200);
  assert.equal((await cl(R.ask, { candidateId: 'k1', text: 'Shanba kuni ham ishlaysizmi?' })).code, 200);
  assert.equal((await cl(R.ask, { candidateId: 'k1', key: 'long' })).code, 400);
});
test('savol: botda yo\'q nomzod — HR suhbatiga tushadi, nomzodga xabar ketmaydi, telefon chiqmaydi', async () => {
  const r = await cl(R.ask, { candidateId: 'k2', key: 'sal' });
  assert.equal(r.j.ask.st, 'hr');
  const m = await M.ChatMessage.findOne({}).lean();
  assert.ok(/maosh/.test(m.text) && !/Hh Odam|998/.test(m.text), m.text);
  assert.equal(sent.filter(x => x.chat === 't1' || x.chat === 't3').length, 0);
});
test('javob: savolsiz gap, botga bergan savoli va eski savol javob hisoblanmaydi; savol xabariga reply — hisoblanadi', async () => {
  const cand = await M.Candidate.findOne({ id: 'k1' }).lean();
  assert.equal(await ask.takeAnswer({ cand, text: 'salom' }), null);
  await cl(R.ask, { candidateId: 'k1', key: 'late' });
  assert.equal(await ask.takeAnswer({ cand, text: 'Qanday vakansiyalar bor?' }), null);
  assert.equal(await ask.takeAnswer({ cand, text: '/start' }), null);
  await M.Ask.updateMany({}, { $set: { createdAt: new Date(Date.now() - 5 * 36e5) } });
  assert.equal(await ask.takeAnswer({ cand, text: 'Taksida qaytaman' }), null, '5 soatdan keyin oddiy gap');
  const { tgMessageId } = await M.Ask.findOne({}).lean();
  assert.ok(await ask.takeAnswer({ cand, text: 'Taksida qaytaman', replyTo: tgMessageId }));
});
test('"Nomzodni ochish": ariza bermagan nomzod ham (umumiy bazadan) ochiladi; savol bermagan mijozga — yo\'q', async () => {
  await cl(R.search, { base: true });
  assert.equal((await cl(R.ask, { candidateId: 'k3', key: 'long' })).code, 200);
  await M.SearchSession.deleteMany({});
  const o = await cl(R.open, { candidateId: 'k3' });
  const s = await cl(R.session, {}, { params: { key: o.j.key } });
  assert.equal(s.j.candidates[0].id, 'k3');
  assert.equal(s.j.candidates[0].asks.length, 1);
  assert.equal((await cl(R.open, { candidateId: 'k3' }, {}, 'cl2')).code, 404);
});
