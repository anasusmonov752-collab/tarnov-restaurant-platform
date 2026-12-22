// Suhbat taklifi (2026-12-22, Anas): botga qisqa jalb qiluvchi xabar, to'liq taklif — Mini App sahifasida
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const A = 'agIN', H = 3600e3, NOW = new Date(Date.UTC(2026, 10, 9, 3, 0)), at = new Date(NOW.getTime() + 27 * H);
let rs, M = {}, iv, sent = [], venues = [];
before(async () => {
  process.env.APP_URL = 'https://app.test';
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Shortlist', 'CreditLedger', 'Interview', 'Restaurant', 'Vacancy']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return { message_id: 1 }; };
  tg.sendVenue = async (tok, chat, v) => { venues.push(v); return {}; };
  tg.platformToken = () => 'x';
  iv = require('../src/services/interviews');
  await M.Client.create({ id: 'c1', agencyId: A, name: 'Tarmoq', credits: 9, status: 'active', tgChatId: 'c100', places: [{ id: 'p1', name: 'Sebzor', address: '', lat: 41.33, lng: 69.25 }] });
  await M.Vacancy.create({ id: 'v1', agencyId: A, clientId: 'c1', title: 'Ofitsiant', role: 'ofitsiant', location: 'Sebzor, Chorsu', salaryFrom: 3500000, salaryTo: 5000000 });
  await M.Candidate.create([1, 2, 3].map(i => ({ id: 'k' + i, restaurantId: A, fullName: 'N' + i, tgChatId: 't' + i, tgState: 'linked', tgLang: 'uz' })));
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'c1', vacancyId: 'v1', items: ['k1', 'k2', 'k3'].map(candidateId => ({ candidateId, state: 'candidate_ok' })) });
});
after(async () => { delete process.env.APP_URL; await mongoose.disconnect(); if (rs) await rs.stop(); });
const to = c => sent.filter(x => x.chat === c);
const offer = async (k, more) => { sent = []; venues = []; await iv.offer({ agencyId: A, clientId: 'c1', shortlistId: 's1', candidateId: k, place: 'p1', now: NOW, ...more });
  return M.Interview.findOne({ candidateId: k, status: { $in: iv.ACTIVE } }).lean(); };

test('APP_URL yo\'q — eskicha to\'liq xabar tugmalari bilan', async () => {
  delete process.env.APP_URL;
  try { await offer('k2', { mode: 'fixed', at: new Date(at.getTime() + 2 * H) });
    assert.ok(to('t2')[0].extra.reply_markup.inline_keyboard.flat().some(b => /^iv:y:/.test(b.callback_data || ''))); }
  finally { process.env.APP_URL = 'https://app.test'; }
});

test('birinchi xabar qisqa: vaqt birinchi qatorda, lavozim, maosh, ish joyi; bitta tugma — ilova; pin hali yo\'q', async () => {
  const d = await offer('k1', { mode: 'fixed', at, work: 'Sergeli' });
  const [m] = to('t1');
  assert.match(m.text.split('\n')[0], /Tarmoq sizni suhbatga chaqiryapti: ertaga, 11:00/);
  assert.match(m.text, /Ofitsiant · 3 500 000/);
  assert.match(m.text, /Ish joyi: Sergeli/);
  assert.ok(m.text.split('\n').length <= 7, m.text);
  const kb = m.extra.reply_markup.inline_keyboard.flat();
  assert.equal(kb.length, 1);
  assert.equal(kb[0].web_app.url, `https://app.test/profil.html?iv=${d.id}`);
  assert.equal(venues.length, 0);
  assert.equal(d.viaApp, true);
});

test('ilovada "Boraman": vaqt, manzil va pin botda ham qoladi — bir marta', async () => {
  const d = await M.Interview.findOne({ candidateId: 'k1' }).lean();
  sent = []; venues = [];
  await iv.handleCallback({ data: `iv:y:${d.id}`, chatId: 't1', now: NOW, fromApp: true });
  assert.equal(to('t1').length, 1);
  assert.match(to('t1')[0].text, /Kutamiz[\s\S]*Ish joyi: Sergeli[\s\S]*Suhbat joyi/);
  assert.equal(venues.length, 1);
  await iv.handleCallback({ data: `iv:y:${d.id}`, chatId: 't1', now: NOW, fromApp: true });
  assert.equal(to('t1').length, 1, 'ikkinchi bosishda takror yuborilmaydi');
});

test('ochmagan nomzodga 2 soatda "Boraman / Bora olmayman" tugmali to\'liq xabar', async () => {
  const d = await offer('k2', { mode: 'fixed', at });
  sent = [];
  await iv.tick(new Date(NOW.getTime() + 2.2 * H));
  const m = to('t2')[0];
  assert.ok(m, 'eslatma ketdi');
  assert.ok(m.extra.reply_markup.inline_keyboard.flat().some(b => b.callback_data === `iv:y:${d.id}`));
  assert.match(m.text, /Suhbat joyi/);
});

test('vaqtni nomzod tanlaydi: xabarda aytiladi, 2 soatda bot tugmalari bilan eslatma, tanlasa pin boradi', async () => {
  const d = await offer('k3', { mode: 'pick', slots: [new Date(at.getTime() + 3 * H), new Date(at.getTime() + 4 * H)] });
  assert.match(to('t3')[0].text, /Vaqtni o'zingiz tanlaysiz/);
  sent = [];
  await iv.tick(new Date(NOW.getTime() + 2.2 * H));
  assert.ok(to('t3')[0].extra.reply_markup.inline_keyboard.flat().some(b => b.callback_data === `iv:p:${d.id}:0`));
  venues = [];
  const r = await iv.handleCallback({ data: `iv:p:${d.id}:1`, chatId: 't3', now: NOW });
  assert.match(r.edit, /Yozildingiz/);
  assert.equal(venues.length, 1);
});
