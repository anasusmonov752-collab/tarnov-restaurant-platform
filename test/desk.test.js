// ── Arizalar ish stoli (2026-11-30): rad sababi, nomzodga BITTA xabar, "Javob bermadi" xabari va
// "Hozir gaplasha olaman" — navbat boshiga ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, sent = [], cq, apps;
const A = 'agDK';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Application', 'Restaurant', 'Shortlist'])
    M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.isPlatformReady = () => true;
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return { message_id: 1 }; };
  cq = require('../src/services/callQueue');
  apps = require('../src/services/applications');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  sent = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true,
    adminEmail: 'dk@test.uz', adminPassword: 'secret1', telegram: { adminChatId: 'adm' } });
  await M.Client.create([{ id: 'k1', agencyId: A, name: 'Tarnov', status: 'active' },
    { id: 'k2', agencyId: A, name: 'GUNAYDIN', status: 'pending', managed: true }]);
  await M.Vacancy.create([
    { id: 'v1', agencyId: A, clientId: 'k1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open' },
    { id: 'v2', agencyId: A, clientId: 'k2', title: 'Ofitsiant', role: 'ofitsiant', status: 'open' },
    { id: 'v3', agencyId: A, clientId: 'k1', title: 'Ranner', role: 'ofitsiant', status: 'open' }
  ]);
  await M.Candidate.create({ id: 'c1', restaurantId: A, fullName: 'Farrux Normurodov', phone: '+998901112233',
    role: 'ofitsiant', source: 'anketa', tgChatId: '501', tgState: 'linked', lang: 'uz' });
  await M.Application.create(['v1', 'v2', 'v3'].map((v, i) => ({ id: 'a' + (i + 1), agencyId: A, candidateId: 'c1', vacancyId: v,
    clientId: v === 'v2' ? 'k2' : 'k1', state: 'new' })));
});

test('"Hammasini rad etish": 3 ariza — nomzodga BITTA xabar, sabab matni, takror nomlar jamlangan', async () => {
  const r = await cq.record({ agencyId: A, candId: 'c1', result: 'unfit', why: 'exp', appBase: 'https://x.uz' });
  assert.equal(r.rejected, 3);
  const toCand = sent.filter(s => s.chat === '501');
  assert.equal(toCand.length, 1, 'bitta xabar');
  assert.match(toCand[0].text, /«Ofitsiant» \(2 ta o'rin\)/);
  assert.match(toCand[0].text, /«Ranner»/);
  assert.match(toCand[0].text, /tajribali xodim qidiryapti, shuning uchun arizalaringiz bu safar o'tmadi/);
  assert.doesNotMatch(toCand[0].text, /boshqa nomzod tanlandi/, 'yolg\'on matn yo\'q');
  assert.doesNotMatch(toCand[0].text, /GUNAYDIN|Tarnov/, 'ish beruvchi nomi yozilmaydi');
  const all = await M.Application.find({ candidateId: 'c1' }).lean();
  assert.ok(all.every(a => a.state === 'rejected' && a.rejectWhy === 'exp' && a.reason === 'agency'));
  // Takror bosish — yana xabar ketmaydi
  await cq.record({ agencyId: A, candId: 'c1', result: 'unfit', why: 'exp' });
  assert.equal(sent.filter(s => s.chat === '501').length, 1);
});

test('bitta ariza rad etish: "nomzod o\'zi rozi emas" — "qaytarib olindi" bo\'lib yopiladi, navbatda anketa bo\'lib qaytmaydi', async () => {
  await apps.agencyReject({ agencyId: A, appId: 'a1', why: 'declined' });
  await apps.agencyReject({ agencyId: A, appId: 'a2', why: 'declined' });
  await apps.agencyReject({ agencyId: A, appId: 'a3', why: 'declined' });
  assert.match(sent[0].text, /«Ofitsiant» bo'yicha arizangizni yopdik — telefonda aytganingizdek/);
  const a = await M.Application.findOne({ id: 'a1' }).lean();
  assert.equal(a.reason, 'withdrawn');
  const q = await cq.build(A);
  assert.equal(q.due.length, 0, 'hamma arizasi hal qilingan anketa nomzodi qayta chiqmaydi');
});

const callRoute = async (method, path, body) => {
  const r = require('../src/routes/vacancies');
  const l = r.stack.find(x => x.route && x.route.path === path && x.route.methods[method]);
  return new Promise((resolve, reject) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, j }); } };
    l.route.stack[l.route.stack.length - 1].handle({ user: { restaurantId: A }, params: {}, body, query: {}, headers: {},
      get: () => 'x.uz', protocol: 'https' }, res, e => (e ? reject(e) : resolve({ code: 0 })));
  });
};

test('ish stoli: 2 ta arizani ish beruvchiga — nomzodga BITTA xabar; qolganini yopish — yana BITTA xabar', async () => {
  const r = await callRoute('post', '/applications/bulk', { action: 'shortlist', appIds: ['a1', 'a2'] });
  assert.equal(r.j.done, 2);
  const s = sent.filter(x => x.chat === '501');
  assert.equal(s.length, 1);
  assert.match(s[0].text, /Arizalaringiz ish beruvchilarga taklif qilindi:\n• Ofitsiant\n• Ofitsiant/);
  const sl = await M.Shortlist.find({ agencyId: A }).lean();
  assert.equal(sl.length, 2, 'har mijozning o\'z tanlovi');
  assert.deepEqual((await M.Application.find({ id: { $in: ['a1', 'a2'] } }).lean()).map(a => a.state), ['shortlisted', 'shortlisted']);
  sent = [];
  const z = await callRoute('post', '/applications/bulk', { action: 'reject', appIds: ['a1', 'a3'], why: 'filled' });
  assert.equal(z.j.done, 1, 'yuborilgan ariza yopilmaydi');
  assert.equal(sent.filter(x => x.chat === '501').length, 1);
  assert.match(sent[0].text, /«Ranner» o'rniga xodim topildi/);
  const bad = await callRoute('post', '/applications/bulk', { action: 'x', appIds: ['a1'] });
  assert.equal(bad.code, 400);
});

test('moslik sabablari: boshqa lavozim "✗ Lavozimi boshqa", 6 oy tajriba "6 oy tajriba" (1+ yil emas)', async () => {
  const ms = require('../src/services/matchScore');
  const I18N = require('../public/js/th-i18n');
  const t = r => r.parts.map(p => I18N.t('uz', 'ms.' + p.k, p.v));
  assert.ok(t(ms.score({ role: 'ofitsiant' }, { role: 'operator' })).includes('Lavozimi boshqa'));
  assert.ok(t(ms.score({ role: 'ofitsiant', experienceMonths: 6 }, { role: 'ofitsiant' })).includes('6 oy tajriba'));
  assert.ok(t(ms.score({ role: 'ofitsiant', experienceYears: 2 }, { role: 'ofitsiant' })).includes('2+ yil tajriba'));
});

test('vakansiya ↔ rezyume: 7 band, tajriba rezyumedan (workHistory ham, workRaw ham), maosh hech qachon qizil emas', () => {
  const ms = require('../src/services/matchScore');
  const v = { role: 'ofitsiant', title: 'Ofitsiant', minExp: 1, requirements: ['Restoran sohasida ishlash tajribasiga ega bo\'lish', 'Rus tilini mukammal bilish', 'Xushmuomala bo\'lish'],
    duties: ['Buyurtma olish'], salaryFrom: 320000, salaryPeriod: 'day', shift: 'kechki', schedule: '6/1, 15:00–03:00', location: 'Yunusobod' };
  const cmp = c => ms.compare(Object.assign({ role: 'ofitsiant' }, c), v);
  const row = (c, k) => cmp(c).rows.find(r => r.k === k);
  const req = (c, t) => row(c, 'reqs').sub.find(s => s.t === t);
  assert.deepEqual(cmp({}).rows.map(r => r.label), ['Lavozim', 'Ish vaqti', 'Grafik', 'Maosh', 'Vazifalar', 'Talablar', 'Manzil']);
  // Jonli xato (2026-11-30): rezyumedagi tajriba "tajribasiz" chiqardi — maydon nomlari boshqa edi
  const hist = { workHistory: [{ company: 'Yurta Art Premium', position: 'Ofitsiant', period: '1–3 yil' }] };
  assert.equal(req(hist, 'exp').st, 'ok');
  assert.match(req(hist, 'exp').cand, /Yurta Art Premium, 1–3 yil/);
  assert.equal(req({ workRaw: [{ role: 'ofitsiant', place: 'Bolo hovuz', dur: 'y1_3' }] }, 'exp').st, 'ok');
  assert.equal(req({ workHistory: [{ company: 'X', position: 'Ofitsiant', period: '2019–2022' }] }, 'exp').st, 'ok', 'yillar oralig\'i');
  assert.equal(req({ experienceYears: 3, workNone: true }, 'exp').cand, 'tajribasiz', 'anketada "Tajribasiz" — 3 yil emas');
  assert.equal(req({ rawText: 'Rus tilini qanchalik bilasiz?: Bilmayman' }, 'lang').st, 'bad');
  assert.equal(req({ rawText: 'Rus tilini qanchalik bilasiz?: Tushunaman, gaplasha olaman' }, 'lang').st, 'warn');
  assert.equal(req({}, 'soft').cand, 'suhbatda baholanadi');
  // Maosh — kelishiladi (Anas): yuqori bo'lsa ham qizil/sariq emas, faqat izoh
  const sal = row({ salaryExpectation: "12 mln so'mdan ortiq" }, 'salary');
  assert.equal(sal.st, '');
  assert.match(sal.note, /kelishiladi/);
  assert.equal(row({ location: 'Toshkent, Sergeli' }, 'place').st, 'warn', 'uzoq yo\'l — aniqlanadi, chiqarib tashlanmaydi');
  assert.equal(row({ location: 'Toshkent, Shayxontohur' }, 'place').st, 'ok');
  assert.equal(cmp({ ...hist, rawText: 'Rus tilini qanchalik bilasiz?: Erkin gaplashaman', salaryExpectation: '20 mln', location: 'Toshkent, Sergeli' }).bad, 0);
});

test('aniq muddat: nomzod "1 yil 4 oy" kiritadi — saqlanadi, kabinetda aniq qaytadi, HR solishtiruvida aniq; eski oraliq ham ishlaydi', () => {
  const survey = require('../src/services/survey');
  const ms = require('../src/services/matchScore');
  const q = { id: 'lastJob', type: 'work', required: true };
  const jobs = survey.checkAnswer(q, [{ place: 'Yurta', role: 'ofitsiant', mo: 16, dur: 'lt6' }]);
  assert.deepEqual(jobs[0], { place: 'Yurta', role: 'ofitsiant', other: '', dur: 'y1_3', mo: 16 }, 'oraliq kaliti oydan, mijoz yuborganidan emas');
  const f = survey.workFields(jobs, 0);
  assert.equal(f.workHistory[0].period, '1 yil 4 oy');
  assert.equal(f.experienceMonths, 16);
  assert.equal(survey.historyToWork(f.workHistory)[0].mo, 16, 'kabinet tahririda aniq');
  assert.throws(() => survey.checkAnswer(q, [{ place: 'Yurta', role: 'ofitsiant', mo: 0 }]), 'muddatsiz — xato');
  assert.equal(survey.checkAnswer(q, [{ place: 'Eski', role: 'kassir', dur: 'y3_5' }])[0].dur, 'y3_5', 'ovozli anketa / eski javob');
  const c = { role: 'ofitsiant', workRaw: jobs, workHistory: f.workHistory };
  const v = { role: 'ofitsiant', title: 'Ofitsiant', minExp: 1, requirements: ['1 yil tajriba'] };
  const e = ms.compare(c, v).rows.find(r => r.k === 'reqs').sub.find(s => s.t === 'exp');
  assert.deepEqual([e.st, e.cand], ['ok', 'Ofitsiant, Yurta, 1 yil 4 oy']);
});

test('vakansiya: kompaniya, nomi, maosh, grafik, manzil, talablar, vazifalar majburiy — panelda to\'liq bo\'lmasa saqlanmaydi; yopish tekshirilmaydi', async () => {
  const bad = await callRoute('post', '/', { clientId: 'k1', title: 'Kassir', salaryFrom: 4000000, schedule: '6/1' });
  assert.equal(bad.code, 400);
  assert.match(bad.j.error, /manzil, talablar, vazifalar/);
  const ok = await callRoute('post', '/', { clientId: 'k1', title: 'Kassir', salaryFrom: 4000000, schedule: '6/1, 09:00–18:00',
    location: 'Chilonzor', requirements: ['Kassa bilan ishlash'], duties: ['Mijozlar bilan hisob-kitob'] });
  // 4 asosiy talab (yosh, tajriba, til, smena) ham majburiy — "farqi yo'q" javob hisoblanadi
  assert.equal(ok.code, 400);
  assert.match(ok.j.error, /yosh talabi, tajriba talabi, til talabi, smena/);
  const ok2 = await callRoute('post', '/', { clientId: 'k1', title: 'Kassir', salaryFrom: 4000000, schedule: '6/1, 09:00–18:00',
    location: 'Chilonzor', requirements: ['Kassa bilan ishlash'], duties: ['Mijozlar bilan hisob-kitob'],
    ageAny: true, minExp: 0, languages: ["O'zbek"], shift: 'ikkalasi' });
  assert.equal(ok2.code, 200);
  assert.equal(ok2.j.minExp, 0, 'tajriba "shart emas" — 0, bo\'sh emas');
  assert.deepEqual(ok2.j.reqMissing, []);
  const r = require('../src/routes/vacancies');
  const l = r.stack.find(x => x.route && x.route.path === '/:id' && x.route.methods.patch);
  const patch = body => new Promise((resolve, reject) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, j }); } };
    l.route.stack[l.route.stack.length - 1].handle({ user: { restaurantId: A }, params: { id: 'v1' }, body, query: {}, headers: {},
      get: () => 'x.uz', protocol: 'https' }, res, e => (e ? reject(e) : resolve({ code: 0 })));
  });
  assert.equal((await patch({ title: 'Ofitsiant' })).code, 400, 'eski chala vakansiya forma orqali to\'ldirilmaguncha saqlanmaydi');
  assert.equal((await patch({ status: 'paused' })).code, 200, 'holatni o\'zgartirish — tekshirilmaydi');
});

test('"Javob bermadi": nomzodga xabar va tugma; "Hozir gaplasha olaman" — navbat boshida, agentlikka xabar', async () => {
  await M.Candidate.create({ id: 'c2', restaurantId: A, fullName: 'Madina', phone: '+998901112244', role: 'xostess', source: 'hh' });
  await M.Application.create({ id: 'b1', agencyId: A, candidateId: 'c2', vacancyId: 'v1', clientId: 'k1', state: 'new' });
  const r = await cq.record({ agencyId: A, candId: 'c1', result: 'noanswer' });
  assert.equal(r.told, true);
  const m = sent.find(s => s.chat === '501');
  assert.match(m.text, /Arizangiz bo'yicha sizga qo'ng'iroq qildik, lekin ulana olmadik/);
  const btn = m.extra.reply_markup.inline_keyboard[0][0];
  assert.equal(btn.callback_data, 'cq:now:c1');
  let q = await cq.build(A);
  assert.deepEqual(q.later.map(x => x.cand.id), ['c1'], 'ertaga');

  sent = [];
  assert.equal(await cq.onCallMe({ data: 'cq:now:c1', chatId: '999' }).then(x => x.ok), false, 'boshqa odam bosa olmaydi');
  const ok = await cq.onCallMe({ data: 'cq:now:c1', chatId: '501' });
  assert.equal(ok.ok, true);
  assert.match(ok.text, /Tez orada qo'ng'iroq qilamiz/);
  assert.ok(sent.some(s => s.chat === 'adm' && /hozir gaplasha olishini aytdi/.test(s.text) && /998901112233/.test(s.text)));
  q = await cq.build(A);
  assert.equal(q.due[0].cand.id, 'c1', 'navbat boshida');
  assert.equal(q.due[0].callMe, true);
  sent = [];
  await cq.onCallMe({ data: 'cq:now:c1', chatId: '501' });
  assert.equal(sent.length, 0, 'ikkinchi bosish agentlikka qayta yozmaydi');
});
