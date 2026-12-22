// ── MEHMON: anketasi yo'q odam ishlarni Mini App'da ko'radi (2026-12-22) ──
// Botning birinchi ekrani -> profil.html?go=jobs: ro'yxat anketasiz ochiladi, ariza esa anketa yoki ovoz orqali shu ishga bog'lanadi.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const crypto = require('crypto');

let rs, srv, base, M = {}, ft, sent = [];
const A = 'agGS', TOKEN = '1:guest';
const init = (id, lc = 'uz') => {
  const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'Yangi', language_code: lc }) });
  const s = [...p.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => `${k}=${v}`).join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  p.set('hash', crypto.createHmac('sha256', key).update(s).digest('hex'));
  return p.toString();
};
const call = async (id, path, body, lc) => {
  const r = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': init(id, lc) },
    ...(body ? { body: JSON.stringify(body) } : {}) });
  return { s: r.status, d: await r.json() };
};
const vacancy = (id, x = {}) => M.Vacancy.create(Object.assign({ id, agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open',
  listed: true, confirmedAt: new Date(), location: 'Sergeli', salaryFrom: 4e6, salaryTo: 5e6 }, x));

before(async () => {
  process.env.TELEGRAM_BOT_TOKEN = TOKEN;
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Restaurant', 'Survey', 'SurveyResponse', 'Event', 'Application']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.platformToken = () => TOKEN;
  tg.platformUsername = async () => 'bot';
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat: String(chat), text, extra }); return { message_id: 1 }; };
  ft = require('../src/services/firstTouch');
  const app = require('express')();
  app.use(require('express').json());
  app.use('/api/cand', require('../src/routes/candidate'));
  srv = app.listen(0); base = 'http://127.0.0.1:' + srv.address().port;
});
after(async () => { srv.close(); await mongoose.disconnect(); if (rs) await rs.stop(); });
beforeEach(async () => {
  sent = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'gs@test.uz', adminPassword: 'secret1', telegram: { adminChatId: 'adm' } });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Maxfiy Kafe', status: 'active' });
  await require('../src/services/survey').ensureDefault(A);
});

test('mehmon: ro\'yxat ochiq, ish beruvchi nomi va qolgan yo\'llar yopiq', async () => {
  await vacancy('v1'); await vacancy('v2', { isTest: true }); await vacancy('v3', { confirmedAt: new Date(Date.now() - 20 * 864e5) });
  const me = await call(501, '/api/cand/me');
  assert.equal(me.s, 200); assert.equal(me.d.guest, true); assert.equal(me.d.lang, 'uz');
  const l = await call(501, '/api/cand/vacancies');
  assert.deepEqual(l.d.map(v => v.id), ['v1']);
  assert.ok(!JSON.stringify(l.d).includes('Maxfiy'), 'yopiq nom chiqmaydi');
  assert.equal(l.d[0].match, false);
  for (const p of ['/api/cand/applications', '/api/cand/chats', '/api/cand/unread']) assert.equal((await call(501, p)).s, 403, p);
  assert.equal((await call(501, '/api/cand/vacancies/v1/apply', {})).s, 403);
  assert.equal((await call(501, '/api/cand/vacancies?lang=ru')).d[0].title, 'Официант');
});

test('ariza: botda ochilgan bo\'sh yozuvning o\'zi shu ishga bog\'lanadi, kanal saqlanadi', async () => {
  await vacancy('v1'); await vacancy('v2', { role: 'oshpaz', title: 'Oshpaz' });
  const S = require('../src/services/survey'), def = await M.Survey.findOne({ agencyId: A }).lean();
  const r0 = await S.openResponse({ agencyId: A, tgUserId: '502', surveyId: def.id, channel: 'ig' });
  const a = await call(502, '/api/cand/vacancies/v1/start', { mode: 'form' });
  assert.equal(a.d.rid, r0.id);
  const r = await M.SurveyResponse.findOne({ id: r0.id }).lean();
  assert.equal(r.vacancyId, 'v1'); assert.equal(r.channel, 'ig'); assert.equal(r.lang, '', 'til taxmin qilib yozilmaydi');
  // fikridan qaytib boshqa ishni tanladi — yangi yozuv ko'paymaydi
  const b = await call(502, '/api/cand/vacancies/v2/start', { mode: 'form', lang: 'ru' });
  assert.equal(b.d.rid, r0.id);
  assert.equal(await M.SurveyResponse.countDocuments({}), 1);
  assert.equal((await M.SurveyResponse.findOne({}).lean()).lang, 'ru');
  assert.equal((await call(502, '/api/cand/vacancies/yoq/start', { mode: 'form' })).d.code, 'closed');
});

test('ovoz: botga xabar ketadi; keyin tugmalarni tanlasa — ovoz rejimi tugaydi', async () => {
  await vacancy('v1');
  const a = await call(503, '/api/cand/vacancies/v1/start', { mode: 'voice' });
  assert.equal(a.s, 200);
  assert.equal(sent.filter(m => m.chat === '503').length, 1);
  assert.equal((await M.SurveyResponse.findOne({ id: a.d.rid }).lean()).mode, 'voice');
  const b = await call(503, '/api/cand/vacancies/v1/start', { mode: 'form' });
  assert.equal(b.d.rid, a.d.rid);
  assert.equal((await M.SurveyResponse.findOne({ id: a.d.rid }).lean()).mode, '');
});

test('"Mos ish topilmadimi?" — ishsiz umumiy anketa; anketasi borda mehmon yo\'li yopiq', async () => {
  const a = await call(504, '/api/cand/vacancies/any/start', { mode: 'form' });
  assert.equal((await M.SurveyResponse.findOne({ id: a.d.rid }).lean()).vacancyId, '');
  await M.Candidate.create({ id: 'k1', restaurantId: A, fullName: 'Bor Odam', phone: '+998901234567', role: 'ofitsiant', tgChatId: '505', tgState: 'linked' });
  assert.equal((await call(505, '/api/cand/me')).d.guest, undefined);
  assert.equal((await call(505, '/api/cand/vacancies/any/start', {})).d.code, 'has_profile');
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { tgState: 'stopped' } });
  assert.equal((await call(505, '/api/cand/vacancies')).s, 403, 'to\'xtatgan odam mehmonga aylanmaydi');
});

test('bot birinchi ekrani: "Barcha ishlar" va lavozimlar Mini App\'ni ochadi, tushunarsiz tugma yo\'q', async () => {
  await vacancy('v1'); await vacancy('v2'); await vacancy('v3', { role: 'oshpaz', title: 'Oshpaz' });
  const p = await ft.candidatePick({ agencyId: A, lang: 'uz', rid: 'r1', appBase: 'https://x' });
  const all = p.keyboard.flat();
  assert.equal(p.keyboard[0][0].text, 'Barcha ishlar · 3');
  assert.equal(p.keyboard[0][0].web_app.url, 'https://x/profil.html?go=jobs');
  assert.ok(all.some(b => b.web_app && b.web_app.url === 'https://x/profil.html?go=jobs&role=oshpaz'));
  assert.ok(!all.some(b => /anketa\.html/.test((b.web_app || {}).url || '')));
  assert.ok(all.some(b => /^ft:lang:/.test(b.callback_data || '')));
});

test('mijoz botga ulanmagan: "hali ochiqmi?" agentlik adminiga boradi va u javob bera oladi', async () => {
  const vk = require('../src/services/vacancyRefresh'), id = '11111111-1111-4111-8111-111111111111';
  const now = new Date(); now.setUTCHours(7, 0, 0, 0);
  await vacancy(id, { confirmedAt: new Date(now - 13 * 864e5) });
  assert.equal((await vk.tick(now)).asked, 1);
  assert.equal(sent[0].chat, 'adm'); assert.match(sent[0].text, /^Maxfiy Kafe\n/);
  assert.equal((await vk.tick(now)).asked, 0);
  assert.equal((await vk.handleCallback({ data: 'vk:y:' + id, chatId: 'begona' })).ok, false);
  assert.equal((await vk.handleCallback({ data: 'vk:y:' + id, chatId: 'adm' })).ok, true);
  assert.ok((await M.Vacancy.findOne({ id }).lean()).confirmedAt > new Date(Date.now() - 6e4));
});
