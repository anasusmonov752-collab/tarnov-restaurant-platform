// ── Topshiriq (services/topshiriq): savollar bittadan, mavhum javob aniqlashtiriladi, model yiqilsa ham suhbat tugaydi va HR natijani oladi ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
process.env.TOP_KUT_MS = '0';                         // bo'lib yozish alohida testda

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
const ber = async (x = {}) => tp.ber({ client: await client(), appId: 'a1', matn: 'Bilib ol', nom: 'Kutib olish', Q, hozir: true, ...x }), yoz = async (text, ...J) => { N.push(...J); return tp.xabar({ cand: await M.Candidate.findOne({ id: 'k1' }), text }); };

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
  await ber(); await yoz('Salom beraman', j([{ n: 1, javob: 'Salom beradi' }])); const n0 = sent.length, t0 = +(await app()).rek.lastAt;
  await tp.tick(new Date(t0 + 4 * H)); await tp.tick(new Date(t0 + 5 * H)); assert.equal(sent.length, n0 + 1); await tp.tick(new Date(t0 + 23 * H)); await tp.tick(new Date(t0 + 30 * H)); assert.equal(sent.length, n0 + 2);
  await tp.tick(new Date(t0 + 49 * H)); const v = await vaz(); assert.equal(v.h, 'jim'); assert.match(v.x, /1 ta savolga/); assert.equal((await app()).rek.why, 'Javob bermadi');
  await ber(); await tp.holat(await app(), 'toxta'); assert.equal((await vaz()).h, 'toxta'); assert.equal(await yoz('salom'), null);
});

const QO = Q.map(x => ({ ...x, ov: 1 })), ovoz = async (duration = 14, sana = new Date(Date.now() + 5000), fid = 'f' + mid++) => tp.ovozJ({ cand: await M.Candidate.findOne({ id: 'k1' }), voice: { file_id: fid, duration }, sana });

test('ovozli javob: ovozning o\'zi saqlanadi, model chaqirilmaydi, HR eshitadi', async () => {
  await ber({ Q: QO }); assert.match(oxirgi(), /Bu savolga ovozli xabar yuborib javob bering:\nMehmonni/);
  await ovoz(14, undefined, 'F1'); assert.match(oxirgi(), /^Rahmat\.\n\nBu savolga rus tilida, ovozli xabar/);
  await ovoz(1); assert.match(oxirgi(), /juda qisqa/); await ovoz(9); await ovoz(21); const a = await app(), z = a.rek.vaz;
  assert.equal(z.h, 'tayyor'); assert.equal(SOROV.length, 0); assert.match(z.x, /3 ta ovozli javobini o'zingiz eshitib/); assert.equal(rk.korin(a, true).vaz.J, undefined, 'alohida savollarda jami ball yo\'q'); assert.deepEqual(z.Q.map(q => q.ovz[0].d), [14, 9, 21]);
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
  const z = await vaz(); assert.equal(z.Q[0].a, 'Ovozli javob berdi'); assert.match(z.x, /kutib oladi\. 1 ta ovozli javobini o'zingiz/); assert.match(SOROV.at(-1).messages[0].content, /Javobi: OVOZI ANIQ EMAS/);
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

// ── 100 ballik baho (services/baho) ──
const baho = require('../src/services/baho'), bal = (...B) => ({ javoblar: B.map((b, i) => ({ n: i + 1, javob: 'j' + i, ball: b, sabab: 's' + i, noaniq: false })), xulosa: 'Yaxshi.' });
async function bahoBilan(X, matn, f) { const e = { c: ai.complete, m: baho.matn, b: baho.bor }; ai.complete = async o => { if (o.schema !== tp.XS) return e.c(o); SOROV.push(o); if (typeof X === 'function') return X(); return X; }; baho.matn = matn || (async () => ({ m: 'Uzr so\'rayman', past: 0 })); baho.bor = () => true; try { await f(); } finally { ai.complete = e.c; baho.matn = e.m; baho.bor = e.b; } }
const golos = async fid => tp.ovozJ({ cand: await M.Candidate.findOne({ id: 'k1' }), voice: { file_id: fid, duration: 12 } });
const kor = async () => { const a = await app(); return tp.korin(a.rek.vaz, s => s, a); };

// Vakansiya savollari: hammaga bir xil, jami ball faqat shunda
const vakB = async (Q_, taj = 1) => { const p = await tp.toplam({ v: await M.Vacancy.findOne({ id: 'v1' }).lean(), Q: Q_, taj, kim: 'x' }); return { Q: p.Q, tp: p.id, taj: p.taj }; }, Q3 = [{ ...Q[0], ov: 1, mz: 'Salom berib joy ko\'rsatadi' }, Q[2], { nom: 'Navbat', q: 'Joy bo\'lmasa nima deysiz?', ru: 'Что скажете, если нет мест?' }];
const uch = async () => { await golos('f1'); await yoz('Uzr', j([{ n: 2, javob: 'Uzr' }])); await yoz('Kutib turing deyman', j([{ n: 3, javob: 'Kutishni so\'raydi' }])); };

test('baho: rezyume 40, suhbat 60, jami kodda qo\'shiladi; ovoz matni bilan baholanadi', async () => {
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { workRaw: [{ role: 'xostess', place: 'X', mo: 14 }] } });
  await bahoBilan(bal(8, 6, 10), null, async () => {
    await ber(await vakB(Q3)); await uch();
    const k = await kor(), so = SOROV.at(-1).messages[0].content; assert.equal(k.h, 'tayyor'); assert.equal(k.Q[0].M, 20); assert.deepEqual(k.Q.map(q => q.b), [16, 12, 20]); assert.equal(k.J.b, k.J.r + 48); assert.ok(k.J.r > 25 && k.J.r <= 40);
    assert.match(so, /OVOZDAN YOZILGAN: Uzr so'rayman/); assert.match(so, /Yaxshi javob: Salom berib/); assert.doesNotMatch(so, /Karimova|22|Yunusobod/); assert.equal(k.Q[0].ovz[0].m, 'Uzr so\'rayman'); const a = await app(); assert.equal(a.state, 'new', 'ball rad etmaydi'); assert.deepEqual([a.rek.bal.b, a.rek.bal.tp], [k.J.b, k.tp]);
    // Keyin boshqa narsa so'ralsa ham jami ball yo'qolmaydi, yangisida jami yo'q
    await ber({ Q: [Q[2]] }); await yoz('Uzr', j([{ n: 1, javob: 'Uzr' }])); assert.equal((await kor()).J, undefined); assert.equal((await kor()).Q[0].M, 10); assert.equal((await app()).rek.bal.b, k.J.b);
  });
});

test('baho: savollar o\'zgarmasa to\'plam bitta, o\'zgarsa yangi; HR istalgan bahoni o\'zgartiradi', async () => {
  const p1 = await vakB(Q3), p2 = await vakB(Q3), p3 = await vakB([...Q3.slice(0, 2), { ...Q3[2], q: 'Navbat bo\'lsa nima qilasiz?' }]), p4 = await vakB(p3.Q, 0); assert.equal(p1.tp, p2.tp); assert.notEqual(p1.tp, p3.tp); assert.notEqual(p3.tp, p4.tp); await assert.rejects(vakB(Q3.slice(0, 2)), /kamida 3/);
  await bahoBilan(bal(8, 6, 10), null, async () => {
    await ber(p4); await uch(); const b0 = (await kor()).J.b; assert.match((await kor()).J.rs, /tajribasi hisobga olinmadi/i); await tp.qoyBall(await app(), 1, 10); const k = await kor(); assert.deepEqual(k.Q.map(q => q.M), [27, 27, 26]); assert.equal(k.J.rj, 20); assert.equal(k.Q[1].b, 27); assert.equal(k.Q[1].qo, 1); assert.equal(k.J.b, b0 + 11); assert.equal(k.J.b, k.J.r + k.Q.reduce((n, q) => n + q.b, 0), 'qo\'shganda jamiga teng'); assert.equal((await app()).rek.bal.b, k.J.b);
    // Qayta baholansa ham HR qo'ygani turadi
    await tp.qaytaBaho(await app()); assert.equal((await kor()).Q[1].b, 27); await assert.rejects(tp.qoyBall(await app(), 0, 11), /bo'lmaydi/);
  });
});

test('baho: aniq eshitilmagan ovozga past ball yo\'q, HR o\'zi qo\'yadi va jami chiqadi', async () => {
  await bahoBilan(bal(0, 7, 7), async () => ({ m: 'zzz', past: 1 }), async () => {
    await ber(await vakB(Q3)); await uch();
    let k = await kor(); assert.equal(k.J.b, null); assert.equal(k.Q[0].ns, 1); assert.equal(k.Q[0].b, undefined); assert.match(k.x, /1 ta ovozli javobini o'zingiz/); assert.ok(!(await app()).rek.bal);
    await tp.qoyBall(await app(), 0, 10); k = await kor(); assert.equal(k.Q[0].b, 20); assert.equal(k.J.b, k.J.r + 48); assert.doesNotMatch(k.x, /o'zingiz/); assert.equal((await app()).rek.bal.b, k.J.b);
  });
});

test('baho: xizmat uzoq ishlamasa ham uch kun urinadi; tugmada sababi aytiladi', async () => {
  let yiq = 1; await bahoBilan(() => { if (yiq) throw Error('yiqildi'); return bal(9, 9, 9); }, async () => { if (yiq) throw Error('503'); return { m: 'Salom', past: 0 }; }, async () => {
    await ber(await vakB(Q3)); await uch(); let z = await vaz(); assert.equal(z.h, 'tayyor'); assert.equal(z.bk, 1); assert.equal(z.Q[0].b, undefined);
    const t = +z.t; for (let i = 1; i < 8; i++) await tp.tick(new Date(t + i * 2 * 60e3)); z = await vaz(); assert.equal(z.bk, 6, 'keyin har soatda'); assert.equal((await kor()).bk, 2); await assert.rejects(tp.qaytaBaho(await app()), /hozir ishlamayapti/);
    await M.Application.updateOne({ id: 'a1' }, { $set: { 'rek.vaz.bk': 6, 'rek.vaz.bt': new Date(t) } }); yiq = 0; await tp.tick(new Date(t + 20 * H)); z = await vaz(); assert.equal(z.bk, 0); assert.deepEqual(z.Q.map(q => q.b), [9, 9, 9]); assert.ok((await kor()).J.b > 54);
  });
});

test('baho: jami qachon chiqadi', () => {
  const R = { b: 30, j: 40, s: '' }, z = (x, ...B) => ({ h: 'tayyor', tp: 'p', R, Q: B.map(b => b === '' ? { a: '' } : { a: 'x', ...(b == null ? {} : { b }) }), ...x });
  assert.equal(baho.jami(z({}, 10, 10, 10)).b, 90); assert.equal(baho.jami(z({ tp: '' }, 10, 10, 10)), null, 'alohida savollar'); assert.equal(baho.jami(z({}, 10, null, 10)).b, null, 'bittasi baholanmagan');
  assert.deepEqual([baho.jami(z({ h: 'jim' }, 10, 10, 10, 10, '')).b, baho.jami(z({ h: 'jim' }, 10, 10, 10, 10, '')).n], [78, 4]); assert.equal(baho.jami(z({ h: 'jim' }, 10, '', '')), null, 'yarmiga ham javob bermagan'); assert.equal(baho.jami(z({ uz: 1 }, 10, 10, '')), null, 'o\'zi to\'xtatgan'); assert.equal(baho.jami(z({ h: 'gap' }, 10, 10, 10)), null);
});

// ── Odam qanday yozsa ham (2026-12-29) ──
test('salom javob emas; «hozir» desa kutiladi; model hech narsa topmasa savol qaytariladi', async () => {
  await ber(); await yoz('Assalomu alaykum'); assert.match(oxirgi(), /^Vaalaykum assalom!\n\nMehmonni/); assert.equal(SOROV.length, 0); let z = await vaz(); assert.equal(z.i, 0); assert.equal(z.Q[0].a, '');
  await yoz('xo\'p', j([])); assert.match(oxirgi(), /Mehmonni qanday/); assert.equal((await vaz()).Q[0].a, '');
  const n = sent.length; await yoz('Hozir ishdaman, kechqurun yozaman', j([], { holat: 'keyinroq' })); assert.equal(oxirgi(), 'Yaxshi, kutaman.'); assert.equal(sent.length, n + 1); assert.equal((await vaz()).Q[0].a, '');
  await yoz('Salom, joy ko\'rsataman', j([{ n: 1, javob: 'Joy ko\'rsatadi' }])); assert.equal((await vaz()).Q[0].a, 'Joy ko\'rsatadi'); assert.match(oxirgi(), /меню/);
});

test('bo\'lib yozilgan javob bitta deb o\'qiladi, server o\'chib yonsa ham yo\'qolmaydi', async () => {
  process.env.TOP_KUT_MS = '600'; try {
    await ber(); const n = sent.length; await yoz('Salom beraman'); await yoz('keyin joy ko\'rsataman'); assert.equal(sent.length, n, 'hali kutyapti'); N.push(j([{ n: 1, javob: 'Salom berib, joy ko\'rsatadi' }])); await new Promise(r => setTimeout(r, 1300));
    let z = await vaz(); assert.equal(SOROV.length, 1); assert.match(SOROV[0].messages.at(-1).content, /Salom beraman\nkeyin joy/); assert.equal(sent.length, n + 1); assert.ok(!z.kx); assert.equal((await app()).rek.turns.filter(x => x.k === 'n').length, 2, 'ikki marta yozilmaydi');
    // Savol yo'lda ekan yozib ulgurgani: oldingi javobining davomi
    await tp.xabar({ cand: await M.Candidate.findOne({ id: 'k1' }), text: 'yana suv olib kelaman', sana: new Date(Date.now() - 5000) }); z = await vaz(); assert.match(z.Q[0].a, /ko'rsatadi\. yana suv/); assert.equal(z.i, 1); assert.equal(sent.length, n + 1);
    await M.Application.updateOne({ id: 'a1' }, { $set: { 'rek.vaz.kx': ['Вот меню'], 'rek.vaz.kt': new Date(Date.now() - 2 * 60e3) } }); N.push(j([{ n: 2, javob: 'Ruscha yozdi' }])); await tp.qolgan(); z = await vaz(); assert.equal(z.Q[1].a, 'Ruscha yozdi'); assert.equal(z.i, 2);
  } finally { process.env.TOP_KUT_MS = '0'; }
});

test('keyingi savoldan so\'ng yozgan qo\'shimchasi oldingi javobga tushadi; tugagach ham qo\'shiladi, baho qayta hisoblanadi', async () => {
  await bahoBilan(bal(8, 6, 7), null, async () => {
    await ber({ Q: [Q[0], Q[2]] }); await yoz('Salom beraman', j([{ n: 1, javob: 'Salom beradi' }])); await yoz('Joyigacha kuzatib ham qo\'yaman', j([{ n: 1, javob: 'Joyigacha kuzatadi' }]));
    let z = await vaz(); assert.equal(z.Q[0].a, 'Salom beradi. Joyigacha kuzatadi'); assert.equal(z.Q[1].a, ''); assert.equal(z.i, 1); assert.match(oxirgi(), /norozi/);
    await yoz('Uzr so\'rayman', j([{ n: 2, javob: 'Uzr so\'raydi' }])); assert.equal((await vaz()).h, 'tayyor'); const s0 = SOROV.length;
    assert.equal((await yoz('rahmat')).h, 'tayyor'); assert.equal(SOROV.length, s0, 'rahmat uchun model chaqirilmaydi');
    const r = await yoz('Keyin menejerni chaqiraman', j([{ n: 2, javob: 'Menejerni chaqiradi' }])); assert.equal(r.h, 'tayyor'); assert.match(oxirgi(), /qo'shib qo'ydim/); z = await vaz(); assert.match(SOROV.at(-1).messages[0].content, /j1\. Menejerni chaqiradi/); assert.equal(z.Q[1].b, 6);
    // «Rahmat» — suhbat vaqti taklif qilinmaydi: qaror HR'niki; ikkinchisiga javob ham yo'q
    const nS = SOROV.length, nM = sent.length; assert.equal((await yoz('rahmat', null)).h, 'tayyor'); assert.match(oxirgi(), /ko'rib chiqib, shu yerga yozadi/); assert.equal((await yoz('xo\'p', null)).text, ''); assert.equal(sent.length, nM + 1); assert.equal(SOROV.length, nS); assert.equal((await app()).rek.state, 'hr');
    assert.equal(await yoz('Ertaga boraymi', j([])), null, 'javobga aloqasi yo\'q gap odatdagi yo\'lga ketadi');
  });
});

test('tunda berilgan topshiriq ertalab boshlanadi; HR xabari ham kunduzi, bittada boradi', async () => {
  const tun = new Date('2026-12-29T18:40:00Z'), ert = new Date('2026-12-30T04:01:00Z'), hrX = () => sent.filter(x => x.chat === 'c100'), hrM = require('../src/services/hr'), em = hrM.members; hrM.members = () => [{ id: 'm1', chatId: 'c100' }];
  try {
    const r = await ber({ hozir: false, now: tun, kim: 'm1' }); assert.equal(r.kech, 1); assert.equal(sent.length, 0); assert.equal((await vaz()).h, 'kech'); await assert.rejects(ber({ hozir: true, now: tun }), /ertalab/); assert.equal(await yoz('salom'), null);
    await tp.tick(ert); assert.equal((await vaz()).h, 'gap'); assert.match(oxirgi(), /Mehmonni qanday/); await tp.tick(ert); assert.equal(sent.filter(x => /savolim/.test(x.text)).length, 1, 'ikki marta boshlanmaydi');
    // «Hozir yozish»: ertalabni kutmaydi, ikkinchi bosishda qayta yozmaydi
    await M.Application.updateOne({ id: 'a1' }, { $set: { 'rek.vaz.h': 'kech' } }); const n1 = sent.length; await tp.hoziroq(await app()); assert.equal((await vaz()).h, 'gap'); assert.equal(sent.length, n1 + 1); await assert.rejects(tp.hoziroq(await app()), /allaqachon/); assert.equal(sent.length, n1 + 1);
    // Natija tunda tayyor bo'ldi
    await M.Application.updateOne({ id: 'a1' }, { $set: { 'rek.vaz.h': 'tayyor', 'rek.vaz.t': new Date(+tun + 24 * H), 'rek.vaz.xb': 1, 'rek.vaz.x': 'Yaxshi' } }); assert.equal(await tp.xabarlar(new Date(+tun + 24 * H)), 0); assert.equal(hrX().length, 0);
    await M.Candidate.create({ id: 'k2', restaurantId: A, fullName: 'Bobur X', role: 'xostess', tgChatId: 'k201' }); const v = (await app()).rek.vaz; await M.Application.create({ id: 'a2', agencyId: A, clientId: 'cl1', vacancyId: 'v1', candidateId: 'k2', src: 'own', state: 'new', rek: { state: 'hr', vaz: { ...v, h: 'jim' } } });
    await tp.xabarlar(new Date(+ert + 24 * H)); assert.equal(hrX().length, 1); assert.match(hrX()[0].text, /2 nomzod[\s\S]*Aziza[\s\S]*Bobur/); await tp.xabarlar(new Date(+ert + 24 * H)); assert.equal(hrX().length, 1);
    // Boshlanmasa sababi HR'ga chiqadi
    await M.Application.updateOne({ id: 'a1' }, { $set: { 'rek.vaz.h': 'kech' } }); await M.Candidate.updateOne({ id: 'k1' }, { $set: { tgChatId: '' } }); await tp.tick(new Date(+ert + 25 * H)); const z = await vaz(); assert.equal(z.h, 'jim'); assert.equal(z.bx, 1); assert.match(z.x, /Boshlanmadi: .*Telegramda emas/); assert.match(hrX().at(-1).text, /boshlay olmadi/);
  } finally { hrM.members = em; }
});

test('dumaloq video ovozli javob bo\'ladi; tugagach oxirgi ovozga qo\'shiladi; juda tez uzun javob belgilanadi', async () => {
  const V = []; await bahoBilan(bal(8), async (f, v) => { V.push([f, !!v]); return { m: 'Salom beraman', past: 0 }; }, async () => {
    await ber({ Q: [{ ...Q[0], ov: 1 }] }); assert.match(sent.at(-1).text, /sun'iy intellekt[\s\S]*matnga aylantiriladi/);
    const c = await M.Candidate.findOne({ id: 'k1' }); await tp.ovozJ({ cand: c, voice: { file_id: 'v1', duration: 20 }, video: true }); assert.deepEqual(V, [['v1', true]]); assert.equal((await vaz()).Q[0].b, 8);
    await tp.ovozJ({ cand: c, voice: { file_id: 'v2', duration: 9 } }); assert.equal((await vaz()).Q[0].ovz.length, 2); assert.match(oxirgi(), /qo'shib qo'ydim/);
    const uzun = 'Avvalo mehmonga tabassum bilan salom beraman, ismini so\'rayman, stol band qilinganini tekshiraman va joyigacha kuzatib boraman. '.repeat(2); await ber({ Q: Q.slice(2) }); await yoz(uzun, j([{ n: 1, javob: 'Kuzatadi' }])); assert.ok((await vaz()).Q[0].tez >= 1); assert.ok((await kor()).Q[0].tez);
  });
});

test('rezyume bali: noma\'lum narsa yarim ball, yoshi va joyi ta\'sir qilmaydi', () => {
  const v = { title: 'Xostess', role: 'xostess', minExp: 1, shift: 'kunduzgi', requirements: ['Rus tilini bilish'] }, R = (c, f) => baho.rezyume(c, v, {}, f).b;
  assert.equal(R({}), 20); assert.equal(R({ workNone: true }), 10); const t = { role: 'xostess', workRaw: [{ role: 'xostess', mo: 14 }], shift: 'kunduzgi', languages: ['Rus tili — erkin'] };
  assert.equal(R(t), 40); assert.equal(R({ ...t, age: 58, gender: 'male', location: 'Sirdaryo viloyati', salaryExpectation: '20 mln' }), 40);
  const O = c => baho.rezyume(c, v, {}, {}, { taj: false }).b; assert.equal(O({ ...t, workRaw: [], workNone: true }), O(t), 'o\'rgatiladigan ishda tajribasiz ball yo\'qotmaydi');
});

test('ovoz matni: shovqinda o\'ylab topilgan gap ishonchsiz deb belgilanadi', async () => {
  const tg = require('../src/services/telegram'), eG = tg.getFileBase64, eF = global.fetch, so = []; tg.getFileBase64 = async () => ({ base64: 'AAAA' });
  const bir = async (lps, lang = 'uz', ok = true) => { global.fetch = async (u, o) => { so.push(o.body.get('language_code')); return ok ? Response.json({ language_code: lang, text: lps.map((_, i) => 'so\'z' + i).join(' '), words: lps.map(logprob => ({ type: 'word', logprob })) }) : new Response('x', { status: 500 }); }; return baho.matn('f'); };
  try {
    assert.equal((await bir([-.01, -.02, -.2])).past, 0); assert.equal((await bir([-.5, -.4, -.3])).past, 1); assert.equal((await bir([])).past, 1, 'bo\'sh ovoz');
    assert.equal((await bir([...Array(18).fill(0), -.8, -.9])).past, 1, 'ikki so\'zi shubhali'); assert.equal((await bir([...Array(18).fill(0), -.8])).past, 0, 'bitta nom chalkashsa mayli');
    so.length = 0; await bir([0], 'tr'); assert.deepEqual(so, [null, 'uz']); await assert.rejects(bir([0], 'uz', false), /500/);
  } finally { tg.getFileBase64 = eG; global.fetch = eF; }
});
