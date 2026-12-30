// TalentHub HR (kompyuterdagi panel, 2026-12-24): Telegram orqali kirish, holat, filial so'rovlari, rollar, o'z arizachisi bepul,
// TalentHub nomzodi — kredit bilan. Haqiqiy HTTP: cookie va sarlavha bilan.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, srv, base, M = {}, sent = [], hook;
const A = 'agHR', C = 'chr', H = 3600e3;
const V1 = '11111111-1111-4111-8111-111111111111', V2 = '22222222-2222-4222-8222-222222222222';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application', 'Shortlist', 'Interview', 'Placement', 'Ask', 'CreditLedger', 'SearchSession', 'HrSession', 'HrRequest', 'Order', 'TestMode', 'HrSave']) {
    M[n] = require('../src/models/' + n); await M[n].syncIndexes();
  }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.platformSecret = () => 's'; tg.isPlatformReady = () => true; tg.platformUsername = async () => 'TalentHubUzBot';
  tg.ensureWebhook = async () => ({ ok: true }); tg.setChatMenuButton = async () => ({});
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat: String(chat), text, opts }); return { message_id: sent.length }; };
  for (const k of ['sendVenue', 'sendPhoto', 'sendLocation', 'editMessageText', 'answerCallbackQuery']) if (tg[k]) tg[k] = async () => ({ message_id: 1 });
  const express = require('express'), app = express();
  app.use(express.json()); app.use(require('cookie-parser')());
  app.use('/api/ma', require('../src/routes/miniapp')); app.use('/api/hr', require('../src/routes/hr'));
  app.use(require('../src/middleware/errorHandler').errorHandler);
  srv = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); }); base = `http://127.0.0.1:${srv.address().port}`;
  const t = require('../src/routes/telegram');
  hook = t.stack.find(x => x.route && x.route.path === '/webhook/:secret').route.stack.slice(-1)[0].handle;

  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'hr@test.uz', adminPassword: 'secret1', telegram: { adminChatId: '900' } });
  await M.Client.create([
    { id: C, agencyId: A, name: 'Sinov', contactName: 'Rahbar', status: 'active', tgChatId: '100', credits: 2, lang: 'uz', hr: { on: true, since: new Date(Date.now() - 30 * 864e5) },
      places: [{ id: 'p1', name: 'Chilonzor', address: 'Bunyodkor 1', lat: 41.28, lng: 69.2 }, { id: 'p2', name: 'Yunusobod', address: '', lat: 41.36, lng: 69.28 }],
      tgTeam: [{ chatId: '200', name: 'Rekruter Bir', role: 'rek' }] },
    { id: 'yoq', agencyId: A, name: 'Yoqilmagan', status: 'active', tgChatId: '300' }
  ]);
  const v = (id, x) => ({ id, agencyId: A, clientId: C, title: 'Ofitsiant', role: 'ofitsiant', status: 'open', headcount: 2, salaryFrom: 4e6, salaryTo: 5e6, createdAt: new Date(Date.now() - 9 * 864e5), ...x });
  await M.Vacancy.create([v(V1, { location: 'Chilonzor' }), v(V2, { location: 'Yunusobod', title: 'Oshpaz', role: 'oshpaz' })]);
  const cand = (id, n, x) => ({ id, restaurantId: A, fullName: n, phone: '+99890111000' + id.slice(1), role: 'ofitsiant', source: 'anketa', tgChatId: '80' + id.slice(1), tgState: 'linked', jobStatus: 'active',
    jobStatusAt: new Date(), consentAt: new Date(), phoneVerifiedAt: new Date(), age: 22, publicCode: 'A-' + id, ...x });
  await M.Candidate.create([cand('k1', 'Ozodbek Tohirov', { workRaw: [{ role: 'ofitsiant', place: 'Tohirov kafesi, 901234567', mo: 14 }] }), cand('k2', 'Malika Saidova'), cand('k3', 'Jasur Olimov'), cand('k4', 'Nodir Bazayev'), cand('k5', 'Lola Kelmas')]);
});
after(async () => { if (srv) await new Promise(r => srv.close(r)); await mongoose.disconnect(); if (rs) await rs.stop(); });

const http = async (jar, method, path, body, hdr = { 'X-TH-HR': '1' }) => {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(jar.c ? { Cookie: jar.c } : {}), ...hdr }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const sc = r.headers.get('set-cookie'); if (sc && /^hr=/.test(sc)) { jar.c = sc.split(';')[0]; jar.raw = sc; }
  return { code: r.status, j: await r.json().catch(() => ({})) };
};
const upd = u => new Promise((res, rej) => hook({ params: { secret: 's' }, body: { update_id: Math.floor(Math.random() * 1e9), ...u }, get: x => (x === 'X-Telegram-Bot-Api-Secret-Token' ? 's' : 'test.local'), protocol: 'https', headers: {} },
  { json() { return this; }, status() { return this; } }, e => (e ? rej(e) : res())).then(res, rej));
const from = c => ({ id: +c, language_code: 'uz', first_name: 'Odam' });
const say = (c, text) => upd({ message: { message_id: 5, chat: { id: +c, type: 'private' }, from: from(c), text } });
const press = (c, data) => upd({ callback_query: { id: 'q', from: from(c), data, message: { message_id: 6, chat: { id: +c, type: 'private' } } } });
async function enter(chat, wrong = false) {
  const jar = {}, s = (await http(jar, 'POST', '/api/hr/login', {}, {})).j, token = /start=hr_([0-9a-f]{24})$/.exec(s.link)[1];
  sent = []; await say(chat, '/start hr_' + token);
  const kb = ((sent.find(x => x.chat === chat && x.opts && x.opts.reply_markup) || {}).opts || { reply_markup: {} }).reply_markup.inline_keyboard;
  if (kb) { const b = kb[0].find(x => (x.text === String(s.num)) !== wrong); await press(chat, b.callback_data); }
  return { jar, s, kb, st: (await http(jar, 'GET', '/api/hr/login/' + s.key, null, {})).j.state };
}
let bosh, rek;

test('kirish: to\'g\'ri raqam — cookie; noto\'g\'ri raqam, yoqilmagan kompaniya va cookie\'siz so\'rov — yo\'q', async () => {
  const w = await enter('100', true); assert.equal(w.st, 'no'); assert.ok(!w.jar.c);
  const off = await enter('300'); assert.ok(!off.kb); assert.equal(off.st, 'wait'); assert.match(sent.find(x => x.chat === '300').text, /yoqilmagan/);
  const none = await enter('999'); assert.ok(!none.kb);
  const ok = await enter('100'); assert.equal(ok.st, 'on'); bosh = ok.jar; assert.match(bosh.raw, /HttpOnly/i); assert.match(bosh.raw, /SameSite=Lax/i);
  assert.equal((await http({}, 'GET', '/api/hr/login/' + ok.s.key, null, {})).j.state, 'no', 'kalit bir martalik');
  assert.equal((await http({}, 'GET', '/api/hr/state')).code, 401);
  assert.equal((await http(bosh, 'GET', '/api/hr/state', null, {})).code, 401, 'sarlavhasiz (begona sayt) — yo\'q');
  assert.equal((await http(bosh, 'GET', '/api/ma/places', null, {})).code, 401, 'Mini App yo\'li ham sarlavhasiz ochilmaydi');
  assert.equal((await http(bosh, 'GET', '/api/ma/places')).code, 200);
  rek = (await enter('200')).jar; assert.ok(rek.c);
});

const st = async j => (await http(j, 'GET', '/api/hr/state')).j;
test('so\'rov: rekruter yozadi, HR rahbari tasdiqlaydi, vakansiya ochiladi va rekruterga biriktiriladi', async () => {
  let s = await st(bosh); assert.equal(s.kim, 'hr'); assert.equal(s.zakaz[V1].f, 'p1', 'filial joy nomidan'); assert.equal(s.zakaz[V2].f, 'p2');
  const rid = Object.values(s.rek).find(r => r.nom === 'Rekruter Bir').id;
  assert.deepEqual(Object.keys((await st(rek)).zakaz), [], 'rekruter faqat o\'zinikini ko\'radi');
  const due = new Date(Date.now() + 10 * 864e5);
  assert.equal((await http(rek, 'POST', '/api/hr/requests', { placeId: 'p1', kind: 'yuvuvchi', soni: 0, from: 3e6, to: 4e6 })).code, 400);
  assert.equal((await http(rek, 'POST', '/api/hr/requests', { kind: 'yuvuvchi', soni: 2, from: 3e6, to: 4e6 })).code, 400, 'filial shart');
  sent = []; const r = await http(rek, 'POST', '/api/hr/requests', { placeId: 'p1', kind: 'yuvuvchi', soni: 2, from: 3e6, to: 4e6, due }); assert.equal(r.code, 200);
  assert.ok(sent.find(x => x.chat === '100' && /2 ta idish yuvuvchi, Chilonzor/.test(x.text)));
  assert.equal(await M.Vacancy.countDocuments({ clientId: C }), 2, 'tasdiqsiz vakansiya ochilmaydi');
  assert.equal((await http(rek, 'POST', `/api/hr/requests/${r.j.id}/approve`, { owner: rid })).code, 403);
  const two = await Promise.all([1, 2].map(() => http(bosh, 'POST', `/api/hr/requests/${r.j.id}/approve`, { owner: rid })));
  assert.deepEqual(two.map(x => x.code).sort(), [200, 400], 'ikki marta bosilsa ham bitta vakansiya');
  const id = two.find(x => x.code === 200).j.id, v = await M.Vacancy.findOne({ id }).lean(); assert.equal(v.placeId, 'p1'); assert.equal(v.headcount, 2); assert.equal(v.title, 'Idish yuvuvchi');
  s = await st(rek); assert.deepEqual(Object.keys(s.zakaz), [id]); assert.equal(s.zakaz[id].l, 'yuvuvchi'); assert.equal(s.zakaz[id].muddat, +due); assert.equal(s.zakaz[id].iz.length, 2);
  // Rekruter: o'zinikini o'zgartiradi, birovnikini va egasini — yo'q
  assert.equal((await http(rek, 'PATCH', '/api/hr/vacancies/' + V1, { soni: 3 })).code, 403);
  assert.equal((await http(rek, 'PATCH', '/api/hr/vacancies/' + id, { owner: s.men.id })).code, 403);
  assert.equal((await http(rek, 'PATCH', '/api/hr/vacancies/' + id, { soni: 3 })).code, 200);
  assert.equal((await http(rek, 'PATCH', '/api/hr/vacancies/' + id, { state: 'paused' })).code, 200);
  assert.equal((await st(rek)).zakaz[id].holat, 'toxtagan');
  assert.equal((await http(rek, 'PATCH', '/api/hr/vacancies/' + id, { state: 'open' })).code, 200);
  s = (await st(rek)).zakaz[id]; assert.equal(s.holat, 'ochiq'); assert.equal(s.soni, 3); assert.equal(s.iz.length, 5);
  // Qaytarish sababi bilan
  const r2 = (await http(rek, 'POST', '/api/hr/requests', { placeId: 'p2', kind: 'oshpaz', soni: 1, from: 6e6, to: 8e6 })).j; sent = [];
  assert.equal((await http(bosh, 'POST', `/api/hr/requests/${r2.id}/return`, {})).code, 400);
  assert.equal((await http(bosh, 'POST', `/api/hr/requests/${r2.id}/return`, { reason: 'odam yetarli' })).code, 200);
  assert.ok(sent.find(x => x.chat === '200' && /odam yetarli/.test(x.text)));
});

const submit = async (id, vid, channel) => require('../src/services/applications').submit({ cand: await M.Candidate.findOne({ id }), vacancy: await M.Vacancy.findOne({ id: vid }), appBase: 'https://x', channel, prescreen: false, quiet: true });
const app = (s, n, z) => Object.values(s.ariza).find(a => a.n === n && a.z === z);
const credits = async () => (await M.Client.findOne({ id: C }).lean()).credits;
const at = h => new Date(Math.ceil((Date.now() + h * H) / 6e5) * 6e5).toISOString();

test('o\'z havolasi bilan kelgan: ismi va telefoni ochiq, chaqirish bepul; TalentHub nomzodining ismi ochiq, telefoni yopiq, kreditli', async () => {
  await submit('k1', V1, 'hr'); await submit('k2', V1, 'ig');
  let s = await st(bosh); const o = app(s, 'k1', V1), t = app(s, 'k2', V1);
  assert.equal(o.manba, 'havola'); assert.equal(s.nomzod.k1.ism, 'Ozodbek Tohirov'); assert.equal(s.nomzod.k1.tel, '901110001');
  assert.equal(t.manba, 'th'); assert.equal(s.nomzod.k2.ism, 'Malika Saidova'); assert.equal(s.nomzod.k2.tel, ''); assert.ok(!JSON.stringify(s).includes('901110002'), 'telefon javobda umuman yo\'q');
  // TalentHub orqali yozgan odam keyin kompaniya havolasidan kirsa ham TalentHub nomzodi bo'lib qoladi
  await submit('k2', V2, 'hr'); assert.equal(app(await st(bosh), 'k2', V2).manba, 'th');

  const iv = await http(bosh, 'POST', `/api/ma/applications/${o.id}/interview`, { mode: 'fixed', at: at(5), place: 'p1' }); assert.equal(iv.code, 200, JSON.stringify(iv.j)); assert.equal(await credits(), 2, 'o\'z arizachisi bepul');
  const i2 = await http(bosh, 'POST', `/api/ma/applications/${t.id}/interview`, { mode: 'fixed', at: at(7), place: 'p1' }); assert.equal(i2.code, 200, JSON.stringify(i2.j)); assert.equal(await credits(), 1);
  s = await st(bosh); const a = app(s, 'k1', V1), b = app(s, 'k2', V1);
  assert.deepEqual([a.b, a.iv.h, a.kr, a.id === o.id], ['suhbat', 'belgilandi', 0, true]); assert.equal(b.kr, 1); assert.equal(s.nomzod.k2.ism, 'Malika Saidova'); assert.equal(s.nomzod.k2.tel, '', 'telefon — ishga olinganda');

  // Bekor qilish: kredit qaytadi, o'zinikida qaytadigan narsa yo'q, ikkalasi ham qayta chaqirsa bo'ladi
  for (const x of [a, b]) assert.equal((await http(bosh, 'POST', `/api/ma/interviews/${x.iv.id}/cancel`)).code, 200);
  assert.equal(await credits(), 2); s = await st(bosh); assert.equal(app(s, 'k1', V1).b, 'qayta'); assert.equal(app(s, 'k2', V1).b, 'qayta');
  for (const x of [a, b]) { const r = await http(bosh, 'POST', `/api/ma/shortlists/${x.sl}/items/${x.n}/interview`, { mode: 'fixed', at: at(5 + x.kr * 2), place: 'p1' }); assert.equal(r.code, 200, JSON.stringify(r.j)); }
  assert.equal(await credits(), 1);
});

test('suhbat -> ishga olish -> birinchi kun; kelmagan va olinmagan uchun kredit qaytadi', async () => {
  let s = await st(bosh); const a = app(s, 'k1', V1), b = app(s, 'k2', V1);
  await M.Interview.updateMany({ id: { $in: [a.iv.id, b.iv.id] } }, { $set: { at: new Date(Date.now() - H) } });
  assert.equal((await http(bosh, 'POST', `/api/ma/interviews/${b.iv.id}/outcome`, { came: false })).code, 200); assert.equal(await credits(), 2);
  assert.equal((await http(bosh, 'POST', `/api/ma/interviews/${a.iv.id}/outcome`, { came: true })).code, 200);
  s = await st(bosh); assert.equal(app(s, 'k1', V1).iv.h, 'keldi'); assert.deepEqual([app(s, 'k2', V1).b, app(s, 'k2', V1).iv.h], ['qayta', 'kelmadi']);
  assert.equal((await http(bosh, 'POST', `/api/ma/shortlists/${a.sl}/items/k1`, { state: 'hired', start: 1 })).code, 200);
  s = await st(bosh); let x = app(s, 'k1', V1); assert.equal(x.b, 'olindi'); assert.ok(x.chiqish > Date.now(), 'ertaga chiqadi'); assert.ok(!x.eski);
  assert.equal((await http(bosh, 'POST', `/api/hr/hires/${a.sl}/k1`, { ha: true })).code, 200); assert.equal(app(await st(bosh), 'k1', V1).b, 'chiqdi');
  assert.equal(await credits(), 2, 'o\'z arizachisi oxirigacha bepul');
  // Kelmagan nomzodga oxirgi «yo'q»
  assert.equal((await http(bosh, 'POST', `/api/ma/shortlists/${b.sl}/items/k2`, { state: 'not_fit', reason: 'no_show' })).code, 200); assert.equal(app(await st(bosh), 'k2', V1).b, 'rad'); assert.equal(await credits(), 2);
});

test('birinchi kuni kelmadi: o\'rin bo\'shaydi; rad etilgan ariza ro\'yxatga qaytadi', async () => {
  await submit('k3', V1, 'hr'); let a = app(await st(bosh), 'k3', V1);
  assert.equal((await http(bosh, 'POST', `/api/ma/applications/${a.id}/reject`, { reason: 'sched' })).code, 200); a = app(await st(bosh), 'k3', V1); assert.deepEqual([a.b, a.yop.sabab, a.qayt], ['rad', 'sched', true]);
  assert.equal((await http(rek, 'POST', `/api/hr/applications/${a.id}/restore`)).code, 403, 'birovning so\'rovi');
  assert.equal((await http(bosh, 'POST', `/api/hr/applications/${a.id}/restore`)).code, 200); assert.equal(app(await st(bosh), 'k3', V1).b, 'yangi');
  assert.equal((await http(bosh, 'POST', `/api/ma/applications/${a.id}/interview`, { mode: 'fixed', at: at(9), place: 'p1' })).code, 200);
  const sl = app(await st(bosh), 'k3', V1).sl;
  assert.equal((await http(bosh, 'POST', `/api/ma/shortlists/${sl}/items/k3/came`)).code, 200); assert.equal((await http(bosh, 'POST', `/api/ma/shortlists/${sl}/items/k3`, { state: 'hired', start: 0 })).code, 200);
  assert.equal((await http(bosh, 'POST', `/api/hr/hires/${sl}/k3`, { ha: false })).code, 200);
  a = app(await st(bosh), 'k3', V1); assert.deepEqual([a.b, a.yop.sabab], ['rad', 'kelmadi']);
});

test('tayyor nomzodlar: bazadan, telefoni yopiq; yashirilgani chiqmaydi; chaqirsa 1 kredit', async () => {
  let p = (await http(bosh, 'GET', '/api/hr/pool/' + V1)).j; assert.deepEqual([...p.th].sort(), ['k4', 'k5'], 'shu so\'rovda bo\'lganlar chiqmaydi'); assert.equal(p.nomzod.k4.ism, 'Nodir Bazayev'); assert.equal(p.nomzod.k4.tel, ''); assert.ok(!JSON.stringify(p).includes('901110004'));
  assert.equal((await http(rek, 'GET', '/api/hr/pool/' + V1)).code, 403);
  await http(bosh, 'POST', `/api/hr/pool/${V1}/hide`, { candidateId: 'k5' }); p = (await http(bosh, 'GET', '/api/hr/pool/' + V1)).j; assert.deepEqual(p.th, ['k4']);
  const r = await http(bosh, 'POST', `/api/ma/search/${p.key}/candidates/k4/interview`, { mode: 'fixed', at: at(11), place: 'p1' }); assert.equal(r.code, 200, JSON.stringify(r.j)); assert.equal(await credits(), 1);
  const a = app(await st(bosh), 'k4', V1); assert.equal(a.b, 'suhbat'); assert.match(a.id, /^s_/); assert.equal(a.kr, 1, 'krediti yechilgan');
  // Krediti yechilgan nomzod ishga olindi, lekin birinchi kuni chiqmadi: kredit hisobga qaytadi
  assert.equal((await http(bosh, 'POST', `/api/ma/shortlists/${a.sl}/items/k4/came`)).code, 200); assert.equal((await http(bosh, 'POST', `/api/ma/shortlists/${a.sl}/items/k4`, { state: 'hired', start: 0 })).code, 200); assert.equal(await credits(), 1);
  assert.equal((await http(bosh, 'POST', `/api/hr/hires/${a.sl}/k4`, { ha: false })).code, 200); assert.equal(await credits(), 2, 'ishga chiqmadi — kredit qaytdi'); const o = app(await st(bosh), 'k4', V1); assert.deepEqual([o.b, o.kr], ['rad', 0]);
});

test('ishga olingandan keyin va Telegramda yo\'q odam: har holatda yo\'l bor', async () => {
  const V6 = '66666666-6666-4666-8666-666666666660', K = 864e5, ids = ['h01', 'h02', 'h03', 'h04', 'h05'], old = k => new Date(Date.now() - k * K), kr = await credits();
  await M.Vacancy.create({ id: V6, agencyId: A, clientId: C, title: 'Kassir', role: 'kassir', status: 'open', headcount: 9, salaryFrom: 4e6, salaryTo: 5e6 });
  await M.Candidate.create(ids.map((id, i) => ({ id, restaurantId: A, fullName: 'Holat ' + id, phone: '+9989011160' + id.slice(1), role: 'kassir', source: 'anketa', tgChatId: i === 3 ? '' : '83' + id.slice(1), tgState: i === 3 ? 'none' : 'linked', jobStatus: 'active', publicCode: 'A-' + id })));
  await M.Shortlist.create({ id: 'slH', agencyId: A, clientId: C, vacancyId: V6, status: 'in_progress', items: [{ candidateId: 'h01', state: 'hired', revealedAt: old(20), decidedAt: old(18) }, { candidateId: 'h02', state: 'hired', revealedAt: old(20), decidedAt: old(18) },
    { candidateId: 'h03', state: 'selected' }, { candidateId: 'h04', state: 'revealed', revealedAt: old(1) }, { candidateId: 'h05', state: 'hired', revealedAt: old(1), decidedAt: new Date() }] });
  const pl = (candidateId, x) => ({ id: 'pl' + candidateId, agencyId: A, clientId: C, candidateId, shortlistId: 'slH', vacancyId: V6, hiredAt: old(18), ...x }); await M.Placement.create([pl('h01'), pl('h02', { clientOk: old(17) }), pl('h05', { hiredAt: new Date(Date.now() + 5 * H) })]);
  const ish = (n, b, j = bosh) => http(j, 'POST', `/api/hr/hires/slH/${n}`, b), h = async n => app(await st(bosh), n, V6);
  assert.deepEqual([(await h('h01')).bq, (await h('h02')).bq, (await h('h02')).b, (await h('h05')).kunO], [1, 0, 'chiqdi', 1]);
  assert.equal((await ish('h01', { ha: false }, rek)).code, 403, 'birovning so\'rovi'); assert.equal((await ish('h01', {})).code, 400);
  assert.equal((await ish('h01', { ha: false, reason: 'cand_refused' })).code, 200, '18 kun oldin olingan, lekin chiqmagan'); assert.deepEqual([(await h('h01')).b, (await h('h01')).yop.sabab], ['rad', 'nomzod']);
  assert.equal((await ish('h02', { ha: false, reason: 'other' })).code, 400, 'ishlagani tasdiqlangan'); assert.equal((await ish('h02', { ketdi: true })).code, 200); assert.equal((await h('h02')).yop.sabab, 'ketdi');
  assert.equal((await ish('h05', { d: 2 })).code, 200); assert.ok((await h('h05')).chiqish > Date.now() + K); assert.equal((await ish('h05', { d: 9 })).code, 400);
  assert.equal((await ish('h05', { ha: true })).code, 200); assert.equal((await ish('h05', { ketdi: true })).code, 200); assert.equal(await credits(), kr, 'krediti yechilmagan odam ketsa, kafolat krediti berilmaydi');
  // Chaqirilmagan nomzod ham rad etiladi; Telegramda yo'q odamga vaqt qo'lda qo'yiladi va o'zgartiriladi
  assert.equal((await http(bosh, 'POST', '/api/ma/shortlists/slH/items/h03', { state: 'not_fit', reason: 'other' })).code, 200); assert.equal((await h('h03')).b, 'rad');
  assert.deepEqual([(await h('h04')).chq, (await h('h04')).qol], ['no_tg', 1]);
  for (const s of [30, 50]) { assert.equal((await http(bosh, 'POST', '/api/ma/shortlists/slH/items/h04', { state: 'interview', interviewAt: at(s) })).code, 200); const x = await h('h04'); assert.deepEqual([x.b, x.iv.at], ['suhbat', +new Date(at(s))]); }
  await M.Vacancy.deleteMany({ id: V6 }); for (const n of ['Shortlist', 'Placement']) await M[n].deleteMany({ vacancyId: V6 }); await M.Candidate.deleteMany({ id: /^h0/ });
});

test('nomzod varag\'i: saqlash, saqlangandan chaqirish, PDF, o\'z arizachisi bilan ochiq yozishma, TalentHub orqali yopiq yozishma', async () => {
  await M.Candidate.create(['k6', 'k7'].map((id, i) => ({ id, restaurantId: A, fullName: ['Aziz Yozuvchi', 'Dilnoza Bazadan'][i], phone: '+998901110' + (i ? '777' : '666'), role: 'ofitsiant', source: 'anketa', tgChatId: '86' + i, tgState: 'linked', jobStatus: 'active', jobStatusAt: new Date(), consentAt: new Date(), phoneVerifiedAt: new Date(), age: 24, publicCode: 'A-' + id })));
  assert.equal((await http(bosh, 'POST', '/api/hr/saved', { candidateId: 'k6', on: true })).code, 404, 'ko\'rmagan odamini saqlay olmaydi'); assert.equal((await http(bosh, 'GET', '/api/hr/cv/k6')).code, 404); assert.equal((await http({}, 'GET', '/api/hr/cv/k6')).code, 401);
  await submit('k6', V1, 'hr'); await http(bosh, 'GET', '/api/hr/pool/' + V1);
  for (const id of ['k6', 'k7']) assert.equal((await http(bosh, 'POST', '/api/hr/saved', { candidateId: id, vacancyId: V1, on: true })).code, 200);
  let s = await st(bosh); assert.deepEqual(Object.keys(s.saq).sort(), ['k6', 'k7']); assert.deepEqual([s.nomzod.k7.ism, s.nomzod.k7.tel, s.nomzod.k6.tel], ['Dilnoza Bazadan', '', '901110666']); assert.deepEqual((await st(rek)).saq || {}, {}, 'har kimning saqlangani o\'ziniki');
  // Qidiruv seansi 24 soatda o'chadi — saqlangan odam baribir chaqiriladi
  await M.SearchSession.deleteMany({}); assert.equal((await http(bosh, 'POST', `/api/hr/pool/${V1}/key`, { candidateId: 'k5' })).code, 404, 'saqlanmagan odamga kalit yo\'q');
  const k = (await http(bosh, 'POST', `/api/hr/pool/${V1}/key`, { candidateId: 'k7' })).j.key; assert.ok(k); const sl = [at(26), at(28), at(50)];
  const was = await credits(), r = await http(bosh, 'POST', `/api/ma/search/${k}/candidates/k7/interview`, { mode: 'pick', slots: sl, place: 'p1' }); assert.equal(r.code, 200, JSON.stringify(r.j)); assert.equal(await credits(), was - 1);
  const a = app(await st(bosh), 'k7', V1); assert.deepEqual([a.iv.h, a.iv.slot], ['taklif', sl.map(x => +new Date(x))], 'nomzod o\'zi tanlaydigan vaqtlar');
  // PDF: telefon faqat o'z arizachisida
  const pdf = async id => { const q = await fetch(base + '/api/hr/cv/' + id, { headers: { Cookie: bosh.c, 'X-TH-HR': '1' } }); assert.equal(q.headers.get('content-type'), 'application/pdf'); return (await require('pdf-parse')(new Uint8Array(await q.arrayBuffer()))).text.replace(/\s+/g, ''); };
  const o = await pdf('k6'), t = await pdf('k7'); assert.ok(o.includes('901110666') && o.includes('AzizYozuvchi')); assert.ok(!t.includes('901110777') && t.includes('DilnozaBazadan') && t.includes('AloqaTalentHuborqali'));
  // Yozishma
  const matn = 'Menga yozing: 90 123 45 67'; sent = []; assert.equal((await http(bosh, 'POST', '/api/ma/ask', { candidateId: 'k6', vacancyId: V1, text: matn })).code, 200); assert.ok(sent.some(x => x.text.includes('90 123 45 67')));
  assert.equal((await http(bosh, 'POST', '/api/ma/ask', { candidateId: 'k7', vacancyId: V1, text: matn })).code, 400, 'TalentHub nomzodiga raqam yuborib bo\'lmaydi'); assert.equal((await http(bosh, 'POST', '/api/ma/ask', { candidateId: 'k7', vacancyId: V1, text: 'Oldin qayerda ishlagansiz?' })).code, 200);
  const ask = require('../src/services/ask'), jav = async id => ask.takeAnswer({ cand: await M.Candidate.findOne({ id }), text: 'Raqamim 90 765 43 21', voice: { file_id: 'ov', duration: 9 } }); assert.ok(await jav('k6')); assert.ok(await jav('k7'));
  s = await st(bosh); const c6 = app(s, 'k6', V1).chat.at(-1), c7 = app(s, 'k7', V1).chat.at(-1); assert.ok(c6.m.includes('90 765 43 21') && c6.ov && c6.dur === 9); assert.ok(!c7.m.includes('765') && !c7.ov, 'TalentHub nomzodining raqami ham, ovozi ham o\'tmaydi');
  const tok = (await fetch(base + '/api/hr/state', { headers: { Cookie: bosh.c, 'X-TH-HR': '1' } })).headers.get('x-photo-token'); assert.equal((await fetch(`${base}/api/ma/ask/${(await M.Ask.findOne({ candidateId: 'k7' })).id}/voice.m4a?t=${encodeURIComponent(tok)}`)).status, 404);
  // Laylo topshirig'iga ovozli javob: topshiriq bergan kompaniya chaqirmasdan oldin ham eshitadi, boshqa kompaniya esa hech qachon
  const VA = require('../src/services/voiceAudio'), m0 = VA.m4a; VA.m4a = async f => Buffer.from('ovoz:' + f); const vz = c => ({ h: 'tayyor', at: new Date(), i: 0, Q: [{ nom: 'Rus tili', q: 'x', a: 'Ovozli javob berdi', ovz: [{ id: 'abc123', fid: 'F-' + c, d: 9 }] }] });
  await M.Application.create([{ id: 'apO1', agencyId: A, clientId: C, vacancyId: V1, candidateId: 'k7', src: '', rek: { state: 'hr', vaz: vz('oz') } }, { id: 'apO2', agencyId: A, clientId: 'begona', vacancyId: 'vX', candidateId: 'k7', src: '', rek: { state: 'hr', vaz: vz('begona') } }]);
  const ovU = (id, o = 'abc123', t = tok) => fetch(`${base}/api/ma/topshiriq/${id}/${o}/voice.m4a?t=${encodeURIComponent(t)}`), ov1 = await ovU('apO1'); assert.equal(ov1.status, 200); assert.equal(await ov1.text(), 'ovoz:F-oz');
  assert.deepEqual([(await ovU('apO2')).status, (await ovU('apO1', 'yoq')).status, (await ovU('apO1', 'abc123', 'soxta')).status], [404, 404, 401]); VA.m4a = m0; await M.Application.deleteMany({ id: { $in: ['apO1', 'apO2'] } });
  for (const id of ['k6', 'k7']) await http(bosh, 'POST', '/api/hr/saved', { candidateId: id, on: false }); assert.deepEqual((await st(bosh)).saq || {}, {}); assert.equal((await http(bosh, 'POST', `/api/ma/interviews/${a.iv.id}/cancel`)).code, 200); assert.equal(await credits(), was);
  await M.Application.deleteMany({ candidateId: 'k6' }); await M.Candidate.deleteMany({ id: { $in: ['k6', 'k7'] } }); await M.Shortlist.updateMany({}, { $pull: { items: { candidateId: 'k7' } } }); await M.Interview.deleteMany({ candidateId: 'k7' }); await M.Ask.deleteMany({}); sent = [];
});

test('birdan: chaqirish va rad etish — har kim telefondagi qoidadan o\'tadi, xato bo\'lsa qolgani to\'xtamaydi, nomzodga bitta xabar', async () => {
  const cand = (id, x) => ({ id, restaurantId: A, fullName: 'Birdan ' + id, phone: '+9989011190' + id.slice(1), role: 'ofitsiant', source: 'anketa', tgChatId: '81' + id.slice(1), tgState: 'linked', jobStatus: 'active', jobStatusAt: new Date(), consentAt: new Date(), phoneVerifiedAt: new Date(), age: 22, publicCode: 'A-' + id, ...x });
  const V3 = '33333333-3333-4333-8333-333333333333', V4 = '44444444-4444-4444-8444-444444444444', ar = (n, v, x) => ({ id: 'ba-' + n + v[0], agencyId: A, clientId: C, candidateId: n, vacancyId: v, state: 'new', src: 'own', createdAt: new Date(), ...x });
  await M.Vacancy.create([V3, V4].map((id, i) => ({ id, agencyId: A, clientId: C, title: ['Kassir', 'Barmen'][i], role: 'kassir', status: 'open', headcount: 3, salaryFrom: 4e6, salaryTo: 5e6 })));
  await M.Candidate.create([cand('m01'), cand('m02', { tgChatId: '', tgState: 'none' }), cand('m03'), cand('m04')]);
  await M.Application.create([ar('m01', V3), ar('m02', V3), ar('m03', V3), ar('m04', V3), ar('m04', V4)]);
  await M.Application.create(ar('m03', V4, { src: undefined, createdAt: new Date(Date.now() - 20 * 864e5) })); await M.Candidate.updateOne({ id: 'm03' }, { $set: { jobStatusAt: new Date(Date.now() - 20 * 864e5) } }); const r0 = await st(bosh);
  const kr = await credits(), bulk = (j, b) => http(j, 'POST', '/api/hr/bulk', b); sent = [];
  const r = await bulk(bosh, { act: 'chaqir', place: 'p1', at: [at(10), at(12), at(15)], items: [[V3, 'm01'], [V3, 'm02'], [V3, 'm03']] });
  assert.equal(r.code, 200, JSON.stringify(r.j)); assert.equal(r.j.ok, 2); assert.deepEqual(r.j.xato.map(x => x.n), ['m02']); assert.match(r.j.xato[0].m, /Telegramda emas/);
  assert.deepEqual(['m01', 'm02'].map(n => app(r0, n, V3).chq || ''), ['', 'no_tg'], 'chaqirib bo\'lmasligi oldindan ko\'rinadi'); assert.equal(app(r0, 'm03', V4).chq, 'old', 'TalentHub arizasi 14 kundan eski');
  let s = await st(bosh); assert.deepEqual(['m01', 'm02', 'm03'].map(n => app(s, n, V3).b), ['suhbat', 'yangi', 'suhbat']); assert.equal(await credits(), kr, 'o\'z arizachisi — bepul');
  for (let i = 0; i < 50 && !sent.some(x => x.chat === '900'); i++) await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(sent.filter(x => x.chat === '900').map(x => /2 kishi birdan/.test(x.text)), [true], 'jamoaga bitta umumiy xabar'); assert.ok(sent.some(x => x.chat === '8101') && sent.some(x => x.chat === '8103'));
  sent = []; const d = await bulk(bosh, { act: 'rad', reason: 'exp', items: [[V3, 'm04'], [V4, 'm04'], [V3, 'm01']] }); assert.equal(d.j.ok, 2); assert.deepEqual(d.j.xato.map(x => x.n), ['m01'], 'suhbatdagi odam bu yo\'l bilan rad etilmaydi');
  for (let i = 0; i < 50 && !sent.length; i++) await new Promise(r => setTimeout(r, 20)); await new Promise(r => setTimeout(r, 60));
  assert.equal(sent.length, 1, 'ikki ishi yopildi — bitta xabar'); assert.match(sent[0].text, /Kassir, Barmen/); s = await st(bosh); assert.deepEqual([V3, V4].map(v => app(s, 'm04', v).b), ['rad', 'rad']);
  assert.equal((await bulk(bosh, { act: 'yashir', items: [[V3, 'k5'], [V3, 'k4']] })).j.ok, 2); assert.deepEqual([...(await M.Vacancy.findOne({ id: V3 }).lean()).hr.hidden].sort(), ['k4', 'k5']);
  // Chegaralar
  for (const b of [{ act: 'x', items: [[V3, 'm02']] }, { act: 'rad', items: [[V3, 'm02']] }, { act: 'rad', reason: 'exp', items: [] }, { act: 'chaqir', items: [[V3, 'm02']] }, { act: 'chaqir', at: [at(10), at(11)], items: [[V3, 'm02'], [V4, 'm02']] },
    { act: 'chaqir', at: Array(31).fill(at(10)), items: Array.from({ length: 31 }, (_, i) => [V3, 'q' + i]) }]) assert.equal((await bulk(bosh, b)).code, 400, JSON.stringify(b).slice(0, 80));
  assert.equal((await bulk(rek, { act: 'rad', reason: 'exp', items: [[V3, 'm02']] })).code, 403, 'boshqaning so\'rovi'); assert.equal((await http({}, 'POST', '/api/hr/bulk', {})).code, 401);
  await M.Vacancy.deleteMany({ id: { $in: [V3, V4] } }); for (const n of ['Application', 'Shortlist', 'Interview']) await M[n].deleteMany({ vacancyId: { $in: [V3, V4] } }); await M.Candidate.deleteMany({ id: /^m0/ });
});

test('suhbatlar: vaqtni o\'zi tanlagan — rozi; yana so\'rash qoidasi va kelish ulushi', async () => {
  const V5 = '55555555-5555-4555-8555-555555555555', svc = require('../src/services/interviews'), kun = Math.floor((Date.now() + 5 * H) / (24 * H)) * 24 * H - 5 * H + 48 * H, T = h => new Date(kun + h * H);
  await M.Vacancy.create({ id: V5, agencyId: A, clientId: C, title: 'Kassir', role: 'kassir', status: 'open', headcount: 3, salaryFrom: 4e6, salaryTo: 5e6 });
  const ids = ['s01', 's02', 's03', 's04'];
  await M.Candidate.create(ids.map((id, i) => ({ id, restaurantId: A, fullName: 'Suhbat ' + id, phone: '+9989011170' + id.slice(1), role: 'ofitsiant', source: 'anketa', tgChatId: i === 3 ? '' : '82' + id.slice(1), tgState: i === 3 ? 'none' : 'linked', jobStatus: 'active', publicCode: 'A-' + id })));
  await M.Shortlist.create({ id: 'slS', agencyId: A, clientId: C, vacancyId: V5, status: 'in_progress', items: ids.map(candidateId => ({ candidateId, state: 'interview', revealedAt: new Date() })) });
  const iv = (id, n, x) => ({ id, agencyId: A, clientId: C, candidateId: n, shortlistId: 'slS', vacancyId: V5, mode: 'fixed', status: 'scheduled', at: T(34), offeredAt: T(6), scheduledAt: T(6), ...x });
  await M.Interview.create([iv('iS1', 's01', { mode: 'pick', confirmedAt: T(7) }), iv('iS2', 's02', { seenAt: T(7) }), iv('iS3', 's03', { offeredAt: T(11) }), iv('iS4', 's04')]);
  const s = await st(bosh), a = n => app(s, n, V5).iv; assert.deepEqual(['s01', 's02'].map(n => [a(n).h, a(n).ha, a(n).kor]), [['belgilandi', 1, 0], ['belgilandi', 0, 1]], 'vaqtni o\'zi tanlagan — «javobi yo\'q» emas');
  const ask = (id, h) => svc.reask({ agencyId: A, clientId: C, id, now: T(h) }), yoq = (p, re) => assert.rejects(p, e => e.status === 400 && re.test(e.message));
  sent = []; await yoq(ask('iS2', 7.9), /Tunda/); await yoq(ask('iS1', 12), /javob berib/); await yoq(ask('iS3', 12), /Yaqinda/); await yoq(ask('iS4', 12), /yetib bormadi/); await yoq(svc.reask({ agencyId: A, clientId: 'yoq', id: 'iS2', now: T(12) }), /javob berib/); assert.equal(sent.length, 0);
  // Ikki rekruter birga bossa ham — bitta xabar
  const r = await Promise.allSettled([ask('iS2', 12), ask('iS2', 12)]); assert.deepEqual(r.map(x => x.status).sort(), ['fulfilled', 'rejected']); assert.deepEqual(sent.map(x => x.chat), ['8202']); await yoq(ask('iS2', 14), /Yaqinda/); await ask('iS2', 15.1); assert.equal(sent.length, 2);
  await M.Interview.updateOne({ id: 'iS3' }, { $set: { at: T(12.4), offeredAt: T(6) } }); await yoq(ask('iS3', 12), /oz qoldi/);
  // Tanlanadigan vaqtlari o'tib ketgan taklif — yangi vaqtlar bilan, 24 soatlik muddati cho'zilmaydi
  await M.Interview.updateOne({ id: 'iS3' }, { $set: { status: 'offered', at: null, slots: [T(9)] } }); await ask('iS3', 12); const o = await M.Interview.findOne({ id: 'iS3' }).lean(); assert.equal(+o.offeredAt, +T(6)); assert.ok(o.slots.every(x => x > T(12))); assert.equal(sent.at(-1).chat, '8203');
  const u = (j, b) => http(j, 'POST', '/api/hr/interviews/ask', b); assert.equal((await u({}, { ids: ['iS2'] })).code, 401); assert.equal((await u(rek, { ids: ['iS2'] })).code, 403); assert.equal((await u(bosh, { ids: [] })).code, 400); assert.equal((await u(bosh, { ids: ['iS2', 'begona'] })).code, 404); const q = await u(bosh, { ids: ['iS1'] }); assert.equal(q.code, 200); assert.equal(q.j.ok, 0); assert.equal(q.j.xato[0].n, 's01');
  const k0 = (await st(bosh)).kelish; await M.Interview.updateOne({ id: 'iS1' }, { $set: { status: 'done', onWayAt: new Date(), at: new Date() } }); await M.Interview.updateOne({ id: 'iS4' }, { $set: { status: 'noshow', at: new Date() } });
  const k1 = (await st(bosh)).kelish; assert.deepEqual([k1.ha, k1.yol, k1.yoq], [[k0.ha[0] + 1, k0.ha[1] + 1], [k0.yol[0] + 1, k0.yol[1] + 1], [k0.yoq[0], k0.yoq[1] + 1]]);
  assert.deepEqual([k1.oz, k1.siz], [[k0.oz[0] + 1, k0.oz[1] + 1], [k0.siz[0], k0.siz[1] + 1]], 'vaqtni kim tanlagani bo\'yicha');
  await M.Vacancy.deleteMany({ id: V5 }); for (const n of ['Shortlist', 'Interview']) await M[n].deleteMany({ vacancyId: V5 }); await M.Candidate.deleteMany({ id: { $in: ids } });
});

test('kredit: HR rahbari oladi, rekruter ololmaydi; tarix; rekruter rahbarga kuniga bir marta yozadi', async () => {
  const cp = require('../src/services/cardPay'), billing = require('../src/services/billing'), P = require('../src/data/plans').PLANS, was = await credits();
  await cp.setCard(A, { number: '8600000000000000', holder: 'Sinov Karta' });
  for (const [m, y, b] of [['POST', '/api/ma/orders', { plan: 'pro', provider: 'card' }], ['POST', '/api/ma/trial', {}], ['POST', '/api/ma/autorenew', { on: true }], ['GET', '/api/hr/credits']]) assert.equal((await http(rek, m, y, m === 'GET' ? null : b)).code, 403, y);
  assert.equal(await M.Order.countDocuments({ clientId: C }), 0);
  const o = await http(bosh, 'POST', '/api/ma/orders', { plan: 'pro', provider: 'card' }); assert.equal(o.code, 200, JSON.stringify(o.j)); assert.equal(o.j.amount, P.pro.price); assert.equal(o.j.card.number, '8600000000000000');
  assert.equal((await http(bosh, 'GET', '/api/ma/plans')).j.pendingManual.id, o.j.id, 'oyna qayta ochilsa davom etadi');
  assert.equal((await http(rek, 'POST', `/api/ma/orders/${o.j.id}/claim`)).code, 403); assert.equal((await http(rek, 'POST', `/api/ma/orders/${o.j.id}/cancel`)).code, 403);
  assert.equal((await http(bosh, 'POST', `/api/ma/orders/${o.j.id}/claim`)).j.status, 'checking'); assert.equal(await credits(), was, 'tasdiqsiz kredit qo\'shilmaydi');
  await billing.activate(o.j.id); assert.equal((await http(bosh, 'GET', '/api/ma/orders/' + o.j.id)).j.status, 'paid'); const s = await st(bosh); assert.equal(s.kredit, was + P.pro.contacts); assert.ok(s.tugaydi > Date.now() + 29 * 864e5);
  const t = (await http(bosh, 'GET', '/api/hr/credits')).j; assert.deepEqual([t[0].k, t[0].d, t[0].bal], ['olindi', 10, was + 10]); assert.ok(t.some(x => x.k === 'chaq' && x.n === 'k4' && x.lav === 'Ofitsiant')); assert.ok(t.some(x => x.k === 'qaytdi')); assert.ok(!JSON.stringify(t).includes('901110004'));
  const inv = await http(bosh, 'POST', '/api/ma/orders', { plan: 'max', provider: 'invoice', invoice: { company: 'Sinov MChJ', inn: '123456789' } }); assert.equal(inv.code, 200); assert.deepEqual((await http(bosh, 'GET', '/api/ma/plans')).j.invoice, { company: 'Sinov MChJ', inn: '123456789' }); assert.equal((await http(bosh, 'POST', `/api/ma/orders/${inv.j.id}/cancel`)).code, 200);
  process.env.PAYME_MERCHANT_ID = 'x'; process.env.PAYME_KEY = 'y'; const pm = await http(bosh, 'POST', '/api/ma/orders', { plan: 'base', provider: 'payme' }); delete process.env.PAYME_MERCHANT_ID; delete process.env.PAYME_KEY; assert.match(Buffer.from(pm.j.url.split('/').pop(), 'base64').toString(), /\/hr\.html/, 'to\'lovdan keyin panelga qaytadi');
  sent = []; assert.deepEqual((await http(rek, 'POST', '/api/hr/credits/ask')).j, { ok: true }); assert.deepEqual(sent.map(x => x.chat), ['100']); assert.match(sent[0].text, /Rekruter Bir/); assert.equal((await http(rek, 'POST', '/api/hr/credits/ask')).j.oldin, true); assert.equal(sent.length, 1);
  await M.Client.updateOne({ id: C }, { $set: { credits: was } });
});

test('jamoa: rekruter havolasi, rol almashadi, chiqarilgan odam darhol chiqib ketadi', async () => {
  assert.equal((await http(rek, 'POST', '/api/hr/team/link', {})).code, 403); assert.equal((await http(rek, 'PUT', '/api/hr/goals', { muddat: 90, tez: 10, kelish: 70, javob: 4 })).code, 403);
  assert.equal((await http(bosh, 'PUT', '/api/hr/goals', { muddat: 90, tez: 10, kelish: 70, javob: 4 })).code, 200); assert.equal((await st(bosh)).maqsad.tez, 10);
  const l = (await http(bosh, 'POST', '/api/hr/team/link', { rol: 'rek' })).j.link; sent = []; await say('250', '/start ' + l.split('start=')[1]);
  assert.ok(sent.find(x => x.chat === '250' && /hr\.html/.test(x.text)), 'panel manzili yuboriladi');
  const yangi = (await enter('250')).jar; assert.notEqual((await st(yangi)).kim, 'hr');
  const s = await st(bosh), id = Object.values(s.rek).find(r => !r.bosh && r.nom !== 'Rekruter Bir').id;
  assert.equal((await http(bosh, 'PATCH', '/api/hr/team/' + id, { rol: 'hr' })).code, 200); assert.equal((await st(yangi)).kim, 'hr');
  assert.equal((await http(bosh, 'DELETE', '/api/hr/team/' + s.men.id)).code, 400, 'asosiy hisob');
  assert.equal((await http(bosh, 'DELETE', '/api/hr/team/' + id)).code, 200); assert.equal((await http(yangi, 'GET', '/api/hr/state')).code, 401);
  assert.equal((await http(bosh, 'POST', '/api/hr/logout')).code, 200); assert.equal((await http(bosh, 'GET', '/api/hr/state')).code, 401);
});
test('xarita: filial nuqtasi va vakansiya joyi holatda; plitka faqat kirganga, begona joyga 404, manba yiqilsa 502', async () => {
  const xarita = require('../src/services/xarita'), asl = xarita.plitka, { jar } = await enter('100');
  const s = (await http(jar, 'GET', '/api/hr/state')).j, f = s.filial.p1 || Object.values(s.filial).find(x => x.id === 'p1');
  assert.equal(f.lat, 41.28); assert.equal(f.lng, 69.2); assert.ok(Object.values(s.zakaz).some(z => z.joy === 'Chilonzor'));
  xarita.plitka = async () => require('zlib').gzipSync('{"y":{}}');
  try {
    assert.equal((await http(jar, 'GET', '/api/hr/map/14/11349/6128')).code, 200);
    assert.equal((await http(jar, 'GET', '/api/hr/map/14/8192/5461')).code, 404);
    assert.equal((await http({}, 'GET', '/api/hr/map/14/11349/6128')).code, 401);
    xarita.plitka = async () => { throw new Error('yo\'q'); }; assert.equal((await http(jar, 'GET', '/api/hr/map/14/11349/6128')).code, 502);
  } finally { xarita.plitka = asl; }
});
test('tajriba: aynan shu ish, yaqin ish va boshqa ish aralashmaydi; xato va kirill yozuv taniladi', () => {
  const { lavOf } = require('../src/services/hr'), M_ = new Function(require('fs').readFileSync(require('path').join(__dirname, '../public/hr/mantiq.js'), 'utf8') + ';return M')();
  const L_ = (r, t) => { const x = lavOf(r, t); return x.l + '/' + x.s; };
  for (const [r, t, k] of [['ofitsiant', 'Ofitsiant', 'ofitsiant/ofitsiant'], ['ofitsiant', 'Ranner (ovqat tashuvchi)', 'ofitsiant/ranner'], ['boshqa', 'Recruiter', 'boshqa/rekruter'], ['', 'rayner', 'boshqa/ranner'], ['', 'salat норин', 'salatchi/salatchi'], ['', 'afitsant', 'ofitsiant/ofitsiant'], ['', 'Afisant', 'ofitsiant/ofitsiant'],
    ['oshpaz', 'Oshpaz (turk taomlari)', 'oshpaz/oshpaz'], ['oshpaz', 'Shef-povar (milliy oshxona)', 'oshpaz/shef'], ['oshpaz', 'Oshpaz yordamchisi', 'oshpaz/yordamchi'], ['oshpaz', 'Konditer (yevropa desertlari)', 'oshpaz/konditer'], ['menejer', 'HR menejer', 'menejer/rekruter'], ['barmen', 'Barista', 'barmen/barista'], ['', 'Kuryer', 'boshqa/b:kuryer'], ['', '', 'boshqa/boshqa']]) assert.equal(L_(r, t), k, t);
  const ish = (r, t, oy = 10) => ({ ...lavOf(r, t), oy }), z = (r, t) => lavOf(r, t), T = (zz, ...I) => { const x = M_.tajZ({ ish: I }, zz); return [x.bor, x.oy, x.yaq, x.yoy]; };
  assert.deepEqual(T(z('ofitsiant', 'Ranner'), ish('ofitsiant', 'Ofitsiant', 24), ish('', 'ranner', 3)), [true, 3, true, 24], 'ofitsiant tajribasi rannerga qo\'shilmaydi');
  assert.deepEqual(T(z('ofitsiant', 'Ofitsiant'), ish('', 'ranner', 3)), [false, 0, true, 3]); assert.deepEqual(T(z('oshpaz', 'Konditer'), ish('oshpaz', 'Oshpaz')), [false, 0, true, 10]);
  assert.deepEqual(T(z('oshpaz', 'Salatchi'), ish('', 'salatchi', 7), ish('kassir', 'Kassir')), [true, 7, false, 0]); assert.deepEqual(T(z('oshpaz', 'Oshpaz'), ish('oshpaz', 'Shef-povar', 30)), [true, 30, false, 0]);
  assert.deepEqual(T(z('boshqa', 'Recruiter'), ish('', 'HR yordamchisi', 5), ish('operator', 'Call operator')), [true, 5, false, 0]); assert.deepEqual(T(z('boshqa', 'Kuryer'), ish('', 'laborant')), [false, 0, false, 0]);
  assert.equal(M_.yaqT(z('ofitsiant', 'Ranner')), 'Ofitsiant bo‘lib ishlagan'); assert.equal(M_.ishN({ l: 'boshqa', s: 'b:laboran', lav: 'laborant' }), 'laborant');
});

// Panel va telefondagi ilova bir odamni bitta bo'limda ko'rsatsin: qoida ikki faylda yozilgan, ajralib ketmasin
test('bo\'limlar: panel bilan telefondagi ilova bir xil bo\'lim va bir xil sababni aytadi', () => {
  const fs = require('fs'), path = require('path'), oq = f => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8'), M_ = new Function(oq('hr/mantiq.js') + ';return M')(), mini = oq('miniapp.html');
  const i = mini.indexOf('const rwWhy = it =>'), j = mini.indexOf('const candOf = r', i); assert.ok(i > 0 && j > i); const { rwWhy, slSeg } = new Function('IV_LIVE', mini.slice(i, j) + ';return { rwWhy, slSeg }')(['offered', 'scheduled', 'confirmed']);
  const S_ = { hozir: Date.UTC(2026, 11, 25, 9) }, kel = S_.hozir + 864e5, otg = S_.hozir - 36e5, JUFT = { work: 'jar', iv: 'suh', rw: 'qayta', hired: 'ol', arch: 'rad' };
  const h = { offered: 'taklif', scheduled: 'belgilandi', confirmed: 'belgilandi', done: 'keldi', noshow: 'kelmadi', conflict: 'kelmadi', declined: 'bekor', expired: 'bekor', cancelled: 'bekor' };
  const Q = [{ b: 'tanlov', it: { stage: 'review' } }, { b: 'olindi', it: { stage: 'hired' } }, { b: 'chiqdi', it: { stage: 'hired' } }, { b: 'rad', it: { stage: 'not_fit' } }];
  for (const sb of Object.keys(h)) for (const at of [kel, otg]) for (const [kor, esk, yq] of [[0, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1]]) {
    if (['offered', 'scheduled', 'confirmed'].includes(sb) ? sb === 'offered' && at === otg : esk || yq) continue; const ha = sb === 'confirmed' ? 1 : 0, ket = ['noshow', 'conflict', 'declined', 'expired', 'cancelled'].includes(sb);
    Q.push({ b: ket ? 'qayta' : 'suhbat', iv: { h: h[sb], sb, at: sb === 'offered' ? 0 : at, ha, kor, esk, yq }, it: { stage: 'interview', again: sb === 'cancelled', noShow: sb === 'noshow', iv: { status: sb, confirmed: !!ha, canAnswer: sb !== 'offered' && at < S_.hozir, deliverFail: !!yq, escalatedAt: esk ? 1 : null, seenAt: kor ? 1 : null } } });
  }
  assert.ok(Q.length > 20); for (const { it, ...a } of Q) { assert.equal(M_.bosqich(S_, a), JUFT[slSeg(it)], JSON.stringify(a)); assert.equal(M_.nega(S_, a), rwWhy(it), JSON.stringify(a)); }
  assert.deepEqual(M_.BOSQ.map(x => x[1]), ['Yangi', 'Jarayonda', 'Suhbatlar', 'Qayta ishlash', 'Ishga olindi', 'Rad etilganlar']);
});

test('AI rekruter: rahbar yoqadi, panel arizasi bilan suhbat boshlanadi, savolga HR javobi nomzodga va keyingi suhbatga o\'tadi', async () => {
  const ai = require('../src/services/ai'), asl = [ai.isConfigured, ai.complete]; let javob = {};
  ai.isConfigured = () => true; ai.complete = async () => ({ javob: '', savol: null, fakt: {}, vaqt: null, holat: 'suhbat', hr_savol: null, ...javob });
  try {
    await M.Vacancy.create({ id: 'vrk', agencyId: A, clientId: C, title: 'Kassir', role: 'kassir', status: 'open', headcount: 1, salaryFrom: 4e6, salaryTo: 5e6, requirements: ['Rus tilini bilish'] });
    await M.Candidate.create({ id: 'kr', restaurantId: A, fullName: 'Sinov Kassir', phone: '+998901119999', role: 'kassir', desiredPosition: 'Kassir', source: 'anketa', tgChatId: '8099', tgUserId: '8099', tgState: 'linked', jobStatus: 'active', jobStatusAt: new Date(), consentAt: new Date(), phoneVerifiedAt: new Date(), age: 25, publicCode: 'A-kr' });
    await M.Application.create({ id: 'arkkr', agencyId: A, clientId: C, vacancyId: 'vrk', candidateId: 'kr', src: 'own', state: 'new' });
    bosh = (await enter('100')).jar;       // oldingi sinovda chiqib ketgan
    const pid = 'vrk~kr' /* panel arizani shunday nomlaydi (aloqa.js) */, st = async () => (await http(bosh, 'GET', '/api/hr/state')).j;
    assert.equal((await http(rek, 'POST', '/api/hr/rek/mode', { mode: 'auto' })).code, 403, 'rekruter yoqolmaydi');
    assert.equal((await http(bosh, 'POST', '/api/hr/rek/start', { ids: [pid] })).code, 400, 'o\'chiq');
    assert.equal((await http(bosh, 'POST', '/api/hr/rek/mode', { mode: 'x' })).code, 400); assert.equal((await http(bosh, 'POST', '/api/hr/rek/mode', { mode: 'auto' })).code, 200);
    assert.deepEqual((await st()).rekruter, { h: 'auto', z: null, bor: true, eshit: false });
    // Bitta vakansiyada yoqish: boshqasida AI jim
    assert.equal((await http(bosh, 'POST', '/api/hr/rek/mode', { mode: 'auto', z: ['begona'] })).code, 400); const bv = await M.Vacancy.findOne({ clientId: C, id: { $ne: 'vrk' } }).lean();
    assert.deepEqual((await http(bosh, 'POST', '/api/hr/rek/mode', { mode: 'auto', z: [bv.id, 'begona'] })).j.z, [bv.id]); assert.equal((await http(bosh, 'POST', '/api/hr/rek/start', { ids: [pid] })).j.ok, 0);
    assert.deepEqual((await http(bosh, 'POST', '/api/hr/rek/mode', { mode: 'auto', z: ['vrk'] })).j.z, ['vrk']); assert.deepEqual((await st()).rekruter.z, ['vrk']); assert.ok((await st()).ariza.arkkr);
    sent = []; assert.deepEqual((await http(bosh, 'POST', '/api/hr/rek/start', { ids: [pid, 'begona~kr'] })).j, { ok: 1, hr: 0, qolgan: 1 }); assert.match(sent.find(x => x.chat === '8099').text, /Rus tilida/);
    javob = { hr_savol: 'Yotoqxona bormi?' }; await say('8099', 'yotoqxona bormi'); await new Promise(r => setTimeout(r, 300));
    const a = (await st()).ariza.arkkr; assert.equal(a.rek.h, 'ask'); assert.equal(a.rek.ask[0].q, 'Yotoqxona bormi?'); assert.deepEqual(a.rek.turns.map(t => t.kim), ['biz', 'u', 'biz']);
    assert.equal((await http(rek, 'POST', `/api/hr/rek/${pid}/answer`, { i: 0, text: 'Ha' })).code, 403, 'begona rekruter');
    sent = []; assert.equal((await http(bosh, 'POST', `/api/hr/rek/${pid}/answer`, { i: 0, text: 'Ha, bepul' })).code, 200); assert.match(sent.find(x => x.chat === '8099').text, /Ha, bepul/);
    assert.equal((await http(bosh, 'POST', `/api/hr/rek/${pid}/answer`, { i: 0, text: 'yana' })).code, 400); assert.equal((await M.Vacancy.findOne({ id: 'vrk' }).lean()).hr.qa[0].a, 'Ha, bepul');
    // AI bo'limi yo'llari (2026-12-28)
    const P = (jar, y, b) => http(jar, 'POST', '/api/hr/rek/' + y, b), vq = async () => (await M.Vacancy.findOne({ id: 'vrk' }).lean()).hr, ar = async () => (await st()).ariza.arkkr.rek;
    for (const [y, b] of [[pid + '/yoz', { text: 'Salom' }], [pid + '/odam', { on: true }], [pid + '/mos', {}], ['bilim', { z: ['vrk'], q: 'a', a: 'b' }], ['qoida', { z: ['vrk'], lim: 5 }], ['sinov', { z: 'vrk' }], ['tekshir', { z: 'vrk' }]]) assert.equal((await P(rek, y, b)).code, 403, y + ' begona rekruterga yopiq');
    assert.equal((await P(bosh, 'bilim', { z: ['vrk'], q: 'Avans bormi?', a: 'Bor' })).code, 200); assert.equal((await vq()).qa.length, 2);
    await P(bosh, 'bilim', { z: ['vrk'], eski: 'Avans bormi?', q: 'Avans qachon?', a: '15-kuni' }); assert.deepEqual((await vq()).qa[1], { q: 'Avans qachon?', a: '15-kuni' }); await P(bosh, 'bilim', { z: ['vrk'], eski: 'Avans qachon?', a: '' }); assert.equal((await vq()).qa.length, 1);
    assert.equal((await P(bosh, 'qoida', { z: ['vrk'], lim: 10 })).code, 200); assert.equal((await vq()).aiLim, 10); assert.equal((await P(bosh, 'qoida', { z: ['vrk'], lim: -1 })).code, 400);
    await P(bosh, 'qoida', { z: ['vrk'], tur: 'lang', qattiq: false }); assert.deepEqual((await vq()).nice, ['lang']); await P(bosh, 'qoida', { z: ['vrk'], tur: 'lang', qattiq: true }); assert.deepEqual((await vq()).nice, []);
    for (const q of ['Birinchi savol?', 'Ikkinchi savol?', 'Uchinchi savol?']) assert.equal((await P(bosh, 'qoida', { z: ['vrk'], yangi: q })).code, 200); assert.equal((await P(bosh, 'qoida', { z: ['vrk'], yangi: 'To\'rtinchi savol?' })).code, 400);
    for (const s of (await vq()).savol) await P(bosh, 'qoida', { z: ['vrk'], ochir: s.id }); assert.equal((await vq()).savol.length, 0);
    sent = []; assert.equal((await P(bosh, pid + '/yoz', { text: 'Salom, men HR xodimiman' })).code, 200); assert.match(sent.find(x => x.chat === '8099').text, /men HR xodimiman/); assert.equal((await ar()).odam, 1); assert.ok(!(await ar()).turns.at(-1).ai);
    if ((await M.Application.findOne({ id: 'arkkr' }).lean())?.src !== 'own') assert.equal((await P(bosh, pid + '/yoz', { text: 'Menga yozing +998901234567' })).code, 400, 'kontakt ketmaydi');
    assert.equal((await P(bosh, pid + '/odam', { on: false })).code, 200); assert.equal((await ar()).odam, 0);
    // Vazifa: son, kunlar va soatlar shart; savollar 3 tagacha; to'xtatilganda boshqa vakansiyaga tegmaydi
    const V0 = { z: 'vrk', son: 7, vaqt: { kun: [1, 6], dan: '11:00', gacha: '16:00' }, savol: ['Oxirgi ishingiz qayerda edi?', ''], zaxira: true };
    assert.equal((await P(rek, 'topshir', V0)).code, 403); for (const x of [{ son: 0 }, { son: 201 }, { vaqt: { kun: [], dan: '11:00', gacha: '16:00' } }, { vaqt: { kun: [1], dan: '16:00', gacha: '11:00' } }, { savol: ['ha?'] }]) assert.equal((await P(bosh, 'topshir', { ...V0, ...x })).code, 400, JSON.stringify(x));
    assert.equal((await P(bosh, 'topshir', V0)).code, 200); const zk = (await st()).zakaz.vrk.ai; assert.equal(zk.lim, 7); assert.deepEqual([zk.vaqt.kun, zk.vaqt.dan, zk.vaqt.gacha], [[1, 6], '11:00', '16:00']); assert.ok(zk.zaxira); assert.equal(zk.savol.length, 1);
    assert.equal((await P(bosh, 'topshir', { z: 'vrk', toxta: true })).code, 200); assert.ok(!((await st()).rekruter.z || []).includes('vrk'));
    assert.equal((await P(bosh, 'topshir', { ...V0, savol: [] })).code, 200); assert.ok((await st()).rekruter.z.includes('vrk')); assert.equal((await vq()).savol.length, 0);
    // Vaqt tugmasi haqiqiy bot yo'lidan (routes/telegram callback) o'tadi
    sent = []; javob = { fakt: { rus: 'erkin' } }; await say('8099', 'ruschani yaxshi bilaman'); await new Promise(r => setTimeout(r, 300));
    const kb = sent.filter(x => x.chat === '8099').pop().opts.reply_markup.inline_keyboard; sent = []; await press('8099', kb[0][0].callback_data); await new Promise(r => setTimeout(r, 500));
    const b = (await st()).ariza.arkkr; assert.equal(b.rek.h, 'booked'); assert.equal(b.b, 'suhbat'); assert.match(sent.find(x => x.chat === '8099').text, /Yozildingiz/); assert.ok(!sent.some(x => /javob bering/.test(x.text)));
    // HR nomzod tanlagan vaqtni tasdiqlasa — qayta so'ralmaydi; boshqa vaqt qo'ysa — tasdig'i kutiladi
    const kun = new Date(Date.now() + 3 * 864e5); kun.setUTCHours(7, 0, 0, 0);
    for (const [n, farq] of [['w1', 0], ['w2', 36e5]]) {
      await M.Candidate.create({ id: n, restaurantId: A, fullName: 'Sinov ' + n, phone: '+99890111' + (n === 'w1' ? '7771' : '7772'), role: 'kassir', desiredPosition: 'Kassir', source: 'anketa', tgChatId: '70' + n, tgUserId: '70' + n, tgState: 'linked', jobStatus: 'active', jobStatusAt: new Date(), consentAt: new Date(), phoneVerifiedAt: new Date(), age: 25, publicCode: 'A-' + n });
      await M.Application.create({ id: 'ar' + n, agencyId: A, clientId: C, vacancyId: 'vrk', candidateId: n, src: 'own', state: 'new', rek: { state: 'ready', why: 'Suhbat vaqtini tanladi', wish: kun } });
      const at = new Date(+kun + (n === 'w1' ? 0 : 2 * farq)); const r = await http(bosh, 'POST', '/api/ma/applications/ar' + n + '/interview', { mode: 'fixed', at: at.toISOString() }); assert.equal(r.code, 200, JSON.stringify(r.j));
      const iv = await M.Interview.findOne({ candidateId: n }).lean(); assert.equal(+iv.at, +at); assert.equal(!!iv.confirmedAt, n === 'w1', n);
    }
  } finally { [ai.isConfigured, ai.complete] = asl; await M.Client.updateOne({ id: C }, { $set: { 'hr.ai': '' } }); }
});

// ── Panel va mini app bir ma'lumotda (2026-12-28) ──
test('belgi: mini app yoki botda biror narsa o\'zgarsa, belgi o\'zgaradi; o\'zgarmasa — o\'sha', async () => {
  const iz = async () => { await new Promise(r => setTimeout(r, 1550)); return (await http(bosh, 'GET', '/api/hr/iz')).j.iz; }, a = await iz(); assert.ok(a.length >= 10); assert.equal(await iz(), a);
  assert.equal((await http({}, 'GET', '/api/hr/iz')).code, 401);
  await M.Interview.create({ id: 'izv', agencyId: A, clientId: C, candidateId: 'k5', vacancyId: V1, shortlistId: 'yoq', status: 'scheduled', at: new Date(Date.now() + 864e5) }); const b = await iz(); assert.notEqual(b, a, 'yangi suhbat');
  await M.Interview.updateOne({ id: 'izv' }, { $set: { confirmedAt: new Date() } }); const c = await iz(); assert.notEqual(c, b, 'nomzod tasdiqladi');
  await M.Interview.deleteOne({ id: 'izv' }); assert.equal(await iz(), a); assert.equal((await http(bosh, 'GET', '/api/hr/state')).j.iz, a, 'holat bilan birga ketadi');
});
test('HR xabari: nomzodga o\'z tilida sarlavha bilan boradi, savollar chegarasiga kirmaydi, begonaga kontakt ketmaydi', async () => {
  const X = (j, items) => http(j, 'POST', '/api/hr/xabar', { items });
  await M.Vacancy.create({ id: 'vxb', agencyId: A, clientId: C, title: 'Ofitsiant', role: 'ofitsiant', status: 'open', headcount: 5 });
  await M.Candidate.create(['x1', 'x2', 'x3'].map((id, i) => ({ id, restaurantId: A, fullName: 'Xabar ' + id, role: 'ofitsiant', source: 'anketa', tgChatId: i === 2 ? '' : '77' + i, tgState: i === 2 ? 'none' : 'linked', lang: i ? 'ru' : 'uz', jobStatus: 'active', phoneVerifiedAt: new Date(), consentAt: new Date() })));
  await M.Application.create(['x1', 'x2', 'x3'].map((n, i) => ({ id: 'ap' + n, agencyId: A, clientId: C, vacancyId: 'vxb', candidateId: n, state: 'new', src: i === 1 ? '' : 'own' })));
  sent = []; const r = await X(bosh, [{ z: 'vxb', n: 'x1', m: 'Salom!\nPasport olib keling, 901234567' }, { z: 'vxb', n: 'x2', m: 'Здравствуйте!' }, { z: 'vxb', n: 'x3', m: 'Salom sizga' }, { z: 'vxb', n: 'k1', m: 'Ariza bermagan' }]);
  assert.equal(r.code, 200); assert.equal(r.j.ok, 2); assert.deepEqual(r.j.xato.map(x => x.n), ['x3', 'k1']); assert.match(r.j.xato[0].m, /Telegram/);
  const m1 = sent.find(x => x.chat === '770'), m2 = sent.find(x => x.chat === '771'); assert.match(m1.text, /^Sinov HR xodimidan xabar \(«Ofitsiant» ishi bo'yicha\):\n\nSalom!\nPasport olib keling, 901234567$/); assert.match(m2.text, /^Сообщение от HR компании Sinov/); assert.match(m1.opts.reply_markup.inline_keyboard[0][0].callback_data, /^aq:r:/);
  assert.equal((await X(bosh, [{ z: 'vxb', n: 'x2', m: 'Menga yozing +998901234567' }])).j.ok, 0, 'begona nomzodga telefon ketmaydi');
  // Uchta xabardan keyin ham savol berish mumkin
  for (let i = 0; i < 3; i++) assert.equal((await X(bosh, [{ z: 'vxb', n: 'x1', m: 'Eslatma ' + i }])).j.ok, 1); const ask = require('../src/services/ask'); await ask.create({ client: await M.Client.findOne({ id: C }), candidateId: 'x1', vacancyId: 'vxb', text: 'Qachon chiqasiz?' });
  const st = (await http(bosh, 'GET', '/api/hr/state')).j, a = Object.values(st.ariza).find(a => a.n === 'x1'); assert.equal(a.savol, 1, 'xabar javobsiz savol deb sanalmaydi'); assert.equal(st.nomzod.x2.tl, 'ru'); assert.equal(st.nomzod.x1.tl, undefined);
  for (let i = 0; i < 3; i++) assert.equal((await X(bosh, [{ z: 'vxb', n: 'x1', m: 'Yana ' + i }])).j.ok, 1); assert.match((await X(bosh, [{ z: 'vxb', n: 'x1', m: 'Sakkizinchi' }])).j.xato[0].m, /7 ta xabar/);
  for (const b of [[], [{ z: 'vxb', n: 'x1', m: 'Salom, {ism}!' }], [{ z: 'vxb', n: 'x1', m: 'a' }], [{ z: 'vxb', n: 'x1', m: 'salom' }, { z: 'vxb', n: 'x1', m: 'salom' }], Array(31).fill(0).map((_, i) => ({ z: 'vxb', n: 'q' + i, m: 'salom' }))]) assert.equal((await X(bosh, b)).code, 400);
  assert.equal((await X(bosh, [{ z: 'yoq', n: 'x1', m: 'salom' }])).code, 404); assert.equal((await X({}, [{ z: 'vxb', n: 'x1', m: 'salom' }])).code, 401);
});
