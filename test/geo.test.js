// Vakansiyaning aniq joyi (2026-12-02): geo tozalash, panel/nomzod ko'rinishi, botdagi "Xaritada ko'rish" -> sendVenue
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const vac = require('../src/services/vacancy');

test('cleanGeo: Toshkentdagi nuqta saqlanadi, chegaradan tashqari va null — tozalanadi', () => {
  assert.deepEqual(vac.clean({ geo: { lat: '41.29559', lng: 69.255287, address: ' Yusuf Xos Hojib 62/2 ' } }).geo,
    { lat: 41.29559, lng: 69.255287, address: 'Yusuf Xos Hojib 62/2' });
  assert.deepEqual(vac.clean({ geo: null }).geo, { lat: null, lng: null, address: '' });
  assert.deepEqual(vac.clean({ geo: { lat: 55.75, lng: 37.61 } }).geo, { lat: null, lng: null, address: '' }, 'Moskva — rad');
  assert.equal(vac.clean({ title: 'X' }).geo, undefined, 'geo yuborilmasa — tegilmaydi');
});

test('full va forCandidate: geo bor bo\'lsa — beriladi, yo\'q bo\'lsa — null; nomzodga ish beruvchi nomi yo\'q', () => {
  const v = { id: 'v1', title: 'Ofitsiant', role: 'ofitsiant', geo: { lat: 41.3, lng: 69.25, address: 'Ko\'cha 1' } };
  assert.deepEqual(vac.full(v).geo, { lat: 41.3, lng: 69.25, address: 'Ko\'cha 1' });
  const c = vac.forCandidate(v, { name: 'Jumanji', showName: false }, 'uz');
  assert.deepEqual(c.geo, { lat: 41.3, lng: 69.25, address: 'Ko\'cha 1' });
  assert.equal(c.employer, '');
  assert.equal(vac.forCandidate({ id: 'v2', title: 'X', geo: { lat: null, lng: null } }, null, 'uz').geo, null);
});

let rs, sent = [];
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true;
  tg.platformUsername = async () => 'TalentHubUzBot';
  tg.answerCallback = async () => ({});
  tg.sendMessage = async (t, chat, text) => { sent.push({ m: 'msg', chat: String(chat), text }); return { message_id: 1 }; };
  tg.sendVenue = async (t, chat, p) => { sent.push({ m: 'venue', chat: String(chat), p }); return { message_id: 2 }; };
  await require('../src/models/Vacancy').create({ id: 'vg1', agencyId: 'agG', clientId: 'c1', title: 'Ofitsiant', role: 'ofitsiant',
    status: 'open', location: 'Yakkasaroy', landmark: 'Pedinstitut yonida', geo: { lat: 41.29559, lng: 69.255287, address: 'Yusuf Xos Hojib 62/2' } });
  await require('../src/models/Vacancy').create({ id: 'vg2', agencyId: 'agG', clientId: 'c1', title: 'Xostess', role: 'xostess', status: 'open' });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const cb = data => new Promise((resolve, reject) => {
  const hook = (() => { const r = require('../src/routes/telegram'); const l = r.stack.find(x => x.route && x.route.path === '/webhook/:secret' && x.route.methods.post); return l.route.stack[l.route.stack.length - 1].handle; })();
  const res = { json() { return this; }, status() { return this; }, sendStatus() { return this; } };
  Promise.resolve(hook({ params: { secret: 's' }, body: { update_id: Math.floor(Math.random() * 1e9), callback_query: { id: 'q' + Math.random(), data,
    from: { id: 777, language_code: 'uz' }, message: { message_id: 9, chat: { id: 777, type: 'private' }, text: 'x' } } },
    get: x => (x === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'), protocol: 'https', headers: {} }, res, e => (e ? reject(e) : resolve())))
    .then(resolve, reject);
});

test('bot: "Xaritada ko\'rish" (vl:) — lokatsiya: lavozim, ko\'cha va mo\'ljal; nuqtasiz vakansiyada lokatsiya yo\'q', async () => {
  sent = [];
  await cb('vl:vg1');
  await new Promise(r => setTimeout(r, 50));
  const v = sent.find(x => x.m === 'venue');
  assert.ok(v, 'sendVenue chaqirildi');
  assert.equal(v.p.lat, 41.29559); assert.equal(v.p.lng, 69.255287);
  assert.equal(v.p.title, 'Ofitsiant');
  assert.match(v.p.address, /Yusuf Xos Hojib 62\/2 · Pedinstitut yonida/);
  sent = [];
  await cb('vl:vg2');
  await new Promise(r => setTimeout(r, 50));
  assert.ok(!sent.some(x => x.m === 'venue'), 'nuqtasiz — lokatsiya yuborilmaydi');
});
