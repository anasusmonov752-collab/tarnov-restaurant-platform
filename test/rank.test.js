// Kim tepada turadi (services/rank) va "Umumiy baza" bo'limi (POST /search {base:true}) — 2026-12-22
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const rank = require('../src/services/rank');

const NOW = new Date('2026-12-22T09:00:00Z'), H = 36e5, D = 864e5;
const V = { role: 'ofitsiant', title: 'Ofitsiant', shift: 'kechki', location: 'Mirobod', schedule: '6/1, 16:00-23:00', requirements: ['Rus tilini bilish'] };
const good = { role: 'ofitsiant', location: 'Toshkent, Mirobod', shift: 'kechki', age: 24, startWhen: 'now', languages: ['Rus — erkin'],
  workRaw: [{ role: 'ofitsiant', place: 'Kafe', mo: 30 }] };
const app = (h, scr = {}) => ({ createdAt: new Date(NOW - h * H), screen: Object.assign({ fit: 'ok', start: 'now', commute: '30' }, scr) });
const keys = (r, v) => r.checks.filter(x => x.ok === v).map(x => x.k);

test('ariza: hamma belgi to\'g\'ri — tepada, sabablari bilan', () => {
  const r = rank.forVacancy(good, V, app(2), null, NOW);
  assert.equal(r.g, 'top');
  assert.deepEqual(keys(r, true), ['jobY', 'lang', 'shift', 'near', 'fit', 'soon', 'fresh']);
  assert.equal(r.mo, 30);
});
test('ariza: rad etgan, til bilmaydigan yoki 18 ga to\'lmagan — oxirida, lekin ro\'yxatda qoladi', () => {
  assert.equal(rank.forVacancy(good, V, app(2, { fit: 'no' }), null, NOW).g, 'low');
  assert.equal(rank.forVacancy(Object.assign({}, good, { age: 17 }), V, app(2), null, NOW).g, 'low');
  const noRus = rank.forVacancy(Object.assign({}, good, { languages: [], rawText: 'Rus tilini bilasizmi: bilmayman' }), V, app(2), null, NOW);
  assert.equal(noRus.g, 'low');
  assert.ok(keys(noRus, false).includes('langNo'));
});
test('ariza: eskirgani va suhbatga kelmagani o\'rnini pasaytiradi; yosh va jins ta\'sir qilmaydi', () => {
  const n = (c, a, rel) => rank.forVacancy(c, V, a, rel, NOW).n;
  assert.ok(n(good, app(2)) > n(good, app(24 * 9)));
  assert.ok(n(good, app(2), { came: 0, total: 1 }) < n(good, app(2)));
  assert.ok(n(good, app(2), { came: 2, total: 2 }) > n(good, app(2)));
  assert.equal(n(Object.assign({}, good, { age: 52, gender: 'male' }), app(2)), n(Object.assign({}, good, { age: 20, gender: 'female' }), app(2)));
});
test('baza: tajribalisi tepada, ish joyi yozilmagani "tajribasiz" deyilmaydi, bitta telefon — bir marta', () => {
  const base = { role: 'ofitsiant', createdAt: new Date(NOW - 60 * D), tgState: 'none' };
  const hh = Object.assign({}, base, { id: 'hh', source: 'hh', phone: '+998 90 111 22 33', experienceYears: 6, languages: ['Русский — Свободно'],
    workHistory: [{ position: 'Официант', company: 'A', period: '6 лет' }] });
  const ank = Object.assign({}, base, { id: 'ank', source: 'anketa', phone: '+998901112244', tgState: 'linked', phoneVerifiedAt: NOW, startWhen: 'now', createdAt: NOW, workNone: true });
  const dup = Object.assign({}, base, { id: 'dup', phone: '998901112233' });
  const l = rank.orderBase([dup, ank, hh], { role: 'ofitsiant', now: NOW });
  assert.deepEqual(l.map(x => x.c.id), ['hh', 'ank']);
  assert.ok(l[1].r.checks.some(x => x.k === 'jobNone' && x.ok === false));
  assert.ok(rank.forBase(dup, { now: NOW }).checks.some(x => x.k === 'jobAsk' && x.ok === null));
});
test('kartaga ma\'lum emas belgilar chiqmaydi, ✓ lar birinchi', () => {
  const out = rank.publicChecks([{ k: 'a', ok: false, v: {} }, { k: 'b', ok: null, v: {} }, { k: 'c', ok: true, v: {} }], k => k);
  assert.deepEqual(out.map(x => x.t), ['rk.c', 'rk.a']);
});
test('har belgining uz va ru matni bor', () => {
  const I = require('../public/js/th-i18n'), src = require('fs').readFileSync(require.resolve('../src/services/rank'), 'utf8');
  const ks = [...new Set([...src.matchAll(/\b(?:ok|no)\('(\w+)'/g)].map(m => m[1]))];
  assert.ok(ks.length > 20);
  for (const k of ks) for (const l of ['uz', 'ru']) assert.notEqual(I.t(l, 'rk.' + k, { n: 2 }), 'rk.' + k, l + ' ' + k);
});

// ── API ──
let rs, M = {}, R = {};
const A = 'agRK', VID = '55555555-5555-4555-8555-555555555555';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'Shortlist', 'SearchSession', 'Interview', 'CreditLedger']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.sendMessage = async () => ({ message_id: 1 }); tg.call = async () => ({});
  const ma = require('../src/routes/miniapp');
  const h = (p, m = 'post') => { const l = ma.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  R = { search: h('/search'), more: h('/search/:key/more'), inv: h('/search/:key/candidates/:id/interview'), pick: h('/shortlist'), apps: h('/applications', 'get') };
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'rk@test.uz', adminPassword: 'secret1' });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', status: 'active', credits: 2, tgChatId: 'c1', address: 'Chilonzor 9' });
  await M.Vacancy.create({ id: VID, agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open' });
  const c = (id, x) => Object.assign({ id, restaurantId: A, fullName: 'Sirli Ism' + id, phone: '+99890555' + String(1000 + +id.replace(/\D/g, '')), role: 'ofitsiant' }, x);
  await M.Candidate.create([
    c('k1', { source: 'hh', experienceYears: 7, tgState: 'none', workHistory: [{ position: 'Официант', company: 'Basri', period: '7 лет' }], education: 'Среднее' }),
    c('k2', { source: 'anketa', tgChatId: 't2', tgState: 'linked', experienceYears: 1, startWhen: 'now', workHistory: [{ position: 'Ofitsiant', company: 'Evos', period: '1 yil' }] }),
    c('k3', { source: 'anketa', tgChatId: 't3', tgState: 'linked', workNone: true }),
    c('k4', { source: 'anketa', tgChatId: 't4', tgState: 'linked', role: 'oshpaz', experienceYears: 2 }),
    c('k5', { source: 'anketa', tgChatId: 't5', tgState: 'linked', experienceYears: 9 }),
    c('k6', { source: 'hh', experienceYears: 9, jobStatus: 'not_looking' })
  ]);
  await M.Application.create({ id: 'a5', agencyId: A, clientId: 'cl1', candidateId: 'k5', vacancyId: VID, state: 'new', screen: { fit: 'ok', start: 'now', commute: '30', step: 'done' } });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });
const call = async (fn, params = {}, body = {}) => {
  const client = await M.Client.findOne({ id: 'cl1' });
  return new Promise((resolve, reject) => {
    const res = { code: 200, headersSent: false, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
    fn({ client, params, body, query: {}, headers: {}, lang: 'uz', get: () => 'test.local', protocol: 'https' }, res, e => (e ? reject(e) : resolve({ code: 0 })));
  });
};

test('umumiy baza: lavozimsiz ochiladi, hh va anketa aralash, ariza bergan va ish qidirmayotgan chiqmaydi, ism yashirin', async () => {
  const r = await call(R.search, {}, { base: true });
  assert.equal(r.code, 200, JSON.stringify(r.j));
  assert.deepEqual(r.j.candidates.map(x => x.id), ['k1', 'k4', 'k2', 'k3']);
  assert.equal(r.j.total, 4);
  assert.deepEqual(r.j.roles.slice().sort(), ['ofitsiant', 'oshpaz']);
  assert.ok(!/Sirli|99890555/.test(JSON.stringify(r.j)), 'ism va telefon chiqmaydi');
  assert.ok(!/"source"|rawText/.test(JSON.stringify(r.j)));
  assert.ok(r.j.candidates[0].checks.some(x => x.ok && /7 yil/.test(x.t)));
  assert.ok(r.j.candidates[0].education, 'o\'qishi kartada');
  assert.equal(r.j.candidates[0].workHistory[0].company, 'Basri');
  // lavozimsiz oddiy qidiruv avvalgidek rad etiladi
  assert.equal((await call(R.search, {}, { criteria: {} })).code, 400);
});
test('bazadan chaqirish: vakansiyani mijoz beradi; begona yoki yo\'q vakansiya bilan bo\'lmaydi; chaqirganda 1 kredit', async () => {
  const s = (await call(R.search, {}, { base: true, criteria: { role: 'ofitsiant' } })).j;
  const p = { key: s.key, id: 'k2' };
  assert.equal((await call(R.inv, p, { mode: 'pick' })).code, 400);
  assert.equal((await call(R.inv, p, { mode: 'pick', vacancyId: 'begona' })).code, 400);
  const r = await call(R.inv, p, { mode: 'pick', vacancyId: VID });
  assert.equal(r.code, 200, JSON.stringify(r.j));
  assert.equal((await M.Client.findOne({ id: 'cl1' }).lean()).credits, 1);
  assert.equal((await M.Shortlist.findOne({ id: r.j.shortlistId }).lean()).vacancyId, VID);
  // chaqirilgan odam bazada qayta chiqmaydi
  const again = (await call(R.search, {}, { base: true })).j;
  assert.ok(!again.candidates.some(x => x.id === 'k2'));
});
test('botda yo\'q nomzod: HR orqali — mijozning vakansiyasiga bog\'lanadi', async () => {
  const s = (await call(R.search, {}, { base: true })).j;
  const r = await call(R.pick, {}, { key: s.key, ids: ['k1'], vacancyId: VID });
  assert.equal(r.code, 200, JSON.stringify(r.j));
  const sl = await M.Shortlist.findOne({ 'items.candidateId': 'k1' }).lean();
  assert.equal(sl.vacancyId, VID);
});
test('arizalar: foiz yo\'q, belgilar va guruh bor', async () => {
  const it = (await call(R.apps)).j.find(x => x.id === 'a5');
  assert.equal(it.score, undefined);
  assert.equal(it.fit.g, 'top');
  assert.ok(it.checks.some(x => x.ok && x.k === 'fresh'));
});
