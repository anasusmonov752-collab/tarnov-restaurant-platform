// Videotanishuv (2026-12-03): bot dumaloq videoni qabul qiladi (pending), agentlik tasdiqlaydi, 18 yoshdan kichik —
// tasdiqlanmaydi, mijozga faqat tasdiqlangani (imzolangan havola bilan) ko'rinadi; media token faqat shu nomzodga.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, sent = [];
const A = 'agVD';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Candidate']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.isPlatformReady = () => true;
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat, text, opts }); return { message_id: 1 }; };
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'vd@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Candidate.create([
    { id: 'c1', restaurantId: A, fullName: 'Aziza', tgChatId: '501', rawText: 'Tug\'ilgan sanangiz: 2000-01-01' },
    { id: 'c2', restaurantId: A, fullName: 'Bola', tgChatId: '502', rawText: 'Tug\'ilgan sanangiz: 2012-01-01' }
  ]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });
const vi = () => require('../src/services/videoIntro');

test('media token: faqat shu nomzodga, buzilgani o\'tmaydi', () => {
  const mt = require('../src/utils/mediaToken');
  const t = mt.sign('c1');
  assert.equal(mt.verify('c1', t), true);
  assert.equal(mt.verify('c2', t), false, 'boshqa nomzodga yaramaydi');
  assert.equal(mt.verify('c1', t.slice(0, -1) + (t.endsWith('A') ? 'B' : 'A')), false);
  assert.match(mt.url('c1'), /^\/api\/media\/cv\/c1\?t=/);
});

test('bot: dumaloq video qabul qilinadi (pending), uzun/qisqa rad, agentlikka xabar', async () => {
  sent = [];
  assert.equal(await vi().onMessage({ msg: { video_note: { file_id: 'F1', duration: 75 } }, chatId: '501' }), true);
  assert.match(sent[0].text, /60 soniyadan uzun/);
  sent = [];
  await vi().onMessage({ msg: { video_note: { file_id: 'F1', file_unique_id: 'U1', duration: 35, file_size: 900000 } }, chatId: '501' });
  const c = await M.Candidate.findOne({ id: 'c1' }).lean();
  assert.equal(c.videoIntro.status, 'pending'); assert.equal(c.videoIntro.fileId, 'F1');
  assert.ok(sent.some(m => m.chat === '501' && /qabul qilindi/.test(m.text)));
  assert.ok(sent.some(m => m.chat === '900' && /Yangi videotanishuv/.test(m.text)));
  assert.equal(await vi().onMessage({ msg: { video_note: { file_id: 'F9', duration: 30 } }, chatId: '999' }), false, 'nomzod emas');
});

test('tasdiqlash: 18 yoshdan kichik tasdiqlanmaydi; rad — sabab bilan; faqat ok ko\'rinadi', async () => {
  await vi().onMessage({ msg: { video_note: { file_id: 'F2', duration: 30 } }, chatId: '502' });
  const r1 = await vi().review({ agencyId: A, candidateId: 'c2', ok: true });
  assert.equal(r1.ok, false); assert.match(r1.error, /18/);
  sent = [];
  assert.equal((await vi().review({ agencyId: A, candidateId: 'c1', ok: false, why: 'contact' })).ok, true);
  assert.match(sent[0].text, /telefon raqami yoki boshqa kontakt/);
  assert.equal(vi().visible(await M.Candidate.findOne({ id: 'c1' }).lean()), false);
  assert.equal((await vi().review({ agencyId: A, candidateId: 'c1', ok: true })).ok, true);
  assert.equal(vi().visible(await M.Candidate.findOne({ id: 'c1' }).lean()), true);
  assert.equal((await vi().review({ agencyId: A, candidateId: 'c1', ok: false, why: 'nimadir' })).ok, false, 'noma\'lum sabab');
});

test('o\'chirish tugmasi: video o\'chadi', async () => {
  sent = [];
  await vi().onCallback({ data: 'vid:del', chatId: '501' });
  const c = await M.Candidate.findOne({ id: 'c1' }).lean();
  assert.equal(c.videoIntro.fileId, ''); assert.equal(vi().visible(c), false);
  assert.match(sent[0].text, /o'chirildi/);
});

test('admin/mijoz chati: /video so\'ragandan keyin 30 daqiqa ichida video videotanishuvga tushadi', async () => {
  assert.equal(await vi().askedRecently('501'), false);
  const c = await M.Candidate.findOne({ id: 'c1' });
  await vi().start(c);
  assert.equal(await vi().askedRecently('501'), true);
  await M.Candidate.updateOne({ id: 'c1' }, { $set: { videoAskAt: new Date(Date.now() - 31 * 60e3) } });
  assert.equal(await vi().askedRecently('501'), false, '30 daqiqadan keyin — oddiy qoida');
});
