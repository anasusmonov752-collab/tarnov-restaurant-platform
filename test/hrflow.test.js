// ── HR ko'rigi (2026-12-22): suhbat kuni eslatmasi, bot javoblari, kutayotganlarga holat xabari, "javob kerak" sanog'i ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, sent = [], edits = [], iv, lk, todo, pl, apps, life, hook, aiReply;
const A = 'agHF', H = 36e5, D = 24 * H;
const NOON = new Date('2026-11-26T07:00:00Z');      // payshanba 12:00 Toshkent

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Application', 'Restaurant', 'Shortlist', 'Interview', 'Placement', 'ChatThread', 'BotMessage', 'Conversation'])
    M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.platformSecret = () => 's'; tg.isPlatformReady = () => true; tg.ensureWebhook = async () => ({ ok: true });
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat: String(chat), text, extra }); return { message_id: sent.length }; };
  tg.editMessageText = async (tok, chat, id, text, extra) => { edits.push({ chat: String(chat), text, extra }); return {}; };
  tg.answerCallback = tg.sendChatAction = tg.setChatMenuButton = async () => ({});
  require('../src/services/ai').complete = async o => { aiReply.asked = o; return Object.assign({ languages: [], skills: [] }, aiReply); };
  iv = require('../src/services/interviews'); lk = require('../src/services/lookCheck'); todo = require('../src/services/todo');
  pl = require('../src/services/placements'); apps = require('../src/services/applications'); life = require('../src/services/appLife');
  const l = require('../src/routes/telegram').stack.find(x => x.route && x.route.path === '/webhook/:secret');
  hook = l.route.stack[l.route.stack.length - 1].handle;
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  sent = []; edits = []; aiReply = {};
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'hf@test.uz', adminPassword: 'secret1', telegram: { adminChatId: 'adm' } });
  await M.Client.create([{ id: 'c1', agencyId: A, name: 'Rayhon', status: 'active', address: 'Chilonzor 9', credits: 3 },
    { id: 'ct', agencyId: A, name: 'Sinov', status: 'active', isTest: true }]);
  await M.Vacancy.create([{ id: 'v1', agencyId: A, clientId: 'c1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open', listed: true, confirmedAt: new Date() },
    { id: 'v2', agencyId: A, clientId: 'c1', title: 'Oshpaz', role: 'oshpaz', status: 'open', listed: true, confirmedAt: new Date() }]);
  await cand('k1', '501');
});
const cand = (id, chat, x = {}) => M.Candidate.create(Object.assign({ id, restaurantId: A, fullName: 'Karimova Aziza', phone: '+998901112233', role: 'ofitsiant',
  publicCode: 'P-' + id, tgChatId: chat, tgState: 'linked', jobStatus: 'active' }, x));
const app = (id, k, v, days, x = {}) => M.Application.create(Object.assign({ id, agencyId: A, candidateId: k, vacancyId: v, clientId: 'c1', state: 'new',
  createdAt: new Date(NOON - days * D) }, x));
const book = (at, x = {}) => M.Interview.create(Object.assign({ id: '11111111-1111-4111-8111-111111111111', agencyId: A, clientId: 'c1', candidateId: 'k1', shortlistId: 's1', vacancyId: 'v1',
  mode: 'fixed', status: 'confirmed', at, scheduledAt: new Date(at - 2 * D), confirmedAt: new Date(at - 2 * D), r24At: new Date(at - D), createdAt: new Date(at - 2 * D) }, x));
const btns = m => ((m && m.extra && m.extra.reply_markup && m.extra.reply_markup.inline_keyboard) || []).flat();
const say = async (chat, message) => {
  await hook({ params: { secret: 's' }, headers: {}, get: h => (h === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'app.test'), protocol: 'https',
    body: { update_id: Math.floor(Math.random() * 1e9), message: Object.assign({ message_id: 5, chat: { id: +chat, type: 'private' }, from: { id: +chat, language_code: 'uz' } }, message) } },
    { sendStatus() {}, status() { return this; }, json() {}, end() {}, send() {} }, e => { if (e) throw e; });
};
const until = async f => { for (let i = 0; i < 100; i++) { const r = await f(); if (r) return r; await new Promise(r => setTimeout(r, 30)); } return null; };

test('suhbat kuni: tasdiqlagan nomzodga bitta savol, ikki tugma; ikkinchi marta so\'ralmaydi', async () => {
  await book(new Date(NOON.getTime() + 5 * H));
  await iv.tick(NOON);
  const m = sent.filter(x => x.chat === '501');
  assert.equal(m.length, 1);
  assert.equal(btns(m[0]).filter(b => b.callback_data).length, 2);
  await iv.tick(new Date(NOON.getTime() + 5 * 60e3));
  assert.equal(sent.filter(x => x.chat === '501').length, 1);
});

test('suhbat kuni savoli: yaqinda tasdiqlaganga ketmaydi', async () => {
  await book(new Date(NOON.getTime() + 5 * H), { confirmedAt: new Date(NOON - 2 * H) });
  await iv.tick(NOON);
  assert.equal(sent.filter(x => x.chat === '501').length, 0);
});

test('bot: "arizam nima bo\'ldi" — faktlar AI\'ga boradi, "Arizalarim" tugmasi, javob kerak bo\'lib sanalmaydi, tarixda qoladi', async () => {
  await app('a1', 'k1', 'v1', 6);
  aiReply = { reply: 'Hali javob yo\'q.', intent: 'status' };
  await say('501', { text: 'arizam nima bo\'ldi?' });
  const log = await until(async () => { const r = await M.BotMessage.find({ candidateId: 'k1' }).sort({ createdAt: 1 }).lean(); return r.length > 1 && r; });
  assert.deepEqual(log.map(x => x.direction).sort(), ['in', 'out']);
  assert.match(JSON.stringify(aiReply.asked), /Ofitsiant/);
  assert.match(btns(sent.find(m => m.chat === '501'))[0].web_app.url, /profil\.html#apps/);
  assert.equal((await M.Candidate.findOne({ id: 'k1' }).lean()).tgUnread || 0, 0);
  assert.equal(await todo.chatsWaiting(A), 0);
});

test('bot: arizasi yo\'q odamning "status" savoli HR\'ga boradi', async () => {
  aiReply = { reply: 'HR javob beradi.', intent: 'status' };
  await say('501', { text: 'nega jimsiz?' });
  assert.ok(await until(async () => (await M.Candidate.findOne({ id: 'k1' }).lean()).tgUnread === 1));
  assert.ok(sent.some(m => m.chat === 'adm'));
});

test('bot: "bora olmayman" — suhbat tugmalari o\'zi chiqadi', async () => {
  await book(new Date(Date.now() + 2 * D));
  aiReply = { reply: 'Tushunarli.', intent: 'interview' };
  await say('501', { text: 'ertaga bora olmayman' });
  const m = await until(async () => sent.filter(x => x.chat === '501')[1]);
  assert.ok(m && btns(m).some(b => /^iv:/.test(b.callback_data || '')), JSON.stringify(m));
});

test('bot: rasm yuborganga javob bor, albomga bitta', async () => {
  await say('501', { photo: [{ file_id: 'f' }] });
  await say('501', { photo: [{ file_id: 'g' }] });
  assert.equal(sent.filter(m => m.chat === '501').length, 1);
});

test('kutayotganlar: sozlama o\'chiq — hech kimga; yoqilsa 5 kundan oshganlarga bir marta', async () => {
  await cand('k2', '502'); await cand('k3', '503', { jobStatus: 'not_looking' });
  await app('a1', 'k1', 'v1', 8); await app('a2', 'k1', 'v2', 1); await app('a3', 'k2', 'v1', 2); await app('a4', 'k3', 'v1', 9);
  assert.equal((await lk.waitTick(NOON)).sent, 0);
  await M.Restaurant.updateOne({ id: A }, { $set: { waitNotice: true } });
  assert.equal((await lk.waitTick(new Date('2026-11-26T18:00:00Z'))).sent, 0, 'kechasi jim');
  assert.equal((await lk.waitTick(NOON)).sent, 1);
  assert.equal(sent[0].chat, '501');
  assert.match(sent[0].text, /^Aziza, .*yana 1 ta ish/);
  assert.deepEqual(btns(sent[0]).map(b => b.callback_data), ['cp', 'cn']);
  assert.equal((await lk.waitTick(new Date(NOON.getTime() + H))).sent, 0);
});

test('"Yo\'q, qidirmayapman": kutayotgan arizalar yopiladi, tanlovdagisi tegilmaydi', async () => {
  await app('a1', 'k1', 'v1', 8); await app('a2', 'k1', 'v2', 8, { state: 'shortlisted' });
  await require('../src/routes/telegram').handleCallback({ id: 'q', data: 'cn', from: { id: 501 }, message: { chat: { id: 501 }, message_id: 5, text: 'x' } }, 'https://app.test');
  const s = Object.fromEntries((await M.Application.find().lean()).map(a => [a.id, a.state + (a.reason || '')]));
  assert.deepEqual(s, { a1: 'rejectedwithdrawn', a2: 'shortlisted' });
  assert.match(edits.pop().text, /arizalaringizni yopdik/);
});

test('"javob kerak" — faqat agentlikka yozganlar; mijoz ↔ nomzod suhbati sanalmaydi', async () => {
  await M.ChatThread.create([{ id: 't1', agencyId: A, clientId: 'c1', kind: 'ca', unreadAgency: 4 }, { id: 't2', agencyId: A, clientId: 'c1', candidateId: 'k1', kind: 'cc', unreadAgency: 7 }]);
  await cand('k9', '509', { tgUnread: 3 }); await cand('kx', '510', { tgUnread: 3, isTest: true });
  assert.equal(await todo.chatsWaiting(A), 2);
});

test('kredit qaytgan nomzod: "boshqasi tanlandi" emas, "suhbat bo\'lmadi"', () => {
  const a = { state: 'shortlisted', createdAt: NOON };
  assert.equal(life.stepsFor(a, { state: 'refunded' }).stage, 'ended');
  assert.equal(life.stepsFor(a, { state: 'not_fit' }).stage, 'closed');
});

test('ishga chiqish kuni nomzodga ham aytiladi, bir kun uchun bir marta', async () => {
  await M.Placement.create({ id: 'p1', agencyId: A, clientId: 'c1', candidateId: 'k1', shortlistId: 's1', status: 'active', hiredAt: NOON });
  const go = d => pl.setStart({ agencyId: A, shortlistId: 's1', candidateId: 'k1', d, now: NOON });
  await go(1); await go(1);
  assert.equal(sent.filter(m => m.chat === '501').length, 1);
  assert.match(sent[0].text, /Rayhon.*27/);
  await go(2);
  assert.equal(sent.filter(m => m.chat === '501').length, 2);
});
