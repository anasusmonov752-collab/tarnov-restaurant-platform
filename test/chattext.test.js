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
