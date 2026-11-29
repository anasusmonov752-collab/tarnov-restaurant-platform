// Potensial mijozlar (2026-11-29): taklif matni + havola; havola bosilsa — faol, 3 bepul nomzod, Mini App arizalarda;
// Mini App'da agentlik boshqaradigan mijoz kontaktni o'zi ochmaydi.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, R = {}, hook, sent = [];
const A = 'agLD', VID = '33333333-3333-4333-8333-333333333333';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'CreditLedger']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true;
  tg.platformUsername = async () => 'TalentHubUzBot';
  tg.ensureWebhook = async () => ({ ok: true });
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat, text, opts }); return { message_id: 1 }; };
  tg.setChatMenuButton = async () => ({});
  const ext = require('../src/routes/ext');
  const h = (m, p) => { const l = ext.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  R.leads = h('get', '/leads'); R.invite = h('post', '/leads/:clientId/invite');
  const t = require('../src/routes/telegram');
  const lw = t.stack.find(x => x.route && x.route.path === '/webhook/:secret');
  hook = lw.route.stack[lw.route.stack.length - 1].handle;
  const ma = require('../src/routes/miniapp');
  const la = ma.stack.find(x => x.route && x.route.path === '/applications/:id/:action');
  R.act = la.route.stack[la.route.stack.length - 1].handle;

  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'ld@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'EFENDI', phone: '+998951775756', status: 'pending', managed: true,
    note: 'Tashqi manba (cloz): https://cloz.uz/x\nTelefon: +998951775756' });
  await M.Client.create({ id: 'cl2', agencyId: A, name: 'Tarnov', status: 'active' });
  await M.Vacancy.create({ id: VID, agencyId: A, clientId: 'cl1', title: 'Xostess', role: 'xostess', status: 'open' });
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Dilnoza Karimova', phone: '+998901112233', role: 'xostess', experienceYears: 2, age: 23, location: 'Yunusobod' },
    { id: 'k2', restaurantId: A, fullName: 'Madina', phone: '+998901112244', role: 'xostess', age: 21, location: 'Chilonzor' }
  ]);
  await M.Application.create([
    { id: 'a1', agencyId: A, clientId: 'cl1', candidateId: 'k1', vacancyId: VID, state: 'new' },
    { id: 'a2', agencyId: A, clientId: 'cl1', candidateId: 'k2', vacancyId: VID, state: 'new' }
  ]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = (fn, req) => new Promise((resolve, reject) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
  fn(Object.assign({ user: { restaurantId: A }, params: {}, body: {}, query: {}, headers: {}, lang: 'uz', get: () => 'test.local', protocol: 'https' }, req), res,
    e => (e ? reject(e) : resolve({ code: 0 })));
});

test('ro\'yxat: faqat agentlik boshqaradigan va arizasi bor ish beruvchilar; taklif matnida ism va telefon yo\'q', async () => {
  const l = await call(R.leads, {});
  assert.deepEqual(l.j.items.map(x => x.name), ['EFENDI'], 'Tarnov (asosiy mijoz) ro\'yxatda yo\'q');
  assert.equal(l.j.items[0].waiting, 2);
  const inv = await call(R.invite, { params: { clientId: 'cl1' } });
  assert.match(inv.j.link, /^https:\/\/t\.me\/TalentHubUzBot\?start=client_/);
  assert.match(inv.j.text.uz, /«Xostess» e'loningiz bo'yicha bizga 2 ta nomzod/);
  assert.match(inv.j.text.uz, /Xostess, 2 yil tajriba, 23 yosh, Yunusobod/);
  assert.doesNotMatch(inv.j.text.uz, /Dilnoza|998901112233/, 'kontaktgacha ism va telefon yo\'q');
  assert.match(inv.j.text.ru, /Первые 3 кандидата — бесплатно/);
  assert.ok((await M.Client.findOne({ id: 'cl1' }).lean()).invitedAt);
});

test('havola bosildi: faol, 3 ta bepul nomzod, "Nomzodlarni ko\'rish" shu vakansiya arizalariga; agentlikka xabar', async () => {
  const c = await M.Client.findOne({ id: 'cl1' }).lean();
  sent = [];
  await new Promise((resolve, reject) => {
    const res = { json() { return this; }, status() { return this; } };
    hook({ params: { secret: 's' }, body: { update_id: 77, message: { message_id: 5, chat: { id: 555, type: 'private' }, from: { id: 555, language_code: 'uz' },
      text: '/start client_' + c.tgLinkToken } }, get: h => (h === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'), protocol: 'https', headers: {} },
      res, e => (e ? reject(e) : resolve())).then(resolve, reject);
  });
  const after1 = await M.Client.findOne({ id: 'cl1' }).lean();
  assert.equal(after1.status, 'active');
  assert.equal(after1.credits, 3, '3 ta bepul nomzod');
  assert.equal(after1.tgChatId, '555');
  const m = sent.find(x => x.chat === '555');
  assert.match(m.text, /2 ta nomzod ariza qoldirdi/);
  assert.match(m.opts.reply_markup.inline_keyboard[0][0].web_app.url, new RegExp('/miniapp\\.html\\?apps=' + VID + '$'));
  assert.ok(sent.some(x => x.chat === '900' && /Potensial mijoz havolani ochdi/.test(x.text)));
});

test('Mini App: agentlik boshqaradigan mijoz kontaktni o\'zi ochmaydi; "Suhbatga chaqirish" (pick) ishlaydi', async () => {
  const client = await M.Client.findOne({ id: 'cl1' });
  const o = await call(R.act, { client, params: { id: 'a1', action: 'open' } });
  assert.equal(o.code, 400);
  assert.match(o.j.error, /HR o'zi bog'lanadi/);
  const p = await call(R.act, { client, params: { id: 'a1', action: 'pick' } });
  assert.equal(p.j.ok, true);
  assert.equal((await M.Application.findOne({ id: 'a1' }).lean()).state, 'shortlisted');
});
