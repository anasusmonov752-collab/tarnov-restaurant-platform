// ── Yuborilgan anketani tuzatish (services/tuzat, services/telefon, 2026-12-28) ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, survey, tuzat, telefon, sent = [];
const A = 'agTZ', TG = '901';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Candidate', 'Vacancy', 'Restaurant', 'Survey', 'SurveyResponse', 'Application']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return { message_id: 1 }; };
  survey = require('../src/services/survey'); tuzat = require('../src/services/tuzat'); telefon = require('../src/services/telefon');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });
beforeEach(async () => {
  sent = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'tz@test.uz', adminPassword: 'secret1', telegram: { adminChatId: 'adm' } });
  await survey.ensureDefault(A);
});

const cand = (x = {}) => M.Candidate.create(Object.assign({ id: 'c1', restaurantId: A, tgChatId: TG, fullName: 'Aziza Karimova', role: 'ofitsiant', desiredPosition: 'Ofitsiant',
  phone: '+998901112233', phoneVerifiedAt: new Date(), birthDate: new Date('2003-05-10'), age: 23, gender: 'female', location: 'Toshkent, Chilonzor', languages: ['O\'zbek', 'Rus'], source: 'survey' }, x));
const cur = () => M.Candidate.findOne({ id: 'c1' });
const set = async (r, k, v) => { r.answers = Object.assign({}, r.answers, { [k === 'phone' && r.phoneVerifiedAt ? 'callPhone' : k]: v }); r.markModified('answers'); await tuzat.apply(r, k); await r.save(); };
const job = (role, months) => ({ role, place: 'Kafe', dur: '', mo: months });

test('hozirgi ma\'lumot bilan ochiladi, tegilmagan maydon o\'zgarmaydi', async () => {
  const c = await cand({ skills: ['Kassa'], rawText: 'rezyume matni', salaryExpectation: '4–6 mln kelishamiz' });
  const r = await tuzat.open(c);
  assert.equal(r.status, 'edit');
  assert.equal(r.answers.fullName, 'Aziza Karimova');
  assert.equal(r.answers.birthDate, '2003-05-10');
  assert.equal(r.answers.gender, 'female');
  assert.equal(r.answers.salary, undefined, 'variantga tushmagan maosh javob deb olinmaydi');
  await set(r, 'fullName', 'Aziza Karimova Olimovna');
  const x = await cur();
  assert.equal(x.fullName, 'Aziza Karimova Olimovna');
  assert.equal(x.salaryExpectation, '4–6 mln kelishamiz');
  assert.equal(x.location, 'Toshkent, Chilonzor');
  assert.deepEqual([...x.languages], ['O\'zbek', 'Rus']);
  assert.match(x.rawText, /rezyume matni/);
  assert.equal(await M.Candidate.countDocuments(), 1);
  assert.equal(await M.Application.countDocuments(), 0);
});

test('telefon: boshqa raqam yozilsa Telegram raqami saqlanadi, kontakt ustidan yozmaydi', async () => {
  const r = await tuzat.open(await cand());
  await set(r, 'phone', '+998935556677');
  let x = await cur();
  assert.equal(x.phone.replace(/\D/g, ''), '998935556677');
  assert.equal(x.phoneVerifiedAt, null);
  assert.ok(telefon.same(x.tgPhone, '901112233'));
  assert.ok(telefon.confirmed(x), 'odam tasdiqlangan bo\'lib qoladi');
  assert.equal(telefon.shared(x, '+998901112233'), false, 'kontakt qayta ulashildi');
  assert.equal(x.phone.replace(/\D/g, ''), '998935556677');
  // Telegram raqamiga qaytdi
  await set(r, 'phone', '');
  x = await cur();
  assert.ok(telefon.same(x.phone, '901112233'));
  assert.ok(x.phoneVerifiedAt);
  assert.equal(x.phoneOwn, false);
  assert.equal(telefon.own(x, '12345'), false, 'chala raqam yozilmaydi');
});

test('tajriba: oshirib yozilgani kamaytirilsa, yil ham kamayadi', async () => {
  const c = await cand();
  Object.assign(c, survey.workSet(c, [job('ofitsiant', 120)])); await c.save();
  assert.equal(c.experienceYears, 10);
  const r = await tuzat.open(c);
  assert.equal(r.answers.lastJob.length, 1);
  await set(r, 'lastJob', [job('ofitsiant', 24)]);
  assert.equal((await cur()).experienceYears, 2);
  await set(r, 'lastJob', 'none');
  assert.equal((await cur()).experienceYears || 0, 0);
});

test('tugagach: bitta yozuv va agentlikka bitta xabar; ikkinchi marta saqlanmaydi', async () => {
  const r = await tuzat.open(await cand());
  await set(r, 'phone', '+998935556677'); await set(r, 'lastJob', [job('ofitsiant', 24)]);
  assert.deepEqual(await tuzat.finish(r), ['phone', 'lastJob']);
  const x = await cur();
  assert.equal(x.anketaEdits.length, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].chat, 'adm');
  assert.match(sent[0].text, /telefon, ish tajribasi/);
  assert.match(sent[0].text, /→/);
  await assert.rejects(tuzat.finish(r), e => e.already);
  // Qayta ochilsa — o'sha yozuv, hozirgi ma'lumot bilan
  const r2 = await tuzat.open(await cur());
  assert.equal(r2.id, r.id); assert.equal(r2.touched.length, 0);
  assert.ok(telefon.same(r2.answers.callPhone, '935556677'));
});

test('"Tayyor"ni bosmay yopgan: taymer yakunlaydi; hech narsa o\'zgartirmagan — jim', async () => {
  const r = await tuzat.open(await cand());
  assert.equal(await tuzat.tick(Date.now() + 3600e3), 0);
  await set(r, 'gender', 'male');
  assert.equal(await tuzat.tick(), 0, 'hali to\'ldiryapti');
  assert.equal(await tuzat.tick(Date.now() + 3600e3), 1);
  assert.equal((await cur()).anketaEdits.length, 1);
  assert.equal(sent.length, 1);
});

test('botda "anketamda xato" — tuzatish; aniq raqam yoki boshqa gap — odatdagi yo\'l', () => {
  const f = require('../src/routes/telegram')._tuzatSoradi;
  for (const s of ['/anketa', 'Anketamda xato bor', 'telefon raqamim noto\'g\'ri ketibdi', 'anketani qayta to\'ldirsam bo\'ladimi', 'Хочу исправить анкету', 'номер неправильный']) assert.ok(f(s), s);
  for (const s of ['Salom', 'Raqamimni 90 123 45 67 ga almashtiring', 'Ishga qachon chiqaman?', '3 yil tajribam bor']) assert.ok(!f(s), s);
});
