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
