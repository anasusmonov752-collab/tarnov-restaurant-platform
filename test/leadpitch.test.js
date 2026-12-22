// Tashqi ish beruvchiga taklif (2026-12-22): eng moslarini faktlar bo'yicha tanlash, botda "Bugungi takliflar", eskirgan e'lon
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, LP, sent = [];
const A = 'agLP', DAY = 864e5;
const at10 = d => new Date(Date.UTC(2026, 11, d, 5, 30));        // 10:30 Toshkent
const NOW = at10(22);
const job = (role, mo) => [{ role, place: 'Kafe', mo }];
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.isPlatformReady = () => true; tg.platformUsername = async () => 'TalentHubUzBot';
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat: String(chat), text, opts }); return { message_id: 1 }; };
  LP = require('../src/services/leadPitch');
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'lp@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  const cl = (id, name, x = {}) => M.Client.create({ id, agencyId: A, name, status: 'pending', managed: true, ...x });
  await cl('c-new', 'GAO GAO', { note: 'Tashqi manba (tg): https://t.me/x/1\nTelegram: @hr_ndu' });
  await cl('c-old', 'BOLO <HOVUZ>', { phone: '+998901234567', note: 'Tashqi manba (tg): https://t.me/x/2' });
  await cl('c-none', 'Bo\'sh kafe', { phone: '+998901234568' });
  await M.Client.create({ id: 'c-main', agencyId: A, name: 'Tarnov', status: 'active' });
  const v = (id, clientId, days) => M.Vacancy.create({ id, agencyId: A, clientId, title: 'Ofitsiant', role: 'ofitsiant', status: 'open', minExp: 1,
    source: 'ext', ext: { source: 'tg', url: 'https://t.me/x', postedAt: new Date(NOW - days * DAY) } });
  await v('v-new', 'c-new', 2); await v('v-old', 'c-old', 19); await v('v-none', 'c-none', 1); await v('v-main', 'c-main', 1);
  const k = (id, x) => M.Candidate.create({ id, restaurantId: A, fullName: 'N-' + id, phone: '+99890' + id.replace(/\D/g, '').padStart(7, '0'), role: 'ofitsiant', age: 22, tgChatId: 't' + id, workRaw: job('ofitsiant', 24), ...x });
  await k('k1', { workRaw: job('ofitsiant', 36) }); await k('k2', {});
  await k('k3', { workRaw: job('oshpaz', 60), role: 'oshpaz' });            // lavozim boshqa
  await k('k4', { workNone: true, workRaw: [] });                            // talab qilingan tajriba yo'q
  await k('k5', {}); await k('k6', { jobStatus: 'not_looking' }); await k('k7', { age: 16 }); await k('k8', { phone: '' });
  for (let i = 11; i <= 16; i++) await k('k' + i, { workRaw: job('ofitsiant', 13) });
  const ap = (id, candidateId, vacancyId, clientId, x = {}) => M.Application.create({ id, agencyId: A, clientId, vacancyId, candidateId, state: 'new', createdAt: new Date(NOW - DAY), ...x });
  await ap('a1', 'k1', 'v-new', 'c-new'); await ap('a2', 'k2', 'v-new', 'c-new'); await ap('a3', 'k3', 'v-new', 'c-new'); await ap('a4', 'k4', 'v-new', 'c-new');
  await ap('a5', 'k5', 'v-new', 'c-new', { screen: { fit: 'no' } });
  await ap('a6', 'k6', 'v-new', 'c-new'); await ap('a7', 'k7', 'v-new', 'c-new'); await ap('a8', 'k8', 'v-new', 'c-new');
  await ap('a9', 'k5', 'v-none', 'c-none', { createdAt: new Date(NOW - 40 * DAY) });                  // eski ariza
  for (let i = 11; i <= 16; i++) await ap('a' + i, 'k' + i, 'v-old', 'c-old');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

test('tanlash: to\'sig\'i borlar chiqmaydi, tajribasi ko\'proq birinchi, 5 tadan oshmaydi, bazaga yozilmaydi', async () => {
  const [g] = await LP.pick(A, { id: 'c-new' }, NOW);
  assert.deepEqual(g.picks.map(p => p.appId), ['a1', 'a2']);
  assert.equal(g.total, 8);
  const [o] = await LP.pick(A, { id: 'c-old' }, NOW);
  assert.equal(o.picks.length, LP.PER_VACANCY);
  assert.equal(o.fit, 6);
  const [n] = await LP.pick(A, { id: 'c-none' }, NOW);
  assert.equal(n.picks.length, 0, '30 kundan eski ariza taklif qilinmaydi');
  assert.equal(await M.Application.countDocuments({ recommendedAt: { $ne: null } }), 0);
});

test('bitta odam ko\'pi bilan 2 ish beruvchiga', async () => {
  await M.Application.create([
    { id: 'e1', agencyId: A, clientId: 'x1', vacancyId: 'vx1', candidateId: 'k1', state: 'new', recommendedAt: NOW },
    { id: 'e2', agencyId: A, clientId: 'x2', vacancyId: 'vx2', candidateId: 'k1', state: 'new', recommendedAt: NOW }]);
  const [g] = await LP.pick(A, { id: 'c-new' }, NOW);
  assert.deepEqual(g.picks.map(p => p.appId), ['a2']);
  await M.Application.deleteMany({ id: { $in: ['e1', 'e2'] } });
});

test('kunlik xabar: faqat 10–12 da, kuniga bir marta, yangi e\'lon birinchi, mos nomzodsiz va asosiy mijoz yo\'q', async () => {
  sent = [];
  assert.equal((await LP.tick(new Date(NOW.getTime() + 5 * 36e5))).sent, 0, '15:30 — yuborilmaydi');
  assert.equal((await LP.tick(NOW)).sent, 1);
  assert.equal((await LP.tick(new Date(NOW.getTime() + 60e3))).sent, 0, 'takror yo\'q');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].chat, '900');
  assert.deepEqual(sent[0].opts.reply_markup.inline_keyboard.map(r => r[0].callback_data), ['lp:v:c-new', 'lp:v:c-old']);
  assert.match(sent[0].text, /1\. <b>GAO GAO<\/b> · Ofitsiant\n {4}e'lon 2 kun oldin · mos 2 ta/);
  assert.match(sent[0].text, /BOLO &lt;HOVUZ&gt;/, 'HTML belgilari himoyalangan');
  assert.doesNotMatch(sent[0].text, /Tarnov|Bo'sh kafe/);
});

test('bot: faqat admin; nomzodlar -> tanlash va matn -> yubordim', async () => {
  const no = await LP.handleCallback({ data: 'lp:s:c-new', chatId: '555' });
  assert.equal(no.ok, false);
  assert.equal(await M.Application.countDocuments({ recommendedAt: { $ne: null } }), 0, 'begona bosdi — hech narsa o\'zgarmadi');

  // Haqiqiy vaqt bilan ishlaydi — arizalarni "hozir"ga yaqinlashtiramiz
  await M.Application.updateMany({ id: { $ne: 'a9' } }, { $set: { createdAt: new Date() } });
  const v = await LP.handleCallback({ data: 'lp:v:c-new', chatId: '900' });
  assert.match(v.edit, /8 ta ariza, talabga mosi 2/);
  assert.match(v.edit, /N-k1, 22 yosh/);
  assert.doesNotMatch(v.edit, /\+99890/, 'nomzod telefoni xabarda yo\'q');

  const s = await LP.handleCallback({ data: 'lp:s:c-new', chatId: '900' });
  assert.deepEqual((await M.Application.find({ recommendedAt: { $ne: null } }).lean()).map(a => a.id).sort(), ['a1', 'a2']);
  assert.match(s.edit, /Eng mos 2 tasini saralab qo'ydik/);
  const url = s.keyboard[0][0].url;
  assert.match(url, /^https:\/\/t\.me\/hr_ndu\?text=/);
  assert.match(decodeURIComponent(url), /\?start=client_\S+$/);
  assert.equal((await M.Client.findOne({ id: 'c-new' }).lean()).invitedAt, null, 'yubormaguncha belgilanmaydi');
  const r = await LP.handleCallback({ data: 'lp:r:c-new', chatId: '900' });
  assert.match(r.edit, /откликнулись кандидаты: 8/);
  assert.match(r.keyboard[0][0].url, /\?text=/, 'ruscha matn ham sig\'adi');

  const d = await LP.handleCallback({ data: 'lp:d:c-new', chatId: '900' });
  assert.ok((await M.Client.findOne({ id: 'c-new' }).lean()).invitedAt);
  assert.deepEqual(d.keyboard.map(x => x[0].callback_data), ['lp:v:c-old'], 'yuborilgani navbatdan chiqdi');
});

test('/taklif: webhook orqali faqat admin chatiga ro\'yxat', async () => {
  const tg = require('../src/services/telegram');
  tg.platformSecret = () => 's'; tg.ensureWebhook = async () => ({ ok: true });
  const r = require('../src/routes/telegram').stack.find(x => x.route && x.route.path === '/webhook/:secret').route.stack;
  const hook = r[r.length - 1].handle;
  const say = (id, n) => new Promise((ok, no) => {
    const res = { json() { return this; }, status() { return this; } };
    Promise.resolve(hook({ params: { secret: 's' }, body: { update_id: n, message: { message_id: n, chat: { id, type: 'private' }, from: { id, language_code: 'uz' }, text: '/taklif' } },
      get: h => (h === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'), protocol: 'https', headers: {} }, res, e => (e ? no(e) : ok()))).then(ok, no);
  });
  sent = [];
  await say(900, 501);
  assert.match(sent[0].text, /Bugungi takliflar/);
  sent = [];
  await say(777, 502);
  assert.ok(!sent.some(x => /Bugungi takliflar|BOLO/.test(x.text)), 'begonaga ro\'yxat chiqmaydi');
});

test('2 kun ochmasa — bir marta "qo\'ng\'iroq qiling"', async () => {
  await M.Client.updateOne({ id: 'c-new' }, { $set: { invitedAt: at10(22) } });
  sent = [];
  await LP.tick(at10(25));
  assert.match(sent[0].text, /Havolani ochmadi, qo'ng'iroq qiling:<\/b>\n• GAO GAO: @hr_ndu/);
  sent = [];
  await LP.tick(at10(26));
  assert.doesNotMatch(sent[0] ? sent[0].text : '', /GAO GAO/);
});

test('chat havolasi: telegram, telefon, HR boti, kontaktsiz', () => {
  assert.equal(LP.chatUrl({ telegram: '@sbp_hr_bot' }, 'x'), 'https://t.me/sbp_hr_bot');
  assert.equal(LP.chatUrl({ telegram: '', phone: '+998 90 123-45-67' }, 'a b'), 'https://t.me/+998901234567?text=a%20b');
  assert.equal(LP.chatUrl({ telegram: '', phone: '' }, 'x'), '');
});

test('avtomatik joylash: 7 kundan eski e\'lon chiqmaydi', async () => {
  const Ext = require('../src/models/ExtVacancy'), ext = require('../src/services/extVacancies');
  const mk = (id, days) => Ext.create({ id, agencyId: A, source: 'tg', sourceId: id, url: 'https://t.me/x/' + id, role: 'kassir', status: 'new',
    raw: { title: 'Kassir', text: 'Kassir kerak', datePosted: new Date(Date.now() - days * DAY) },
    employer: { name: 'Do\'kon ' + id, phone: '+99893000' + id },
    draft: { title: 'Kassir', role: 'kassir', salaryFrom: 4000000, salaryPeriod: 'month', schedule: '6/1, 09:00–18:00', shift: 'kunduzgi', location: 'Yunusobod',
      requirements: ['Halollik', 'Tajriba'], duties: ['Kassada ishlash', 'Hisobot'] } });
  await mk('0011', 2); await mk('0012', 12);
  assert.equal(await ext.autoImport(A), 1);
  assert.equal((await Ext.findOne({ id: '0012' }).lean()).status, 'new');
});
