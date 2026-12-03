// AI saralash (2026-12-02): har ariza o'z vakansiyasi bo'yicha 1–10; qaror balldan; AI faktga zid bo'lsa "review";
// bajarish — har nomzodga BITTA xabar, ish beruvchi nomi faqat showName bo'lsa; takror bajarilmaydi.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, sent = [], aiReply = null, aiCalls = 0;
const A = 'agAI';
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Restaurant', 'Client', 'Vacancy', 'Candidate', 'Application']) { M[n] = require('../src/models/' + n); await M[n].syncIndexes(); }
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x'; tg.isPlatformReady = () => true;
  tg.sendMessage = async (tok, chat, text, opts) => { sent.push({ chat, text, opts }); return { message_id: 1 }; };
  const ai = require('../src/services/ai');
  ai.isConfigured = () => true;
  ai.complete = async ({ messages }) => { aiCalls++; return aiReply(JSON.parse(messages[0].content)); };

  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'ai@test.uz', adminPassword: 'secret1' });
  await M.Client.create([
    { id: 'cS', agencyId: A, name: 'SEZAM', status: 'pending', managed: true, tgChatId: '700' },
    { id: 'cT', agencyId: A, name: 'TETTO', status: 'active', managed: true, showName: true, tgChatId: '701' }
  ]);
  await M.Vacancy.create([
    { id: 'vS', agencyId: A, clientId: 'cS', title: 'Ofitsiant', role: 'ofitsiant', status: 'open', schedule: '10:00–18:00', shift: 'kunduzgi',
      minExp: 1, requirements: ['Ofitsiant bo\'lib kamida 1 yil tajriba', 'Rus tilini erkin bilish'] },
    { id: 'vT', agencyId: A, clientId: 'cT', title: 'Ofitsiant', role: 'ofitsiant', status: 'open', schedule: '18:00–02:00', shift: 'kechki',
      requirements: ['Tajriba shart emas, o\'rgatamiz'] }
  ]);
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Aziza', phone: '+998901110001', role: 'ofitsiant', tgChatId: '501',
      education: 'O\'qiydi (Kunduzgi ta\'lim)', shift: 'kechki', workNone: true },
    { id: 'k2', restaurantId: A, fullName: 'Bekzod', phone: '+998901110002', role: 'ofitsiant', tgChatId: '502' }
  ]);
  const old = new Date(Date.now() - 60 * 60e3);
  await M.Application.create([
    { id: 'a1', agencyId: A, clientId: 'cS', candidateId: 'k1', vacancyId: 'vS', createdAt: old },
    { id: 'a2', agencyId: A, clientId: 'cT', candidateId: 'k1', vacancyId: 'vT', createdAt: old },
    { id: 'a3', agencyId: A, clientId: 'cT', candidateId: 'k2', vacancyId: 'vT', createdAt: old }
  ]);
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const scr = () => require('../src/services/aiScreen');
const crit = (v, note = 'x') => ({ v, note });

test('faktlar: talaba, vakansiya tajriba talabi ("shart emas" — talab emas)', () => {
  const s = scr();
  assert.equal(s.studyOf({ education: 'O\'qiydi (Kunduzgi ta\'lim)' }), 'day');
  assert.equal(s.studyOf({ rawText: 'Talabamisiz?: Yo\'q, talaba emasman' }), 'no');
  assert.equal(s.needsExp({ requirements: ['Tajriba shart emas, o\'rgatamiz'] }), false);
  assert.equal(s.needsExp({ requirements: ['Kamida 1 yil tajriba'] }), true);
  assert.equal(s.needsExp({ minExp: 2 }), true);
});

test('settle: qaror balldan; zid sabab va ma\'lumot yetmasligi — review', () => {
  const s = scr();
  const V = { roleKey: 'ofitsiant', experienceRequired: false, requirements: ['Rus tili'] };
  const base = { exp: crit('none'), sched: crit('ok'), reqs: crit('ok'), reqIdx: -1, dataGap: false, summary: 's' };
  assert.equal(s.settle({ ...base, score: 8, reason: '' }, {}, V).decision, 'fit');
  assert.equal(s.settle({ ...base, score: 6, reason: '' }, {}, V).decision, 'reserve');
  // Vakansiya tajriba so'ramaydi — "tajriba yo'q" bilan rad etilmaydi
  const r1 = s.settle({ ...base, score: 3, reason: 'exp' }, {}, V);
  assert.equal(r1.decision, 'review'); assert.match(r1.guard, /talab qilmaydi/);
  // Grafik sababi, lekin faktlarda ziddiyat yo'q
  assert.equal(s.settle({ ...base, score: 3, reason: 'sched' }, { study: 'no', shiftPreference: 'any' }, V).decision, 'review');
  assert.equal(s.settle({ ...base, score: 3, reason: 'sched' }, { study: 'day' }, V).decision, 'reject');
  // Talab indeksi noto'g'ri
  assert.equal(s.settle({ ...base, score: 2, reason: 'req', reqIdx: 5 }, {}, V).decision, 'review');
  assert.equal(s.settle({ ...base, score: 2, reason: 'req', reqIdx: 0 }, {}, V).reqIdx, 0);
  // Tajriba ham, grafik ham noma'lum
  assert.equal(s.settle({ ...base, exp: crit('unk'), sched: crit('unk'), score: 8, reason: '' }, {}, V).decision, 'review');
  // Tajriba talab, nomzod "tajribam yo'q" — 7+ bo'lsa ham mijozga ketmaydi
  assert.equal(s.settle({ ...base, score: 8, reason: '' }, { declaredNoExperience: true }, { ...V, experienceRequired: true }).decision, 'review');
});

test('baholash: bitta nomzodning hamma arizalari BITTA chaqiruvda, har biri o\'z vakansiyasi bo\'yicha', async () => {
  aiReply = p => ({ items: p.applications.map(a => a.appId === 'a1'
    ? { appId: a.appId, score: 3, exp: crit('none', 'tajribasiz'), sched: crit('conflict', 'kunduzgi talaba, ish kunduzi'), reqs: crit('miss'), reason: 'sched', reqIdx: -1, dataGap: false, summary: 'Kunduzgi talaba' }
    : { appId: a.appId, score: 8, exp: crit('none', 'tajribasiz, talab yo\'q'), sched: crit('ok', 'kechki ish — mos'), reqs: crit('ok'), reason: '', reqIdx: -1, dataGap: false, summary: 'Kechki smena mos' }) });
  aiCalls = 0;
  // Eski ariza: `ai` maydoni bazada umuman yo'q (jonli bazadagi shakl)
  await M.Application.collection.updateOne({ id: 'a3' }, { $unset: { ai: '' } });
  const r = await scr().tick();
  assert.equal(r.screened, 3);
  assert.equal(aiCalls, 2, 'k1 (2 ariza) — bitta chaqiruv, k2 — bitta');
  const a1 = await M.Application.findOne({ id: 'a1' }).lean(), a2 = await M.Application.findOne({ id: 'a2' }).lean();
  assert.equal(a1.ai.decision, 'reject'); assert.equal(a1.ai.reason, 'sched');
  assert.equal(a2.ai.decision, 'fit');
  assert.equal((await scr().tick()).screened, 0, 'baholangan qayta baholanmaydi');
});

test('bajarish: apply:false hech narsa o\'zgartirmaydi; apply:true — har nomzodga bitta xabar, takror yo\'q', async () => {
  sent = [];
  const dry = await scr().act(A, ['a1', 'a2', 'a3']);
  assert.equal(dry.people, 2); assert.equal(sent.length, 0);
  assert.equal((await M.Application.findOne({ id: 'a1' }).lean()).state, 'new');
  const k1 = dry.items.find(p => p.candidateId === 'k1');
  // "Mos" (TETTO) haqida nomzodga xabar yo'q — faqat rad (SEZAM nomisiz: showName yo'q)
  assert.doesNotMatch(k1.text, /tavsiya|TETTO/);
  assert.match(k1.text, /^«Ofitsiant» — arizangizni ko'rib chiqdik, bu safar o'tmadi\.\nSabab: ish vaqti/);
  assert.doesNotMatch(k1.text, /SEZAM/);
  assert.equal(dry.items.find(p => p.candidateId === 'k2').text, '', 'faqat mos — xabar yo\'q');
  // ko'p arizali odam: showName bo'lsa ish beruvchi nomi
  const t = require('../src/services/appLife').decisionsText([
    { kind: 'reserve', v: { title: 'Xostess', role: 'xostess' }, client: { showName: true, name: 'TETTO' } },
    { kind: 'reject', v: { title: 'Ofitsiant', role: 'ofitsiant' }, client: null, why: 'exp', reqIdx: -1 }], 'uz');
  assert.match(t, /Zaxira ro'yxatida[^\n]*\n• «Xostess», TETTO/);
  assert.match(t, /Bu safar o'tmadi:\n• «Ofitsiant» — ish beruvchi/);

  const r = await scr().act(A, ['a1', 'a2', 'a3'], { apply: true, appBase: 'https://t.uz' });
  assert.equal(r.apps, 3);
  const toCand = sent.filter(m => ['501', '502'].includes(m.chat));
  assert.equal(toCand.length, 1, 'faqat rad etilgan k1 ga; mos k2 ga xabar yo\'q');
  const a1 = await M.Application.findOne({ id: 'a1' }).lean(), a2 = await M.Application.findOne({ id: 'a2' }).lean();
  assert.equal(a1.state, 'rejected'); assert.equal(a1.rejectWhy, 'sched');
  assert.ok(a2.recommendedAt, 'mos — mijozga tavsiya');
  // TETTO faol va botda — yangi tavsiyalar haqida vakansiya bo'yicha bitta xabar
  assert.equal(sent.filter(m => m.chat === '701').length, 1);
  assert.equal(sent.filter(m => m.chat === '700').length, 0, 'SEZAM botni ochmagan');
  sent = [];
  const again = await scr().act(A, ['a1', 'a2', 'a3'], { apply: true });
  assert.equal(again.apps, 0); assert.equal(sent.length, 0);
});

test('HR qarori: zaxira — bitta ariza matni; review bajarilmaydi', async () => {
  await M.Application.create({ id: 'a4', agencyId: A, clientId: 'cS', candidateId: 'k2', vacancyId: 'vS',
    ai: { score: 5, decision: 'review', at: new Date(), guard: 'x' } });
  assert.equal((await scr().act(A, ['a4'])).apps, 0, 'review — o\'tkazib yuboriladi');
  await M.Application.updateOne({ id: 'a4' }, { $set: { 'ai.final': 'reserve' } });
  sent = [];
  await scr().act(A, ['a4'], { apply: true });
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /zaxira ro'yxatiga qo'shdik/);
  assert.ok((await M.Application.findOne({ id: 'a4' }).lean()).reserveAt);
});

test('ruscha nomzod: matn rus tilida', () => {
  const t = require('../src/services/appLife').decisionsText([{ kind: 'reject', v: { title: 'Ofitsiant', role: 'ofitsiant' }, client: null, why: 'exp', reqIdx: -1 }], 'ru');
  assert.match(t, /Причина: работодатель ищет сотрудника с опытом/);
});

test('bir nechta vakansiyani yopish: har nomzodga bitta xabar', async () => {
  const vr = require('../src/routes/vacancies');
  const l = vr.stack.find(x => x.route && x.route.path === '/close-many');
  const h = l.route.stack[l.route.stack.length - 1].handle;
  await M.Vacancy.create([{ id: 'c1', agencyId: A, clientId: 'cS', title: 'Call-markaz operatori', role: 'operator', status: 'open' },
    { id: 'c2', agencyId: A, clientId: 'cS', title: 'Sotuv operatori', role: 'operator', status: 'open' }]);
  await M.Application.create([{ id: 'ca1', agencyId: A, clientId: 'cS', candidateId: 'k2', vacancyId: 'c1' },
    { id: 'ca2', agencyId: A, clientId: 'cS', candidateId: 'k2', vacancyId: 'c2' }]);
  const call = body => new Promise((resolve, reject) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve(j); } };
    h({ user: { restaurantId: A }, body, get: () => 'test.local', protocol: 'https', headers: {} }, res, e => (e ? reject(e) : resolve(null)));
  });
  sent = [];
  const dry = await call({ ids: ['c1', 'c2'] });
  assert.equal(dry.people, 1); assert.equal(dry.apps, 2); assert.equal(sent.length, 0);
  assert.equal((await M.Vacancy.findOne({ id: 'c1' }).lean()).status, 'open');
  const r = await call({ ids: ['c1', 'c2'], apply: true });
  assert.equal(r.closedVacancies, 2);
  assert.equal(sent.filter(m => m.chat === '502').length, 1, 'ikki o\'rin — bitta xabar');
  assert.equal((await M.Application.findOne({ id: 'ca1' }).lean()).reason, 'vac_closed');
});

test('AI sxemasi: bo\'sh enum qiymati yo\'q (Gemini 400 beradi)', () => {
  const walk = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o.enum)) assert.ok(o.enum.every(x => x !== ''), JSON.stringify(o.enum)); Object.values(o).forEach(walk); };
  walk(scr().SCHEMA);
});

test('lokal baholash: faktlar navbati, ball settle bilan tekshiriladi; lokal rejimda Gemini chaqirilmaydi', async () => {
  await M.Application.create({ id: 'L1', agencyId: A, clientId: 'cT', candidateId: 'k1', vacancyId: 'vS' }).catch(() => {});
  await M.Candidate.create({ id: 'k9', restaurantId: A, fullName: 'Lola', role: 'xostess', tgChatId: '509', shift: 'kechki' });
  await M.Application.create({ id: 'L9', agencyId: A, clientId: 'cT', candidateId: 'k9', vacancyId: 'vT', createdAt: new Date(Date.now() - 3600e3) });
  const f = await scr().pendingFacts(A, { limit: 10 });
  const k9 = f.find(x => x.candidateId === 'k9');
  assert.ok(k9, 'k9 navbatda');
  assert.equal(k9.applications[0].appId, 'L9');
  assert.equal(k9.applications[0].experienceRequired, false);
  // Vakansiya tajriba so'ramaydi — "exp" sababi bilan rad -> review (server tekshiruvi)
  const n = await scr().saveScores(A, [{ appId: 'L9', score: 3, exp: { v: 'none', note: 'tajribasiz' }, sched: { v: 'ok', note: 'kechki' },
    reqs: { v: 'ok', note: '' }, reason: 'exp', reqIdx: -1, dataGap: false, summary: 'x' }]);
  assert.equal(n, 1);
  const a = await M.Application.findOne({ id: 'L9' }).lean();
  assert.equal(a.ai.decision, 'review'); assert.equal(a.ai.by, 'claude');
  await M.Restaurant.updateOne({ id: A }, { $set: { aiScreenLocal: true } });
  await M.Application.updateOne({ id: 'L9' }, { $set: { 'ai.at': null } });
  aiCalls = 0;
  await scr().tick();
  assert.equal(aiCalls, 0, 'lokal rejim — AI chaqirilmaydi');
  await M.Restaurant.updateOne({ id: A }, { $set: { aiScreenLocal: false } });
});

test('server tekshiruvi: 18 dan kichik, faktda yo\'q tajriba, kunduzgi talaba, til bir daraja past — review', () => {
  const s = scr();
  const base = { exp: { v: 'ok', note: '' }, sched: { v: 'ok', note: '' }, reqs: { v: 'ok', note: '' }, reqIdx: -1, dataGap: false, summary: '', reason: '' };
  const F = { workHistory: [{ role: 'Ofitsiant', roleKey: 'ofitsiant', months: 60 }], study: 'no', russian: 'basic' };
  const V = { roleKey: 'ofitsiant', experienceRequired: true, minExpYears: 1, requirements: ['Rus tili — o\'rta daraja'] };
  assert.match(s.settle({ ...base, score: 9 }, F, V, { age: 14 }).guard, /18 ga to'lmagan/);
  assert.equal(s.settle({ ...base, score: 9 }, F, V, { age: 20 }).decision, 'fit');
  assert.match(s.settle({ ...base, score: 7 }, { workHistory: [], study: 'no' }, V).guard, /ish tarixi yo'q/);
  assert.match(s.settle({ ...base, score: 7, sched: { v: 'unk', note: '' }, exp: { v: 'none', note: '' } }, { workHistory: [], study: 'day' }, { ...V, experienceRequired: false }).guard, /Kunduzgi talaba/);
  assert.match(s.settle({ ...base, score: 4, reason: 'req', reqIdx: 0 }, F, V).guard, /Til darajasi/);
  assert.equal(s.settle({ ...base, score: 4, reason: 'req', reqIdx: 0 }, { ...F, russian: 'none' }, V).decision, 'reject');
  assert.equal(s.ageOf({ rawText: 'Tug\'ilgan sanangiz: 2012-11-17' }) < 18, true);
});

test('vakansiyalarni xabarsiz yopish (quiet): arizalar yakunlanadi, xabar yo\'q', async () => {
  const vr = require('../src/routes/vacancies');
  const l = vr.stack.find(x => x.route && x.route.path === '/close-many');
  const h = l.route.stack[l.route.stack.length - 1].handle;
  await M.Vacancy.create({ id: 'q1', agencyId: A, clientId: 'cS', title: 'Market kassiri', role: 'kassir', status: 'open' });
  await M.Application.create({ id: 'qa1', agencyId: A, clientId: 'cS', candidateId: 'k2', vacancyId: 'q1' });
  sent = [];
  const r = await new Promise((resolve, reject) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(j) { resolve(j); } };
    h({ user: { restaurantId: A }, body: { ids: ['q1'], apply: true, quiet: true }, get: () => 'test.local', protocol: 'https', headers: {} }, res, e => (e ? reject(e) : resolve(null)));
  });
  assert.equal(r.closed, 1); assert.equal(sent.length, 0);
  assert.equal((await M.Application.findOne({ id: 'qa1' }).lean()).reason, 'vac_closed');
  assert.equal((await M.Vacancy.findOne({ id: 'q1' }).lean()).status, 'closed');
});

test('TOP status: faol TOP birinchi, lavozimda ko\'pi bilan 3 ta, muddati o\'tgani TOP emas', () => {
  const vac = require('../src/services/vacancy');
  const fut = new Date(Date.now() + 864e5), past = new Date(Date.now() - 864e5);
  const L = [1, 2, 3, 4].map(i => ({ id: 'o' + i, role: 'ofitsiant', topUntil: fut }))
    .concat([{ id: 'x1', role: 'xostess', topUntil: fut }, { id: 'x2', role: 'xostess', topUntil: past }, { id: 'n1', role: 'ofitsiant' }]);
  const T = vac.topIds(L, 0);
  assert.equal([...T].filter(id => id.startsWith('o')).length, 3, 'ofitsiantda 3 ta');
  assert.ok(T.has('x1')); assert.ok(!T.has('x2'), 'muddati o\'tgan'); assert.ok(!T.has('n1'));
  // Navbat: ertasi kuni boshqa uchtalik
  assert.notDeepEqual([...vac.topIds(L, 0)].sort(), [...vac.topIds(L, 1)].sort());
  assert.equal(vac.isTop({ topUntil: past }), false);
});

test('maosh "kelishiladi" (salaryNego) — vakansiya to\'liq hisoblanadi, matni bor', () => {
  const vac = require('../src/services/vacancy');
  const v = { title: 'Ofitsiant', schedule: '6/1, 10:00–22:00', location: 'Yunusobod', requirements: ['Xushmuomala'], duties: ['Mehmon kutish'] };
  assert.deepEqual(vac.missing(v, 'Kafe'), ['maosh']);
  assert.deepEqual(vac.missing(Object.assign({ salaryNego: true }, v), 'Kafe'), []);
  assert.equal(vac.salaryText({ salaryNego: true }, 'uz'), 'Maosh kelishiladi');
  assert.equal(vac.clean({ salaryNego: true }).salaryNego, true);
});
