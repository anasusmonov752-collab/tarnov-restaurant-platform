// "Lavozimingiz bo'yicha yangi ishlar" (jobPost.digest) — 2026-11-29
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, jp, sent = [];
const A = 'agDG';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Candidate', 'Vacancy', 'Application', 'Client']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.sendMessage = async (tok, chat, text, opts) => {
    if (chat === 'blk') throw Object.assign(new Error('Forbidden: bot was blocked'), { code: 403 });
    sent.push({ chat, text, opts }); return { message_id: 1 };
  };
  jp = require('../src/services/jobPost');
  await M.Client.create({ id: 'cl', agencyId: A, name: 'Kafe', status: 'pending' });
  const old = new Date(Date.now() - 10 * 864e5);
  await M.Vacancy.create([
    ...[1, 2, 3, 4].map(i => ({ id: 'x' + i, agencyId: A, clientId: 'cl', title: 'Xostess', role: 'xostess', location: 'Yunusobod',
      salaryFrom: 200000 + i * 10000, salaryPeriod: 'day', status: 'open', confirmedAt: new Date() })),
    { id: 'xold', agencyId: A, clientId: 'cl', title: 'Xostess eski', role: 'xostess', status: 'open', createdAt: old, confirmedAt: new Date() },
    { id: 'xp', agencyId: A, clientId: 'cl', title: 'Xostess to\'xtatilgan', role: 'xostess', status: 'paused', confirmedAt: new Date() },
    { id: 'o1', agencyId: A, clientId: 'cl', title: 'Oshpaz', role: 'oshpaz', status: 'open', confirmedAt: new Date() }
  ]);
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'DILNOZA karimova', role: 'xostess', tgChatId: 'c1', tgState: 'linked', lang: 'uz' },
    { id: 'k2', restaurantId: A, role: 'xostess', tgChatId: 'c2', tgState: 'linked', jobAlertsOff: true },
    { id: 'k3', restaurantId: A, role: 'xostess', tgChatId: 'c3', tgState: 'linked', jobStatus: 'not_looking' },
    { id: 'k4', restaurantId: A, role: 'xostess', tgChatId: 'c4', tgState: 'blocked' },
    { id: 'k5', restaurantId: A, role: 'ofitsiant', tgChatId: 'c5', tgState: 'linked' },
    { id: 'k6', restaurantId: A, role: 'xostess', tgChatId: '' },
    { id: 'k7', restaurantId: A, role: 'xostess', tgChatId: 'blk', tgState: 'linked' },
    { id: 'k8', restaurantId: A, role: 'oshpaz', tgChatId: 'c8', tgState: 'linked', lang: 'ru' }
  ]);
  await M.Application.create({ id: 'ap', agencyId: A, clientId: 'cl', candidateId: 'k8', vacancyId: 'o1', state: 'new' });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

test('apply:false: faqat ish qidirayotgan, xabar olishga rozi, botdagi va shu lavozimda yangi ishi bor nomzodlar; namuna matni', async () => {
  const r = await jp.digest(A, { appBase: 'https://t.uz' });
  assert.equal(r.newJobs, 5, 'yangi va ochiq (eski va to\'xtatilgan emas)');
  assert.equal(r.recipients, 2, 'k1 va k7 (k8 — oshpaz ishiga ariza bergan)');
  assert.equal(sent.length, 0, 'ko\'rinishda yuborilmaydi');
  const s = r.samples.find(x => /Dilnoza/.test(x.text));
  assert.match(s.text, /^Dilnoza, siz uchun 4 ta yangi ish bor — Xostess lavozimi bo'yicha\./, 'ism — birinchi so\'z, bosh harf');
  assert.match(s.text, /…va yana 1 ta/);
  assert.match(s.text, /vakansiya yopiladi/);
  assert.match(s.text, /ish topganlar allaqachon ishlayapti/);
  assert.doesNotMatch(s.text, /\d+ kishi/, 'son yozilmaydi (bazada qayd qilinmagan — taxmin bo\'lardi)');
  assert.equal(s.button, 'Ish o\'rinlarini ko\'rish');
  const noName = r.samples.find(x => !/Dilnoza/.test(x.text));
  assert.match(noName.text, /^Siz uchun 4 ta yangi ish bor/);
});

test('firstName: familiya va otasining ismi tashlanadi; ism topilmasa — bo\'sh (familiya bilan murojaat yo\'q)', () => {
  const f = jp.firstName;
  assert.equal(f('Ergasheva Malika Rustamovna'), 'Malika');
  assert.equal(f('Karimov Javohir'), 'Javohir');
  assert.equal(f('Saidova Dilnoza Akmal qizi'), 'Dilnoza');
  assert.equal(f('Rahimov Rustam Akmal o\'g\'li'), 'Rustam');
  assert.equal(f('Кадирова Нилуфар Бахтиёровна'), 'Нилуфар');
  assert.equal(f('Кадирова'), '');
  assert.equal(f('Marina Sokolova'), 'Marina');
  assert.equal(f('12345'), '');
});

test('apply:true: yuboradi, tugma lavozim ro\'yxatiga; bloklagan — belgilanadi; 20 soatda takror yo\'q', async () => {
  const r = await jp.digest(A, { apply: true, appBase: 'https://t.uz', gapMs: 0 });
  assert.equal(r.started, true);
  for (let i = 0; i < 50 && jp.DIGEST.running; i++) await new Promise(res => setTimeout(res, 20));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].chat, 'c1');
  assert.equal(sent[0].opts.reply_markup.inline_keyboard[0][0].web_app.url, 'https://t.uz/profil.html#r=xostess');
  assert.equal(jp.DIGEST.failed, 1);
  assert.equal((await M.Candidate.findOne({ id: 'k7' }).lean()).tgState, 'blocked');
  const again = await jp.digest(A, { appBase: 'https://t.uz' });
  assert.equal(again.recipients, 0, '20 soat o\'tmaguncha qayta yo\'q');
});
