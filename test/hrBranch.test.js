// Filial rahbari (TalentHub HR, 2026-12-24): havola bilan ulanish, faqat o'z filiali, Telegramdan so'rov, maoshni HR qo'yadi,
// suhbat va birinchi ish kuni javoblari. Haqiqiy HTTP va bot webhook'i.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');

let rs, srv, base, M = {}, sent = [], menu = [], hook, br, iv;
const A = 'agF', C = 'cf', H = 3600e3, D = 24 * H, TOK = '1:sinov', V1 = '31111111-1111-4111-8111-111111111111', V2 = '32222222-2222-4222-8222-222222222222';
const kun = (d, hh) => { const l = new Date(Date.now() + 5 * H); return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate() + d, hh - 5)); };
before(async () => {
  process.env.TELEGRAM_BOT_TOKEN = TOK;
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'Shortlist', 'Interview', 'Placement', 'Ask', 'CreditLedger', 'SearchSession', 'HrSession', 'HrRequest', 'TestMode']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => TOK; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true; tg.platformUsername = async () => 'TalentHubUzBot';
  tg.ensureWebhook = async () => ({ ok: true }); tg.setChatMenuButton = async (tok, chat, text, url) => { menu.push({ chat: String(chat), url }); return {}; };
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat: String(chat), text, kb: (((opts || {}).reply_markup || {}).inline_keyboard || []).flat() }); return { message_id: sent.length }; };
  tg.editMessageText = async (tok, chat, id, text, opts) => { sent.push({ chat: String(chat), edit: true, text, kb: (((opts || {}).reply_markup || {}).inline_keyboard || []).flat() }); return {}; };
  for (const k of ['sendVenue', 'sendPhoto', 'sendLocation', 'answerCallback']) if (tg[k]) tg[k] = async () => ({ message_id: 1 });
  const express = require('express'), app = express();
  app.use(express.json()); app.use(require('cookie-parser')());
  app.use('/api/ma', require('../src/routes/miniapp')); app.use('/api/hr', require('../src/routes/hr')); app.use('/api/filial', require('../src/routes/filial'));
  app.use(require('../src/middleware/errorHandler').errorHandler);
  srv = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); }); base = `http://127.0.0.1:${srv.address().port}`;
  hook = require('../src/routes/telegram').stack.find(x => x.route && x.route.path === '/webhook/:secret').route.stack.slice(-1)[0].handle;
  br = require('../src/services/hrBranch'); iv = require('../src/services/interviews');

  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'f@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Client.create([{ id: C, agencyId: A, name: 'Sinov', contactName: 'Rahbar', status: 'active', tgChatId: '100', credits: 5, lang: 'uz', hr: { on: true, since: new Date(Date.now() - 30 * D) }, tgTeam: [{ chatId: '200', name: 'Rekruter Bir', role: 'rek' }],
    places: [{ id: 'p1', name: 'Chilonzor', address: 'Bunyodkor 1', lat: 41.28, lng: 69.2 }, { id: 'p2', name: 'Yunusobod', address: 'Amir Temur 2', lat: 41.36, lng: 69.28 }] },
  { id: 'c2', agencyId: A, name: 'Boshqa', status: 'active', tgChatId: '300', hr: { on: true, since: new Date() }, places: [{ id: 'q1', name: 'Sergeli', address: '' }] }]);
  const v = (id, p, x) => ({ id, agencyId: A, clientId: C, title: 'Ofitsiant', role: 'ofitsiant', status: 'open', headcount: 2, placeId: p, salaryFrom: 4e6, salaryTo: 5e6, hr: { owner: hrId('200') }, createdAt: new Date(Date.now() - 9 * D), ...x });
  await M.Vacancy.create([v(V1, 'p1'), v(V2, 'p2', { title: 'Oshpaz', role: 'oshpaz' })]);
  await M.Candidate.create(['Ozodbek Tohirov', 'Malika Saidova', 'Jasur Olimov', 'Nodir Bazayev'].map((n, i) => ({ id: 'k' + (i + 1), restaurantId: A, fullName: n, phone: '+99890222000' + i, role: 'ofitsiant', source: 'anketa', tgChatId: '80' + (i + 1), tgState: 'linked', jobStatus: 'active', consentAt: new Date(), age: 22, publicCode: 'A-k' + (i + 1) })));
});
after(async () => { if (srv) await new Promise(r => srv.close(r)); await mongoose.disconnect(); if (rs) await rs.stop(); });
const hrId = chat => require('../src/services/hr').memberId(C, chat);

const init = (id, l = 'uz') => { const p = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id: +id, first_name: 'Odam', language_code: l }) }, chk = Object.keys(p).sort().map(k => `${k}=${p[k]}`).join('\n');
  p.hash = crypto.createHmac('sha256', crypto.createHmac('sha256', 'WebAppData').update(TOK).digest()).update(chk).digest('hex'); return new URLSearchParams(p).toString(); };
const http = async (method, path, body, h) => { const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...h }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { code: r.status, j: await r.json().catch(() => ({})) }; };
const fil = (chat, method, path, body) => http(method, '/api/filial' + path, body, { 'X-Telegram-Init-Data': init(chat) });
const jar = {};
const panel = async (chat, method, path, body) => { if (!jar[chat]) { const c = 'cookie' + chat + 'x'.repeat(20); await M.HrSession.create({ hash: crypto.createHash('sha256').update(c).digest('hex'), token: '', num: 0, opts: [], state: 'on', chatId: chat, agencyId: A, clientId: C, expiresAt: new Date(Date.now() + D) }); jar[chat] = 'hr=' + c; } return http(method, '/api/hr' + path, body, { 'X-TH-HR': '1', Cookie: jar[chat] }); };
const upd = u => new Promise((res, rej) => hook({ params: { secret: 's' }, body: { update_id: Math.floor(Math.random() * 1e9), ...u }, get: x => (x === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'), protocol: 'https', headers: {} }, { json() { return this; }, status() { return this; } }, e => (e ? rej(e) : res())).then(res, rej));
const from = (c, n) => ({ id: +c, language_code: 'uz', first_name: n || 'Odam' });
const yoz = (c, text, n) => upd({ message: { message_id: 5, chat: { id: +c, type: 'private' }, from: from(c, n), text } });
const bos = (c, data) => upd({ callback_query: { id: 'q', from: from(c), data, message: { message_id: 6, chat: { id: +c, type: 'private' } } } });
const havola = async (joy, chat = '100') => { const r = await panel(chat, 'POST', '/team/link', { rol: 'fil', joy }); return { code: r.code, p: (/start=(fil_[\w-]{22})$/.exec(r.j.link || '') || [])[1] }; };
const xabar = (chat, re) => sent.find(x => x.chat === chat && re.test(x.text));

test('havola: filialga bog\'langan, bir martalik; kompaniya ilovasi filial rahbariga ochilmaydi', async () => {
  assert.equal((await havola('p1', '200')).code, 403, 'rekruter qo\'sha olmaydi'); assert.equal((await havola('yoq')).code, 400);
  const a = await havola('p1'), b = await havola('p2'); assert.ok(a.p && b.p);
  sent = []; menu = []; await yoz('500', '/start ' + a.p, 'Aziz');
  const h = xabar('500', /Chilonzor filiali rahbarisiz/); assert.match(h.kb[0].web_app.url, /\/filial\.html$/); assert.match(menu.find(x => x.chat === '500').url, /filial\.html$/); assert.ok(xabar('100', /Aziz endi Chilonzor/));
  sent = []; await yoz('501', '/start ' + a.p); assert.ok(xabar('501', /eskirgan/), 'ikkinchi odam kira olmaydi');
  await yoz('501', '/start ' + b.p, 'Bek'); assert.ok(xabar('501', /Yunusobod filiali/), 'birinchi havola ikkinchisini bekor qilmaydi');
  // Rahbar va rekruter o'zi bosib ko'rsa — huquqi torayib qolmaydi, havola ham kuymaydi
  const c = await havola('p1'); for (const x of ['100', '200']) { sent = []; await yoz(x, '/start ' + c.p); assert.ok(xabar(x, /hamma filialni ko'rasiz/)); }
  sent = []; await yoz('300', '/start ' + c.p); assert.ok(!xabar('300', /rahbarisiz/)); const cl = await M.Client.findOne({ id: C }).lean(); assert.equal(cl.tgBranch.length, 2); assert.equal(cl.hr.invites.length, 1);
  // Xavfsizlik: Mini App va panel yopiq
  assert.equal((await http('GET', '/api/ma/places', null, { 'X-Telegram-Init-Data': init('500') })).code, 403);
  assert.equal((await http('GET', '/api/filial/state', null, {})).code, 401); assert.equal((await fil('777', 'GET', '/state')).code, 403); assert.equal((await fil('100', 'GET', '/state')).code, 403);
  assert.ok(!M.Client.chatsOf(cl).includes('500'));
  // Erkin matn va /start — nomzod anketasi emas, o'z ekrani
  for (const x of ['/start', 'salom']) { sent = []; await yoz('500', x); assert.ok(xabar('500', /filiali rahbarisiz/), x); }
});

let rid;
test('so\'rov: Telegramdan ketadi, maoshni HR rahbari qo\'yadi, javob filial rahbariga qaytadi', async () => {
  const q = { l: 'yuvuvchi', f: 'p1', soni: 2, kun: 14, nega: 'ketdi', vaqt: 'kechki' };
  assert.equal((await fil('500', 'POST', '/requests', { ...q, f: 'p2' })).code, 403, 'birovning filiali');
  for (const x of [{ soni: 0 }, { l: 'boshqa' }, { l: 'constructor' }, { kun: 3 }]) assert.equal((await fil('500', 'POST', '/requests', { ...q, ...x })).code, 400);
  sent = []; const r = await fil('500', 'POST', '/requests', q); assert.equal(r.code, 200); assert.equal(r.j.sorov.length, 2, 'ochiq vakansiya va yangi so\'rov');
  const z = r.j.sorov.find(x => x.holat === 'yangi'); rid = z.id; assert.ok(z.men); assert.ok(xabar('100', /2 ta idish yuvuvchi, Chilonzor[\s\S]*Aziz/)); assert.ok(!xabar('200', /./));
  assert.equal((await fil('500', 'POST', '/requests', q)).code, 409, 'ikki marta bosilsa — bitta');
  const s = (await panel('100', 'GET', '/state')).j; assert.equal(s.zakaz[rid].kim, 'Aziz'); assert.equal(s.zakaz[rid].maosh, null); assert.equal(s.zakaz[rid].nega, 'ketdi'); assert.equal(Object.keys(s.fil).length, 2);
  assert.equal((await panel('100', 'POST', `/requests/${rid}/approve`, { owner: hrId('200') })).code, 400, 'maoshsiz tasdiqlanmaydi');
  assert.equal((await panel('100', 'POST', `/requests/${rid}/approve`, { owner: hrId('200'), from: 5e6, to: 3e6 })).code, 400);
  sent = []; const ok = await panel('100', 'POST', `/requests/${rid}/approve`, { owner: hrId('200'), from: 3e6, to: 4e6 }); assert.equal(ok.code, 200, JSON.stringify(ok.j));
  const v = await M.Vacancy.findOne({ id: ok.j.id }).lean(); assert.equal(v.salaryFrom, 3e6); assert.equal(v.placeId, 'p1'); assert.equal(v.shift, 'kechki'); assert.ok(xabar('500', /tasdiqlandi[\s\S]*Rekruter Bir/)); assert.ok(xabar('200', /yangi so'rov/));
  // Qaytarilgani sababi bilan ko'rinadi; ko'rilmaganini o'zi bekor qiladi, ko'rilganini — yo'q
  const r2 = (await fil('500', 'POST', '/requests', { ...q, l: 'kassir' })).j.sorov.find(x => x.l === 'kassir').id; sent = []; await panel('100', 'POST', `/requests/${r2}/return`, { reason: 'odam yetarli' }); assert.ok(xabar('500', /odam yetarli/));
  assert.equal((await fil('500', 'GET', '/state')).j.sorov.find(x => x.id === r2).sabab, 'odam yetarli'); assert.equal((await fil('500', 'POST', `/requests/${r2}/cancel`)).code, 409);
  const r3 = (await fil('500', 'POST', '/requests', { ...q, l: 'barmen' })).j.sorov.find(x => x.l === 'barmen').id; assert.equal((await fil('501', 'POST', `/requests/${r3}/cancel`)).code, 409, 'birovniki');
  assert.ok(!(await fil('500', 'POST', `/requests/${r3}/cancel`)).j.sorov.some(x => x.id === r3)); assert.ok(!(await panel('100', 'GET', '/state')).j.zakaz[r3]);
  assert.equal((await fil('500', 'POST', '/lang', { til: 'ru' })).j.m.kim, 'Кто нужен?'); await fil('500', 'POST', '/lang', { til: 'uz' });
});

const suhbat = async (n, vid, at, x = {}, it = {}) => { const id = crypto.randomBytes(5).toString('hex');
  await M.Shortlist.create({ id: 's' + n, agencyId: A, clientId: C, vacancyId: vid, status: 'in_progress', items: [{ candidateId: n, state: 'interview', revealedAt: new Date(), interviewAt: at, phoneClosed: true, ...it }] });
  await M.CreditLedger.create({ id: 'l' + n, agencyId: A, clientId: C, delta: -1, reason: 'reveal', shortlistId: 's' + n, candidateId: n });
  await M.Interview.create({ id, agencyId: A, clientId: C, candidateId: n, shortlistId: 's' + n, vacancyId: vid, status: 'confirmed', mode: 'fixed', at, offeredAt: new Date(Date.now() - 2 * D), confirmedAt: new Date(), chargedAt: new Date(), ...x }); return id; };
test('suhbat: kim kelishi aytiladi, «keldimi?» filial rahbaridan so\'raladi, javobi rekruterga boradi', async () => {
  const tush = kun(0, 12), i1 = await suhbat('k1', V1, new Date(+tush + 3 * H)), i2 = await suhbat('k2', V2, new Date(+tush + 3 * H));
  sent = []; await br.tick(tush); assert.ok(xabar('500', /Suhbatga keladi:\nbugun 15:00: Ozodbek Tohirov, 22 yosh, ofitsiant/), JSON.stringify(sent)); assert.ok(!xabar('500', /Malika/), 'boshqa filial odami ko\'rinmaydi'); assert.ok(xabar('501', /Malika/));
  sent = []; await br.tick(tush); assert.equal(sent.length, 0, 'takrorlanmaydi'); await br.tick(kun(0, 23)); assert.equal(sent.length, 0);
  await M.Interview.updateMany({ id: { $in: [i1, i2] } }, { $set: { at: new Date(Date.now() - 2 * H) } });
  // 1 soatdan keyin: so'rov filial rahbariga boradi, kompaniya rahbariga emas. Kunduz bo'lmasa — tick jim, shuning uchun vaqt beriladi
  const kunduz = kun(1, 12); sent = []; await iv.tick(kunduz, { appBase: 'https://x' }); const m = xabar('500', /Keldimi\?/); assert.ok(m, JSON.stringify(sent.map(x => x.chat + x.text))); assert.ok(!xabar('100', /Ozodbek/));
  sent = []; await bos('501', 'fl:c1:' + i1); assert.equal((await M.Interview.findOne({ id: i1 }).lean()).clientSaid, '', 'boshqa filial rahbari javob bera olmaydi');
  await bos('500', m.kb[0].callback_data); const j = sent.find(x => x.edit); assert.match(j.text, /yoqdimi/); assert.ok(xabar('200', /Ozodbek Tohirov suhbatga keldi/)); assert.equal((await M.Interview.findOne({ id: i1 }).lean()).status, 'done');
  sent = []; await bos('500', j.kb[0].callback_data); assert.ok(xabar('200', /filial rahbariga yoqdi/)); const a = Object.values((await panel('100', 'GET', '/state')).j.ariza).find(x => x.n === 'k1'); assert.equal(a.iv.br, 'yes'); assert.equal(a.b, 'suhbat', 'ishga olishni HR hal qiladi');
  // Kelmadi — kredit qaytadi (umumiy qoida), sahifadan
  const k0 = (await M.Client.findOne({ id: C }).lean()).credits; assert.equal((await fil('500', 'POST', '/odam/' + i2, { amal: 'kelmadi' })).code, 400);
  assert.equal((await fil('501', 'GET', '/state')).j.odam[0].k, 'keldi'); assert.equal((await fil('501', 'POST', '/odam/' + i2, { amal: 'yoqdi' })).code, 400, 'avval keldi deyiladi');
  assert.equal((await fil('501', 'POST', '/odam/' + i2, { amal: 'kelmadi' })).code, 200); assert.equal((await M.Client.findOne({ id: C }).lean()).credits, k0 + 1);
});

test('telefon va kredit filial sahifasida yo\'q; bekor bo\'lgan suhbat aytiladi', async () => {
  const i3 = await suhbat('k3', V1, new Date(Date.now() + 3 * D), { brToldAt: new Date() }); let s = await fil('500', 'GET', '/state'); assert.ok(s.j.odam.some(o => o.id === i3)); assert.ok(!/99890222|"kredit"|"tel"|"maosh"/.test(JSON.stringify(s.j)));
  await M.Interview.updateOne({ id: i3 }, { $set: { status: 'cancelled' } }); sent = []; await br.tick(kun(0, 12)); assert.ok(xabar('500', /Bu suhbat bo'lmaydi:\n.*Jasur/)); sent = []; await br.tick(kun(0, 12)); assert.equal(sent.length, 0);
});

test('birinchi ish kuni: «chiqmadi» qayta so\'raladi, o\'rin bo\'shaydi, kredit qaytadi', async () => {
  const pl = 'aabbccdd01', kech = kun(0, 19), ertalab = kun(0, 9); await suhbat('k4', V1, new Date(Date.now() - 2 * D), { status: 'done', clientSaid: 'came' }, { state: 'hired', decidedAt: new Date() });
  await M.Placement.create({ id: pl, agencyId: A, clientId: C, candidateId: 'k4', shortlistId: 'sk4', vacancyId: V1, hiredAt: ertalab, createdAt: new Date(+ertalab - H) });
  sent = []; await br.tick(new Date(+ertalab + 1000)); assert.ok(xabar('500', /Ishga chiqadi:\nbugun: Nodir/)); sent = []; await br.tick(kech); const q = xabar('500', /Ishga chiqdimi\?/); assert.ok(q);
  sent = []; await bos('500', q.kb[1].callback_data); const s = sent.find(x => x.edit); assert.match(s.text, /rostdan ham/); assert.ok(await M.Placement.findOne({ id: pl }), 'hali o\'zgarmadi');
  const erta = await br.chiqish({ client: await M.Client.findOne({ id: C }), men: require('../src/services/hr').branchOf(await M.Client.findOne({ id: C }), '500'), id: pl, ha: false, now: new Date(+ertalab - D) }); assert.equal(erta.ok, false, 'ish kunidan oldin emas');
  const k0 = (await M.Client.findOne({ id: C }).lean()).credits; sent = []; await bos('500', s.kb[0].callback_data); assert.equal(await M.Placement.findOne({ id: pl }), null); assert.equal((await M.Client.findOne({ id: C }).lean()).credits, k0 + 1); assert.ok(xabar('200', /birinchi ish kuni chiqmadi/));
});

test('jamoa: boshqa filialga o\'tkazish va chiqarish; filial rahbari bo\'lmasa eski tartib', async () => {
  const id = hrId('501'); assert.equal((await panel('200', 'DELETE', '/team/' + id)).code, 403); assert.equal((await panel('100', 'PATCH', '/team/' + id, { joy: 'yoq' })).code, 400);
  assert.equal((await panel('100', 'PATCH', '/team/' + id, { joy: 'p1' })).code, 200); assert.deepEqual((await fil('501', 'GET', '/state')).j.filial.map(x => x.id), ['p1']);
  assert.equal((await panel('100', 'DELETE', '/team/' + id)).code, 200); assert.equal((await fil('501', 'GET', '/state')).code, 403);
  await M.Shortlist.deleteOne({ id: 'sk2' }); await M.Interview.deleteMany({ candidateId: 'k2' }); await suhbat('k2', V2, new Date(+kun(1, 12) - 2 * H)).catch(e => { if (!/E11000/.test(e.message)) throw e; });
  await M.Interview.create({ id: 'eeeeeeeeee', agencyId: A, clientId: C, candidateId: 'k2', shortlistId: 'sk2', vacancyId: V2, status: 'confirmed', at: new Date(+kun(1, 12) - 2 * H), chargedAt: new Date() }).catch(() => {});
  sent = []; await iv.tick(kun(1, 12), { appBase: 'https://x' }); assert.ok(xabar('100', /Malika/), 'Yunusobodda filial rahbari yo\'q — kompaniya rahbaridan so\'raladi');
});
