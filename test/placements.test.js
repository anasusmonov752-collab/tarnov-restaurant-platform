// ── Ishga olingandan keyin: 1/7/30-kun, kafolat (services/placements) va ishonchlilik (services/reliability) ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, pl, sl, rel, sent = [];
const A = 'agPL';
const DAY = 864e5;
// Dushanba 2026-11-09 12:00 Toshkent
const T0 = new Date(Date.UTC(2026, 10, 9, 7, 0));

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Shortlist', 'CreditLedger', 'Vacancy', 'Placement', 'Interview', 'Restaurant']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return { message_id: 1, chat: { id: chat } }; };
  tg.platformToken = () => 'x';
  pl = require('../src/services/placements');
  sl = require('../src/services/shortlist');
  rel = require('../src/services/reliability');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  sent = [];
  delete process.env.REPLACE_GUARANTEE;
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'pl@test.uz', adminPassword: 'secret1',
    telegram: { adminChatId: 'adm' } });
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', credits: 5, status: 'active', tgChatId: 'c100' });
  await M.Candidate.create({ id: 'k1', restaurantId: A, fullName: 'Aziza Karimova', phone: '+998901112233', publicCode: 'A-1',
    tgChatId: 'k200', tgState: 'linked', jobStatus: 'active' });
  await M.Vacancy.create({ id: 'v1', agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open', listed: true,
    channelPost: { chatId: '@k', messageId: 5, url: 'https://t.me/k/5', postedAt: T0 } });
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'cl1', vacancyId: 'v1', items: [{ candidateId: 'k1', state: 'candidate_ok' }] });
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k1' });                 // 5 -> 4
  sent = [];
});

const hire = async () => {
  await sl.setClientState({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', state: 'hired' });
  // Testda vaqtni boshqaramiz: ishga olingan payt — T0
  await M.Placement.updateOne({}, { $set: { hiredAt: T0 } });
  // Ishga olindi — vakansiya yopilgan deb faraz qilamiz (kafolat uni qayta ochadi)
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { status: 'closed' } });
  return M.Placement.findOne({}).lean();
};
const bal = async () => (await M.Client.findOne({ id: 'cl1' }).lean()).credits;

test('ishga olindi — yozuv bitta (takror xavfsiz)', async () => {
  const p = await hire();
  assert.equal(p.status, 'active');
  await pl.create({ agencyId: A, shortlistId: 's1', candidateId: 'k1' });
  assert.equal(await M.Placement.countDocuments({}), 1);
});

test('1-kun va 7-kun so\'rovlari ikki tomonga, bir martadan; kechasi yo\'q', async () => {
  await hire();
  assert.equal((await pl.tick(new Date(T0.getTime() + 1 * DAY + 3600e3 * 10))).asked, 0);   // 22:00 — kechasi
  let r = await pl.tick(new Date(T0.getTime() + 1 * DAY + 3600e3));
  assert.equal(r.asked, 1);
  assert.ok(sent.some(x => x.chat === 'c100' && /ishga chiqdimi/.test(x.text)));
  assert.ok(sent.some(x => x.chat === 'k200' && /birinchi kun/.test(x.text)));
  assert.equal((await pl.tick(new Date(T0.getTime() + 1 * DAY + 2 * 3600e3))).asked, 0);
  r = await pl.tick(new Date(T0.getTime() + 3 * DAY + 3600e3));
  assert.equal(r.asked, 1, '3-kun — kafolat chegarasi');
  assert.ok(sent.some(x => x.chat === 'c100' && /3 kundan beri/.test(x.text)));
  r = await pl.tick(new Date(T0.getTime() + 7 * DAY + 3600e3));
  assert.equal(r.asked, 1);
  assert.ok(sent.some(x => x.chat === 'c100' && /7 kundan beri/.test(x.text)));
});

test('nomzod "muammo bor" — agentlikka bir marta', async () => {
  const p = await hire();
  await pl.handleCallback({ data: `pl:kp:${p.id}:7`, chatId: 'k200' });
  await pl.handleCallback({ data: `pl:kp:${p.id}:7`, chatId: 'k200' });
  assert.equal(sent.filter(x => x.chat === 'adm' && /muammo bor/.test(x.text)).length, 1);
});

test('3 kun ichida bo\'shatildi — kafolat: kredit qaytadi, vakansiya qayta ochiladi, nomzoddan haq so\'raladi', async () => {
  const p = await hire();
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { jobStatus: 'not_looking' } });
  const r = await pl.handleCallback({ data: `pl:cl:${p.id}:3`, chatId: 'c100', now: new Date(T0.getTime() + 2 * DAY) });
  assert.equal(r.ok, true);
  const doc = await M.Placement.findOne({}).lean();
  assert.equal(doc.status, 'left');
  assert.ok(doc.replacedAt);
  const v = await M.Vacancy.findOne({ id: 'v1' }).lean();
  assert.deepEqual([v.status, v.listed, v.channelPost.postedAt, v.channelPost.messageId], ['open', true, null, 0]);
  assert.equal(await bal(), 5);
  assert.equal((await M.Candidate.findOne({ id: 'k1' }).lean()).jobStatus, 'active');
  assert.ok(sent.some(x => x.chat === 'c100' && /kafolat/i.test(x.text)));
  assert.ok(sent.some(x => x.chat === 'k200' && /haq to.landimi/.test(x.text)), 'nomzoddan ish haqi so\'raldi');
  // Ketgan bo'lsa ham javob qabul qilinadi; "yo'q" — agentlikka ogohlantirish
  await pl.handleCallback({ data: `pl:pn:${p.id}:3`, chatId: 'k200' });
  assert.equal((await M.Placement.findOne({}).lean()).payOk, 'no');
  assert.ok(sent.some(x => x.chat === 'adm' && /BERMAYAPTI/.test(x.text)));
  // Takror bosilsa — ikkinchi kredit yo'q
  await pl.handleCallback({ data: `pl:cl:${p.id}:3`, chatId: 'c100', now: new Date(T0.getTime() + 2 * DAY) });
  assert.equal(await bal(), 5);
});

test('3 kundan keyin ketdi yoki kafolat o\'chiq — kredit yo\'q', async () => {
  let p = await hire();
  await pl.handleCallback({ data: `pl:kl:${p.id}:7`, chatId: 'k200', now: new Date(T0.getTime() + 4 * DAY) });
  assert.equal((await M.Placement.findOne({}).lean()).status, 'left');
  assert.equal(await bal(), 4);

  await M.Placement.deleteMany({});
  await M.Shortlist.updateOne({ id: 's1' }, { $set: { 'items.0.state': 'revealed' } });
  process.env.REPLACE_GUARANTEE = '0';
  p = await hire();
  await pl.handleCallback({ data: `pl:cl:${p.id}:7`, chatId: 'c100', now: new Date(T0.getTime() + 3 * DAY) });
  assert.equal(await bal(), 4);
});

test('toifa (2026-12-15): oddiy oshpaz — 3 kun; shef-povar — 14 kun (5-kuni ham o\'rniga nomzod); 3/14-kunda bitim yopiladi', async () => {
  const roles = require('../src/data/roles');
  assert.deepEqual(['Shef-povar (milliy oshxona)', 'Oshpaz yordamchisi', 'Oshpaz (turk taomlari)', 'Su-shef'].map(t => roles.cookLevel('oshpaz', t)),
    ['shef', 'yordamchi', 'oshpaz', 'shef']);
  assert.equal(roles.tierOf('menejer', 'Zal menejeri'), 'elite');
  assert.equal(roles.tierOf('oshpaz', 'Oshpaz yordamchisi'), 'mass');

  // Oddiy oshpaz: 2-kuni bo'shatildi — kafolat (o'rniga nomzod, +1)
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { role: 'oshpaz', title: 'Oshpaz (turk taomlari)' } });
  let p = await hire();
  await pl.handleCallback({ data: `pl:cl:${p.id}:3`, chatId: 'c100', now: new Date(T0.getTime() + 2 * DAY) });
  assert.equal(await bal(), 5, 'oshpaz endi kafolatda');
  assert.ok(sent.some(x => x.chat === 'c100' && /3 kunlik kafolat/.test(x.text)));

  // Shef-povar: 5-kuni ketdi — 14 kunlik kafolat ichida
  await M.Placement.deleteMany({});
  await M.Shortlist.updateOne({ id: 's1' }, { $set: { 'items.0.state': 'revealed' } });
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { title: 'Shef-povar (milliy oshxona)' } });
  sent = [];
  p = await hire();
  await pl.handleCallback({ data: `pl:kl:${p.id}:7`, chatId: 'k200', now: new Date(T0.getTime() + 5 * DAY) });
  assert.equal(await bal(), 6, 'shef-povar: 14 kun ichida');
  assert.ok(sent.some(x => x.chat === 'c100' && /14 kunlik kafolat/.test(x.text)));

  // Shef-povar: 3-kuni "ishlayapti" — hali yopilmaydi; 14-kuni — yopiladi
  await M.Placement.deleteMany({});
  await M.Shortlist.updateOne({ id: 's1' }, { $set: { 'items.0.state': 'revealed' } });
  p = await hire();
  assert.doesNotMatch((await pl.handleCallback({ data: `pl:cw:${p.id}:3`, chatId: 'c100' })).edit, /bitim yopildi/);
  assert.match((await pl.handleCallback({ data: `pl:cw:${p.id}:14`, chatId: 'c100' })).edit, /14 kundan beri.*bitim yopildi/);
});

test('boshqa chatdan bosilgan tugma rad etiladi; 33 kundan keyin — done', async () => {
  const p = await hire();
  const r = await pl.handleCallback({ data: `pl:cl:${p.id}:7`, chatId: 'k200' });
  assert.equal(r.ok, false);
  assert.equal((await pl.tick(new Date(T0.getTime() + 34 * DAY))).done, 1);
  assert.equal((await M.Placement.findOne({}).lean()).status, 'done');
});

test('ishonchlilik: suhbatlar (kelgan/kelmagan) va ishda qolgani', async () => {
  await M.Interview.create([
    { id: 'i1', agencyId: A, clientId: 'cl1', candidateId: 'k1', shortlistId: 's1', status: 'done' },
    { id: 'i2', agencyId: A, clientId: 'cl1', candidateId: 'k1', shortlistId: 's1', status: 'noshow' },
    { id: 'i3', agencyId: A, clientId: 'cl1', candidateId: 'k1', shortlistId: 's1', status: 'declined' }
  ]);
  let r = await rel.forCandidates(A, ['k1']);
  assert.deepEqual(r.k1, { came: 1, total: 2, stayed: false });
  await M.Placement.create({ id: 'abcdef0123', agencyId: A, clientId: 'cl1', candidateId: 'k1', shortlistId: 's1', hiredAt: new Date(Date.now() - 40 * DAY), status: 'done' });
  r = await rel.forCandidates(A, ['k1']);
  assert.equal(r.k1.stayed, true);
});

// ── "Ishga oldim" xato bosilgan — bekor qilish (shortlist.undoHire, 2026-12-06) ──
test('undoHire: holat not_fit, kuzatuv o\'chadi, nomzod yana faol, paket ketgan bo\'lsa — tuzatish xabari', async () => {
  await sl.setClientState({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', state: 'hired' });
  const p0 = await M.Placement.findOne({}).lean();
  assert.ok(p0 && p0.packAt, 'paket yuborilgan');
  assert.equal((await M.Candidate.findOne({ id: 'k1' }).lean()).jobStatus, 'not_looking');
  sent = [];
  const r = await sl.undoHire({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', reason: 'no_show' });
  assert.equal(r.told, true);
  const it = (await M.Shortlist.findOne({ id: 's1' }).lean()).items[0];
  assert.equal(it.state, 'not_fit');
  assert.equal(it.reason, 'no_show');
  assert.equal(await M.Placement.countDocuments({}), 0);
  const c = await M.Candidate.findOne({ id: 'k1' }).lean();
  assert.equal(c.jobStatus, 'active');
  assert.notEqual(c.status, 'hired');
  const toCand = sent.filter(x => x.chat === 'k200');
  assert.equal(toCand.length, 1, 'nomzodga bitta xabar');
  assert.match(toCand[0].text, /xato/);
});

test('undoHire: boshqa mijoz, ishga olinmagan yoki muddati o\'tgan — rad etiladi; ishga chiqqani tasdiqlanmagan bo\'lsa muddat 90 kun', async () => {
  await assert.rejects(sl.undoHire({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', reason: 'other' }));
  await sl.setClientState({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', state: 'hired' });
  await assert.rejects(sl.undoHire({ agencyId: A, shortlistId: 's1', clientId: 'boshqa', candidateId: 'k1', reason: 'other' }));
  await assert.rejects(sl.undoHire({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', reason: 'yolg\'on' }));
  await M.Shortlist.updateOne({ id: 's1' }, { $set: { 'items.0.decidedAt': new Date(Date.now() - 15 * DAY) } });
  await M.Placement.updateOne({}, { $set: { clientOk: new Date() } });
  await assert.rejects(sl.undoHire({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', reason: 'other' }), /14 kundan/);
  await M.Placement.updateOne({}, { $set: { clientOk: null } }); await M.Shortlist.updateOne({ id: 's1' }, { $set: { 'items.0.decidedAt': new Date(Date.now() - 91 * DAY) } });
  await assert.rejects(sl.undoHire({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', reason: 'other' }), /90 kundan/);
  assert.equal(await M.Placement.countDocuments({}), 1);
  await M.Shortlist.updateOne({ id: 's1' }, { $set: { 'items.0.decidedAt': new Date(Date.now() - 18 * DAY) } });
  await sl.undoHire({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', reason: 'no_show' }); assert.equal(await M.Placement.countDocuments({}), 0);
});

test('ishga chiqish kuni (setStart): ertaga 09:00; 1-kun so\'rovi ketgandan keyin o\'zgarmaydi', async () => {
  const p = await hire();
  const now = new Date(T0.getTime() + 3600e3);
  const at = await pl.setStart({ agencyId: A, shortlistId: 's1', candidateId: 'k1', clientId: 'cl1', d: 1, now });
  const L = new Date(now.getTime() + 5 * 3600e3);
  assert.equal(at.getTime(), Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), L.getUTCDate() + 1, 4, 0));
  assert.equal(new Date((await M.Placement.findOne({ id: p.id }).lean()).hiredAt).getTime(), at.getTime());
  await M.Placement.updateOne({ id: p.id }, { $set: { d1At: now } });
  assert.equal(await pl.setStart({ agencyId: A, shortlistId: 's1', candidateId: 'k1', d: 2, now }), null);
});
