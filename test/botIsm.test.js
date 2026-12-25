// 2026-12-25 jonli: ismi bezakli harf yoki emoji bilan yozilgan odam /start bosib JAVOB OLMASDI. Kod ismni 30 belgida
// kesadi, kesish emoji o'rtasiga tushsa Telegram butun xabarni rad etadi. Bu yerda Telegram o'rnida xuddi shunday
// qattiq tekshiradigan soxta server turadi, webhook esa haqiqiy.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, hook, realFetch, calls = [], rejectHtml = false, uid = 500;
const TOK = '1:sinov';
const half = v => (typeof v === 'string' ? !v.isWellFormed() : v && typeof v === 'object' ? Object.values(v).some(half) : false);

before(async () => {
  process.env.TELEGRAM_BOT_TOKEN = TOK;
  const { MongoMemoryServer } = require('mongodb-memory-server');
  rs = await MongoMemoryServer.create();
  await mongoose.connect(rs.getUri());
  const tg = require('../src/services/telegram');
  tg.platformToken = () => TOK; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true;
  tg.ensureWebhook = async () => ({ action: 'none' });
  await require('../src/models/Restaurant').create({ id: 'agI', name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'i@test.uz', adminPassword: 'secret1' });
  await require('../src/services/survey').ensureDefault('agI');
  realFetch = global.fetch;
  global.fetch = async (url, o = {}) => {
    const method = String(url).split('/').pop();
    const p = o.body instanceof FormData ? Object.fromEntries(o.body.entries()) : JSON.parse(o.body);
    const err = half(p) ? 'Bad Request: text must be encoded in UTF-8'
      : rejectHtml && p.parse_mode === 'HTML' ? "Bad Request: can't parse entities" : '';
    calls.push({ method, p, ok: !err });
    const body = err ? { ok: false, error_code: 400, description: err } : { ok: true, result: { message_id: 1, photo: [{ file_id: 'F' }] } };
    return { ok: !err, status: err ? 400 : 200, json: async () => body };
  };
  hook = require('../src/routes/telegram').stack.find(x => x.route && x.route.path === '/webhook/:secret').route.stack.slice(-1)[0].handle;
});
after(async () => { global.fetch = realFetch; await mongoose.disconnect(); if (rs) await rs.stop(); });
beforeEach(() => { calls = []; rejectHtml = false; });

const start = first_name => { const id = ++uid; return hook({ params: { secret: 's' }, protocol: 'https', headers: {},
  body: { update_id: id, message: { message_id: 1, text: '/start', chat: { id, type: 'private' }, from: { id, first_name, language_code: 'uz' } } },
  get: x => (x === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local') }, { json() {} }, e => { throw e; }); };
const got = () => calls.filter(c => c.ok && /^send(Photo|Message)$/.test(c.method));

// 9-chi so'zdan keyin bo'sh joy: 30-belgi bezakli harfning o'rtasiga tushadi
for (const [nom, ism] of [['oddiy', 'Bobur'], ['bezakli harf', 'x' + '𝑨'.repeat(20)], ['emoji', 'A' + '😀'.repeat(18)], ['bitta emoji', '🌸 Lola 🌸'], ['belgili', 'A<b>&'], ['ismsiz', undefined]]) {
  test(`/start: ${nom} ism — javob keladi`, async () => {
    await start(ism);
    await start(ism);                                  // ikkinchisi rasm file_id bilan (JSON) ketadi
    assert.equal(got().length, 2);
    assert.equal(calls.filter(c => !c.ok).length, 0);
    assert.ok(got().every(c => /inline_keyboard/.test(typeof c.p.reply_markup === 'string' ? c.p.reply_markup : JSON.stringify(c.p.reply_markup))));
  });
}

test('Telegram bezakli matnni rad etsa ham odam javobsiz qolmaydi', async () => {
  rejectHtml = true;
  await start('A<b>&');
  assert.equal(got().length, 1);
  const { p } = got()[0];
  assert.equal(p.parse_mode, undefined);
  assert.ok(!/<b>[^&]*<\/b>/.test(p.text) && p.text.includes('A<b>&'));
  assert.ok(p.reply_markup.inline_keyboard.length);
});
