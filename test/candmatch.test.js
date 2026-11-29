// "Sizga mos" (matchScore.forCandidate) va asosiy mijoz tartibi (vac.isPrimary) — 2026-11-29
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ms = require('../src/services/matchScore');
const vac = require('../src/services/vacancy');

const c = { role: 'ofitsiant', experienceYears: 2, location: 'Chilonzor', shift: 'kechki', salaryExpectation: '5 mln',
  workHistory: [{ company: 'X', position: 'Xostes' }] };

test('mos: lavozim, tuman, smena mos — sabablar bilan', () => {
  const r = ms.forCandidate(c, { role: 'ofitsiant', location: 'Chilonzor', shift: 'kechki', salaryFrom: 4000000, salaryTo: 6000000 });
  assert.equal(r.match, true);
  assert.deepEqual(r.why, ['sameArea', 'shift']);
  assert.ok(r.score >= ms.MATCH_MIN);
});

test('mos: ish tarixidagi lavozim ham hisoblanadi ("Ilgari shu ishda ishlagansiz")', () => {
  const r = ms.forCandidate(c, { role: 'xostess', location: 'Yunusobod', shift: 'ikkalasi' });
  assert.equal(r.match, true);
  assert.equal(r.why[0], 'hist');
});

test('mos emas: boshqa lavozim, smena boshqa, maosh talabi ancha yuqori, tajriba ikki baravar kam', () => {
  assert.equal(ms.forCandidate(c, { role: 'kassir', location: 'Chilonzor' }).match, false, 'boshqa lavozim');
  assert.equal(ms.forCandidate(c, { role: 'ofitsiant', location: 'Chilonzor', shift: 'kunduzgi' }).match, false, 'smena');
  assert.equal(ms.forCandidate(c, { role: 'ofitsiant', location: 'Chilonzor', salaryTo: 3000000 }).match, false, 'maosh');
  assert.equal(ms.forCandidate(c, { role: 'ofitsiant', location: 'Chilonzor', minExp: 5 }).match, false, 'tajriba');
  // Kunlik maosh oylik talab bilan solishtirilmaydi — mos bo'lib qoladi
  assert.equal(ms.forCandidate(c, { role: 'ofitsiant', location: 'Chilonzor', salaryFrom: 150000, salaryPeriod: 'day' }).match, true);
});

test('asosiy mijoz: faol va sinov emas', () => {
  assert.equal(vac.isPrimary({ status: 'active' }), true);
  assert.equal(vac.isPrimary({ status: 'pending' }), false, 'tashqi manba — Kutilmoqda');
  assert.equal(vac.isPrimary({ status: 'active', isTest: true }), false);
  assert.equal(vac.isPrimary(null), false);
});
