// ── Nomzod ovozi (services/ovoz): aniq savol, HR so'rashi, rozilik, qayta so'ralmasligi ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, ps, ask, ovoz, hr, apps, sent = [], mid = 0;
const A = 'agOV', V = (id, dur = 12) => ({ file_id: id, duration: dur });

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Vacancy', 'Application', 'Restaurant', 'Shortlist', 'Ask']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return { message_id: ++mid }; };
  tg.platformToken = () => 'x';
  ps = require('../src/services/prescreen'); ask = require('../src/services/ask'); ovoz = require('../src/services/ovoz'); hr = require('../src/services/hr'); apps = require('../src/services/applications');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  sent = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Client.create([{ id: 'cl1', agencyId: A, name: 'Rayhon', status: 'active', tgChatId: 'c100', credits: 3 }, { id: 'cl2', agencyId: A, name: 'Bahor', status: 'active', tgChatId: 'c101', credits: 3 }]);
  const v = { agencyId: A, role: 'ofitsiant', shift: 'kechki', location: 'Chilonzor', salaryFrom: 4e6, salaryTo: 5e6, status: 'open' };
  await M.Vacancy.create([{ ...v, id: 'v1', clientId: 'cl1', title: 'Ofitsiant' }, { ...v, id: 'v2', clientId: 'cl2', title: 'Idish yuvuvchi', role: 'boshqa' }]);
  await M.Candidate.create({ id: 'k1', restaurantId: A, fullName: 'Aziza', phone: '+998901112233', role: 'ofitsiant', location: 'Chilonzor', tgChatId: 'k200', tgState: 'linked', jobStatus: 'active' });
});
const k1 = () => M.Candidate.findOne({ id: 'k1' }).lean(), cl = id => M.Client.findOne({ id }), app = id => M.Application.findOne({ vacancyId: id }).lean();
const tugma = m => ((m.extra || {}).reply_markup || {}).inline_keyboard.flat().map(b => b.callback_data), kb = r => (r.keyboard || []).flat().map(b => b.callback_data);
const bos = d => ps.handleCallback({ data: d, chatId: 'k200' });
async function yetkaz(vid) {                    // ariza -> uch savol; oxirgi javobi
  await apps.submit({ cand: await M.Candidate.findOne({ id: 'k1' }), vacancy: await M.Vacancy.findOne({ id: vid }).lean(), appBase: 'https://x' });
  const a = await app(vid); let r; for (const q of ['f:ID:ok', 's:ID:now', 'c:ID:60']) r = await bos('ps:' + q.replace('ID', a.id)); return { a, r };
}

test('savollar: hamma lavozimda ikkitadan, ikki tilda; vakansiyadan to\'g\'ri tanlanadi', () => {
  assert.deepEqual(Object.keys(ovoz.SAVOL).sort(), Object.keys(hr.KINDS).sort());
  for (const Q of Object.values(ovoz.SAVOL)) { assert.equal(Q.length, 2); for (const q of Q) assert.ok(q.length === 2 && q.every(s => s.length > 15 && s.length < 90)); }
  assert.equal(ovoz.keyFor({ role: 'boshqa', title: 'Idish yuvuvchi' }), 'ov.yuvuvchi.0'); assert.equal(ovoz.keyFor({}), 'ov.boshqa.0');
  for (const k of ['ov.constructor.0', 'ov.ofitsiant.2', 'last', '']) assert.equal(ovoz.isKey(k), false);
});

test('ariza: lavozimga mos savol -> ovoz -> rozilik -> keyingi arizada so\'ralmaydi -> profildan olish', async () => {
  const { a, r } = await yetkaz('v1');
  assert.match(r.edit, /Mehmon kirib, stolga/); assert.deepEqual(kb(r), [`ps:v:${a.id}:skip`]);       // oldingi ovozi yo'q
  const t = await ovoz.onVoice({ cand: await k1(), voice: V('F1') });
  assert.deepEqual(kb(t), [`ov:y:a:${a.id}`, `ov:n:a:${a.id}`]);
  const s = (await app('v1')).screen; assert.deepEqual([s.step, s.voiceFileId, s.voiceQ], ['done', 'F1', 'ov.ofitsiant.0']);
  assert.equal((await k1()).voiceIntro.fileId, '');                                                    // roziliksiz profilga tushmaydi
  assert.equal((await ovoz.handleCallback({ data: `ov:y:a:${a.id}`, chatId: 'begona' })).ok, false); assert.equal((await k1()).voiceIntro.fileId, '');
  const y = await ovoz.handleCallback({ data: `ov:y:a:${a.id}`, chatId: 'k200' }); assert.equal((await k1()).voiceIntro.fileId, 'F1');
  const b = await yetkaz('v2'); assert.equal((await app('v2')).screen.step, 'done'); assert.doesNotMatch(b.r.edit, /10–15 soniya/);
  await ovoz.handleCallback({ data: kb(y)[0], chatId: 'k200' }); assert.equal((await k1()).voiceIntro.fileId, '');
});

test('rozi bo\'lmagan: keyingi ish beruvchiga o\'zi bitta bosishda yuboradi', async () => {
  const { a } = await yetkaz('v1'); await ovoz.onVoice({ cand: await k1(), voice: V('F1') }); await ovoz.handleCallback({ data: `ov:n:a:${a.id}`, chatId: 'k200' });
  const b = await yetkaz('v2'); assert.match(b.r.edit, /Oldin qayerda ishlagansiz/); assert.deepEqual(kb(b.r), [`ps:v:${b.a.id}:old`, `ps:v:${b.a.id}:skip`]);
  await bos(`ps:v:${b.a.id}:old`); const s = (await app('v2')).screen; assert.deepEqual([s.step, s.voiceFileId, s.voiceQ], ['done', 'F1', 'ov.ofitsiant.0']);   // savoli ham o'ziniki
});

test('HR ovozini so\'raydi: matnga aylantirmasdan keladi, ikki haftada bir marta', async () => {
  const yub = (key, o = {}) => cl('cl1').then(client => ask.create({ client, candidateId: 'k1', vacancyId: 'v1', key, ...o }));
  await yub('ov.ofitsiant.1'); const m = sent.at(-1); assert.equal(m.chat, 'k200'); assert.match(m.text, /Nima tavsiya qilasiz/); assert.equal(tugma(m).length, 1);
  await assert.rejects(yub('ov.ofitsiant.0'), /yaqinda/);
  const q = await M.Ask.findOne({}).lean(); assert.deepEqual([q.voice, q.own, q.status], [true, false, 'sent']);
  const t = await ovoz.onVoice({ cand: await k1(), voice: V('F2') }); assert.deepEqual(kb(t), [`ov:y:q:${q.id}`, `ov:n:q:${q.id}`]);
  const z = await M.Ask.findOne({}).lean(); assert.deepEqual([z.status, z.voiceFileId, z.answer], ['answered', 'F2', '']);
  assert.ok(sent.some(x => x.chat === 'c100' && /Ovozli javob/.test(x.text)));
  assert.equal(await ovoz.onVoice({ cand: await k1(), voice: V('F3') }), null, 'so\'ralmagan ovoz boshqa yo\'lga ketadi');
  await M.Candidate.updateOne({ id: 'k1' }, { $set: { tgState: 'blocked' } }); await M.Ask.deleteMany({}); await assert.rejects(yub('ov.ofitsiant.0'), /Telegramda/); assert.equal(await M.Ask.countDocuments({}), 0);
});

test('ikkala savol ochiq: «Javob berish» bosilgani HRga, aks holda arizaga; matnga aylanmagan oddiy javob ham yo\'qolmaydi', async () => {
  await yetkaz('v1'); const c2 = await cl('cl2'); await ask.create({ client: c2, candidateId: 'k1', key: 'ov.ofitsiant.0' }); const q = await M.Ask.findOne({}).lean();
  await ask.handleCallback({ data: 'aq:r:' + q.id, chatId: 'k200' }); await ovoz.onVoice({ cand: await k1(), voice: V('HR') }); assert.equal((await M.Ask.findOne({}).lean()).voiceFileId, 'HR'); assert.equal((await app('v1')).screen.step, 'voice');
  await ovoz.onVoice({ cand: await k1(), voice: V('AR') }); assert.equal((await app('v1')).screen.voiceFileId, 'AR');
  await ask.create({ client: c2, candidateId: 'k1', key: 'last' }); assert.equal(await ovoz.onVoice({ cand: await k1(), voice: V('X') }), null); assert.ok(await ask.takeVoice({ cand: await k1(), voice: V('X'), any: true })); assert.equal((await M.Ask.findOne({ key: 'last' }).lean()).voiceFileId, 'X');
});

test('panel: TalentHub nomzodining ovozi chaqirilguncha qulf, chaqirilgach ochiladi', async () => {
  await yetkaz('v1'); await ovoz.onVoice({ cand: await k1(), voice: V('A1') }); await ask.create({ client: await cl('cl1'), candidateId: 'k1', vacancyId: 'v1', key: 'ov.ofitsiant.1' }); await ovoz.onVoice({ cand: await k1(), voice: V('Q1') });
  const hol = async () => Object.values((await hr.snapshot(await cl('cl1'), 'c100')).ariza)[0]; let a = await hol();
  assert.deepEqual([a.manba, a.ochiq, a.ovq], ['th', false, 'Mehmon kirib, stolga o‘tirdi. Unga nima deysiz?']); assert.deepEqual([a.chat[0].so, a.chat[1].qulf, a.chat[1].ov], [1, 1, undefined]);
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'cl1', vacancyId: 'v1', status: 'in_progress', items: [{ candidateId: 'k1', state: 'revealed', revealedAt: new Date() }] });
  a = await hol(); assert.equal(a.ochiq, true); assert.ok(a.chat[1].ov && !a.chat[1].qulf);
});
