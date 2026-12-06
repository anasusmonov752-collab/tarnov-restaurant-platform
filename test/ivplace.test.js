// Suhbat taklifida filial — nomzodga Telegram xarita pini (interviews.pin, Client.places), 2026-12-03
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, iv, sl, sent = [], venues = [];
const A = 'agPL';
const MON8 = new Date(Date.UTC(2026, 10, 9, 3, 0));          // Du 08:00 Toshkent
const H = 3600e3;

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Shortlist', 'CreditLedger', 'Interview', 'Restaurant']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return {}; };
  tg.sendVenue = async (tok, chat, v) => { venues.push(Object.assign({ chat }, v)); return {}; };
  tg.platformToken = () => 'x';
  iv = require('../src/services/interviews');
  sl = require('../src/services/shortlist');
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Tarnov', credits: 5, status: 'active', tgChatId: 'c100',
    places: [{ id: 'p1', name: 'Sebzor', address: 'Sebzor ko\'chasi, 12', lat: 41.3247, lng: 69.2318 }] });
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Aziza', publicCode: 'A-1', tgChatId: 'k200', tgState: 'linked' },
    { id: 'k2', restaurantId: A, fullName: 'Bek', publicCode: 'B-2', tgChatId: 'k300', tgState: 'linked' }
  ]);
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'cl1', items: [
    { candidateId: 'k1', state: 'candidate_ok' }, { candidateId: 'k2', state: 'candidate_ok' }] });
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k1' });
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k2' });
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

test('filial tanlangan taklif: manzil filialdan, Interview.geo saqlanadi, nomzodga xarita pini boradi; matnda qidiruv havolasi yo\'q', async () => {
  sent = []; venues = [];
  const at = new Date(MON8.getTime() + 27 * H);
  await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, place: 'p1', now: MON8 });
  const doc = await M.Interview.findOne({ candidateId: 'k1' }).lean();
  assert.equal(doc.address, 'Sebzor ko\'chasi, 12');
  assert.equal(doc.placeName, 'Sebzor');
  assert.deepEqual([doc.geo.lat, doc.geo.lng], [41.3247, 69.2318]);
  // Pin — darhol, to'liq taklif bilan birga (2026-12-06: "Ko'rish" bosqichi olib tashlandi)
  assert.equal(venues.length, 1);
  assert.equal(venues[0].chat, 'k200');
  assert.equal(venues[0].title, 'Tarnov — Sebzor');
  const first = sent.find(x => x.chat === 'k200');
  assert.ok(first && /Sebzor/.test(first.text) && !/yandex\.uz\/maps/.test(first.text), 'pin bor — matnda qidiruv havolasi takrorlanmaydi');
});

test('filialsiz (eski manzil matni): pin yo\'q, matnda uzun havola emas — [🗺 Xaritada ochish] tugmasi', async () => {
  sent = []; venues = [];
  const at = new Date(MON8.getTime() + 28 * H);
  await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k2', mode: 'fixed', at, address: 'Chorsu bozori yonida', now: MON8 });
  const doc = await M.Interview.findOne({ candidateId: 'k2' }).lean();
  const first = sent.find(x => x.chat === 'k300');
  assert.ok(first && /Chorsu bozori yonida/.test(first.text) && !/yandex\.uz\/maps/.test(first.text), 'matnda havola yo\'q');
  const mapBtn = first.extra.reply_markup.inline_keyboard.flat().find(b => b.url);
  assert.ok(mapBtn && /yandex\.uz\/maps/.test(mapBtn.url), 'xarita tugmasi');
  // Eski [Ko'rish] tugmasi ham xuddi shunday (tugma bilan)
  const view = await iv.handleCallback({ data: `iv:v:${doc.id}`, chatId: 'k300', now: MON8 });
  assert.equal(venues.length, 0);
  assert.ok(!/yandex\.uz\/maps/.test(view.edit) && view.keyboard.flat().some(b => b.url));
});

test('3 soatda javob yo\'q — jamoaga bir marta xabar (ko\'rdi/ko\'rmadi bilan), qo\'ng\'iroq navbatining boshida', async () => {
  await M.Restaurant.create({ id: A, name: 'TH', adminEmail: 'a@pl.uz', adminPassword: 'x'.repeat(10), telegram: { adminChatId: 'adm' } });
  sent = [];
  const t3 = new Date(MON8.getTime() + 3 * H + 60e3);
  const r = await iv.tick(t3);
  assert.equal(r.escalated, 2);
  assert.equal((await iv.tick(t3)).escalated, 0, 'takror yo\'q');
  const alerts = sent.filter(x => x.chat === 'adm' && /3 soatdan beri javob bermadi/.test(x.text));
  assert.equal(alerts.length, 2);
  assert.ok(alerts.some(x => /xabarni ko'rgan/.test(x.text)), 'k2 — eski [Ko\'rish] tugmasini bosgan');
  assert.ok(alerts.some(x => /tugmani bosmagan/.test(x.text)), 'k1 — hech narsa bosmagan (rost matn, "ochmagan" emas)');
  const q = await require('../src/services/callQueue').build(A, t3);
  const row = q.due.find(x => x.cand.id === 'k2');
  assert.ok(row && row.ivAsk && row.ivAsk.seen && row.ivAsk.id, 'suhbat id — panel "Boradi / Bormaydi" uchun');
  assert.equal(q.due[0].ivAsk ? 1 : 0, 1, 'navbat boshida');
});

test('xarita havolasi -> koordinata (Google, Yandex, oddiy matn; O\'zbekistondan tashqari — yo\'q)', () => {
  const m = require('../src/utils/mapLink');
  assert.deepEqual(m.parse('https://www.google.com/maps/place/X/@41.3247621,69.2318822,17z'), { lat: 41.324762, lng: 69.231882 });
  assert.deepEqual(m.parse('https://yandex.uz/maps/?ll=69.240562%2C41.311081&z=17'), { lat: 41.311081, lng: 69.240562 });
  assert.deepEqual(m.parse('41.311081, 69.240562'), { lat: 41.311081, lng: 69.240562 });
  assert.equal(m.parse('https://www.google.com/maps/@55.7558,37.6173,12z'), null, 'Moskva — O\'zbekiston emas');
  assert.equal(m.parse('salom'), null);
});
