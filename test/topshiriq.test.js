// ── Topshiriq (services/topshiriq): savollar bittadan, mavhum javob aniqlashtiriladi, model yiqilsa ham suhbat tugaydi va HR natijani oladi ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, tp, rk, ai, ask, sent = [], mid = 0, N = [], SOROV = [];
const A = 'agTP', H = 3600e3, Q = [{ nom: 'Kutib olish', q: 'Mehmonni qanday kutib olasiz?', ru: 'Как встретите гостя?' }, { nom: 'Rus tili', q: 'Гость просит меню. Что ответите?', til: 'rus' }, { nom: 'Norozi mehmon', q: 'Mehmon norozi bo\'lsa nima qilasiz?', ru: 'Что сделаете, если гость недоволен?' }];
const j = (javoblar, x = {}) => ({ javoblar, aniqlashtir: null, javob: 'Rahmat.', holat: 'suhbat', hr_savol: null, ...x });
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } }); await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Application', 'Restaurant', 'Shortlist', 'Interview', 'Ask']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram'); tg.sendMessage = async (tok, chat, text) => { if (chat === 'yopiq') throw Error('blocked'); sent.push({ chat, text }); return { message_id: ++mid }; }; tg.platformToken = () => 'x';
  // Navbatdagi javoblar: xulosa so'rovi alohida
  ai = require('../src/services/ai'); ai.isConfigured = () => true;
  ai.complete = async o => { SOROV.push(o); if (o.schema === tp.XS) return { javoblar: [], xulosa: 'Mehmonni kutib oladi.' }; const x = N.shift(); if (!x) throw Error('model yiqildi'); return x; };
  tp = require('../src/services/topshiriq'); rk = require('../src/services/rekruter'); ask = require('../src/services/ask');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });
beforeEach(async () => {
  sent = []; N = []; SOROV = []; await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', status: 'active', tgChatId: 'c100', credits: 3, hr: { on: true, ai: '' } });
  await M.Vacancy.create({ id: 'v1', agencyId: A, clientId: 'cl1', title: 'Xostess', role: 'xostess', schedule: '2/2, 10:00-22:00', salaryFrom: 4e6, status: 'open', perks: ['food'] });
  await M.Candidate.create({ id: 'k1', restaurantId: A, fullName: 'Aziza Karimova', phone: '+998901112233', role: 'xostess', age: 22, tgChatId: 'k200', tgState: 'linked', jobStatus: 'active' });
  await M.Application.create({ id: 'a1', agencyId: A, clientId: 'cl1', vacancyId: 'v1', candidateId: 'k1', src: 'own', state: 'new' });
});
const client = () => M.Client.findOne({ id: 'cl1' }), app = () => M.Application.findOne({ id: 'a1' }).lean(), vaz = async () => (await app()).rek.vaz, oxirgi = () => sent.filter(x => x.chat === 'k200').at(-1).text;
const ber = async (x = {}) => tp.ber({ client: await client(), appId: 'a1', matn: 'Bilib ol', nom: 'Kutib olish', Q, ...x }), yoz = async (text, ...J) => { N.push(...J); return tp.xabar({ cand: await M.Candidate.findOne({ id: 'k1' }), text }); };

test('savollar bittadan beriladi, oxirida xulosa va HR qarori', async () => {
  await ber(); assert.match(oxirgi(), /Rayhon[\s\S]*3 ta qisqa savolim[\s\S]*kutib olasiz/); assert.doesNotMatch(oxirgi(), /меню/);
  await assert.rejects(ber(), /gaplashyapti/);
  await yoz('Salom beraman', j([{ n: 1, javob: 'Salom beradi' }])); assert.match(oxirgi(), /rus tilida javob yozing:\nГость просит меню/);
  await yoz('Вот меню', j([{ n: 2, javob: 'Ruscha javob yozdi' }])); assert.match(oxirgi(), /norozi/);
  await yoz('uzr sorayman', j([{ n: 3, javob: 'Uzr so\'raydi' }])); assert.match(oxirgi(), /HR/);
  const a = await app(); assert.equal(a.rek.vaz.h, 'tayyor'); assert.equal(a.rek.vaz.x, 'Mehmonni kutib oladi.'); assert.deepEqual([a.rek.state, a.rek.why], ['hr', 'Topshiriq bajarildi']); assert.equal(a.state, 'new', 'AI rad etmaydi');
  assert.equal(await yoz('yana salom'), null, 'tugagach odatdagi yo\'l'); assert.ok(!SOROV.some(o => JSON.stringify(o.messages).includes('Karimova')), 'ism modelga bormaydi');
});

test('mavhum javob bir marta aniqlashtiriladi, ikkinchisida o\'zi yoziladi', async () => {
  await ber(); await yoz('ha', j([], { aniqlashtir: 'Aynan nima deysiz?' })); assert.match(oxirgi(), /Aynan nima deysiz\?/); assert.equal((await vaz()).i, 0);
  await yoz('bilmadim', j([], { aniqlashtir: 'Yana aniqroq?' })); assert.match(oxirgi(), /меню/); assert.equal((await vaz()).Q[0].a, 'bilmadim');
});

test('model yiqilsa ham suhbat to\'xtamaydi; nomzod savoli HR\'ga o\'tadi', async () => {
  await ber(); await yoz('Salom beraman'); assert.equal((await vaz()).Q[0].a, 'Salom beraman'); assert.match(oxirgi(), /меню/);
  await yoz('Yotoqxona bormi?'); const a = await app(); assert.equal(a.rek.vaz.i, 1); assert.equal(a.rek.vaz.Q[1].a, ''); assert.equal(a.rek.ask.length, 1); assert.match(oxirgi(), /меню/);
  await yoz('То\'lov 10 million?', j([], { javob: 'Maoshi 10 mln.' })); assert.doesNotMatch(oxirgi(), /10 mln/, 'manbasiz son ketmaydi');
});

test('voz kechsa yoki odam so\'rasa darrov HR\'ga', async () => {
  await ber(); await yoz('ish topdim', j([], { holat: 'voz_kechdi' })); let a = await app(); assert.equal(a.rek.state, 'quit'); assert.equal(a.rek.vaz.h, 'tayyor'); assert.match(a.rek.vaz.x, /xohlamasligini/);
  await ber(); await yoz('odam kerak', j([], { holat: 'odam_soradi' })); a = await app(); assert.equal(a.rek.why, 'Odam bilan gaplashmoqchi');
});

test('suhbatga chaqirilgan odam bilan ham ishlaydi, holati buzilmaydi; oldingi natija saqlanadi', async () => {
  await M.Application.updateOne({ id: 'a1' }, { $set: { state: 'shortlisted' } }); await ber({ Q: Q.slice(0, 1) }); assert.match(oxirgi(), /bitta savolim/);
  await yoz('Kulib', j([{ n: 1, javob: 'Kulib kutadi' }])); assert.equal((await app()).state, 'shortlisted');
  await ber({ Q: Q.slice(2) }); const v = await vaz(); assert.deepEqual(v.eski, [{ nom: 'Kutib olish', a: 'Kulib kutadi' }]);
});

test('eslatma ikki marta, keyin bori HR\'ga; to\'xtatilsa hech narsa ketmaydi', async () => {
  await ber(); await yoz('Salom', j([{ n: 1, javob: 'Salom beradi' }])); const n0 = sent.length, t0 = +(await app()).rek.lastAt;
  await tp.tick(new Date(t0 + 4 * H)); await tp.tick(new Date(t0 + 5 * H)); assert.equal(sent.length, n0 + 1); await tp.tick(new Date(t0 + 23 * H)); await tp.tick(new Date(t0 + 30 * H)); assert.equal(sent.length, n0 + 2);
  await tp.tick(new Date(t0 + 49 * H)); const v = await vaz(); assert.equal(v.h, 'jim'); assert.match(v.x, /1 ta savolga/); assert.equal((await app()).rek.why, 'Javob bermadi');
  await ber(); await tp.holat(await app(), 'toxta'); assert.equal((await vaz()).h, 'toxta'); assert.equal(await yoz('salom'), null);
});

const QO = Q.map(x => ({ ...x, ov: 1 })), ovoz = async (duration = 14, sana = new Date(Date.now() + 5000), fid = 'f' + mid++) => tp.ovozJ({ cand: await M.Candidate.findOne({ id: 'k1' }), voice: { file_id: fid, duration }, sana });

test('ovozli javob: ovozning o\'zi saqlanadi, model chaqirilmaydi, HR eshitadi', async () => {
  await ber({ Q: QO }); assert.match(oxirgi(), /Bu savolga ovozli xabar yuborib javob bering:\nMehmonni/);
  await ovoz(14, undefined, 'F1'); assert.match(oxirgi(), /^Rahmat\.\n\nBu savolga rus tilida, ovozli xabar/);
  await ovoz(1); assert.match(oxirgi(), /juda qisqa/); await ovoz(9); await ovoz(21); const a = await app(), z = a.rek.vaz;
  assert.equal(z.h, 'tayyor'); assert.equal(SOROV.length, 0); assert.match(z.x, /Hamma savolga ovozli/); assert.deepEqual(z.Q.map(q => q.ovz[0].d), [14, 9, 21]);
  assert.equal(tp.ovozF(a, z.Q[0].ovz[0].id), 'F1'); assert.equal(tp.ovozF(a, 'yoq'), '');
  const k = rk.korin(a, true).vaz; assert.equal(k.Q[0].ovz[0].k, `topshiriq/a1/${z.Q[0].ovz[0].id}`); assert.ok(!JSON.stringify(k).includes('F1')); assert.equal(rk.korin(a, false).vaz.Q[0].ovz[0].k, k.Q[0].ovz[0].k, 'chaqirmasdan oldin ham eshitiladi');
  await ber({ Q: Q.slice(2) }); assert.equal(tp.ovozF(await app(), z.Q[0].ovz[0].id), 'F1', 'oldingi ovoz ham eshitiladi');
});

test('kontakti yopiq nomzoddan telefoni ovoz bilan so\'ralmaydi', async () => {
  await M.Application.updateOne({ id: 'a1' }, { $set: { src: '' } }); const q = [{ nom: 'Tel', q: 'Telefon raqamingizni ayting', ru: 'Скажите ваш номер', ov: 1 }];
  await assert.rejects(ber({ Q: q }), /ovozli javob olib bo'lmaydi/); assert.equal(sent.length, 0); await ber({ Q: [{ nom: 'Rus tili', q: 'Гость звонит по телефону. Что вы скажете?', til: 'rus', ov: 1 }] }); assert.equal(sent.length, 1);
});

test('ovoz o\'rniga yozsa: bir marta ovozi so\'raladi, bo\'lmasa yozgani olinadi', async () => {
  await ber({ Q: QO }); await yoz('Salom beraman', j([{ n: 1, javob: 'Salom beradi' }])); assert.match(oxirgi(), /ovozli xabar qilib yuboring/); assert.equal((await vaz()).i, 0);
  await yoz('yo\'q, iloji yo\'q'); let z = await vaz(); assert.equal(z.Q[0].a, 'Salom beradi'); assert.equal(z.i, 1); assert.equal(z.h, 'gap', 'voz kechish emas');
  await yoz('Вот меню', j([{ n: 2, javob: 'Ruscha yozdi' }])); await ovoz(12); z = await vaz(); assert.equal(z.Q[1].a, 'Ruscha yozdi'); assert.equal(z.Q[1].ovz.length, 1); assert.equal(z.i, 2);
  await ovoz(8, new Date(Date.now() - 20e3)); z = await vaz(); assert.equal(z.Q[1].ovz.length, 2, 'ketma-ket ikkinchi ovoz oldingi javobga qo\'shiladi'); assert.equal(z.i, 2);
});

test('yozma savolga ovoz yuborsa ham javob yo\'qolmaydi, xulosa ovozni o\'ylab topmaydi', async () => {
  await ber(); await ovoz(10); await yoz('Вот меню', j([{ n: 2, javob: 'Ruscha yozdi' }])); await yoz('uzr', j([{ n: 3, javob: 'Uzr so\'raydi' }]));
  const z = await vaz(); assert.equal(z.Q[0].a, 'Ovozli javob berdi'); assert.match(z.x, /kutib oladi\. 1 ta savolga ovozli/); assert.match(SOROV.at(-1).messages[0].content, /OVOZLI JAVOB, sen eshitmagansan/);
  assert.equal(await ovoz(10), null, 'tugagach odatdagi yo\'l');
});

test('Telegramsiz, rad etilgan va band nomzodga boshlanmaydi', async () => {
  await M.Application.create({ id: 'a2', agencyId: A, clientId: 'cl1', vacancyId: 'v2', candidateId: 'k1', state: 'new', rek: { state: 'ask', lastAt: new Date() } }); await assert.rejects(ber(), /boshqa ish/); await M.Application.deleteOne({ id: 'a2' });
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { tgChatId: 'yopiq' } }); await assert.rejects(ber(), /yetib bormadi/); assert.ok(!(await app()).rek?.vaz);
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { tgChatId: '' } }); await assert.rejects(ber(), /Telegramda emas/);
  await M.Application.updateOne({ id: 'a1' }, { $set: { state: 'rejected' } }); await assert.rejects(ber(), /rad javobi/); await assert.rejects(ber({ Q: [{ q: 'a' }] }), /Savollarni/);
});

test('HR alohida savol bergan bo\'lsa, javob o\'sha savolga ketadi', async () => {
  await ber(); const cand = await M.Candidate.findOne({ id: 'k1' }), sav = x => M.Ask.create({ id: 's' + mid++, agencyId: A, clientId: 'cl1', candidateId: 'k1', vacancyId: 'v1', key: 'own', status: 'sent', ...x });
  await sav({ createdAt: new Date(Date.now() - 10 * 60e3), tgMessageId: 555 }); assert.equal(await ask.kutadi({ cand }), false, 'eskirog\'i Layloga xalaqit bermaydi'); assert.equal(await ask.kutadi({ cand, replyTo: 555 }), true);
  await sav({ createdAt: new Date(Date.now() + 1000) }); assert.equal(await ask.kutadi({ cand }), true);
});
