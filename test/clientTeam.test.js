// Mijozning ikkinchi odami (jamoa a'zosi, 2026-12-08, Anas: "sherigim ham Tarnovda ishlatsin"):
// team_ havolasi asosiy ulanishni UZMAYDI; bot/Mini App a'zoni shu mijoz deb taniydi; yangi ariza xabari ikkalasiga.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, sent = [], R = {}, hook;
const A = 'agTM', VID = '77777777-7777-4777-8777-777777777777';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'TestMode']) {
    M[n] = require('../src/models/' + n); await M[n].syncIndexes();
  }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true;
  tg.platformUsername = async () => 'TalentHubUzBot'; tg.ensureWebhook = async () => ({ ok: true });
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat: String(chat), text, opts }); return { message_id: 1 }; };
  tg.setChatMenuButton = async () => ({});
  const h = (r, m, p) => { const l = r.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  const cl = require('../src/routes/clients'), t = require('../src/routes/telegram');
  R.link = h(cl, 'get', '/:id/team-link'); R.rm = h(cl, 'post', '/:id/team/remove'); R.list = h(cl, 'get', '/');
  hook = h(t, 'post', '/webhook/:secret');
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'tm@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Client.create([
    { id: 'tarnov', agencyId: A, name: 'Tarnov', status: 'active', tgChatId: '100', credits: 5 },
    { id: 'boshqa', agencyId: A, name: 'Boshqa', status: 'active', tgChatId: '300' }
  ]);
  await M.Vacancy.create({ id: VID, agencyId: A, clientId: 'tarnov', title: 'Ofitsiant', role: 'ofitsiant', status: 'open' });
  await M.Candidate.create({ id: 'k1', restaurantId: A, fullName: 'Hasan', phone: '+998901110001', role: 'ofitsiant' });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = (fn, req) => new Promise((resolve, reject) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
  fn(Object.assign({ user: { restaurantId: A }, params: {}, body: {}, query: {}, headers: {}, lang: 'uz', get: () => 'test.local', protocol: 'https' }, req), res,
    e => (e ? reject(e) : resolve({ code: 0 })));
});
const start = (chat, payload, username = '') => new Promise((resolve, reject) => {
  const res = { json() { return this; }, status() { return this; } };
  hook({ params: { secret: 's' }, body: { update_id: Math.floor(Math.random() * 1e9), message: { message_id: 5, chat: { id: +chat, type: 'private' },
    from: { id: +chat, language_code: 'uz', first_name: 'Sherik', username }, text: '/start ' + payload } },
    get: x => (x === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'), protocol: 'https', headers: {} }, res,
    e => (e ? reject(e) : resolve())).then(resolve, reject);
});
test('TalentHub HR: faqat ulangan kompaniyaga yoqiladi, rahbarga havola bir marta boradi, o\'chirilsa kirish yopiladi', async () => {
  const cl = require('../src/routes/clients'), l = cl.stack.find(x => x.route && x.route.path === '/:id' && x.route.methods.patch), patch = l.route.stack[l.route.stack.length - 1].handle;
  const P = (id, body) => call(patch, { params: { id }, body });
  await M.Client.create({ id: 'hrx', agencyId: A, name: 'Yangi tarmoq', status: 'active', tgChatId: '700', tgTeam: [{ chatId: '701', name: 'Rek', role: 'rek' }] }); await M.Client.create({ id: 'hry', agencyId: A, name: 'Ulanmagan', status: 'active' });
  assert.equal((await P('hry', { hrOn: true })).code, 400); assert.ok(!((await M.Client.findOne({ id: 'hry' }).lean()).hr || {}).on);
  assert.equal((await P('hrx', { hrOn: true, status: 'blocked' })).code, 400);
  sent = []; const two = await Promise.all([P('hrx', { hrOn: true }), P('hrx', { hrOn: true })]); assert.ok(two.every(r => r.j.hrOn));
  assert.deepEqual(sent.map(x => x.chat), ['700'], 'bitta xabar, faqat rahbarga'); assert.match(sent[0].text, /Yangi tarmoq[\s\S]*\/hr\.html/);
  const since = (await M.Client.findOne({ id: 'hrx' }).lean()).hr.since; assert.ok(since);
  sent = []; await P('hrx', { name: 'Yangi nom' }); assert.ok((await M.Client.findOne({ id: 'hrx' }).lean()).hr.on, 'boshqa tahrir o\'chirmaydi');
  assert.equal((await P('hrx', { hrOn: false })).j.hrOn, false); assert.equal(sent.length, 0); assert.equal((await M.Client.findOne({ id: 'hrx' }).lean()).hr.on, false);
  const tg = require('../src/services/telegram'), old = tg.sendMessage; tg.sendMessage = async () => { throw new Error('blocked'); };
  const r = await P('hrx', { hrOn: true }); tg.sendMessage = old; assert.equal(r.j.hrOn, true); assert.equal(r.j.hrTold, false, 'xabar yetmasa — panel aytadi'); assert.deepEqual((await M.Client.findOne({ id: 'hrx' }).lean()).hr.since, since, 'birinchi yoqilgan kun saqlanadi');
});
const tokenOf = link => link.split('team_')[1];

test('team_ havolasi: ikkinchi odam qo\'shiladi, asosiy akkaunt uzilmaydi, havola bir martalik', async () => {
  const r = await call(R.link, { params: { id: 'tarnov' } });
  assert.match(r.j.link, /^https:\/\/t\.me\/TalentHubUzBot\?start=team_/);

  sent = [];
  await start('200', 'team_' + tokenOf(r.j.link), 'sherik');
  const c = await M.Client.findOne({ id: 'tarnov' }).lean();
  assert.equal(c.tgChatId, '100', 'asosiy ulanish joyida');
  assert.deepEqual(c.tgTeam.map(m => [m.chatId, m.username]), [['200', 'sherik']]);
  assert.equal(c.tgTeamToken, '', 'bir martalik');
  assert.ok(sent.find(x => x.chat === '200' && /Tarnov/.test(x.text)), 'a\'zoga salom (mijoz nomi bilan)');
  assert.ok(sent.find(x => x.chat === '900' && /ikkinchi odam qo'shildi — @sherik/.test(x.text)), 'agentlikka xabar');

  // Ishlatilgan havola qayta ishlamaydi
  sent = [];
  await start('201', 'team_' + tokenOf(r.j.link));
  assert.match(sent.find(x => x.chat === '201').text, /Havola eskirgan/);
  assert.equal((await M.Client.findOne({ id: 'tarnov' }).lean()).tgTeam.length, 1);

  // Panel ro'yxatida a'zo ko'rinadi
  const l = await call(R.list, {});
  assert.deepEqual(l.j.find(x => x.id === 'tarnov').team.map(m => m.chatId), ['200']);
});

test('a\'zo shu mijoz deb taniladi (chatQ), xabarlar ikkalasiga (chatsOf)', async () => {
  const byMember = await M.Client.findOne({ ...M.Client.chatQ('200'), status: 'active' }).lean();
  assert.equal(byMember && byMember.id, 'tarnov');
  assert.equal((await M.Client.findOne(M.Client.chatQ(100)).lean()).id, 'tarnov', 'raqam ham, asosiy ham');
  assert.equal(await M.Client.findOne(M.Client.chatQ('999')), null);
  assert.deepEqual(M.Client.chatsOf(byMember), ['100', '200']);

  // Yangi ariza xabari — asosiyga ham, a'zoga ham
  sent = [];
  const cand = await M.Candidate.findOne({ id: 'k1' });
  const v = await M.Vacancy.findOne({ id: VID }).lean();
  await require('../src/services/applications').submit({ cand, vacancy: v, appBase: 'https://x', prescreen: false });
  const to = sent.filter(x => /miniapp\.html\?apps=/.test(JSON.stringify(x.opts || {}))).map(x => x.chat).sort();
  assert.deepEqual(to, ['100', '200']);
});

test('boshqa mijozning asosiy akkaunti qo\'shilmaydi; olib tashlash ishlaydi', async () => {
  const r = await call(R.link, { params: { id: 'tarnov' } });
  sent = [];
  await start('300', 'team_' + tokenOf(r.j.link));
  assert.match(sent.find(x => x.chat === '300').text, /boshqa kompaniyaga ulangan/);
  assert.equal((await M.Client.findOne({ id: 'boshqa' }).lean()).tgChatId, '300', 'u yerdan uzilmadi');
  assert.deepEqual((await M.Client.findOne({ id: 'tarnov' }).lean()).tgTeam.map(m => m.chatId), ['200']);

  const rm = await call(R.rm, { params: { id: 'tarnov' }, body: { chatId: '200' } });
  assert.equal(rm.j.removed, 1);
  assert.equal(await M.Client.findOne(M.Client.chatQ('200')), null, 'endi kira olmaydi');
  assert.equal((await M.Client.findOne({ id: 'tarnov' }).lean()).tgChatId, '100');
});
