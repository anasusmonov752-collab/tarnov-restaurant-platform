// ── Ruscha nusxa qayta urinishi (vacancy.ruTick) va baza salomatligi (dbHealth), 2026-12-17 ──
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let mem, Vacancy, vac, ai, calls = 0, fail = false;
const A = 'agRU', H = 3600e3;
before(async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  Vacancy = require('../src/models/Vacancy');
  ai = require('../src/services/ai');
  ai.complete = async ({ messages }) => {
    calls++;
    if (fail) throw new Error('quota');
    const inp = JSON.parse(messages[0].content);
    const out = {};
    for (const [k, v] of Object.entries(inp)) out[k] = Array.isArray(v) ? v.map(x => 'RU ' + x) : (v ? 'RU ' + v : '');
    return out;
  };
  vac = require('../src/services/vacancy');
  const now = Date.now();
  const V = (id, o = {}) => Object.assign({ id, agencyId: A, clientId: 'c1', title: 'Ofitsiant ' + id, role: 'ofitsiant',
    status: 'open', venue: 'Restoran', duties: ['Mehmon kutish'], confirmedAt: new Date(now - 864e5) }, o);
  await Vacancy.create([
    ...Array.from({ length: 6 }, (_, i) => V('v' + i)),
    V('done', { ru: { title: 'Официант', venue: 'Ресторан', duties: ['Встречать'] } }),
    V('old', { confirmedAt: new Date(now - 20 * 864e5) }),   // nomzodga ko'rinmaydi — kerak emas
    V('closed', { status: 'closed' }),
    V('test', { isTest: true })
  ]);
});
after(async () => { await mongoose.disconnect(); if (mem) await mem.stop(); });

test('needRu: faqat asl matni bor, ruschasi bo\'sh maydonlar', () => {
  assert.deepEqual(vac.needRu({ title: 'A', venue: '', duties: [] }), ['title']);
  assert.deepEqual(vac.needRu({ title: 'A', ru: { title: 'Б' } }), []);
});

test('ruTick: kvota tugagan — birinchisida to\'xtaydi; soatiga bir marta; keyin 5 tadan to\'ldiradi', async () => {
  const t0 = Date.now();
  fail = true; calls = 0;
  assert.deepEqual(await vac.ruTick(t0), { todo: 5, ok: 0 });
  assert.equal(calls, 1, 'birinchi yiqilishda to\'xtadi');
  assert.equal(await vac.ruTick(t0 + 60e3), null, 'soat o\'tmagan');

  fail = false; calls = 0;
  // 12 soat ichida urinilganlar navbatni to'smaydi: bitta urinilgan (v?) o'tkaziladi, qolgan 5 tasi
  const r = await vac.ruTick(t0 + H + 1);
  assert.equal(r.ok, 5);
  const r2 = await vac.ruTick(t0 + 13 * H);
  assert.equal(r2.ok, 1, 'oxirgisi 12 soatdan keyin');
  const left = (await Vacancy.find({ agencyId: A }).lean()).filter(v => vac.needRu(v).length).map(v => v.id).sort();
  assert.deepEqual(left, ['closed', 'old', 'test']);
  const v0 = await Vacancy.findOne({ id: 'v0' }).lean();
  assert.equal(v0.ru.title, 'RU Ofitsiant v0');
  assert.deepEqual(v0.ru.duties, ['RU Mehmon kutish']);
});

test('dbHealth: o\'lchaydi; chegaradan oshganda ogohlantirish', async () => {
  const h = require('../src/services/dbHealth');
  const m = await h.measure();
  assert.ok(m.dataMB >= 0 && m.diskUsedPct >= 0);
  assert.deepEqual(h.problems({ residentMB: 300, diskUsedPct: 40 }), []);
  const p = h.problems({ residentMB: 900, cacheMB: 300, cacheMaxMB: 358, diskUsedPct: 92, diskFreeGB: 3, dataMB: 400, indexMB: 50 });
  assert.deepEqual(p.map(x => x[0]), ['mem', 'disk']);
});
