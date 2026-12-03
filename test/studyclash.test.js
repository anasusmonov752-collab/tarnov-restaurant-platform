// Kun bo'yi grafik — kunduzgi va kechki ta'lim talabasiga mos emas (vacancy.studyClash, 2026-12-03, Anas)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vac = require('../src/services/vacancy');

test('studyClash: kun bo\'yi (13:00 gacha boshlanib, 19:00 dan keyin tugaydi) — ha; boshqasi — yo\'q', () => {
  assert.equal(vac.studyClash({ schedule: '10:00–23:00' }), true);
  assert.equal(vac.studyClash({ schedule: '6/1, 09:00-22:00' }), true);
  assert.equal(vac.studyClash({ schedule: '10.00 – 02.00' }), true, 'yarim tundan o\'tadi');
  assert.equal(vac.studyClash({ schedule: '18:00–03:00' }), false, 'kechki smena — kunduzgi talabaga mos');
  assert.equal(vac.studyClash({ schedule: '09:00–18:00' }), false, 'kechki ta\'limga mos');
  assert.equal(vac.studyClash({ schedule: '10:00–23:00 yoki 17:00–23:00' }), false, 'variantlardan biri mos');
  assert.equal(vac.studyClash({ schedule: '6/1, smena 12 soat' }), false, 'vaqt yozilmagan — taxmin qilinmaydi');
  assert.equal(vac.studyClash({}), false);
});

test('forCandidate: talablarga bitta qator qo\'shiladi (uz/ru); talaba haqida yozilgan bo\'lsa — takrorlanmaydi', () => {
  const v = { id: 'v', title: 'Ofitsiant', role: 'ofitsiant', schedule: '11:00–23:00', requirements: ['Xushmuomala'], createdAt: new Date() };
  const uz = vac.forCandidate(v, null, 'uz').requirements;
  assert.deepEqual(uz.slice(0, 1), ['Xushmuomala']);
  assert.match(uz[1], /Kunduzgi va kechki ta'lim talabalariga mos emas \(sirtqi va masofaviy ta'lim — mumkin\)/);
  assert.match(vac.forCandidate(v, null, 'ru').requirements[1], /дневной и вечерней формы/);
  assert.equal(v.requirements.length, 1, 'bazadagi yozuv o\'zgarmaydi');
  const own = Object.assign({}, v, { requirements: ['Talaba bo\'lmaslik'] });
  assert.equal(vac.forCandidate(own, null, 'uz').requirements.length, 1);
  const eve = Object.assign({}, v, { schedule: '18:00–02:00' });
  assert.equal(vac.forCandidate(eve, null, 'uz').requirements.length, 1);
});
