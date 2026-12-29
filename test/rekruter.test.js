// ── AI rekruter (services/rekruter): model adashsa ham qaror, vaqt va raqam to'g'ri qoladi ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, rk, ai, iv, sent = [], mid = 0, JAVOB = {}, SOROV = [];
const A = 'agRK';
const BOSH = { javob: 'Yaxshi.', savol: null, fakt: {}, vaqt: null, holat: 'suhbat', hr_savol: null };

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Application', 'Restaurant', 'Shortlist', 'Interview']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return { message_id: ++mid }; };
  tg.platformToken = () => 'x';
  ai = require('../src/services/ai'); ai.isConfigured = () => true;
  ai.complete = async o => { SOROV.push(o); if (JAVOB instanceof Error) throw JAVOB; return { ...BOSH, ...JAVOB }; };
  rk = require('../src/services/rekruter'); iv = require('../src/services/interviews');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  sent = []; SOROV = []; JAVOB = {};
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', status: 'active', tgChatId: 'c100', credits: 3, hr: { on: true, ai: 'auto' }, ivPrefs: { days: [1, 2, 3, 4, 5, 6, 7], from: '10:00', to: '18:00', dur: 20 } });
  await M.Vacancy.create({ id: 'v1', agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', schedule: '2/2, 10:00-22:00', location: 'Chilonzor', salaryFrom: 4e6, salaryTo: 6e6, status: 'open', requirements: ['Rus tilini bilish'], perks: ['food'] });
  await M.Candidate.create({ id: 'k1', restaurantId: A, fullName: 'Aziza Karimova', phone: '+998901112233', role: 'ofitsiant', desiredPosition: 'Ofitsiant', age: 22, location: 'Sergeli', tgChatId: 'k200', tgState: 'linked', jobStatus: 'active', shift: 'ikkalasi' });
  await M.Application.create({ id: 'a1', agencyId: A, clientId: 'cl1', vacancyId: 'v1', candidateId: 'k1', src: 'own', state: 'new' });
});
const k1 = () => M.Candidate.findOne({ id: 'k1' }), app = () => M.Application.findOne({ id: 'a1' }).lean();
const yoz = async (text, j = {}) => { JAVOB = j; return rk.xabar({ cand: await k1(), text }); };
const nomzodga = () => sent.filter(x => x.chat === 'k200').map(x => x.text), tugma = m => ((((m || {}).extra || {}).reply_markup || {}).inline_keyboard || []).flat().map(b => b.callback_data);
const rus = x => M.Candidate.updateOne({ id: 'k1' }, { $set: { languages: [x] } });

test('til: lotin, kirill va ruscha kod bilan aniqlanadi; tayyor gaplar uch yozuvda', () => {
  for (const [x, t] of [['oyligi qancha', 'uz'], ['Салом иш борми', 'kr'], ['русча билмайман умуман', 'kr'], ['22 ёшдаман, тажрибам йўқ', 'kr'], ['Здравствуйте, я по вакансии', 'ru'], ['сколько платите?', 'ru'], ['Можно завтра?', 'ru']]) assert.equal(rk.til(x), t, x);
  assert.equal(rk.til('👍', 'ru'), 'ru');
  assert.equal(rk.kirill('Yoshingiz nechada? Ha, o\'zingiz ayting'), 'Ёшингиз нечада? Ҳа, ўзингиз айтинг');
  for (const k of Object.keys(rk.GAP)) for (const t of ['uz', 'kr', 'ru']) { const s = rk.gap(k, t, { k: 'K', v: 'V', x: 'X' }); assert.ok(s && !/[{}]/.test(s), k + t); if (t !== 'uz') assert.doesNotMatch(s.replace(/HR|[KVX]/g, ''), /[a-z]/i, k + t); }
});

test('raqam: vakansiyada yo\'q maosh, soat va va\'da o\'tmaydi', async () => {
  const v = await M.Vacancy.findOne({ id: 'v1' }).lean(), c = await M.Client.findOne({ id: 'cl1' }), ok = (s, n) => rk.togri(s, v, c, [], n);
  for (const s of ['Maoshi 4–6 mln so\'m.', 'Oyiga 4 000 000 dan 6 000 000 gacha', '10:00 dan 22:00 gacha', 'Haftada 2 kun', 'от 4 до 6 млн']) assert.ok(ok(s), s);
  for (const s of ['Maoshi 10 mln', '4-8 mln so\'m', 'Oyiga 7 000 000', '9:00 dan boshlanadi', 'Bonus 500 ming', 'Siz ishga qabul qilindingiz!']) assert.ok(!ok(s), s);
  assert.ok(!ok('Ha, 10 million', '10 million deb yozing'), 'nomzodning soni faktga aylanmaydi');
});

test('boshlash: bitta narsa yetishmasa o\'sha so\'raladi, mos bo\'lsa vaqt, to\'g\'ri kelmasa hech narsa yozilmaydi', async () => {
  await rk.boshla('a1'); assert.equal((await app()).rek.state, 'ask'); assert.match(nomzodga()[0], /Rayhon[\s\S]*Rus tilida mehmon/);
  assert.equal(await rk.boshla('a1'), null, 'ikki marta boshlanmaydi'); assert.equal(sent.length, 1);
  const qayta = async f => { sent = []; await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } }); await f(); return rk.boshla('a1'); };
  await qayta(() => rus('Rus tili (erkin)')); assert.equal((await app()).rek.state, 'time'); assert.ok(tugma(sent[0]).length >= 4);
  await qayta(() => M.Candidate.updateOne({ id: 'k1' }, { $set: { age: 17 } })); const r = (await app()).rek; assert.equal(r.state, 'hr'); assert.match(r.why, /18 yosh/); assert.equal(sent.length, 0);
  await qayta(() => Promise.all([M.Candidate.updateOne({ id: 'k1' }, { $set: { age: 22 } }), M.Client.updateOne({ id: 'cl1' }, { $set: { 'hr.ai': '' } })])); assert.equal(sent.length, 0); assert.equal(await yoz('salom'), null, 'o\'chiq — eski yo\'l');
});

test('suhbat: javob -> vaqt tugmalari -> tugma -> suhbat belgilanadi', async () => {
  await rk.boshla('a1'); await yoz('ha erkin gapiraman', { fakt: { rus: 'erkin' } });
  assert.equal((await app()).rek.state, 'time'); const T = tugma(sent.at(-1)); assert.ok(T.length >= 4 && T.every(d => rk.CB_RE.test(d) && d.length <= 64));
  assert.equal((await rk.handleCallback({ data: T[1], chatId: 'begona' })).ok, false);
  const [x, y] = await Promise.all([rk.handleCallback({ data: T[1], chatId: 'k200' }), rk.handleCallback({ data: T[2], chatId: 'k200' })]);
  assert.ok(x.ok && y.ok); const I = await M.Interview.find({}).lean(); assert.equal(I.length, 1); assert.equal(I[0].status, 'scheduled'); assert.ok(I[0].confirmedAt);
  assert.equal((await app()).state, 'shortlisted'); assert.equal((await app()).rek.state, 'booked'); assert.equal((await M.Client.findOne({ id: 'cl1' })).credits, 3, 'o\'z arizachisi bepul');
});

test('vaqt matn bilan: soati aytilsa belgilanadi, model o\'zidan tanlasa avval so\'raladi, ro\'yxatda yo\'q raqam o\'tmaydi', async () => {
  await rus('Rus tili (erkin)'); await rk.boshla('a1');
  await yoz('100 ga', { vaqt: 99 }); assert.equal(await M.Interview.countDocuments({}), 0);
  await yoz('mayli', { vaqt: 1 }); assert.equal(await M.Interview.countDocuments({}), 0); assert.match(nomzodga().at(-1), /yozib qo'yaymi/); assert.equal(tugma(sent.at(-1)).length, 1);
  await yoz('ha', { vaqt: 1 }); assert.equal(await M.Interview.countDocuments({}), 1); assert.equal((await app()).rek.state, 'booked');
});

test('model shoshilsa ham sharti bajarilmagan odam suhbatga yozilmaydi', async () => {
  await rk.boshla('a1'); await yoz('ruscha umuman bilmayman, ertaga 15:00 da boraman', { fakt: { rus: 'yoq' }, vaqt: 1, javob: 'Yaxshi.' });
  const r = (await app()).rek; assert.equal(await M.Interview.countDocuments({}), 0); assert.equal(r.state, 'hr'); assert.match(r.why, /Rus tili/); assert.equal((await app()).state, 'new', 'rad etilmaydi');
  assert.match(nomzodga().at(-1), /HR'ga yetkazildi/);
  await yoz('qachon javob beradi?', { javob: '', hr_savol: 'Qachon javob beriladi?' }); assert.doesNotMatch(nomzodga().at(-1), /javoblaringiz HR'ga yetkazildi/, 'bir xil gap takrorlanmaydi');
});

test('«bo\'lsa yaxshi» talab to\'siq ham, savol ham emas', async () => {
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { 'hr.nice': ['lang'] } }); await rk.boshla('a1'); assert.equal((await app()).rek.state, 'time');
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { minExp: 2 } }); await M.Candidate.updateOne({ id: 'k1' }, { $set: { workNone: true } }); await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } }); await rk.boshla('a1'); assert.equal((await app()).rek.state, 'hr');
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { 'hr.nice': ['lang', 'exp'] } }); await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } }); await rk.boshla('a1'); assert.equal((await app()).rek.state, 'time');
});

test('«ask» rejimida AI vaqt bermaydi, chaqirishni HR bosadi', async () => {
  await rus('Rus tili (erkin)'); await M.Application.updateOne({ id: 'a1' }, { $set: { src: '' } }); await M.Client.updateOne({ id: 'cl1' }, { $set: { 'hr.ai': 'ask' } }); await rk.boshla('a1');
  assert.equal((await app()).rek.state, 'ready'); assert.equal(await M.Interview.countDocuments({}), 0); assert.equal(tugma(sent[0]).length, 0);
  await yoz('ertaga 11 da boraman', { vaqt: 1 }); assert.equal(await M.Interview.countDocuments({}), 0);
  assert.doesNotMatch(rk.korin(await app(), false).turns.map(x => x.m).join(' '), /998/);
});

test('bilmagan savol HR\'ga: javobi nomzodga ketadi va keyingi safar AI biladi', async () => {
  await rk.boshla('a1'); await yoz('yotoqxona bormi, raqamim +998 90 111 22 33', { javob: '', hr_savol: 'Yotoqxona bormi?' });
  assert.match(nomzodga().at(-1), /HR'dan so'rayman[\s\S]*Rus tilida/); assert.doesNotMatch(JSON.stringify(SOROV.at(-1)), /111 22 33|Karimova/, 'telefon va ism modelga bormaydi');
  const client = await M.Client.findOne({ id: 'cl1' }); await rk.hrJavob({ client, appId: 'a1', i: 0, text: 'Ha, bepul yotoqxona bor' });
  assert.match(nomzodga().at(-1), /bepul yotoqxona/); await assert.rejects(rk.hrJavob({ client, appId: 'a1', i: 0, text: 'x' }), /berilgan/);
  await yoz('rahmat', {}); assert.match(SOROV.at(-1).system, /bepul yotoqxona/);
});

test('voz kechish, odam so\'rash, model yiqilishi va yopilgan o\'rin', async () => {
  await rk.boshla('a1'); await yoz('odam bilan gaplashsam', { holat: 'odam_soradi' }); assert.match((await app()).rek.why, /Odam bilan/);
  JAVOB = new Error('503'); const r = await rk.xabar({ cand: await k1(), text: 'salom' }); assert.equal(r.xato, true); assert.match(nomzodga().at(-1), /yetkazdim/); assert.equal((await app()).rek.turns.at(-2).t, 'salom');
  await yoz('boshqa ish topdim', { holat: 'voz_kechdi' }); assert.equal((await app()).rek.state, 'quit');
  await yoz('fikrim o\'zgardi, kelaman', { fakt: { rus: 'erkin' } }); assert.equal((await app()).rek.state, 'time', 'qaytib yozsa davom etadi');
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { status: 'closed' } }); await yoz('ertaga 11', { vaqt: 1 }); assert.equal(await M.Interview.countDocuments({}), 0);
});

test('eslatma bir marta, 2 kundan keyin HR ro\'yxatiga', async () => {
  await rk.boshla('a1'); const kun = new Date(); kun.setUTCHours(7, 0, 0, 0); await M.Application.updateOne({ id: 'a1' }, { $set: { 'rek.lastAt': new Date(+kun - 4 * 36e5) } });
  assert.equal((await rk.tick(kun)).n, 1); assert.equal((await rk.tick(kun)).n, 0); assert.equal(nomzodga().length, 2);
  await rk.tick(new Date(+kun + 50 * 36e5)); assert.match((await app()).rek.why, /Javob bermadi/);
});

test('Claude sxemasi: nullable qolmaydi, hamma maydon majburiy', () => {
  const s = ai.jsonSchema(rk.SXEMA); assert.doesNotMatch(JSON.stringify(s), /nullable/); assert.deepEqual(s.required, Object.keys(rk.SXEMA.properties)); assert.equal(s.additionalProperties, false); assert.equal(s.properties.fakt.additionalProperties, false);
  assert.deepEqual(s.properties.vaqt, { anyOf: [{ type: 'integer' }, { type: 'null' }] });
});

test('vaqt so\'ralsa va\'da berilmaydi; yozuv va quruq «Yaxshi» kod bilan tuzatiladi', async () => {
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { age: 17 } }); await rk.boshla('a1');
  await yoz('эртага 11 да борсам бўладими', { vaqt: 0, javob: 'Yaxshi.' }); assert.match(nomzodga().at(-1), /HR белгилайди/); assert.doesNotMatch(nomzodga().at(-1), /[a-z]/, 'faqat HR lotinda');
  await yoz('майли кутаман', { javob: 'Yaxshi.' }); assert.equal(nomzodga().at(-1), 'Тушунарли.');
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { age: 22, languages: ['Rus tili (erkin)'] } }); await yoz('ertaga 23 da borsam', { vaqt: 0, soat: 23 }); assert.match(nomzodga().at(-1), /Bu vaqtda suhbat/);
  await yoz('kechroq bo\'ladimi, 3 larda', { vaqt: 0, soat: 15, javob: 'Ha, soat 15 da bo\'sh vaqtlar bor.' }); assert.match(nomzodga().at(-1), /^Shu soatda bo'sh kunlar bor/); assert.ok(tugma(sent.at(-1)).length >= 2 && tugma(sent.at(-1)).every(d => new Date(parseInt(d.split(':')[2], 36) * 60000 + 5 * 3600000).getUTCHours() === 15));
  await yoz('qachon borsam bo\'ladi', { vaqt: 0 }); assert.match(nomzodga().at(-1), /qulay vaqtni tanlang/); assert.ok(tugma(sent.at(-1)).length >= 4 && tugma(sent.at(-1)).length <= 8);
  await yoz('сколько платите', { javob: 'Zarplata ot 4 do 6 mln', matn: 'Зарплата от 4 до 6 млн' }); assert.match(nomzodga().at(-1), /^Зарплата от 4 до 6 млн/);
  await yoz('forma va ovqat bormi', { javob: 'Ovqat beriladi. Forma haqida ma\'lumot yo\'q.', hr_savol: 'Forma beriladimi?' }); assert.match(nomzodga().at(-1), /^Ovqat beriladi\. Buni aniq bilmayman/);
  await yoz('yotoqxona bormi', { javob: 'Yotoqxona berilmaydi.', hr_savol: 'Yotoqxona bormi?' }); assert.match(nomzodga().at(-1), /^Buni aniq bilmayman/);
  await yoz('yotoqxona bormi', { javob: 'Yotoqxona berilmaydi.' }); assert.match(nomzodga().at(-1), /^Buni aniq bilmayman/); assert.equal((await app()).rek.ask.at(-1).q, 'yotoqxona bormi');
});

test('tajribasi yozilmagan odamdan so\'raladi, «ishlamaganman» desa HR\'ga', async () => {
  await rus('Rus tili (erkin)'); await M.Vacancy.updateOne({ id: 'v1' }, { $set: { minExp: 1 } }); await rk.boshla('a1');
  assert.equal((await app()).rek.need, 'exp'); assert.match(nomzodga()[0], /«Ofitsiant» bo'lib ishlaganmisiz/);
  await yoz('2 yil ishlaganman', { fakt: { tajriba_oy: 24 } }); assert.equal((await app()).rek.state, 'time');
  await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } }); await rk.boshla('a1'); await yoz('yo\'q, ishlamaganman', { fakt: { tajriba_oy: 0 } }); assert.equal((await app()).rek.state, 'hr'); assert.match((await app()).rek.why, /tajriba/i);
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { workNone: true } }); sent = []; await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } }); await rk.boshla('a1'); assert.equal((await app()).rek.state, 'hr'); assert.equal(sent.length, 0);
});

test('e\'londa yo\'q talab modelga aytiladi, bor talab aytilmaydi', async () => {
  const yozuv = async set => { await M.Vacancy.updateOne({ id: 'v1' }, { $set: set }); await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } }); await rk.boshla('a1'); await yoz('tajribam yo\'q, bo\'ladimi', {}); return (SOROV.at(-1).system.split('VAKANSIYA:\n')[1].match(/"e'londa talab qilinmagan": "([^"]*)"/) || [])[1] || ''; };
  assert.match(await yozuv({ requirements: [], minExp: null, minAge: null, maxAge: null }), /^tajriba, yosh.*, til bilish$/);
  const s = await yozuv({ requirements: ['Rus tilini bilish'], minExp: 1, minAge: 20 }); assert.doesNotMatch(s, /tajriba|yosh|til/);
});

test('boshlang\'ich rus tili so\'ralgan ishga «ozgina bilaman» mos; kirill o\'zbekcha savol ruschaga o\'tib ketmaydi', async () => {
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { requirements: ['Rus tili — boshlang\'ich daraja'], minExp: null, minAge: null } }); await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } });
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { languages: [], age: 22 } }); await rk.boshla('a1'); await yoz('ozgina bilaman', { fakt: { rus: 'ozgina' } }); assert.notEqual((await app()).rek.state, 'hr');
  await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } }); await rk.boshla('a1'); await yoz('bilmayman', { fakt: { rus: 'yoq' } }); assert.equal((await app()).rek.state, 'hr');
  assert.equal(rk.til('стажировка пулликми', 'kr'), 'kr'); assert.equal(rk.til('стажировка пулликми', 'uz'), 'kr'); assert.equal(rk.til('форма бепул', 'kr'), 'kr'); assert.equal(rk.til('а когда можно прийти', 'kr'), 'ru'); assert.equal(rk.til('Здравствуйте', 'uz'), 'ru');
});

// ── AI bo'limi (2026-12-28) ──
const qaytadan = async () => { sent = []; await M.Application.updateOne({ id: 'a1' }, { $unset: { rek: 1 } }); };
test('kompaniyaning o\'z savoli oxirida so\'raladi, javobi saqlanadi va suhbat davom etadi', async () => {
  await rus('Rus tili (erkin)'); await M.Vacancy.updateOne({ id: 'v1' }, { $set: { 'hr.savol': [{ id: 's1', q: 'Oxirgi ishingizdan nega ketgansiz?', ru: 'Почему ушли с прошлой работы?' }] } });
  await rk.boshla('a1'); assert.match(nomzodga()[0], /nega ketgansiz/); assert.equal((await app()).rek.need, 'oz');
  await yoz('restoran yopildi', { oz_javob: 'Restoran yopilgan' }); const r = (await app()).rek; assert.equal(r.state, 'time'); assert.equal(r.facts.oz.s1, 'Restoran yopilgan');
});
test('HR suhbatni olsa AI jim turadi; HR «mos» desa talab to\'siq bo\'lmaydi', async () => {
  await rk.boshla('a1'); await M.Application.updateOne({ id: 'a1' }, { $set: { 'rek.odam': new Date(), 'rek.state': 'hr' } }); sent = []; SOROV = [];
  await yoz('ertaga borsam bo\'ladimi'); assert.equal(nomzodga().length, 0); assert.equal(SOROV.length, 0, 'model chaqirilmaydi'); assert.equal((await app()).rek.turns.at(-1).t, 'ertaga borsam bo\'ladimi', 'xabar yo\'qolmaydi');
  assert.equal(rk.korin(await app(), true).odam, 1);
  await qaytadan(); await rus('Rus tili (bilmayman)'); await M.Vacancy.updateOne({ id: 'v1' }, { $set: { minExp: 5 } }); await rk.boshla('a1');
  const a = { ...(await app()) }; a.rek = { ...(a.rek || {}), mos: new Date() }; const v = await M.Vacancy.findOne({ id: 'v1' }).lean(), client = await M.Client.findOne({ id: 'cl1' });
  const k = await rk.qadam({ a, c: await k1(), v, client, f: {}, t: 'uz', now: new Date() }); assert.notEqual(k.state, 'hr');
});
test('yetarli mos odam topilsa yangi suhbat ochilmaydi, HR qo\'lda boshlatsa ochiladi', async () => {
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { 'hr.aiLim': 1 } }); await M.Application.create({ id: 'a2', agencyId: A, clientId: 'cl1', vacancyId: 'v1', candidateId: 'k9', src: 'own', state: 'new', rek: { state: 'ready' } });
  assert.equal(await rk.boshla('a1'), null); assert.equal(sent.length, 0); await rk.boshla('a1', { qol: true }); assert.ok(sent.length);
});
test('sinov suhbati haqiqiy dvigateldan o\'tadi, lekin bazaga yozilmaydi va hech kimga ketmaydi', async () => {
  const kn = require('../src/services/rekKonsol'), v = await M.Vacancy.findOne({ id: 'v1' }).lean(), client = await M.Client.findOne({ id: 'cl1' });
  const b = await kn.sinov({ client, v, kim: { yosh: 22, rus: '' } }); assert.equal(b.chiq.length, 1); assert.match(b.chiq[0].t, /Rus tilida/);
  JAVOB = { fakt: { rus: 'erkin' } }; const r = await kn.sinov({ client, v, kim: { yosh: 22, rus: '' }, holat: JSON.parse(JSON.stringify(b.rek)), text: 'erkin gaplashaman' }); assert.equal(r.rek.state, 'time'); assert.ok(r.chiq[0].kb.length);
  JAVOB = { hr_savol: 'Yotoqxona bormi?', javob: 'Bilmayman' }; assert.ok((await kn.sinov({ client, v, kim: { yosh: 22 }, holat: b.rek, text: 'yotoqxona bormi' })).savol);
  assert.equal(sent.length, 0); assert.equal(await M.Application.countDocuments({}), 1); assert.ok(!(await app()).rek?.state); assert.equal(await M.Interview.countDocuments({}), 0);
  assert.equal((await kn.sinov({ client, v, kim: { yosh: 16 } })).rek.state, 'hr', '18 yoshga to\'lmagan');
  const R = await kn.tekshir({ client, v }); assert.equal(R.length, 8); assert.ok(R.every(x => typeof x.ok === 'boolean' && x.izoh)); assert.equal(sent.length, 0);
});
test('buyruq: model faqat tarjima qiladi, to\'liq bo\'lmasa «tushunmadim»', async () => {
  const kn = require('../src/services/rekKonsol'), vaks = [{ id: 'v1', nom: 'Ofitsiant' }, { id: 'v2', nom: 'Oshpaz' }], B = async j => { JAVOB = j; return kn.buyruq({ text: 'x', vaks, agencyId: A }); };
  assert.deepEqual((await B({ amal: 'bilim', vakansiya: [2, 2, 9], savol: 'Avans bormi?', javob: 'Bor' })).z, ['v2']);
  assert.equal((await B({ amal: 'bilim', vakansiya: [1], savol: 'Avans bormi?', javob: null })).amal, 'tushunmadim');
  assert.equal((await B({ amal: 'limit', vakansiya: [], son: 9999 })).amal, 'tushunmadim'); assert.equal((await B({ amal: 'ochirib_tashla', vakansiya: [] })).amal, 'tushunmadim');
  assert.doesNotMatch(JSON.stringify(SOROV.at(-1).messages), /Aziza|998/);
});
test('buyruq: nomzod ustidagi ish — sana, soat va guruh tozalanadi, matnsiz xabar o\'tmaydi, begona son belgilanadi', async () => {
  const kn = require('../src/services/rekKonsol'), vaks = [{ id: 'v1', nom: 'Ofitsiant' }, { id: 'v2', nom: 'Oshpaz' }], now = new Date('2026-12-28T12:00:00Z'), B = async (j, o = {}) => { JAVOB = { vakansiya: [], ...j }; return kn.buyruq({ text: 'Jasurni shanba 14:00 ga chaqir', vaks, agencyId: A, now, ...o }); }, kim = { ism: ['Jasur', ''], ochiq: false, guruh: null, kun: null };
  const c = await B({ amal: 'chaqir', kim, sana: '2027-01-02', soat: '14:00' }); assert.deepEqual([c.kim.ism, c.sana, c.soat, c.kim.guruh], [['Jasur'], '2027-01-02', '14:00', '']); assert.match(SOROV.at(-1).messages[0].content, /2026-12-28 dushanba \(bugun\)[^\n]*2027-01-02 shanba/);
  const y = await B({ amal: 'chaqir', kim: { ...kim, guruh: 'hammasi', kun: 'ertaga' }, sana: '2031-01-01', soat: '25:70' }); assert.deepEqual([y.sana, y.soat, y.kim.guruh, y.kim.kun], ['', '', '', '']);
  assert.equal((await B({ amal: 'xabar', kim, xabar_uz: null })).amal, 'tushunmadim'); assert.deepEqual((await B({ amal: 'xabar', kim, xabar_uz: 'Salom, {ism}! 14:00 da 3 ta rasm olib keling' })).shubha, [3]);
  await B({ amal: 'xabar', kim, xabar_uz: 'Salom' }, { oldin: 'Eski matn', ochiq: true }); assert.match(SOROV.at(-1).messages[0].content, /EKRANDA NOMZOD OCHIQ\nOLDINGI XABAR/); assert.equal((await B({ amal: 'rad', kim })).sabab, 'other');
  // «Hostessga ariza topshirganlarni 100 ballda bahola»: guruh — hamma, umumiy baho; bitta narsani tekshirish 100 ballik baho emas
  const h = await B({ amal: 'topshiriq', vakansiya: [1], kim: { ...kim, ism: [], guruh: 'hamma' }, ball: null }, { text: 'Hostessga ariza topshirganlarni 100 ball shkala bo\'yicha baholab chiq' }); assert.deepEqual([h.kim.guruh, h.z, h.ball], ['hamma', ['v1'], true]);
  assert.equal((await B({ amal: 'topshiriq', kim, ball: false }, { text: 'Rus tilini baholab ber' })).ball, false); assert.equal((await B({ amal: 'topshiriq', kim, ball: true })).ball, true);
});
test('lavozimi noma\'lum («boshqa», nomi yozilmagan) odam «boshqa lavozim qidiryapti» deb chetga chiqmaydi', async () => {
  const v = await M.Vacancy.findOne({ id: 'v1' }).lean(), c = await k1(), W = (r, d) => JSON.stringify(rk.qaror({ ...c, role: r, desiredPosition: d, workRaw: [], workHistory: [] }, v, {}).no);
  assert.doesNotMatch(W('boshqa', ''), /Boshqa lavozim/); assert.doesNotMatch(W('', ''), /Boshqa lavozim/); assert.match(W('oshpaz', 'Oshpaz'), /Boshqa lavozim qidiryapti: Oshpaz/);
});
test('ro\'yxatda yo\'q ish («Ranner»): shu ishni qidirgan odam mos, tajribasi hisoblanadi, boshqa ish qidirgani sizga o\'tadi', async () => {
  const v = { ...await M.Vacancy.findOne({ id: 'v1' }).lean(), role: 'boshqa', title: 'Ranner (ovqat tashuvchi)', minExp: 1, requirements: ['Kamida 1 yil tajriba'], hr: {} }, c = await k1(), Q = (r, d, f = {}) => JSON.stringify(rk.qaror({ ...c, role: r, desiredPosition: d, workRaw: [], workHistory: [], workNone: false }, v, {}, f).no);
  assert.doesNotMatch(Q('boshqa', 'Раннер'), /Boshqa lavozim/); assert.doesNotMatch(Q('boshqa', ''), /Boshqa lavozim/); assert.match(Q('oshpaz', 'Oshpaz'), /Boshqa lavozim qidiryapti: Oshpaz/);
  assert.doesNotMatch(Q('boshqa', 'Ranner', { tajriba_oy: 30 }), /tajriba/i);
});

// ── Vazifa bir marta beriladi (2-variant, 2026-12-28) ──
const tayyor = async (o = {}) => { await rus('Rus tili (erkin)'); await M.Application.updateOne({ id: 'a1' }, { $set: o }); await rk.boshla('a1'); return tugma(sent.at(-1)); };

test('TalentHub nomzodi vaqtni o\'zi tanlaydi, lekin chaqirishni HR tasdiqlaydi; tanlangan vaqt boshqaga taklif qilinmaydi', async () => {
  const T = await tayyor({ src: '' }); assert.match(nomzodga()[0], /HR tasdiqlagach/); assert.equal((await app()).rek.state, 'time');
  const r = await rk.handleCallback({ data: T[0], chatId: 'k200' }); assert.ok(r.edit); const a = await app();
  assert.equal(a.rek.state, 'ready'); assert.ok(a.rek.wish > new Date()); assert.equal(a.state, 'new'); assert.equal(await M.Interview.countDocuments({}), 0); assert.match(nomzodga().at(-1), /kelib yurmang/);
  await yoz('rahmat', {}); assert.equal(+(await app()).rek.wish, +a.rek.wish, 'yana yozsa tanlovi yo\'qolmaydi');
  await M.Candidate.create({ id: 'k2', restaurantId: A, fullName: 'Bek', role: 'ofitsiant', desiredPosition: 'Ofitsiant', age: 25, tgChatId: 'k300', tgState: 'linked', jobStatus: 'active', shift: 'ikkalasi', languages: ['Rus tili (erkin)'] });
  await M.Application.create({ id: 'a2', agencyId: A, clientId: 'cl1', vacancyId: 'v1', candidateId: 'k2', src: '', state: 'new' }); await rk.boshla('a2');
  const T2 = tugma(sent.filter(x => x.chat === 'k300').at(-1)); assert.ok(T2.length && !T2.some(d => d.split(':')[2] === T[0].split(':')[2]));
  await yoz('boshqa vaqt bo\'ladimi', { vaqt: 0 }); assert.equal((await app()).rek.state, 'time'); assert.equal((await app()).rek.wish, null);
});

test('vakansiyaning o\'z suhbat vaqti kompaniyanikidan ustun', async () => {
  await M.Vacancy.updateOne({ id: 'v1' }, { $set: { 'hr.vaqt': { days: [1, 2, 3, 4, 5, 6, 7], from: '14:00', to: '16:00' } } });
  for (const d of await tayyor()) { const h = (new Date(parseInt(d.split(':')[2], 36) * 6e4).getUTCHours() + 5) % 24; assert.ok(h >= 14 && h < 16, String(h)); }
});

test('HR «mos» desa AI darrov vaqt taklif qiladi, oldin yozilmagan bo\'lsa salomlashadi', async () => {
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { languages: ['Rus tili (bilmayman)'], rawText: 'Rus tilini bilishi: bilmayman' } }); await rk.boshla('a1');
  assert.equal((await app()).rek.state, 'hr'); assert.equal(sent.length, 0);
  const r = await rk.davom('a1', { mos: true }); assert.equal(r.h, 'time'); assert.match(nomzodga()[0], /Rayhon/); assert.ok(tugma(sent[0]).length);
});

test('ikkita eslatma: 3 soatdan keyin va ertasi kuni, keyin «Javob bermadi»', async () => {
  await rk.boshla('a1'); const kun = new Date(); kun.setUTCHours(7, 0, 0, 0); const last = new Date(kun - 4 * 36e5), qo = s => M.Application.updateOne({ id: 'a1' }, { $set: s });
  await qo({ 'rek.lastAt': last }); sent = []; await rk.tick(kun); assert.equal(nomzodga().length, 1); await rk.tick(kun); assert.equal(nomzodga().length, 1);
  await rk.tick(new Date(+kun + 24 * 36e5)); assert.equal(nomzodga().length, 2); await rk.tick(new Date(+kun + 25 * 36e5)); assert.equal(nomzodga().length, 2);
  await rk.tick(new Date(+kun + 50 * 36e5)); assert.equal((await app()).rek.why, 'Javob bermadi'); assert.equal(nomzodga().length, 2);
});

test('ovozli xabar: AI yozib yuborishni so\'raydi, HR yozishayotgan bo\'lsa jim', async () => {
  await rk.boshla('a1'); sent = []; assert.equal(await rk.ovozli('k200'), true); assert.match(nomzodga()[0], /yozib yuboring/);
  await M.Application.updateOne({ id: 'a1' }, { $set: { 'rek.odam': new Date() } }); assert.equal(await rk.ovozli('k200'), false); assert.equal(await rk.ovozli('begona'), false);
});

test('zaxira: tasdiqlamagan odam vaqti keyingi mos odamga bir marta taklif qilinadi, ikkalasi ham qabul qilinadi', async () => {
  await tayyor(); const now = new Date(); now.setUTCHours(6, 0, 0, 0); const at = new Date(+now + 10 * 36e5);
  await M.Interview.create({ id: 'i9', agencyId: A, clientId: 'cl1', candidateId: 'kx', shortlistId: 's', vacancyId: 'v1', mode: 'fixed', status: 'scheduled', at, offeredAt: new Date(+now - 5 * 36e5), slots: [] });
  sent = []; assert.equal(await rk.zaxira(now), 0, 'ruxsatsiz ishlamaydi'); await M.Vacancy.updateOne({ id: 'v1' }, { $set: { 'hr.zaxira': true } });
  assert.equal(await rk.zaxira(now), 1); assert.equal(await rk.zaxira(now), 0); const T = tugma(sent.at(-1)); assert.equal(T.length, 1); assert.match(nomzodga().at(-1), /bo'shashi mumkin/);
  if (at > new Date(Date.now() + 36e5)) { await rk.handleCallback({ data: T[0], chatId: 'k200' }); assert.equal(await M.Interview.countDocuments({ at, status: { $in: ['scheduled', 'confirmed'] } }), 2); }
});

test('kunlik xabar: ertalab va kechqurun bir martadan, gap bo\'lmasa yuborilmaydi', async () => {
  const n = new Date(); n.setUTCHours(13, 5, 0, 0); assert.equal(await rk.xabarnoma(n), 0); await M.Client.updateOne({ id: 'cl1' }, { $set: { 'hr.aiXab': '' } });
  const at = new Date(+n + 20 * 36e5); await M.Interview.create({ id: 'i8', agencyId: A, clientId: 'cl1', candidateId: 'k1', shortlistId: 's', vacancyId: 'v1', mode: 'fixed', status: 'scheduled', at, offeredAt: n, slots: [] });
  sent = []; assert.equal(await rk.xabarnoma(n), 1); assert.match(sent[0].text, /Ertaga suhbatga 1 kishi keladi:\n14:05 Aziza \(hali tasdiqlamagan\)/); assert.equal(await rk.xabarnoma(n), 0); assert.equal(await rk.xabarnoma(new Date(+n - 2 * 36e5)), 0);
});
