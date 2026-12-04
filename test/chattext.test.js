// "Kontakt ochildi" tizim xabari — har tomonga o'z matni (chat.sysText, 2026-12-03)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const chat = require('../src/services/chat');

const RAW = 'Kontakt ochildi — «Tarnov» va Q-12 endi bevosita yozisha oladi.';

test('mijozga — "siz kontaktni ochdingiz", nomzodga — "«Restoran» sizga qiziqish bildirdi", agentlikka — xom', () => {
  assert.match(chat.sysText(RAW, 'client', 'uz'), /^Siz bu nomzodning kontaktini ochdingiz/);
  assert.match(chat.sysText(RAW, 'candidate', 'uz'), /^«Tarnov» sizga qiziqish bildirdi/);
  assert.match(chat.sysText(RAW, 'candidate', 'ru'), /^«Tarnov» заинтересовался вами/);
  assert.equal(chat.sysText(RAW, 'agency', 'uz'), RAW);
  assert.equal(chat.sysText('Boshqa tizim xabari', 'client', 'uz'), 'Boshqa tizim xabari');
});

// ✓ / ✓✓ (2026-12-04): xabarni qabul qiluvchi tomon suhbatni oxirgi ochgan vaqtdan
test('o\'qildi belgisi: cc — mijoz <-> nomzod, ca — mijoz <-> agentlik; agentlikning cc xabari — belgisiz', () => {
  const t0 = new Date('2026-12-04T10:00:00Z'), t1 = new Date('2026-12-04T11:00:00Z');
  const cc = { kind: 'cc', readCandidateAt: t1, readClientAt: null, readAgencyAt: t1 };
  assert.equal(+chat.readerAt(cc, 'client'), +t1);          // mijoz yozdi -> nomzod o'qishi kerak
  assert.equal(chat.readerAt(cc, 'candidate'), null);       // nomzod yozdi -> mijoz hali ochmagan
  assert.equal(chat.readerAt(cc, 'agency'), undefined);
  const ca = { kind: 'ca', readAgencyAt: t0, readClientAt: t1 };
  assert.equal(+chat.readerAt(ca, 'client'), +t0);
  assert.equal(+chat.readerAt(ca, 'agency'), +t1);
});
