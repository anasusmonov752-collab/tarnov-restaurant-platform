// Ish joyi va suhbat joyi alohida (2026-12-22): "ofisga suhbatga chaqirildi" — "ish ham ofisda" degani emas
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const WP = require('../src/services/workPlace');
const I18N = require('../public/js/th-i18n');

const A = 'agWP', NOW = new Date(Date.UTC(2026, 10, 9, 3, 0)), at = new Date(NOW.getTime() + 27 * 3600e3);
let rs, M = {}, iv, sent = [], venues = [];
before(async () => {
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
  await M.Restaurant.create({ id: A, name: 'Ag', adminEmail: 'wp@test.uz', adminPassword: 'local-only', telegram: { adminChatId: 'adm' } });
  await M.Client.create({ id: 'c1', agencyId: A, name: 'Tarmoq', credits: 9, status: 'active', tgChatId: 'c100',
    places: [{ id: 'p1', name: 'Tarmoq (Sebzor)', address: '', lat: 41.33, lng: 69.25 }] });
  await M.Vacancy.create([{ id: 'vMany', agencyId: A, clientId: 'c1', title: 'Ofitsiant', location: 'Sebzor, Drujba, Chorsu' },
    { id: 'vOne', agencyId: A, clientId: 'c1', title: 'Shef', location: 'Chorsu' }]);
  await M.Candidate.create([1, 2, 3].map(i => ({ id: 'k' + i, restaurantId: A, fullName: 'N' + i, publicCode: 'A-' + i, tgChatId: 't' + i, tgState: 'linked', tgLang: i === 3 ? 'ru' : 'uz' })));
  const items = ['k1', 'k2', 'k3'].map(candidateId => ({ candidateId, state: 'candidate_ok' }));
  await M.Shortlist.create([{ id: 'sMany', agencyId: A, clientId: 'c1', vacancyId: 'vMany', items }, { id: 'sOne', agencyId: A, clientId: 'c1', vacancyId: 'vOne', items }]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const go = async (sl, k, more = {}) => { sent = []; venues = [];
  await iv.offer({ agencyId: A, clientId: 'c1', shortlistId: sl, candidateId: k, mode: 'fixed', at, place: 'p1', now: NOW, ...more });
  return sent.find(x => x.chat === 't' + k[1]).text; };

test('mijoz Sergelini tanladi: ish joyi va suhbat joyi alohida, pin "suhbat joyi" deydi, HR ham ko\'radi', async () => {
  const tx = await go('sMany', 'k1', { work: 'Sergeli' });
  assert.match(tx, /Ish joyi: Sergeli/);
  assert.match(tx, /Suhbat joyi: Tarmoq \(Sebzor\) — bu yerga faqat suhbatga kelasiz/);
  assert.equal(venues[0].title, 'Tarmoq — suhbat joyi');
  assert.match(sent.find(x => x.chat === 'adm').text, /Ish joyi: Sergeli/);
  const doc = await M.Interview.findOne({ candidateId: 'k1' }).lean();
  assert.deepEqual([doc.workKind, doc.workName], ['other', 'Sergeli']);
  // Eslatma va tasdiqda ham — hammasi bitta placeLines'dan
  const r = await iv.handleCallback({ data: `iv:y:${doc.id}`, chatId: 't1', now: NOW });
  assert.match(r.edit, /Ish joyi: Sergeli/);
});

test('tanlanmagan: vakansiyadagi filiallar ro\'yxati, "faqat suhbatga" da\'vosi yo\'q', async () => {
  const tx = await go('sMany', 'k2');
  assert.match(tx, /Ish joyi: Sebzor, Drujba, Chorsu — qaysi biri/);
  assert.match(tx, /Suhbat joyi: Tarmoq \(Sebzor\)/);
  assert.doesNotMatch(tx, /faqat suhbatga/);
});

test('vakansiya bitta boshqa filialga — tanlovsiz ham o\'zi aytadi; ruscha nomzodga ruscha', async () => {
  const tx = await go('sOne', 'k3');
  assert.match(tx, /Место работы: Чорсу/);
  assert.match(tx, /только на собеседование/);
});

test('qoida: ofisning o\'zida ishlash — bitta qator; tuman nomidan "boshqa joy" deb xulosa qilinmaydi', () => {
  const here = { name: 'Tarmoq (Sebzor)', address: 'Tarmoq (Sebzor)' };
  assert.equal(WP.resolve({ work: 'Sebzor', at: here }).workKind, 'same');
  assert.equal(WP.resolve({ vacancy: { location: 'Sebzor' }, at: here }).workKind, 'same');
  assert.equal(WP.resolve({ vacancy: { location: 'Mirobod' }, at: { address: 'Shevchenko ko\'chasi, 1' } }).workKind, 'area');
  assert.equal(WP.resolve({ vacancy: { location: 'Toshkent' }, at: here }).workKind, '');
  assert.deepEqual(WP.lines({ workKind: 'same', workName: 'Sebzor', address: 'Ofis' }, 'uz', I18N.t), ['📍 Suhbat va ish joyi: Ofis']);
  assert.deepEqual(WP.lines({ address: 'Ofis' }, 'uz', I18N.t), ['📍 Ofis'], 'eski suhbatlar o\'zgarmaydi');
});

test('mijoz oynasi tanlovi: vakansiya joylari + filiallar takrorsiz; aniq filial oldindan belgilanadi', () => {
  const cl = { places: [{ name: 'Tarmoq (Sebzor)' }, { name: 'Sergeli' }] };
  assert.deepEqual(WP.options({ location: 'Sebzor, Chorsu' }, cl), { list: ['Sebzor', 'Chorsu', 'Sergeli'], def: '', many: true, ask: true });
  assert.equal(WP.options({ location: 'Chorsu' }, cl).def, 'Chorsu');
  assert.equal(WP.options({ location: 'Mirobod' }, {}).ask, false);
  assert.equal(WP.options({ location: 'Mirobod' }, { places: [{ name: 'Kafe' }] }).ask, false, 'bitta joyi bor mijozdan so\'ralmaydi');
});
