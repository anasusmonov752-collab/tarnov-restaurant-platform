// ── Rad xabari oxiri (appLife.rejectTail, 2026-12-06): qo'llab-quvvatlash + bazadan mos ishlar + tugma ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, app, SENT = [];
const A = 'agRT';
const BASE = 'https://th.example';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Application']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chatId, text, opts) => { SENT.push({ chatId, text, opts }); return { message_id: 1 }; };
  tg.platformToken = () => 'x';
  app = require('../src/services/appLife');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const V = (id, title, extra) => Object.assign({ id, agencyId: A, clientId: 'cl1', title, role: 'ofitsiant', status: 'open', listed: true,
  confirmedAt: new Date(), location: 'Chilonzor', shift: 'ikkalasi', salaryFrom: 6000000, salaryTo: 8000000 }, extra || {});

beforeEach(async () => {
  SENT = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Tarnov Restaurant', status: 'active', showName: true });
  await M.Vacancy.create([V('v0', 'Ofitsiant', { minExp: 2 }), V('v1', 'Ranner'), V('v2', 'Ofitsiant (kechki)'), V('v3', 'Oshpaz', { role: 'oshpaz' })]);
  await M.Candidate.create({ id: 'k1', restaurantId: A, fullName: 'Aziza', role: 'ofitsiant', location: 'Toshkent, Chilonzor', shift: 'ikkalasi',
    workNone: true, salaryExpectation: "6–9 mln so'm", tgChatId: 'k200', tgState: 'linked', lang: 'uz' });
  await M.Application.create({ id: 'a0', agencyId: A, clientId: 'cl1', vacancyId: 'v0', candidateId: 'k1', state: 'rejected' });
  await M.Application.create({ id: 'a2', agencyId: A, clientId: 'cl1', vacancyId: 'v2', candidateId: 'k1', state: 'new' });
});

test('ish beruvchi radi: natija + qo\'llab-quvvatlash + mos ishlar (ariza berilganlar va boshqa lavozim chiqmaydi) + tugma', async () => {
  const cand = (await M.Candidate.findOne({ id: 'k1' }).lean());
  const v0 = await M.Vacancy.findOne({ id: 'v0' }).lean(), cl = await M.Client.findOne({ id: 'cl1' }).lean();
  await app.notifyClientReject(cand, { vacancy: v0, client: cl, why: 'exp', appBase: BASE });
  const m = SENT[0];
  assert.match(m.text, /«Tarnov Restaurant»/);
  assert.match(m.text, /(«yo'q»|oldinga bir qadam|sabr)/, 'qo\'llab-quvvatlovchi gap');
  assert.match(m.text, /Sizga mos yana 1 ta ish bor:\n• Ranner, Chilonzor — /);
  assert.doesNotMatch(m.text, /Oshpaz|kechki/, 'boshqa lavozim va ariza berilgan ish yo\'q');
  assert.doesNotMatch(m.text, /Profilingiz bazada qoladi/, 'ro\'yxat bor — umumiy paragraf tushirildi');
  const b = m.opts.reply_markup.inline_keyboard[0][0];
  assert.equal(b.text, '💼 Sizga mos ishlar (1)');
  assert.equal(b.web_app.url, BASE + '/profil.html#jobs');
});

test('mos ish yo\'q — ro\'yxat yo\'q, umumiy matn va "Ish o\'rinlari" tugmasi qoladi', async () => {
  await M.Vacancy.deleteMany({ id: 'v1' });
  const cand = (await M.Candidate.findOne({ id: 'k1' }).lean());
  await app.notifyRejected(cand, [await M.Vacancy.findOne({ id: 'v0' }).lean()], 'filled', { appBase: BASE });
  const m = SENT[0];
  assert.doesNotMatch(m.text, /Sizga mos/);
  assert.match(m.text, /Profilingiz bazada qoladi/);
  assert.equal(m.opts.reply_markup.inline_keyboard[0][0].text, "💼 Ish o'rinlari");
});
