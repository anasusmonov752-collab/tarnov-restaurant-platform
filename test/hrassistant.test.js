// Mini App HR yordamchi (POST /api/ma/hr, GET /hr/hello) — AI javobi soxta, qidiruv va kartalar haqiqiy (2026-11-29)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, R = {}, aiReply = null;
const A = 'agHR';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'SearchSession', 'Shortlist', 'Conversation', 'Application', 'Interview']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const ai = require('../src/services/ai');
  ai.complete = async () => aiReply;
  const ma = require('../src/routes/miniapp');
  const h = (p, m) => { const l = ma.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  R.hr = h('/hr', 'post'); R.hello = h('/hr/hello', 'get'); R.reset = h('/hr/reset', 'post');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = (fn, req) => new Promise((resolve, reject) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
  fn(Object.assign({ params: {}, body: {}, query: {}, headers: {}, lang: 'uz', get: () => '' }, req), res, e => (e ? reject(e) : resolve({ code: 0 })));
});
const base = o => Object.assign({ lang: 'uz', reply: '', intent: 'chat', role: null, minExp: null, languages: [], location: null,
  shift: null, maxSalary: null, keywords: [], summary: '' }, o);

test('HR yordamchi: salom (bazadan), savol, qidiruv -> kartalar, xotira alohida, qayta boshlash', async () => {
  const client = await M.Client.create({ id: 'c1', agencyId: A, name: 'Rayhon', status: 'active', tgChatId: 'c100', credits: 3, lang: 'uz' });
  await M.Candidate.insertMany(Array.from({ length: 8 }, (_, i) => ({ id: 'k' + i, restaurantId: A, fullName: 'N ' + i,
    phone: '+9989000000' + i, role: 'ofitsiant', experienceYears: i, age: 20 + i, hasPhoto: i % 2 === 0, location: 'Toshkent, Chilonzor' })));
  await M.Application.create({ id: 'a1', agencyId: A, clientId: 'c1', candidateId: 'k1', vacancyId: 'v1', state: 'new' });

  const hi = await call(R.hello, { client });
  assert.match(hi.j.text, /1 ta javobsiz ariza/);
  assert.equal(hi.j.hints.length, 3);

  aiReply = base({ reply: 'Kim kerak — ofitsiantmi, oshpazmi?' });
  const q = await call(R.hr, { client, body: { text: 'odam kerak' } });
  assert.equal(q.j.reply, 'Kim kerak — ofitsiantmi, oshpazmi?');
  assert.equal(q.j.candidates.length, 0);

  aiReply = base({ reply: 'Tushundim, qidiryapman.', intent: 'search', role: 'ofitsiant', summary: 'ofitsiant' });
  const s = await call(R.hr, { client, body: { text: 'ofitsiant kerak' } });
  assert.match(s.j.reply, /Tushundim/);
  assert.match(s.j.reply, /8 ta mos nomzod/, 'son bazadan');
  assert.equal(s.j.candidates.length, 5);
  assert.ok(s.j.key);
  assert.ok(s.j.candidates[0].age && s.j.candidates[0].experienceYears != null);
  assert.equal(s.j.candidates[0].contact, null, 'kontaktgacha anonim');
  assert.equal(s.j.audio, undefined, 'ovoz alohida /hr/tts so\'rovida — matn kutib qolmaydi');

  const conv = await M.Conversation.findOne({ chatId: 'ma:c1' }).lean();
  assert.equal(conv.criteria.role, 'ofitsiant', 'Mini App xotirasi alohida');
  assert.equal(await M.Conversation.countDocuments({ chatId: 'c100' }), 0, 'bot suhbatiga tegmaydi');

  await call(R.reset, { client });
  assert.equal(await M.Conversation.countDocuments({ chatId: 'ma:c1' }), 0);

  const empty = await call(R.hr, { client, body: {} });
  assert.equal(empty.code, 400);
});

test('HR yordamchi: ovozli xabar — xotiraga aytilgan so\'zlar yoziladi, javobda transcript; jonli ohang (persona)', async () => {
  const client = await M.Client.findOne({ id: 'c1' });
  let seenSystem = '';
  const ai = require('../src/services/ai');
  const prev = ai.complete;
  ai.complete = async (o) => { seenSystem = o.system; return aiReply; };
  const voiceAudio = require('../src/services/voiceAudio');
  const prevOgg = voiceAudio.toOgg;
  voiceAudio.toOgg = async () => Buffer.from('ogg');
  aiReply = base({ transcript: 'Salom, kechki smenaga odam kerak', reply: 'Salom! Qaysi lavozimga — ofitsiantmi?' });
  const r = await call(R.hr, { client, body: { audio: Buffer.from('x').toString('base64') } });
  assert.equal(r.j.transcript, 'Salom, kechki smenaga odam kerak');
  assert.match(seenSystem, /tirik odamdek/i, 'Mini App ohangi');
  const conv = await M.Conversation.findOne({ chatId: 'ma:c1' }).lean();
  assert.ok(conv.turns.some(x => x.r === 'u' && /kechki smenaga/.test(x.t)), 'xotirada aytilgan so\'z');
  ai.complete = prev; voiceAudio.toOgg = prevOgg;
});

test('HR yordamchi amallari: vakansiya qoralamasi -> tasdiqsiz yozilmaydi -> "Joylash" -> yaratiladi; o\'zgartirish va bekor qilish', async () => {
  const Vacancy = require('../src/models/Vacancy');
  await Vacancy.syncIndexes();
  const client = await M.Client.findOne({ id: 'c1' });
  const ma = require('../src/routes/miniapp');
  const act = (() => { const l = ma.stack.find(x => x.route && x.route.path === '/hr/action'); return l.route.stack[l.route.stack.length - 1].handle; })();
  const ai = require('../src/services/ai');
  const prev = ai.complete;
  let draftOut = null;
  ai.complete = async (o) => /vakansiya bo'limisan/.test(o.system) ? draftOut
    : base({ intent: 'vacancy', reply: 'Qoralamani tayyorladim.' });

  draftOut = Object.assign(base({}), { op: 'create', target: '', reply: 'Mana qoralama.', title: null, role: 'ofitsiant',
    shift: 'kechki', headcount: 2, salaryFrom: 5000000, salaryTo: 6000000, salaryPeriod: 'month', payout: 'tenday',
    schedule: '6/1', venue: null, landmark: null, hook: null, conditions: null, status: null,
    perks: ['ovqat', 'xato_kalit'], duties: ['Mehmonlarni kutib olish', 'Buyurtma qabul qilish'], requirements: ['Xushmuomalalik'] });
  const r = await call(R.hr, { client, body: { text: 'Ofitsiant vakansiyasini och, kechki, 5-6 mln, 2 kishi' } });
  assert.equal(r.j.action.op, 'create');
  assert.ok(r.j.action.rows.some(x => /5 000 000|5 000 000/.test(x[1])), 'maosh qatori');
  assert.deepEqual(r.j.action.fields.perks, ['ovqat'], 'noma\'lum afzallik tashlandi');
  assert.equal(await Vacancy.countDocuments({ clientId: 'c1' }), 0, 'tasdiqsiz yozilmaydi');

  const bad = await call(act, { client, body: { id: 'boshqa', ok: true } });
  assert.equal(bad.code, 409);
  const ok = await call(act, { client, body: { id: r.j.action.id, ok: true } });
  assert.equal(ok.j.ok, true);
  const v = await Vacancy.findOne({ clientId: 'c1' }).lean();
  assert.equal(v.role, 'ofitsiant'); assert.equal(v.salaryTo, 6000000); assert.equal(v.headcount, 2);
  assert.deepEqual(v.duties, ['Mehmonlarni kutib olish', 'Buyurtma qabul qilish']);
  const again = await call(act, { client, body: { id: r.j.action.id, ok: true } });
  assert.equal(again.code, 409, 'ikki marta bajarilmaydi');

  // O'zgartirish: faqat aytilgan maydon; bekor qilinsa — o'zgarmaydi
  draftOut = Object.assign(base({}), { op: 'update', target: v.id, reply: 'O\'zgarishni tayyorladim.', role: null, title: null, shift: null,
    headcount: null, salaryFrom: 7000000, salaryTo: 7000000, salaryPeriod: null, payout: null, schedule: null, venue: null,
    landmark: null, hook: null, conditions: null, status: null, perks: [], duties: [], requirements: [], minExp: null });
  const u = await call(R.hr, { client, body: { text: 'Ofitsiant maoshini 7 mln qil' } });
  assert.equal(u.j.action.op, 'update');
  assert.equal(u.j.action.rows.length, 1);
  assert.match(u.j.action.rows[0][2], /5 000 000|6 000 000/, 'eski qiymat ko\'rsatiladi');
  await call(act, { client, body: { id: u.j.action.id, ok: false } });
  assert.equal((await Vacancy.findOne({ id: v.id }).lean()).salaryTo, 6000000, 'bekor qilindi — o\'zgarmadi');

  // Boshqa mijozning vakansiyasini target qilsa — qoralama yo'q
  draftOut = Object.assign({}, draftOut, { target: 'begona-id' });
  const x = await call(R.hr, { client, body: { text: 'begona vakansiyani o\'zgartir' } });
  assert.equal(x.j.action, undefined);
  ai.complete = prev;
});

// 2026-12-23 (Anas: "mijoz kim kerakligini yozadi, qolgan hamma narsa o'zi chiqadi")
test('"kim kerak" — nomzodlar, keyin shu gapdan tayyor vakansiya; vakansiyasi bor lavozimda taklif qilinmaydi; boshqa lavozimda eski hudud tashlanadi', async () => {
  const Vacancy = require('../src/models/Vacancy'), ai = require('../src/services/ai'), prev = ai.complete;
  await Vacancy.deleteMany({}); await M.Conversation.deleteMany({});
  const client = await M.Client.findOne({ id: 'c1' });
  const ma = require('../src/routes/miniapp');
  const l = ma.stack.find(x => x.route && x.route.path === '/hr/draft'), draft = l.route.stack[l.route.stack.length - 1].handle;
  let find = null, dr = null, seen = '';
  ai.complete = async o => { if (!/vakansiya bo'limisan/.test(o.system)) return find; seen = JSON.stringify(o.messages); return dr; };
  assert.equal((await call(draft, { client })).j.action, null, 'suhbat yo\'q — qoralama yo\'q');

  find = base({ reply: 'Topdim.', intent: 'search', role: 'ofitsiant', location: 'Chilonzor' });
  const s = await call(R.hr, { client, body: { text: 'Chilonzorga ofitsiant kerak, kechqurunga' } });
  assert.ok(s.j.candidates.length); assert.equal(s.j.draft, true);
  dr = Object.assign(base({}), { op: 'create', target: '', role: 'ofitsiant', shift: 'kechki', perks: [], duties: ['Buyurtma olish'], requirements: ['Xushmuomalalik'] });
  const d = await call(draft, { client });
  assert.match(seen, /kechqurunga/); assert.match(seen, /YANGI vakansiya/);
  assert.equal(d.j.action.op, 'create'); assert.equal(d.j.action.fields.role, 'ofitsiant'); assert.ok(d.j.reply);
  assert.equal(await Vacancy.countDocuments({}), 0, 'tasdiqsiz yozilmaydi');

  await Vacancy.create({ id: 'vv', agencyId: A, clientId: 'c1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open' });
  assert.equal((await call(R.hr, { client, body: { text: 'yana ofitsiant kerak' } })).j.draft, false);

  // AI eski hududni qaytarib yuborsa ham — gapda yo'q, tashlanadi; gapda bor (kirillcha ham) — qoladi
  const loc = async () => (await M.Conversation.findOne({ chatId: 'ma:c1' }).lean()).criteria.location;
  find = base({ reply: 'Xo\'p.', intent: 'search', role: 'xostess', location: 'Chilonzor' });
  await call(R.hr, { client, body: { text: 'endi xostess kerak' } });
  assert.equal(await loc(), null);
  find = base({ reply: 'Xo\'p.', intent: 'search', role: 'ofitsiant', location: 'Chilonzor' });
  await call(R.hr, { client, body: { text: 'официант на Чиланзаре' } });
  assert.equal(await loc(), 'Chilonzor');
  ai.complete = prev;
});
