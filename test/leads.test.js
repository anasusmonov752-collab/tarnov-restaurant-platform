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
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'CreditLedger', 'Shortlist', 'Interview', 'Offer']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true;
  tg.platformUsername = async () => 'TalentHubUzBot';
  tg.ensureWebhook = async () => ({ ok: true });
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat, text, opts }); return { message_id: 1 }; };
  tg.setChatMenuButton = async () => ({});
  const ext = require('../src/routes/ext');
  const h = (m, p) => { const l = ext.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  R.leads = h('get', '/leads'); R.invite = h('post', '/leads/:clientId/invite');
  R.sched = h('post', '/leads/:clientId/schedule'); R.decline = h('post', '/leads/:clientId/decline');
  R.apps = h('get', '/leads/:clientId/apps'); R.rec = h('post', '/leads/:clientId/recommend');
  const t = require('../src/routes/telegram');
  const lw = t.stack.find(x => x.route && x.route.path === '/webhook/:secret');
  hook = lw.route.stack[lw.route.stack.length - 1].handle;
  const ma = require('../src/routes/miniapp');
  const la = ma.stack.find(x => x.route && x.route.path === '/applications/:id/:action');
  R.act = la.route.stack[la.route.stack.length - 1].handle;
  const ll = ma.stack.find(x => x.route && x.route.path === '/applications' && x.route.methods.get);
  R.list = ll.route.stack[ll.route.stack.length - 1].handle;

  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'ld@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'EFENDI', phone: '+998951775756', status: 'pending', managed: true,
    note: 'Tashqi manba (cloz): https://cloz.uz/x\nTelefon: +998951775756' });
  await M.Client.create({ id: 'cl2', agencyId: A, name: 'Tarnov', status: 'active' });
  await M.Vacancy.create({ id: VID, agencyId: A, clientId: 'cl1', title: 'Xostess', role: 'xostess', status: 'open' });
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Dilnoza Karimova', phone: '+998901112233', role: 'xostess', experienceYears: 2, age: 23, location: 'Yunusobod' },
    { id: 'k2', restaurantId: A, fullName: 'Madina', phone: '+998901112244', role: 'xostess', age: 21, location: 'Chilonzor' },
    { id: 'k3', restaurantId: A, fullName: 'Sevara', phone: '+998901112255', role: 'xostess', age: 22, publicCode: 'TH-0003' }
  ]);
  await M.Application.create([
    { id: 'a1', agencyId: A, clientId: 'cl1', candidateId: 'k1', vacancyId: VID, state: 'new' },
    { id: 'a2', agencyId: A, clientId: 'cl1', candidateId: 'k2', vacancyId: VID, state: 'new' },
    { id: 'a3', agencyId: A, clientId: 'cl1', candidateId: 'k3', vacancyId: VID, state: 'new' }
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
  assert.equal(l.j.items[0].waiting, 3);
  assert.equal(l.j.items[0].recommended, 0);
  // Tanlanmagan — taklif matni yo'q (mijoz faqat tanlanganlarni ko'radi)
  const none = await call(R.invite, { params: { clientId: 'cl1' } });
  assert.equal(none.code, 400);
  assert.match(none.j.error, /Avval nomzodlarni tanlang/);
  // HR 2 tasini tanlaydi (Sevara — yo'q)
  const rc = await call(R.rec, { params: { clientId: 'cl1' }, body: { appIds: ['a1', 'a2'], on: true } });
  assert.deepEqual([rc.j.changed, rc.j.clientNotified], [2, false], 'botni ochmagan mijozga xabar yo\'q');
  const again = await call(R.rec, { params: { clientId: 'cl1' }, body: { appIds: ['a1'], on: true } });
  assert.equal(again.j.changed, 0, 'takror tanlash sanalmaydi');
  const ap = await call(R.apps, { params: { clientId: 'cl1' } });
  // Tartib — moslik bo'yicha (tanlanganlar alohida papkada, /tanlov.html); bazadagi tartibga bog'liq emas
  assert.deepEqual(ap.j.items.filter(x => x.recommendedAt).map(x => x.appId).sort(), ['a1', 'a2']);
  assert.equal(ap.j.items.length, 3);
  assert.deepEqual(ap.j.items[0].rows.map(r => r.k), ['role', 'time', 'days', 'salary', 'duties', 'reqs', 'place']);
  assert.equal(ap.j.vacancies[0].title, 'Xostess');
  assert.equal(ap.j.items.find(x => x.appId === 'a1').cand.name, 'Dilnoza Karimova');
  assert.equal((await call(R.leads, {})).j.items[0].recommended, 2);
  const inv = await call(R.invite, { params: { clientId: 'cl1' } });
  assert.match(inv.j.link, /^https:\/\/t\.me\/TalentHubUzBot\?start=client_/);
  // Qisqa ilmoq: nechta ariza (bazadan — 3), saralangan (2), havola oxirida; nomzodlar ro'yxati YO'Q
  assert.match(inv.j.text.uz, /«Xostess» e'loningizga TalentHub platformasida 3 ta nomzod ariza qoldirdi\. Eng mos 2 tasini saralab qo'ydik/);
  assert.match(inv.j.text.uz, /👉 Nomzodlarni ko'rish: https:\/\/t\.me\/TalentHubUzBot\?start=client_\S+$/, 'havola oxirida — Telegram kartasi chiqadi');
  assert.doesNotMatch(inv.j.text.uz, /yosh|tajriba,|•/, 'nomzodlar ro\'yxati yo\'q');
  assert.doesNotMatch(inv.j.text.uz, /Dilnoza|998901112233/, 'kontaktgacha ism va telefon yo\'q');
  assert.match(inv.j.text.ru, /откликнулись кандидаты: 3\. Самых подходящих \(2\)/);
  assert.doesNotMatch(inv.j.text.uz + inv.j.text.ru, /bepul|бесплатно/, '"3 tasi bepul" yozilmaydi (Anas, 2026-11-30)');
  assert.ok((await M.Client.findOne({ id: 'cl1' }).lean()).invitedAt);
});

test('havola bosildi: faol, bepul sinov (1 nomzod), "Nomzodlarni ko\'rish" shu vakansiya arizalariga; agentlikka xabar', async () => {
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
  const TRIAL = require('../src/data/plans').TRIAL;
  assert.equal(after1.credits, TRIAL.contacts, 'bepul sinov: 1 nomzod (2026-12-15)');
  // Keyingi testlar bir nechta nomzod bilan ishlaydi — balans 3 gacha to'ldiriladi (tarif sotib olgandek)
  await M.Client.updateOne({ id: 'cl1' }, { $inc: { credits: 3 - TRIAL.contacts } });
  assert.equal(after1.tgChatId, '555');
  const m = sent.find(x => x.chat === '555');
  assert.match(m.text, /^Assalomu alaykum, EFENDI! Bu — TalentHub/, 'nomi bilan salom');
  assert.match(m.text, /Sizga eng mos 2 tasini tanladik/);
  assert.doesNotMatch(m.text, /bepul/);
  assert.match(m.opts.reply_markup.inline_keyboard[0][0].web_app.url, new RegExp('/miniapp\\.html\\?apps=' + VID + '$'));
  assert.ok(sent.some(x => x.chat === '900' && /Potensial mijoz havolani ochdi/.test(x.text)));
});

test('Mini App: agentlik boshqaradigan mijoz kontaktni o\'zi ochmaydi; "Suhbatga chaqirish" (pick) ishlaydi', async () => {
  const client = await M.Client.findOne({ id: 'cl1' });
  const o = await call(R.act, { client, params: { id: 'a1', action: 'open' } });
  assert.equal(o.code, 400);
  assert.match(o.j.error, /HR o'zi bog'lanadi/);
  // Faqat tanlanganlar ko'rinadi; tanlanmaganini id bilan ham ochib bo'lmaydi
  assert.deepEqual((await call(R.list, { client })).j.map(x => x.id).sort(), ['a1', 'a2']);
  assert.equal((await call(R.act, { client, params: { id: 'a3', action: 'pick' } })).code, 404);
  const p = await call(R.act, { client, params: { id: 'a1', action: 'pick' } });
  assert.equal(p.j.ok, true);
  assert.equal((await M.Application.findOne({ id: 'a1' }).lean()).state, 'shortlisted');
  // Mijoz suhbatga chaqirgan arizani tanlovdan olib bo'lmaydi
  assert.equal((await call(R.rec, { params: { clientId: 'cl1' }, body: { appIds: ['a1'], on: false } })).j.changed, 0);
  // Botni ochgan mijozga yangi tanlov — BITTA xabar va "Nomzodlarni ko'rish"
  sent = [];
  const r3 = await call(R.rec, { params: { clientId: 'cl1' }, body: { appIds: ['a3'], on: true } });
  assert.equal(r3.j.clientNotified, true);
  const n = sent.filter(x => x.chat === '555');
  assert.equal(n.length, 1);
  assert.match(n[0].text, /«Xostess» uchun yana 1 ta mos nomzod tanladik/);
  assert.match(n[0].opts.reply_markup.inline_keyboard[0][0].web_app.url, new RegExp('\\?apps=' + VID + '$'));
  assert.equal((await call(R.list, { client })).j.length, 3);
});

// 2-bosqich: HR nomzod bilan gaplashib, panelda vaqtni kiritadi — kontakt ochiladi, ikki tomonga xabar
const pickOf = async cid => {
  const l = await call(R.leads, {});
  return l.j.items[0].picks.find(p => p.candidateId === cid);
};
const DAY2 = () => new Date(Date.now() + 2 * 864e5).toISOString();

test('panel: mijoz tanlagan nomzod "qo\'ng\'iroq qiling" holatida; noto\'g\'ri vaqt nomzodni yechmaydi', async () => {
  const p = await pickOf('k1');
  assert.equal(p.state, 'selected');
  assert.equal(p.name, 'Dilnoza Karimova', 'agentlik to\'liq ismni ko\'radi');
  assert.equal(p.bot, false);
  const l = await call(R.leads, {});
  assert.equal(l.j.items[0].todo, 1);
  const bad = await call(R.sched, { params: { clientId: 'cl1' }, body: { shortlistId: p.shortlistId, candidateId: 'k1', at: new Date(Date.now() + 5 * 60e3).toISOString() } });
  assert.equal(bad.code, 400);
  assert.match(bad.j.error, /30 daqiqadan/);
  assert.equal((await M.Client.findOne({ id: 'cl1' }).lean()).credits, 3, 'kredit yechilmadi');
  assert.equal((await pickOf('k1')).state, 'selected');
});

test('botda yo\'q nomzod: vaqt belgilanadi (tasdiqlangan), -1 nomzod, mijozga BITTA xabar — ism va vaqt, telefonsiz', async () => {
  const p = await pickOf('k1');
  sent = [];
  const r = await call(R.sched, { params: { clientId: 'cl1' }, body: { shortlistId: p.shortlistId, candidateId: 'k1', at: DAY2(), address: 'Yunusobod, 4-kvartal' } });
  assert.equal(r.j.ok, true, JSON.stringify(r.j));
  assert.equal(r.j.interview.status, 'confirmed');
  assert.equal((await M.Client.findOne({ id: 'cl1' }).lean()).credits, 2);
  const after = await pickOf('k1');
  assert.equal(after.state, 'interview');
  assert.ok(after.interviewAt);
  const toClient = sent.filter(x => x.chat === '555');
  assert.equal(toClient.length, 1, JSON.stringify(toClient.map(x => x.text)));
  assert.match(toClient[0].text, /Suhbat belgilandi/);
  assert.match(toClient[0].text, /Dilnoza Karimova/);
  assert.doesNotMatch(toClient[0].text, /998901112233/);
  assert.match(toClient[0].text, /Yunusobod, 4-kvartal/);
  assert.match(toClient[0].text, /Balans: 2 ta nomzod/);
});

test('botdagi nomzod: botda vaqt va "Boraman" tugmasi, "kontaktingizni oldi" xabari ketmaydi; vaqtni o\'zgartirish qayta yechmaydi', async () => {
  await M.Candidate.updateOne({ id: 'k2' }, { $set: { tgChatId: '777', tgState: 'active' } });
  const client = await M.Client.findOne({ id: 'cl1' });
  await call(R.act, { client, params: { id: 'a2', action: 'pick' } });
  const p = await pickOf('k2');
  assert.equal(p.bot, true);
  sent = [];
  const r = await call(R.sched, { params: { clientId: 'cl1' }, body: { shortlistId: p.shortlistId, candidateId: 'k2', at: DAY2() } });
  assert.equal(r.j.ok, true, JSON.stringify(r.j));
  assert.equal(r.j.interview.status, 'scheduled');
  const toCand = sent.filter(x => x.chat === '777');
  assert.equal(toCand.length, 1);
  assert.match(JSON.stringify(toCand[0].opts.reply_markup), /iv:y:/);
  assert.doesNotMatch(toCand[0].text, /kontaktingizni oldi/);
  assert.equal(sent.filter(x => x.chat === '555').length, 1);
  assert.equal((await M.Client.findOne({ id: 'cl1' }).lean()).credits, 1);
  // Vaqtni o'zgartirish: eski suhbat bekor, yangi vaqt, nomzod qayta yechilmaydi
  const r2 = await call(R.sched, { params: { clientId: 'cl1' }, body: { shortlistId: p.shortlistId, candidateId: 'k2', at: new Date(Date.now() + 3 * 864e5).toISOString() } });
  assert.equal(r2.j.ok, true);
  assert.equal((await M.Client.findOne({ id: 'cl1' }).lean()).credits, 1);
  assert.equal(await M.Interview.countDocuments({ candidateId: 'k2', status: { $ne: 'cancelled' } }), 1);
});

test('"Rozi emas": nomzod yechilmaydi, mijozga ismsiz qisqa xabar', async () => {
  const client = await M.Client.findOne({ id: 'cl1' });
  await call(R.act, { client, params: { id: 'a3', action: 'pick' } });
  const p = await pickOf('k3');
  sent = [];
  const r = await call(R.decline, { params: { clientId: 'cl1' }, body: { shortlistId: p.shortlistId, candidateId: 'k3', reason: 'found_job' } });
  assert.equal(r.j.ok, true);
  assert.equal(r.j.clientNotified, true);
  const after = await pickOf('k3');
  assert.equal(after.state, 'candidate_no');
  assert.equal(after.reason, 'found_job');
  assert.equal((await M.Client.findOne({ id: 'cl1' }).lean()).credits, 1);
  const m = sent.find(x => x.chat === '555');
  assert.match(m.text, /Nomzod \(Xostess · TH-0003\) bu ishga rozi bo'lmadi/);
  assert.doesNotMatch(m.text, /Sevara|998901112255/);
  const again = await call(R.sched, { params: { clientId: 'cl1' }, body: { shortlistId: p.shortlistId, candidateId: 'k3', at: DAY2() } });
  assert.equal(again.code, 400, 'rad etilgan nomzodga suhbat belgilanmaydi');
});

// ── Qo'shimcha nomzodlar (ilmoq, services/offers): agentlik bazasidan, ariza bermagan; hh.uz nomi mijozga chiqmaydi ──
test('qo\'shimcha nomzodlar: panelda bazadan chiqadi -> mijozga xabar -> Mini App\'da o\'z guruhida (manbasiz) -> "Suhbatga chaqirish" tanlovga', async () => {
  const ext = require('../src/routes/ext');
  const hx = (m, p) => { const l = ext.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  const ma = require('../src/routes/miniapp');
  const cand = (() => { const l = ma.stack.find(x => x.route && x.route.path === '/candidates/:id' && x.route.methods.get); return l.route.stack[l.route.stack.length - 1].handle; })();
  await M.Candidate.create({ id: 'h1', restaurantId: A, fullName: 'Malika Pro', phone: '+998901114444', role: 'xostess', source: 'hh',
    experienceYears: 3, age: 27, location: 'Toshkent, Yunusobod', workHistory: [{ company: 'Plov Center', position: 'Xostess', period: '2021–2024' }] });
  // Panel: bazadagi nomzodlar — arizachilar (k1..k3) yo'q, hh nomzodi bor, tajribasi rezyumedan
  const base = await call(hx('get', '/leads/:clientId/base'), { params: { clientId: 'cl1' }, query: { vacancyId: VID } });
  const h = base.j.items.find(x => x.candId === 'h1');
  assert.ok(h, 'bazadagi nomzod');
  assert.ok(!base.j.items.some(x => ['k1', 'k2', 'k3'].includes(x.candId)), 'arizachilar bazada takrorlanmaydi');
  assert.match(h.rows.find(r => r.k === 'duties').jobs[0].dur, /2021–2024/);
  // Qo'shimcha qilib yuborish — botni ochgan mijozga BITTA xabar
  sent = [];
  const off = await call(hx('post', '/leads/:clientId/offer'), { params: { clientId: 'cl1' }, body: { vacancyId: VID, candidateIds: ['h1'] } });
  assert.deepEqual([off.j.changed, off.j.clientNotified], [1, true]);
  const msg = sent.find(x => x.chat === '555');
  assert.match(msg.text, /bazamizdan yana 1 ta tajribali nomzod/);
  assert.doesNotMatch(msg.text, /hh/i, 'manba aytilmaydi');
  assert.equal((await call(hx('post', '/leads/:clientId/offer'), { params: { clientId: 'cl1' }, body: { vacancyId: VID, candidateIds: ['h1'] } })).j.changed, 0, 'takror — yo\'q');
  // Mini App: o'z guruhida, "source" yo'q, rezyume ochiladi
  const client = await M.Client.findOne({ id: 'cl1' });
  const list = (await call(R.list, { client })).j;
  const it = list.find(x => x.offer);
  assert.ok(it && /^of_/.test(it.id));
  assert.match(it.vacancyTitle, /bazamizdagi tajribali nomzodlar/);
  assert.equal(it.candidate.source, undefined, 'hh belgisi mijozga bormaydi');
  assert.doesNotMatch(JSON.stringify(it), /"hh"|hh\.uz|Malika/, 'manba va ism yo\'q');
  assert.equal((await call(cand, { client, params: { id: 'h1' } })).code, 200, 'rezyume ochiladi');
  // "Suhbatga chaqirish" — tanlovga (HR qo'ng'iroq qiladi), takror bosish — xato; nomzod ariza bermagan: unga xabar yo'q
  sent = [];
  const p = await call(R.act, { client, params: { id: it.id, action: 'pick' } });
  assert.equal(p.j.state, 'shortlisted');
  assert.ok((await M.Shortlist.findOne({ agencyId: A, clientId: 'cl1', 'items.candidateId': 'h1' }).lean()), 'tanlovda');
  assert.ok(sent.some(x => x.chat === '900' && /qo'shimcha nomzodni tanladi/.test(x.text) && /998901114444/.test(x.text)));
  assert.equal((await call(R.act, { client, params: { id: it.id, action: 'pick' } })).code, 400);
  assert.equal(await M.Application.countDocuments({ candidateId: 'h1' }), 0, 'ariza yaratilmaydi');
  // Panel: endi "qo'shimcha" — mijoz tanlagan (olib tashlab bo'lmaydi)
  assert.equal((await call(hx('post', '/leads/:clientId/offer'), { params: { clientId: 'cl1' }, body: { vacancyId: VID, candidateIds: ['h1'], on: false } })).j.changed, 0);
});

test('ikki vakansiyali potensial mijoz: salomda ikkala vakansiya, odamlar soni; tugma filtrsiz ("?apps=all")', async () => {
  const V1 = '44444444-4444-4444-8444-444444444444', V2 = '55555555-5555-4555-8555-555555555555';
  await M.Client.create({ id: 'cl3', agencyId: A, name: 'TETTO', status: 'pending', managed: true, tgLinkToken: 'tok3' });
  await M.Vacancy.create([{ id: V1, agencyId: A, clientId: 'cl3', title: 'Ofitsiant', role: 'ofitsiant', status: 'open' },
    { id: V2, agencyId: A, clientId: 'cl3', title: 'Xostess', role: 'xostess', status: 'open' }]);
  await M.Candidate.create({ id: 'k9', restaurantId: A, fullName: 'Nodira', phone: '+998901119999', role: 'xostess', age: 24 });
  await M.Application.create([{ id: 'b1', agencyId: A, clientId: 'cl3', candidateId: 'k1', vacancyId: V1, state: 'new', recommendedAt: new Date() },
    { id: 'b2', agencyId: A, clientId: 'cl3', candidateId: 'k9', vacancyId: V2, state: 'new', recommendedAt: new Date() },
    { id: 'b3', agencyId: A, clientId: 'cl3', candidateId: 'k9', vacancyId: V1, state: 'new', recommendedAt: new Date() }]);
  const inv = await call(R.invite, { params: { clientId: 'cl3' } });
  assert.match(inv.j.text.uz, /«Ofitsiant» — 2 ta nomzod\n«Xostess» — 1 ta nomzod\n\nEng mos 2 tasini saralab qo'ydik/, 'har e\'longa nechta ariza, 2 odam');
  sent = [];
  await new Promise((resolve, reject) => {
    const res = { json() { return this; }, status() { return this; } };
    hook({ params: { secret: 's' }, body: { update_id: 79, message: { message_id: 6, chat: { id: 556, type: 'private' }, from: { id: 556, language_code: 'uz' },
      text: '/start client_tok3' } }, get: h => (h === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'), protocol: 'https', headers: {} },
      res, e => (e ? reject(e) : resolve())).then(resolve, reject);
  });
  const m = sent.find(x => x.chat === '556');
  assert.match(m.text, /«Ofitsiant» va «Xostess» e'lonlaringizga platformamizda nomzodlar ariza qoldirgan\. Sizga eng mos 2 tasini/, '3 ariza, 2 odam');
  assert.match(m.opts.reply_markup.inline_keyboard[0][0].web_app.url, /\/miniapp\.html\?apps=all$/, 'bitta vakansiyaga filtrlanmaydi');
});
