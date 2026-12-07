// ── Botni o'zi topgan nomzod: bot -> anketa -> ariza (2026-11-19 tahlili tuzatishlari) ──
// 1) botda tanlangan lavozim anketada QAYTA so'ralmaydi (umumiy anketada ham)
// 2) botda ko'rsatilgan ishlarga anketa tugagach ariza O'ZI ketadi; bot savollari faqat birinchisiga
// 3) tug'ilgan sana: 16–70 yosh, kalendar xatosi rad etiladi
// 4) lavozim tugmalarida ochiq ishlar soni, ishi borlar oldin
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, ft, survey, sent = [];
const A = 'agAF';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Restaurant', 'Survey', 'SurveyResponse', 'Application'])
    M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.platformToken = () => 'x';
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return { message_id: 1 }; };
  ft = require('../src/services/firstTouch');
  survey = require('../src/services/survey');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  sent = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true,
    adminEmail: 'af@test.uz', adminPassword: 'secret1', telegram: { adminChatId: 'adm' } });
  await survey.ensureDefault(A);
});

const vacancy = (id, x = {}) => M.Vacancy.create(Object.assign({
  id, agencyId: A, clientId: 'cl1', title: 'Ofitsiant', role: 'ofitsiant', status: 'open',
  listed: true, confirmedAt: new Date(), location: 'Chilonzor', salaryFrom: 4e6, salaryTo: 5e6
}, x));

test('lavozim botdan anketaga o\'tadi: umumiy anketada "Qaysi lavozim?" so\'ralmaydi', async () => {
  await ft.candidateRole({ agencyId: A, role: 'barmen', lang: 'uz', tgUserId: '501', chatId: '501', appBase: 'https://x' });
  const r = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '501' }).lean();
  assert.equal(r.role, 'barmen');
  assert.deepEqual(r.offerIds, []);                         // barmenda ochiq ish yo'q
  const s = await M.Survey.findOne({ agencyId: A, id: r.surveyId }).lean();
  assert.ok(!s.role, 'barmenning alohida anketasi yo\'q — umumiy');
  const preset = survey.presetRoleOf(r, s, null);
  assert.equal(preset, 'barmen');
  assert.ok(!survey.visibleQuestions(s, preset).some(q => q.id === 'role'));
  // Vakansiya havolasi ustun turadi
  assert.equal(survey.presetRoleOf(r, s, { role: 'oshpaz' }), 'oshpaz');
});

test('anketa tugagach botda ko\'rsatilgan ishlarga ariza O\'ZI KETMAYDI — nomzod kabinetda o\'zi beradi (Anas, 2026-12-04)', async () => {
  await vacancy('v1');
  await vacancy('v2', { title: 'Ranner' });
  await ft.candidateRole({ agencyId: A, role: 'ofitsiant', lang: 'uz', tgUserId: '502', chatId: '502', appBase: 'https://x' });
  const r = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '502' });
  r.answers = { fullName: 'Aziza Karimova', consent: true, startWhen: 'now', photoLater: true };
  r.phone = '+998901234567'; r.phoneVerifiedAt = new Date();
  await r.save();
  const out = await survey.finalize(r, { appBase: 'https://x' });
  sent = [];
  const done = await require('../src/services/anketaDone').afterFinalize(r, out, { appBase: 'https://x', lang: 'uz' });
  assert.equal(out.applied, false);
  assert.equal(out.candidate.role, 'ofitsiant');            // lavozim botdagi tanlovdan
  assert.equal(await M.Application.countDocuments({ agencyId: A, candidateId: out.candidate.id }), 0);
  assert.equal(done.next, 'jobs');                           // anketa.html -> kabinet "Ish o'rinlari"
  const toCand = sent.filter(m => m.chat === '502');
  assert.ok(toCand.length >= 1 && /#jobs/.test(JSON.stringify(toCand[0])), 'rahmatda "Ish o\'rinlari" tugmasi');
});

test('tug\'ilgan sana: 16 yoshdan kichik va kalendar xatosi rad etiladi', () => {
  const q = { id: 'birthDate', type: 'date', required: true };
  const y = new Date().getFullYear();
  assert.throws(() => survey.checkAnswer(q, `${y - 15}-01-01`));
  assert.throws(() => survey.checkAnswer(q, '2003-02-31'));
  assert.throws(() => survey.checkAnswer(q, '1940-01-01'));
  assert.equal(survey.checkAnswer(q, '2003-02-28'), '2003-02-28');
});

test('birinchi ekran: lavozim tugmalarida son, ishi bor lavozim oldin', async () => {
  await vacancy('v1'); await vacancy('v2'); await vacancy('v3', { role: 'oshpaz' });
  const pick = await ft.candidatePick({ agencyId: A, lang: 'uz' });
  const first = pick.keyboard[0][0];
  assert.equal(first.callback_data, 'ft:c:ofitsiant');
  assert.match(first.text, /· 2$/);
  const all = pick.keyboard.flat();
  assert.match(all.find(b => b.callback_data === 'ft:c:oshpaz').text, /· 1$/);
  // Ishi yo'q lavozim tugmasi CHIQMAYDI (Anas, 2026-11-27: "aji-buji lavozimlar")
  assert.ok(!all.some(b => b.callback_data === 'ft:c:barmen'));
});

test('birinchi ekran: ro\'yxatdan tashqari ish (boshqa) ham tugma oladi, nomi bilan; uzun nom alohida qatorda', async () => {
  await vacancy('o1', { role: 'boshqa', title: 'HR-rekruter (ommaviy yollash)' });
  await vacancy('o2', { role: 'operator', title: 'Call operator' });
  await vacancy('o3'); await vacancy('o4');
  const pick = await ft.candidatePick({ agencyId: A, lang: 'uz' });
  assert.ok(!/\{top\}|call-markaz operatori 1/.test(pick.text), pick.text);    // taqsimot matnda yo'q
  assert.match(pick.text, /<b>4 ta ochiq ish<\/b>/);
  assert.equal(pick.photo, 'img/bot-welcome-uz.jpg');                         // brend rasmi bilan
  const all = pick.keyboard.flat();
  assert.equal(all.find(b => b.callback_data === 'ft:c:boshqa').text, 'HR-rekruter · 1');
  const opRow = pick.keyboard.find(r => r.some(b => b.callback_data === 'ft:c:operator'));
  assert.equal(opRow.length, 1, 'uzun nom alohida qatorda');
  // "Boshqa" bosilsa — shu ishning o'zi, sarlavhasi o'z nomi bilan
  const r = await ft.candidateRole({ agencyId: A, role: 'boshqa', lang: 'uz', tgUserId: '901', chatId: '901', appBase: 'https://x' });
  assert.match(r.text, /<b>HR-rekruter<\/b> — <b>1 ta ish<\/b> sizni kutyapti/);
  assert.ok(!/va shunga yaqin/.test(r.text));
  // Anketada "Qaysi lavozimda?" QAYTA so'ralmaydi (Anas, 2026-11-27: "lavozim tanlangandan keyin nimaga kerak?")
  const resp = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '901' }).lean();
  const s = await M.Survey.findOne({ agencyId: A, id: resp.surveyId }).lean();
  const preset = survey.presetRoleOf(resp, s, null);
  assert.equal(preset, 'boshqa');
  assert.ok(!survey.visibleQuestions(s, preset).some(q => q.id === 'role'));
});

test('"Qaysi lavozimda?" ro\'yxatida "Boshqa ish" bor — eski (bazadagi) anketada ham', async () => {
  const s = await M.Survey.findOne({ agencyId: A, isDefault: true }).lean();
  s.questions.find(q => q.id === 'role').options = s.questions.find(q => q.id === 'role').options.filter(x => x.key !== 'boshqa');
  const q = survey.visibleQuestions(s, '').find(x => x.id === 'role');
  assert.equal(q.options[q.options.length - 1].uz, 'Boshqa ish');
  assert.equal(survey.checkAnswer(q, 'boshqa'), 'boshqa');
});

test('birinchi ekran: ish umuman yo\'q bo\'lsa — hamma lavozim (anketa kelajakdagi ish uchun)', async () => {
  const pick = await ft.candidatePick({ agencyId: 'bosh-agentlik', lang: 'uz' });
  assert.ok(pick.keyboard.flat().some(b => b.callback_data === 'ft:c:barmen'));
});

// ── E'lon kanali avto-arizasi (survey.AUTO_APPLY.trn, 2026-12-07) ──
test('Tarnov e\'loni (kanal trn): anketa tugagach tanlagan lavozimi bo\'yicha Tarnov vakansiyasiga ariza o\'zi; nomzod "Ish o\'rinlari"ga', async () => {
  await M.Client.create({ id: 'clT', agencyId: A, name: 'Tarnov Restaurant', status: 'active' });
  await M.Client.create({ id: 'clX', agencyId: A, name: 'Boshqa kafe', status: 'active' });
  await vacancy('t1', { clientId: 'clT', title: 'Ofitsiant' });
  await vacancy('t2', { clientId: 'clT', title: 'Ranner (ovqat tashuvchi)' });
  await vacancy('t3', { clientId: 'clT', title: 'Xostess', role: 'xostess' });
  await vacancy('x1', { clientId: 'clX', title: 'Ofitsiant' });
  await ft.candidateRole({ agencyId: A, role: 'ofitsiant', lang: 'uz', tgUserId: '601', chatId: '601', appBase: 'https://x' });
  const r = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '601' });
  r.channel = 'trn';
  r.answers = { fullName: 'Madina Karimova', consent: true, startWhen: 'now', photoLater: true };
  r.phone = '+998901234599'; r.phoneVerifiedAt = new Date();
  await r.save();
  const out = await survey.finalize(r, { appBase: 'https://x' });
  sent = [];
  const done = await require('../src/services/anketaDone').afterFinalize(r, out, { appBase: 'https://x', lang: 'uz' });
  const apps = await M.Application.find({ agencyId: A, candidateId: out.candidate.id }).lean();
  assert.deepEqual(apps.map(a => a.vacancyId), ['t1'], 'faqat Tarnov "Ofitsiant" (Ranner, Xostess, boshqa mijoz — yo\'q)');
  assert.equal(out.auto, true);
  assert.equal(done.next, 'jobs', 'Arizalarim emas — Ish o\'rinlari');
  const msg = sent.find(m => m.chat === '601');
  assert.match(msg.text, /Tarnov Restaurant'ga yuborildi: «Ofitsiant»/);
  assert.ok(/#jobs/.test(JSON.stringify(msg.extra)) && !/#apps/.test(JSON.stringify(msg.extra)));
});

test('avto-ariza kanali emas (vakuz) — avto-ariza yo\'q (2026-12-04 qoidasi o\'zgarmagan)', async () => {
  await M.Client.create({ id: 'clT', agencyId: A, name: 'Tarnov Restaurant', status: 'active' });
  await vacancy('t1', { clientId: 'clT', title: 'Ofitsiant' });
  await ft.candidateRole({ agencyId: A, role: 'ofitsiant', lang: 'uz', tgUserId: '602', chatId: '602', appBase: 'https://x' });
  const r = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '602' });
  r.channel = 'vakuz';
  r.answers = { fullName: 'Aziz Karimov', consent: true, startWhen: 'now', photoLater: true };
  r.phone = '+998901234598'; r.phoneVerifiedAt = new Date();
  await r.save();
  const out = await survey.finalize(r, { appBase: 'https://x' });
  assert.equal(await M.Application.countDocuments({ agencyId: A, candidateId: out.candidate.id }), 0);
});

test('Tarnov e\'loni: "Menejer" tanlagan — Zal menejeri vakansiyasiga ariza o\'zi', async () => {
  await M.Client.create({ id: 'clT', agencyId: A, name: 'Tarnov Restaurant', status: 'active' });
  await vacancy('zm', { clientId: 'clT', title: 'Zal menejeri', role: 'menejer' });
  await vacancy('of', { clientId: 'clT', title: 'Ofitsiant' });
  await ft.candidateRole({ agencyId: A, role: 'menejer', lang: 'uz', tgUserId: '603', chatId: '603', appBase: 'https://x' });
  const r = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '603' });
  r.channel = 'trn';
  r.answers = { fullName: 'Sardor Aliyev', consent: true, startWhen: 'now', photoLater: true };
  r.phone = '+998901234597'; r.phoneVerifiedAt = new Date();
  await r.save();
  const out = await survey.finalize(r, { appBase: 'https://x' });
  const apps = await M.Application.find({ agencyId: A, candidateId: out.candidate.id }).lean();
  assert.deepEqual(apps.map(a => a.vacancyId), ['zm']);
});

// 2026-12-07 kech: Tarnov e'loniga javob matni `a_<kod>_tg` havolasini beradi — `tg` ham Tarnov qoidalari bilan
test('kanal tg (Telegram e\'loni) — Tarnov avto-arizasi trn bilan bir xil', async () => {
  await M.Client.create({ id: 'clT', agencyId: A, name: 'Tarnov Restaurant', status: 'active' });
  await vacancy('t1', { clientId: 'clT', title: 'Ofitsiant' });
  await ft.candidateRole({ agencyId: A, role: 'ofitsiant', lang: 'uz', tgUserId: '604', chatId: '604', appBase: 'https://x' });
  const r = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '604' });
  r.channel = 'tg';
  r.answers = { fullName: 'Dilnoza Aliyeva', consent: true, startWhen: 'now', photoLater: true };
  r.phone = '+998901234596'; r.phoneVerifiedAt = new Date();
  await r.save();
  const out = await survey.finalize(r, { appBase: 'https://x' });
  assert.equal(out.auto, true);
  assert.deepEqual((await M.Application.find({ agencyId: A, candidateId: out.candidate.id }).lean()).map(a => a.vacancyId), ['t1']);
});

test('autoBackfill: tushmay qolgan arizalar — apply:false faqat ro\'yxat, apply:true jim yaratadi, bori takrorlanmaydi', async () => {
  await M.Client.create({ id: 'clT', agencyId: A, name: 'Tarnov Restaurant', status: 'active' });
  await vacancy('t1', { clientId: 'clT', title: 'Ofitsiant' });
  await ft.candidateRole({ agencyId: A, role: 'ofitsiant', lang: 'uz', tgUserId: '605', chatId: '605', appBase: 'https://x' });
  const r = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '605' });
  r.channel = 'vakuz';   // avto-arizasiz tugaydi
  r.answers = { fullName: 'Kamola Yusupova', consent: true, startWhen: 'now', photoLater: true };
  r.phone = '+998901234595'; r.phoneVerifiedAt = new Date();
  await r.save();
  const out = await survey.finalize(r, { appBase: 'https://x' });
  await M.SurveyResponse.updateOne({ id: r.id }, { $set: { channel: 'tg' } });   // eski havola: kalit tg edi
  const since = new Date(Date.now() - 864e5);
  sent = [];
  const pre = await survey.autoBackfill({ agencyId: A, since, apply: false });
  assert.equal(pre.length, 1);
  assert.deepEqual(pre[0].vacancies, ['Ofitsiant']);
  assert.equal(await M.Application.countDocuments({ agencyId: A, candidateId: out.candidate.id }), 0, 'apply:false yozmaydi');
  const done = await survey.autoBackfill({ agencyId: A, since, apply: true });
  assert.equal(done[0].applied, 1);
  assert.equal(await M.Application.countDocuments({ agencyId: A, candidateId: out.candidate.id, vacancyId: 't1' }), 1);
  assert.equal(sent.length, 0, 'jim — hech kimga xabar ketmaydi');
  assert.equal((await survey.autoBackfill({ agencyId: A, since, apply: false })).length, 0, 'ikkinchi marta — bo\'sh');
});

test('avto-ariza: mijoz bu odamni allaqachon biladi (rad etilgan arizasi bor) — yangi ariza yo\'q', async () => {
  await M.Client.create({ id: 'clT', agencyId: A, name: 'Tarnov Restaurant', status: 'active' });
  await vacancy('t1', { clientId: 'clT', title: 'Ofitsiant' });
  await vacancy('t9', { clientId: 'clT', title: 'Call operator' });
  await ft.candidateRole({ agencyId: A, role: 'ofitsiant', lang: 'uz', tgUserId: '606', chatId: '606', appBase: 'https://x' });
  const r = await M.SurveyResponse.findOne({ agencyId: A, tgUserId: '606' });
  r.channel = 'vakuz';
  r.answers = { fullName: 'Shukur Aliyev', consent: true, startWhen: 'now', photoLater: true };
  r.phone = '+998901234594'; r.phoneVerifiedAt = new Date();
  await r.save();
  const out = await survey.finalize(r, { appBase: 'https://x' });
  await M.Application.create({ id: 'old1', agencyId: A, vacancyId: 't9', candidateId: out.candidate.id, clientId: 'clT', state: 'rejected' });
  await M.SurveyResponse.updateOne({ id: r.id }, { $set: { channel: 'tg' } });
  const rows = await survey.autoBackfill({ agencyId: A, since: new Date(Date.now() - 864e5), apply: false });
  assert.equal(rows.length, 0, 'Tarnov rad etgan odam qayta "Yangi"ga chiqmaydi');
});
