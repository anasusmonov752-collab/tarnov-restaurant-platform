// ── Laylo bilan suhbat (services/laylo): reja faqat HR tasdig'i bilan, har amal shu lahzadagi holat bilan tekshiriladi, xato bo'lsa Laylo davom etadi ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, ly, ai, hr, sent = [], N = [], SOROV = [], tugadi;
const A = 'agLY', KUN = 864e5;
const vosita = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't' + SOROV.length, name, input }] }), gap = (javob, x = {}) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ javob, nomzodlar: [], kayf: 'tinch', ...x }) }] });
const reja = (ishlar, x = {}) => vosita('reja', { gap: 'Shunday qilaman.', ishlar, ...x });
before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } }); await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Application', 'Restaurant', 'Shortlist', 'Interview', 'LayloGap']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram'); tg.sendMessage = async (tok, chat, text) => { sent.push({ chat, text }); return { message_id: 1 }; }; tg.platformToken = () => 'x';
  ai = require('../src/services/ai'); ai.isConfigured = () => true;
  ai.qadam = async o => { SOROV.push(structuredClone(o.messages)); const x = N.shift(); if (!x) throw Error('model yiqildi'); return typeof x === 'function' ? x(o.messages) : x; };
  ly = require('../src/services/laylo'); hr = require('../src/services/hr');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });
beforeEach(async () => {
  sent = []; N = []; SOROV = []; await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', status: 'active', tgChatId: 'c100', credits: 3, hr: { on: true, ai: '' } });
  await M.Vacancy.create({ id: 'v1', agencyId: A, clientId: 'cl1', title: 'Xostess', role: 'xostess', schedule: '2/2, 10:00-22:00', salaryFrom: 4e6, salaryTo: 6e6, status: 'open', headcount: 2, hr: { savol: [{ id: 's1', q: 'Tunda ishlaysizmi?', ru: '' }], nice: ['lang'], vaqt: { days: [1, 2, 3, 4, 5, 6, 7], from: '09:00', to: '18:00' } } });
  for (const [i, ism] of ['Aziza Karimova', 'Bekzod Aliyev'].entries()) {
    await M.Candidate.create({ id: 'k' + i, restaurantId: A, fullName: ism, phone: '+99890111223' + i, role: 'xostess', age: 22, tgChatId: 'k20' + i, tgState: 'linked', jobStatus: 'active' });
    await M.Application.create({ id: 'a' + i, agencyId: A, clientId: 'cl1', vacancyId: 'v1', candidateId: 'k' + i, src: 'own', state: 'new' });
  }
});
const client = () => M.Client.findOne({ id: 'cl1' }), men = async () => hr.members(await client())[0], nb = i => ly.nB('v1~k' + i), oxl = () => M.LayloGap.findOne({ k: 'l' }).sort({ at: -1 }).lean();
const ayt = async (...J) => { N.push(...J); return ly.ayt({ client: await client(), m: await men() }); };
const ish = async (f, x) => ly[f]({ client: await client(), m: await men(), ...x });
const yoz = async (text, ...J) => { N.push(...J); await ish('yoz', { text }); await tinch(); }, tinch = async () => { for (let i = 0; i < 200; i++) { await new Promise(r => setTimeout(r, 25)); if (!ly.ishi(await client(), (await men()).id)) return; } throw Error('tugamadi'); };
const ert = (s = '14:00') => ly.vaqtY(ly.M.kunB(Date.now()) + KUN).slice(0, 11) + s;

test('oddiy savolga javob: holat modelga boradi, telefon va familiya bormaydi', async () => {
  await yoz('Kim yozdi?', gap('Aziza va Bekzod yozdi.', { nomzodlar: [nb(0), 'nyolgon'] })); const g = await oxl(); assert.equal(g.t, 'Aziza va Bekzod yozdi.'); assert.deepEqual(g.kim, ['v1~k0']); assert.equal(g.reja, null);
  const T = JSON.stringify(SOROV); assert.match(T, /hozirgi_holat/); assert.doesNotMatch(T, /998901112/); assert.doesNotMatch(T, /Karimova/);
  await yoz('Rahmat', gap('Arzimaydi.')); const X = SOROV.at(-1); assert.deepEqual(X.map(m => m.role), ['user', 'assistant', 'user'], 'oldingi gaplar esida'); assert.match(X[0].content, /Kim yozdi/);
});

test('reja tasdiqsiz bajarilmaydi, ikki marta boshlanmaydi, tugagach davomi eslatmaga aylanadi', async () => {
  await ayt(reja([{ tur: 'chaqir', nomzodlar: [nb(0)], vaqtlar: [ert()] }], { keyin: { matn: 'Kelishini so\'ra', vaqt: ert('10:00'), shart: 'javob_kelmasa' } })); let g = await oxl();
  assert.equal(g.h, 'kut'); assert.deepEqual(g.reja.ish[0].k, ['v1~k0']); assert.equal((await M.Application.findOne({ id: 'a0' })).state, 'new'); assert.equal(sent.length, 0, 'nomzodga hech narsa ketmaydi');
  await assert.rejects(ish('natija', { id: g.id, nat: [] }), /topilmadi/); assert.equal((await ish('bosh', { id: g.id })).ok, true); await assert.rejects(ish('bosh', { id: g.id }), /allaqachon/);
  assert.deepEqual(await ish('natija', { id: g.id, nat: [{ ok: 1, xato: [] }] }), { ok: true, davom: false }); g = await M.LayloGap.findOne({ id: g.id }).lean(); assert.equal(g.h, 'tamom');
  const e = await M.LayloGap.findOne({ k: 'e' }).lean(); assert.deepEqual([e.h, e.shart, e.kim[0]], ['kut', 'javob_kelmasa', 'v1~k0']);
});

test('noto\'g\'ri reja HR\'ga chiqmaydi: model sababini ko\'rib tuzatadi', async () => {
  await ayt(reja([{ tur: 'chaqir', nomzodlar: [nb(0)], vaqtlar: ['2020-01-01 10:00'] }]), reja([{ tur: 'chaqir', nomzodlar: [nb(0), nb(1)], vaqtlar: [ert(), ert()] }]), reja([{ tur: 'chaqir', nomzodlar: [nb(0), nb(1)], vaqtlar: [ert(), ert('15:00')] }]));
  assert.equal(SOROV.length, 3); assert.match(JSON.stringify(SOROV[1].at(-1)), /BAJARIB BO'LMAYDI/); assert.match(JSON.stringify(SOROV[2].at(-1)), /BAJARIB BO'LMAYDI/); assert.equal((await oxl()).reja.ish[0].t.length, 2);
});

test('bajarilmagani bo\'lsa Laylo o\'zi davom etadi', async () => {
  await ayt(reja([{ tur: 'chaqir', nomzodlar: [nb(0)], vaqtlar: [ert()] }])); const g = await oxl(); await ish('bosh', { id: g.id }); N.push(gap('Azizaga yuborilmadi. Qayta urinaymi?', { kayf: 'xavotir' }));
  assert.equal((await ish('natija', { id: g.id, nat: [{ ok: 0, xato: [{ k: 'v1~k0', m: 'Telegram yopiq' }] }] })).davom, true); await tinch(); assert.match(JSON.stringify(SOROV.at(-1)), /Bajarilmagani bor/); assert.match((await oxl()).t, /yuborilmadi/);
});

test('holat o\'zgargan bo\'lsa eski reja bajarilmaydi, Laylo yangisini tuzadi', async () => {
  await ayt(reja([{ tur: 'chaqir', nomzodlar: [nb(0)], vaqtlar: [ert()] }])); const g = await oxl(); await M.Application.updateOne({ id: 'a0' }, { $set: { state: 'rejected', reason: 'other', decidedAt: new Date() } }); N.push(gap('Aziza rad etilgan ekan.'));
  assert.equal((await ish('bosh', { id: g.id })).eski, true); await tinch(); assert.equal((await M.LayloGap.findOne({ id: g.id })).h, 'eski'); assert.match((await oxl()).t, /rad etilgan/);
});

test('birovning rejasi va bekor qilingani bajarilmaydi', async () => {
  await ayt(reja([{ tur: 'vakansiya_soni', vakansiya: ly.zB('v1'), son: 5 }])); const g = await oxl(), m = { ...(await men()), id: 'begona' }; await assert.rejects(ly.bosh({ client: await client(), m, id: g.id }), /topilmadi/);
  await ish('bekor', { id: g.id }); await assert.rejects(ish('bosh', { id: g.id }), /allaqachon/); assert.equal((await M.Vacancy.findOne({ id: 'v1' })).headcount, 2);
});

test('model yiqilsa HR javobsiz qolmaydi', async () => { await yoz('Salom'); const g = await oxl(); assert.equal(g.kayf, 'xavotir'); assert.match(g.t, /hech narsa o'zgarmadi/); });

test('eslatma vaqtida keladi, Telegramga ham boradi, ikki marta ketmaydi', async () => {
  await ayt(vosita('eslatma', { amal: 'qosh', matn: 'Hisobotni yuborish', vaqt: ert('10:00') }), gap('Eslataman.')); const e = await M.LayloGap.findOne({ k: 'e' }).lean(); assert.equal(e.shart, ''); assert.equal(await ly.tick(new Date()), 0);
  const t = new Date(+e.vaqt + 6e4); assert.equal(await ly.tick(t), 1); assert.equal(await ly.tick(t), 0); assert.equal(sent.length, 1); assert.match(sent[0].text, /Hisobotni yuborish/); const g = await oxl(); assert.deepEqual([g.ozi, g.kor], [true, false]);
  await ish('korildi'); assert.equal((await oxl()).kor, true);
});

test('o\'zi davom etadigan eslatma tunda yurmaydi; javob kelgan bo\'lsa kerak emas', async () => {
  const b = ly.M.kunB(Date.now()) + KUN, x = { agencyId: A, clientId: 'cl1', by: (await men()).id, k: 'e', h: 'kut', t: 'Yana so\'ra', kim: ['v1~k0'] };
  await M.LayloGap.create({ id: 'e1', ...x, shart: 'javob_kelmasa', vaqt: new Date(b) }); assert.equal(await ly.tick(new Date(b + 2 * 36e5)), 0); assert.equal((await M.LayloGap.findOne({ id: 'e1' })).h, 'kut');
  await M.LayloGap.create({ id: 'e0', ...x, shart: 'davom', vaqt: new Date(b + 20 * 36e5) }); assert.equal(await ly.tick(new Date(b + 26 * 36e5)), 0, 'kunduzgi ish kechiksa, tunda bezovta qilmaydi'); await M.LayloGap.updateOne({ id: 'e0' }, { $set: { vaqt: new Date(b + 2 * 36e5) } });
  N.push(gap('Bugun ikki suhbat bor.')); assert.equal(await ly.tick(new Date(b + 2 * 36e5 + 6e4)), 1, 'HR tungi vaqtni o\'zi aytgan bo\'lsa, o\'sha paytda');
  N.push(gap('Aziza hali javob bermadi.')); assert.equal(await ly.tick(new Date(b + 10 * 36e5)), 1); assert.match(JSON.stringify(SOROV.at(-1)), /Hali javob bermagani/);
  await M.LayloGap.create({ id: 'e2', ...x, shart: 'javob_kelmasa', vaqt: new Date(b) }); await M.Application.updateOne({ id: 'a0' }, { $set: { state: 'rejected' } }); await ly.tick(new Date(b + 10 * 36e5)); assert.equal((await M.LayloGap.findOne({ id: 'e2' })).h, 'kerakmas');
});

test('HR oldingi rejadan qaytsa, u bekor bo\'ladi: keyingi «ha» eskisini bajarmaydi', () => {
  const s = require('fs').readFileSync(require('path').join(__dirname, '../public/hr/laylo.js'), 'utf8'), v = require('fs').readFileSync(require('path').join(__dirname, '../src/services/laylo.js'), 'utf8');
  assert.match(s, /HA\.test\(m\) \|\| TAS\.test\(m\)\) && kutR\(\) && kutR\(\) === oxL\(\)/); assert.match(v, /j\.reja_bekor === true\) await LayloGap\.updateMany/);
});

test('panel kutib turadi: Laylo tugatgan zahoti gaplar bilan qaytadi', async () => {
  let och; N.push(() => new Promise(f => { och = () => f(gap('Tayyor.')); })); await ish('yoz', { text: 'Kim yozdi?' }); const c = await client(), id = (await men()).id; while (!och) await new Promise(r => setTimeout(r, 10));
  const h = ly.ishi(c, id); assert.deepEqual(Object.keys(await ly.kutIsh(c, id, {})), ['ish'], 'eski panel uchun darrov javob'); let tugadi = 0; const p = ly.kutIsh(c, id, { q: h.q, k: String(h.kim) }).then(r => { tugadi = 1; return r; });
  await new Promise(r => setTimeout(r, 200)); assert.equal(tugadi, 0); och(); const r = await p; assert.equal(r.ish, null); assert.equal(r.gap.at(-1).t, 'Tayyor.');
});

test('ovoz matni javob yozilib tugamasdan tayyor; to\'xtatilsa bo\'sh; og\'ir rejada «tasdiqlayman» so\'raladi', async () => {
  const asl = ai.qadam; let och; ai.qadam = async o => { assert.equal(typeof o.oqim, 'function'); o.oqim('{"javob":"Bugun ik'); o.oqim('{"javob":"Bugun ikki suhbat bor.","nomz'); await new Promise(f => { och = f; }); return gap('Bugun ikki suhbat bor.'); };
  try { await ish('yoz', { text: 'Nechta suhbat bor?', ovoz: true }); const c = await client(), id = (await men()).id; assert.equal(await ly.gapi(c, id), 'Bugun ikki suhbat bor.'); assert.ok(ly.ishi(c, id), 'hali yozyapti'); och(); await tinch();
    och = null; ai.qadam = async () => { await new Promise(f => { och = f; }); return gap('Kech'); }; await ish('yoz', { text: 'Yana?', ovoz: true }); while (!och) await new Promise(r => setTimeout(r, 10)); const p = ly.gapi(c, id); ly.toxta(c, id); assert.equal(await p, ''); och(); await new Promise(r => setTimeout(r, 100)); } finally { ai.qadam = asl; }
  N.push(reja([{ tur: 'rad', nomzodlar: [nb(0)], sabab: 'exp' }])); await ish('yoz', { text: 'Azizaga rad javobi', ovoz: true }); assert.match(await ly.gapi(await client(), (await men()).id), /«tasdiqlayman» deng\.$/); await tinch(); assert.equal((await oxl()).h, 'kut');
});

test('og\'ir ish: rad, yopish yoki besh kishidan ko\'p; so\'rash HR tilida', () => {
  const M_ = ly.M, k = n => Array.from({ length: n }, (_, i) => 'v~' + i); assert.equal(M_.ogir({ ish: [{ tur: 'chaqir', k: k(4) }] }), false); assert.equal(M_.ogir({ ish: [{ tur: 'xabar', k: k(5) }] }), true); assert.equal(M_.ogir({ ish: [{ tur: 'rad', k: k(1) }] }), true); assert.equal(M_.ogir({ ish: [{ tur: 'vakansiya_yop', z: 'v' }] }), true); assert.equal(M_.ogir(null), false);
  assert.equal(M_.sora('Azizani chaqiraman.', { ish: [{ tur: 'chaqir', k: k(1) }] }), ' Tasdiqlaysizmi?'); assert.equal(M_.sora('Приглашу Азизу.', { ish: [{ tur: 'chaqir', k: k(1) }] }), ' Подтверждаете?');
  assert.equal(M_.qayta('Rad javobi ketadi.', { ish: [{ tur: 'rad', k: k(7) }] }), 'Bu ish 7 kishiga ta’sir qiladi. Rozi bo‘lsangiz, «tasdiqlayman» deng.'); assert.match(M_.qayta('Откажу семи кандидатам.', { ish: [{ tur: 'rad', k: k(7) }] }), /7 кандидатов\. Если согласны, скажите «подтверждаю»\.$/);
});
