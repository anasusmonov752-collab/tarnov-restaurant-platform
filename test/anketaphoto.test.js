// ── Anketaning rasm qadami (2026-12-23: "rasm tashlayman desam ilovadan chiqib ketyapti") ──
// 1) tizim galereyasi ochilgani yoziladi, rasmsiz qaytganda sahifa ichidagi kamera birinchi turadi (photoTried)
// 2) yarmida chiqqan odam javoblari va qadami bilan qaytadi
// 3) so'rov chegarasi IP emas, odam bo'yicha: bitta operator IP'sidagi odamlar bir-birini to'smaydi
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');

const TOKEN = '1:test'; const A = 'agPH';
let rs, srv, base, M = {}, sid;
const sign = id => {
  const p = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'T', language_code: 'uz' }) };
  const sec = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  p.hash = crypto.createHmac('sha256', sec).update(Object.keys(p).sort().map(k => `${k}=${p[k]}`).join('\n')).digest('hex');
  return new URLSearchParams(p).toString();
};
const call = async (uid, path, body) => {
  const r = await fetch(base + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': sign(uid) } });
  return { status: r.status, body: await r.json() };
};

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  require('../src/services/telegram').platformToken = () => TOKEN;
  for (const n of ['Survey', 'SurveyResponse']) M[n] = require('../src/models/' + n);
  sid = (await require('../src/services/survey').ensureDefault(A)).id;
  for (const [id, uid] of [['r1', '901'], ['r2', '902']]) await M.SurveyResponse.create({ id, agencyId: A, surveyId: sid, tgUserId: uid, chatId: uid, lang: 'uz' });
  const app = require('express')();
  app.use(require('express').json({ limit: '10mb' }));
  app.use('/api/anketa', require('../src/routes/anketa'));
  await new Promise(r => { srv = app.listen(0, r); });
  base = `http://127.0.0.1:${srv.address().port}/api/anketa`;
});
after(async () => { if (srv) { srv.closeAllConnections(); srv.close(); } await mongoose.disconnect(); if (rs) await rs.stop(); });

test('galereya ochildi, rasm kelmadi: qaytganda photoTried va qadam saqlangan; rasm kelgach — yo\'q', async () => {
  assert.equal((await call(901, '/r1/answer', { q: 'russian', value: 'basic' })).status, 200);
  assert.equal((await call(901, '/r1')).body.photoTried, false);
  assert.equal((await call(901, '/r1/photo-try', { os: 'android' })).status, 200);
  const s = (await call(901, '/r1')).body;
  assert.equal(s.photoTried, true); assert.equal(s.step, 'russian'); assert.equal(s.answers.russian, 'basic');
  assert.equal((await M.SurveyResponse.findOne({ id: 'r1' }).lean()).photoOs, 'android');
  assert.equal((await call(901, '/r1/answer', { q: 'photo', value: 'data:image/jpeg;base64,/9j/4AAQ' })).status, 200);
  const d = (await call(901, '/r1')).body;
  assert.equal(d.photoTried, false); assert.equal(d.hasPhoto, true);
  // Begona odam yozolmaydi; noma'lum qurilma nomi saqlanmaydi
  assert.equal((await call(902, '/r1/photo-try', { os: 'ios' })).status, 404);
  await call(901, '/r1/photo-try', { os: '<b>x</b>' });
  assert.equal((await M.SurveyResponse.findOne({ id: 'r1' }).lean()).photoOs, '');
});

test('so\'rov chegarasi odam bo\'yicha: bir IP\'da biri chegaraga yetsa, ikkinchisi ishlayveradi', async () => {
  const st = (await Promise.all(Array.from({ length: 95 }, () => call(901, '/r1')))).map(x => x.status);
  assert.ok(st.includes(429));
  assert.equal((await call(902, '/r2')).status, 200);
});
