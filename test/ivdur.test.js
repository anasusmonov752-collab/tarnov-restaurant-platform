// Suhbat davomiyligi (15/20/30 daq) — vaqt qadami va bandlik oynasi (2026-12-03, ommaviy suhbat)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const iv = require('../src/services/interviews');

const MON8 = new Date(Date.UTC(2026, 10, 9, 3, 0));          // Du 08:00 Toshkent
const tk = d => new Date(d.getTime() + 5 * 36e5).toISOString().slice(11, 16);   // Toshkent soati "HH:MM"

test('davomiylik: standart 20, faqat 15/20/30; saqlangan qiymat kunlarsiz ham qoladi', () => {
  assert.equal(iv.cleanPrefs({}).dur, 20);
  assert.equal(iv.cleanPrefs({ dur: '15' }).dur, 15);
  assert.equal(iv.cleanPrefs({ dur: 45 }).dur, 20);
  assert.equal(iv.prefsOf({ ivPrefs: { dur: 30 } }).dur, 30);
  assert.deepEqual(iv.DURS, [15, 20, 30]);
});

test('botdagi vaqtlar: soat band bo\'lsa — o\'sha soatning keyingi bo\'sh vaqti (11:00 band -> 11:20)', () => {
  const p = { days: [1, 2, 3, 4, 5, 6], from: '11:00', to: '17:00', dur: 20 };
  const s = iv.makeSlots(p, MON8);
  assert.equal(tk(s[0]), '11:00');
  const b = iv.makeSlots(p, MON8, [s[0]]);
  assert.equal(tk(b[0]), '11:20', '20 daqiqalik suhbat — 11:20 bo\'sh');
  const b30 = iv.makeSlots(Object.assign({}, p, { dur: 30 }), MON8, [s[0]]);
  assert.equal(tk(b30[0]), '11:30');
  // Soatning hamma vaqti band — keyingi soat
  const full = iv.makeSlots(p, MON8, [s[0], new Date(s[0].getTime() + 20 * 6e4), new Date(s[0].getTime() + 40 * 6e4)]);
  assert.notEqual(tk(full[0]).slice(0, 2), '11');
});
