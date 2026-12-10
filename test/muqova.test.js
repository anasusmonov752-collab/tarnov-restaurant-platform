// Panel "Muqova" (2026-12-09): karta ma'lumoti, Tanlash, Suhbatga chaqirish (xatoda qaytarish), Qatlam niqobi navbati (v=3)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, R = {}, C = {}, sent = [];
const A = 'agMQ', V1 = 'vac-mq-1', V2 = 'vac-mq-2';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
before(async () => {
  process.env.CRON_SECRET = 'test-cron-secret-1234567890';
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'CreditLedger', 'Shortlist', 'Interview', 'Cutout']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.isPlatformReady = () => true; tg.platformUsername = async () => 'TalentHubUzBot';
  tg.sendMessage = async (tok, chat, text) => { sent.push({ chat, text }); return { message_id: 1 }; };
  const h = (router, m, p) => { const l = router.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  const mq = require('../src/routes/muqova');
  R.vacs = h(mq, 'get', '/vacancies'); R.deck = h(mq, 'get', '/deck/:vacancyId'); R.star = h(mq, 'post', '/star');
  R.invite = h(mq, 'post', '/invite'); R.mask = h(mq, 'get', '/mask/:candId');
  const ma = require('../src/routes/miniapp');
  R.maMask = h(ma, 'get', '/candidates/:id/mask'); R.maBatch = h(ma, 'post', '/candidates/batch');
  const cr = require('../src/routes/cron');
  const hc = (m, p) => cr.stack.find(x => x.route && x.route.path === p && x.route.methods[m]).route.stack;
  C.todo = hc('get', '/cutouts/todo'); C.photo = hc('get', '/cutouts/photo/:rid/:id'); C.post = hc('post', '/cutouts/:rid/:id');

  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'mq@test.uz', adminPassword: 'secret1' });
  await M.Client.create([{ id: 'c1', agencyId: A, name: 'TETTO', status: 'active', credits: 2 }, { id: 'c0', agencyId: A, name: 'Bo\'sh', status: 'active', credits: 0 }]);
  await M.Vacancy.create([
    { id: V1, agencyId: A, clientId: 'c1', title: 'Xostess', role: 'xostess', status: 'open', shift: 'kunduzgi', schedule: '09:00–18:00',
      salaryFrom: 300000, salaryTo: 350000, salaryPeriod: 'day', location: 'Yunusobod' },
    { id: V2, agencyId: A, clientId: 'c0', title: 'Ofitsiant', role: 'ofitsiant', status: 'open' }
  ]);
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Ilmira Adhamova', age: 21, location: 'Toshkent, Yashnobod', education: 'O\'qiydi (Kunduzgi ta\'lim)',
      shift: 'kechki', salaryExpectation: '9–12 mln so\'m', hasPhoto: true, photo: PNG,
      workRaw: [{ place: 'SHOSH ART', role: 'xostess', mo: 12 }, { place: 'Restaran', role: 'ofitsiant', mo: 3 }] },
    { id: 'k2', restaurantId: A, fullName: 'Madina', age: 19, education: 'O\'qimaydi', workNone: true, hasPhoto: false, startWhen: 'w1', publicCode: 'X-19MK' },
    { id: 'k3', restaurantId: A, fullName: 'Sardor', age: 27, education: 'O\'qiydi (Masofaviy (sirtqi))', hasPhoto: true, photo: PNG }
  ]);
  await M.Application.create([
    { id: 'a1', agencyId: A, clientId: 'c1', candidateId: 'k1', vacancyId: V1, state: 'new' },
    { id: 'a2', agencyId: A, clientId: 'c1', candidateId: 'k2', vacancyId: V1, state: 'new' },
    { id: 'a3', agencyId: A, clientId: 'c0', candidateId: 'k3', vacancyId: V2, state: 'new' },
    { id: 'a4', agencyId: A, clientId: 'c1', candidateId: 'k3', vacancyId: V1, state: 'rejected' }
  ]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = (fn, req) => new Promise((resolve, reject) => {
  const res = { code: 200, headers: {}, status(c) { this.code = c; return this; }, setHeader(k, v) { this.headers[k] = v; }, set(k, v) { this.headers[k] = v; return this; },
    json(j) { resolve({ code: this.code, j }); }, send(b) { resolve({ code: this.code, body: b, headers: this.headers }); }, end() { resolve({ code: this.code }); } };
  fn(Object.assign({ user: { restaurantId: A }, params: {}, body: {}, query: {}, headers: {}, get: () => 'test.local', protocol: 'https' }, req), res,
    e => (e ? reject(e) : resolve({ code: 0 })));
});
// cron marshruti: [cronOnly, handler]
const cron = async (stack, req) => {
  let passed = false;
  const r1 = await new Promise(resolve => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, j }); } };
    stack[0].handle(req, res, () => { passed = true; resolve(null); });
  });
  if (!passed) return r1;
  return call(stack[stack.length - 1].handle, req);
};
const sec = (extra = {}) => Object.assign({ get: k => (/x-cron-secret/i.test(k) ? process.env.CRON_SECRET : 'test.local'), params: {}, query: {}, body: {} }, extra);

test('vakansiyalar: faqat javob kutayotgan arizalar sanaladi', async () => {
  const r = await call(R.vacs, {});
  const v1 = r.j.items.find(x => x.id === V1);
  assert.equal(v1.n, 2, 'rad etilgan a4 sanalmaydi');
  assert.equal(v1.client, 'TETTO');
});

test('karta: o\'qish, smena ziddiyati, oylik maosh, tajriba oylari va lavozimga moslik, rasm holati', async () => {
  const r = await call(R.deck, { params: { vacancyId: V1 } });
  assert.equal(r.code, 200);
  const k1 = r.j.cards.find(c => c.candId === 'k1'), k2 = r.j.cards.find(c => c.candId === 'k2');
  assert.equal(k1.edu, 'Kunduzgi talaba');
  assert.equal(k1.eduWarn, true, 'kunduzi o\'qiydi, ish kunduzi — ogohlantirish');
  assert.equal(k1.district, 'Yashnobod');
  assert.equal(k1.sal, '9–12 mln');
  assert.match(k1.salUnit, /7,8–9,1 mln/, 'kunlik 300–350 ming x 26');
  assert.deepEqual(k1.jobs.map(j => [j.mo, j.same, j.vague]), [[12, true, false], [3, false, true]], '"Restaran" — joy aniq emas');
  assert.equal(k1.photo, 'raw', 'hali ishlanmagan — asl rasm');
  assert.equal(k1.start, '', 'anketada ishga chiqish javobi yo\'q');
  assert.equal(k2.photo, 'none');
  assert.equal(k2.start, '1 hafta ichida', 'pasport: ishga chiqish'); assert.equal(k2.code, 'X-19MK', 'pasport: nomzod kodi');
  assert.equal(k2.workNone, true);
  assert.equal(k2.edu, 'O‘qimaydi');
  assert.equal(r.j.vacancy.credits, 2);
});

test('Tanlash: starredAt yoziladi, holat o\'zgarmaydi, xabar yo\'q', async () => {
  const n = sent.length;
  const r = await call(R.star, { body: { appIds: ['a1'], on: true } });
  assert.equal(r.j.changed, 1);
  const a = await M.Application.findOne({ id: 'a1' }).lean();
  assert.ok(a.starredAt); assert.equal(a.state, 'new');
  assert.equal(sent.length, n);
  await call(R.star, { body: { appIds: ['a1'], on: false } });
  assert.equal((await M.Application.findOne({ id: 'a1' }).lean()).starredAt, null);
});

test('Suhbatga chaqirish: vaqt noto\'g\'ri bo\'lsa hech narsa o\'zgarmaydi', async () => {
  const r = await call(R.invite, { body: { appId: 'a2', at: new Date(Date.now() + 5 * 60e3).toISOString() } });
  assert.equal(r.code, 400);
  assert.equal((await M.Application.findOne({ id: 'a2' }).lean()).state, 'new');
  assert.equal(await M.Shortlist.countDocuments({ agencyId: A }), 0);
});

test('Suhbatga chaqirish: balans bo\'lmasa ariza va tanlov oldingi holatiga qaytadi', async () => {
  const r = await call(R.invite, { body: { appId: 'a3', at: new Date(Date.now() + 26 * 3600e3).toISOString() } });
  assert.equal(r.code, 400);
  const a = await M.Application.findOne({ id: 'a3' }).lean();
  assert.equal(a.state, 'new'); assert.equal(a.shortlistId, '');
  const sl = await M.Shortlist.findOne({ agencyId: A, clientId: 'c0' }).lean();
  assert.ok(!sl || !(sl.items || []).some(i => i.candidateId === 'k3'), 'tanlovda qolmadi');
});

test('Suhbatga chaqirish: kontakt ochiladi, suhbat yoziladi, mijoz balansidan 1 nomzod', async () => {
  const at = new Date(Date.now() + 26 * 3600e3);
  const r = await call(R.invite, { body: { appId: 'a2', at: at.toISOString(), address: 'Yunusobod' } });
  assert.equal(r.code, 200, JSON.stringify(r.j));
  const a = await M.Application.findOne({ id: 'a2' }).lean();
  assert.equal(a.state, 'shortlisted');
  const iv = await M.Interview.findOne({ agencyId: A, candidateId: 'k2' }).lean();
  assert.ok(iv); assert.equal(iv.status, 'confirmed', 'Telegramsiz — HR telefonda kelishgan');
  assert.equal((await M.Client.findOne({ id: 'c1' }).lean()).credits, 1);
});

test('qatlam niqobi: cron siri; faqat javob kutayotganlar navbatda; v=3 PNG -> mask:true; eski v=2 qayta; panel va Mini App niqobi', async () => {
  const bad = await cron(C.todo, { get: () => 'wrong-secret-xxxxxxxxxxxx', query: {} });
  assert.equal(bad.code, 401);
  // Javob kutayotgan arizasi yo'q nomzod (k9) navbatga tushmaydi — Atlas joyi tor
  await M.Candidate.create({ id: 'k9', restaurantId: A, fullName: 'Begona', hasPhoto: true, photo: PNG });
  const t1 = await cron(C.todo, sec({ query: { limit: '10' } }));
  assert.deepEqual(t1.j.todo.map(x => x.id).sort(), ['k1', 'k3']);
  const ph = await cron(C.photo, sec({ params: { rid: A, id: 'k1' } }));
  assert.equal(ph.headers['Content-Type'], 'image/png');
  const no = await cron(C.post, sec({ params: { rid: A, id: 'k1' }, body: { state: 'ok', v: 3, data: 'data:text/html;base64,PHNjcmlwdD4=' } }));
  assert.equal(no.code, 400, 'rasm emas — qabul qilinmaydi');
  const webp = await cron(C.post, sec({ params: { rid: A, id: 'k1' }, body: { state: 'ok', v: 3, data: PNG.replace('image/png', 'image/webp') } }));
  assert.equal(webp.code, 400, 'niqob faqat PNG');
  const ver1 = t1.j.todo.find(x => x.id === 'k1').ver, ver3 = t1.j.todo.find(x => x.id === 'k3').ver;
  // Eski ishlov (v=2 afisha) — niqob emas: kartada mask yo'q, navbatga qaytadi
  await M.Cutout.create({ restaurantId: A, candidateId: 'k1', v: 2, state: 'ok', ver: ver1, data: PNG.replace('image/png', 'image/webp') });
  let d = await call(R.deck, { params: { vacancyId: V1 } });
  let k1 = d.j.cards.find(c => c.candId === 'k1');
  assert.equal(k1.photo, 'raw'); assert.equal(k1.mask, false);
  assert.equal((await call(R.mask, { params: { candId: 'k1' } })).code, 404);
  assert.ok((await cron(C.todo, sec({ query: {} }))).j.todo.some(x => x.id === 'k1'), 'v=2 qayta ishlanadi');
  const ok = await cron(C.post, sec({ params: { rid: A, id: 'k1' }, body: { state: 'ok', v: 3, data: PNG, w: 240, h: 320, ver: ver1 } }));
  assert.equal(ok.j.state, 'ok');
  await cron(C.post, sec({ params: { rid: A, id: 'k3' }, body: { state: 'fallback', v: 3, reason: 'blurry', ver: ver3 } }));
  assert.equal((await cron(C.todo, sec({ query: {} }))).j.left, 0);
  d = await call(R.deck, { params: { vacancyId: V1 } });
  k1 = d.j.cards.find(c => c.candId === 'k1');
  assert.equal(k1.photo, 'raw', 'rasm o\'zgarmaydi — asl rasm'); assert.equal(k1.mask, true);
  const img = await call(R.mask, { params: { candId: 'k1' } });
  assert.equal(img.headers['Content-Type'], 'image/png');
  assert.equal((await call(R.mask, { params: { candId: 'k3' } })).code, 404, 'ishonchsiz niqob — raqam rasm ustida');
  // Mini App: oddiy rasm bilan bir xil ruxsat (photoToken + nomzod shu mijozga tanish)
  await M.Client.updateOne({ id: 'c1' }, { $set: { tgChatId: '7001' } });
  const tok = require('../src/utils/photoToken').sign('7001');
  const mp = await call(R.maMask, { params: { id: 'k1' }, query: { t: tok } });
  assert.equal(mp.headers['Content-Type'], 'image/png');
  assert.equal((await call(R.maMask, { params: { id: 'k1' }, query: { t: 'bad' } })).code, 401);
  await M.Cutout.create({ restaurantId: A, candidateId: 'k9', v: 3, state: 'ok', data: PNG });
  assert.equal((await call(R.maMask, { params: { id: 'k9' }, query: { t: tok } })).code, 403, 'mijozga tanish bo\'lmagan nomzod');
  // Rasm almashsa — qayta navbatga tushadi
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { photoAt: new Date(Date.now() + 1000) } });
  const t3 = await cron(C.todo, sec({ query: {} }));
  assert.ok(t3.j.todo.some(x => x.id === 'k1'));
});

test('Mini App rezyume to\'plami: bitta so\'rov, faqat mijozga tanish nomzodlar, anonim, niqob belgisi', async () => {
  const client = await M.Client.findOne({ id: 'c1' });
  const r = await call(R.maBatch, { client, lang: 'uz', body: { ids: ['k1', 'k2', 'k9', 'k1'] } });
  assert.deepEqual(Object.keys(r.j.items).sort(), ['k1', 'k2'], 'k9 — mijozga tanish emas, takror id bitta');
  assert.equal(r.j.items.k1.mask, true); assert.equal(r.j.items.k2.mask, false);
  assert.equal(r.j.items.k1.open, false);
  assert.ok(!JSON.stringify(r.j.items.k1).includes('Ilmira'), 'kontaktgacha ism chiqmaydi');
  assert.ok(Array.isArray(r.j.items.k1.workHistory));
  const many = await call(R.maBatch, { client, lang: 'uz', body: { ids: Array.from({ length: 40 }, (_, i) => 'x' + i) } });
  assert.deepEqual(many.j.items, {}, '25 tadan ortig\'i kesiladi, noma\'lumlar yo\'q');
});
