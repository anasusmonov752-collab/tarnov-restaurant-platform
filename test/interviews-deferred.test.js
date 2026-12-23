// ── Kredit CHAQIRGANDA (2026-12-23, Anas) ──
// Mijoz suhbatga chaqiradi -> 1 kredit yechiladi, ism ochiladi, TELEFON yopiq. Rozi bo'lmasa, kelmasa yoki ishga olinmasa —
// kredit qaytadi. Ishga olinsa — qaytmaydi, telefon ochiladi, 3 kunlik kafolat (placements).
// Eski tartib (2026-12-15: kredit nomzod qabul qilganda) — deploy paytida javob kutayotgan takliflar uchun, offerOld.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, iv, sent = [];
const A = 'agDF';
const MON8 = new Date(Date.UTC(2026, 10, 9, 3, 0));          // Dushanba 08:00 Toshkent
const H = 3600e3;

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'Shortlist', 'CreditLedger', 'Interview', 'Restaurant']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chat, text, extra) => { sent.push({ chat, text, extra }); return {}; };
  tg.platformToken = () => 'x';
  iv = require('../src/services/interviews');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  sent = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', credits: 1, status: 'active', tgChatId: 'c100',
    address: 'Chilonzor 9', ivPrefs: { days: [1, 2, 3, 4, 5, 6], from: '11:00', to: '17:00' } });
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Aziza Karimova', phone: '+998901112233', publicCode: 'A-1', tgChatId: 'k200', tgState: 'linked' },
    { id: 'k2', restaurantId: A, fullName: 'Bekzod Aliyev', phone: '+998901112244', publicCode: 'B-2', tgChatId: 'k300', tgState: 'linked' }
  ]);
  // Arizadan tanlangan — kontakt OCHILMAGAN (selected)
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'cl1', items: [
    { candidateId: 'k1', state: 'selected' }, { candidateId: 'k2', state: 'selected' }] });
});

const bal = async () => (await M.Client.findOne({ id: 'cl1' }).lean()).credits;
const item = async c => (await M.Shortlist.findOne({ id: 's1' }).lean()).items.find(i => i.candidateId === c);
const ivDoc = id => M.Interview.findOne({ id }).lean();
const offer = (c, o = {}) => iv.offer(Object.assign({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: c, now: MON8 }, o));
/** Eski tartibdagi (hali yechilmagan) taklif: 23-dekabrgacha yuborilgan */
async function offerOld(c, o) {
  const v = await offer(c, o);
  await M.CreditLedger.deleteMany({ candidateId: c });
  await M.Client.updateOne({ id: 'cl1' }, { $inc: { credits: 1 } });
  await M.Interview.updateOne({ id: v.id }, { $set: { chargedAt: null } });
  await M.Shortlist.updateOne({ id: 's1', 'items.candidateId': c }, { $set: { 'items.$.state': 'selected', 'items.$.revealedAt': null, 'items.$.phoneClosed': false } });
  return v;
}
const cv = require('../src/services/contactView');
const pair = c => cv.openPairs({ agencyId: A, clientId: 'cl1', candidateId: c });

test('chaqirganda 1 kredit yechiladi: ism ochiq, telefon yopiq — xabarlarda ham; vaqt tanlaganda qayta yechilmaydi', async () => {
  const v = await offer('k1');
  assert.equal(v.status, 'offered');
  assert.equal(v.pendingCharge, false);
  assert.equal(await bal(), 0, 'chaqirganda yechildi');
  const it = await item('k1');
  assert.ok(it.revealedAt); assert.equal(it.phoneClosed, true);
  assert.equal((await pair('k1'))[0].phone, false, 'telefon yopiq');
  await iv.handleCallback({ data: `iv:p:${v.id}:0`, chatId: 'k200', now: MON8 });
  assert.equal(await bal(), 0);
  assert.equal((await item('k1')).state, 'interview');
  assert.ok(sent.some(x => x.chat === 'c100' && /Aziza/.test(x.text)), 'mijozga ism bilan');
  assert.ok(!sent.some(x => x.chat === 'c100' && /998901112233/.test(x.text)), 'mijozga telefon ketmaydi');
  assert.equal(await M.CreditLedger.countDocuments({ clientId: 'cl1', reason: 'reveal' }), 1);
});

test('ishga olinmadi — kredit o\'zi qaytadi, ism qoladi, telefon ochilmaydi; ikkinchi marta qaytmaydi', async () => {
  const at = new Date(MON8.getTime() + 6 * H), after = new Date(at.getTime() + H + 60e3);
  const v = await offer('k1', { mode: 'fixed', at });
  await iv.clientSays(await ivDoc(v.id), true, { now: after });
  sent = [];
  await iv.handleCallback({ data: `iv:hn:${v.id}:experience`, chatId: 'c100', now: after });
  assert.equal(await bal(), 1);
  const it = await item('k1');
  assert.equal(it.state, 'not_fit'); assert.ok(it.refundedAt);
  assert.equal((await pair('k1'))[0].phone, false);
  const m = sent.filter(x => x.chat === 'c100');
  assert.equal(m.length, 1); assert.match(m[0].text, /Aziza.*qaytdi/s); assert.match(m[0].text, /ishga olinmadi/);
  await require('../src/services/shortlist').giveBack({ agencyId: A, shortlistId: 's1', candidateId: 'k1', reason: 'not_hired' });
  assert.equal(await bal(), 1);
});

test('ishga olindi — kredit qaytmaydi, telefon ochiladi; xato bosilgan bo\'lsa (3 kun ichida) qaytadi va telefon yopiladi', async () => {
  const at = new Date(MON8.getTime() + 6 * H), after = new Date(at.getTime() + H + 60e3);
  const v = await offer('k1', { mode: 'fixed', at });
  await iv.clientSays(await ivDoc(v.id), true, { now: after });
  await iv.handleCallback({ data: `iv:h1:${v.id}`, chatId: 'c100', now: after });
  assert.equal(await bal(), 0);
  assert.equal((await pair('k1'))[0].phone, true, 'ishga olindi — telefon ochiq');
  await require('../src/services/shortlist').undoHire({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', reason: 'other' });
  assert.equal(await bal(), 1);
  assert.equal((await pair('k1'))[0].phone, false);
});

test('kelmadi — kredit qaytadi; qayta chaqirish yana yechadi, yana kelmasa yana qaytadi; kelib ishga olinsa — bitta to\'lov', async () => {
  const at = new Date(MON8.getTime() + 6 * H), after = new Date(at.getTime() + H + 60e3);
  for (let i = 0; i < 2; i++) {
    const v = await offer('k1', { mode: 'fixed', at });
    assert.equal(await bal(), 0, `chaqiruv ${i + 1}`);
    await iv.clientSays(await ivDoc(v.id), false, { now: after });
    assert.equal(await bal(), 1, `qaytdi ${i + 1}`);
    assert.equal((await pair('k1')).length, 1, 'ism ko\'rinib turadi');
  }
  const v3 = await offer('k1', { mode: 'fixed', at });
  await iv.clientSays(await ivDoc(v3.id), true, { now: after });
  await iv.handleCallback({ data: `iv:h1:${v3.id}`, chatId: 'c100', now: after });
  assert.equal(await bal(), 0);
  assert.equal((await M.CreditLedger.find({ candidateId: 'k1' }).lean()).reduce((n, x) => n + x.delta, 0), -1);
});

test('"kelmadi" deb kredit qaytgan, keyin ishga olindi — kredit yana yechiladi', async () => {
  const at = new Date(MON8.getTime() + 6 * H), after = new Date(at.getTime() + H + 60e3);
  const v = await offer('k1', { mode: 'fixed', at });
  await iv.clientSays(await ivDoc(v.id), false, { now: after });
  assert.equal(await bal(), 1);
  await require('../src/services/shortlist').setClientState({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', state: 'hired' });
  assert.equal(await bal(), 0);
  assert.equal((await pair('k1'))[0].phone, true);
});

test('"olmadim" degan, nomzod esa 3 kundan keyin "ishga olishdi" desa — agentlikka signal, pul avtomatik yechilmaydi', async () => {
  await M.Restaurant.collection.insertOne({ id: A, name: 'TalentHub', telegram: { adminChatId: 'adm' } });
  const at = new Date(MON8.getTime() + 6 * H), after = new Date(at.getTime() + H + 60e3);
  const v = await offer('k1', { mode: 'fixed', at });
  await iv.clientSays(await ivDoc(v.id), true, { now: after });
  await iv.handleCallback({ data: `iv:hn:${v.id}:other`, chatId: 'c100', now: after });
  const day3 = new Date(at.getTime() + 3 * 24 * H + H);
  sent = [];
  assert.equal((await iv.tick(day3)).hireAsk, 1);
  assert.ok(sent.some(x => x.chat === 'k200' && /ishga olishdimi/.test(x.text)));
  sent = [];
  await iv.handleCallback({ data: `iv:hy:${v.id}`, chatId: 'k200', now: day3 });
  assert.equal((await item('k1')).state, 'not_fit'); assert.equal(await bal(), 1);
  assert.ok(sent.some(x => x.chat === 'adm' && /TEKSHIRING/.test(x.text)));
  assert.ok(!sent.some(x => x.chat === 'c100'));
});

test('mijoz vaqt tanlanmasdan bekor qildi — kredit qaytadi, qayta chaqirsa yana yechiladi; vaqtini almashtirish bepul', async () => {
  const v = await offer('k1');
  const v2 = await offer('k1');                                       // yangi vaqtlar
  assert.equal(await bal(), 0);
  await iv.cancel({ agencyId: A, clientId: 'cl1', id: v2.id, now: MON8 });
  assert.equal(await bal(), 1);
  assert.equal((await item('k1')).reason, 'client_cancel');
  await offer('k1');
  assert.equal(await bal(), 0);
  assert.equal((await ivDoc(v.id)).status, 'cancelled');
});

test('chat: telefon ishga olinguncha yashiriladi, keyin ko\'rinadi', async () => {
  const chat = require('../src/services/chat'), Msg = require('../src/models/ChatMessage'), Th = require('../src/models/ChatThread');
  await offer('k1');
  const th = await chat.ensureThread({ agencyId: A, clientId: 'cl1', candidateId: 'k1', kind: 'cc' });
  const a = await chat.post({ agencyId: A, threadId: th.id, from: 'candidate', text: 'Raqamim 90 111 22 33, soat 15:00 da boraman' });
  assert.doesNotMatch(a.text, /111 22 33/); assert.match(a.text, /15:00/);
  await require('../src/services/shortlist').setClientState({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', state: 'hired' });
  const b = await chat.post({ agencyId: A, threadId: th.id, from: 'candidate', text: '90 111 22 33' });
  assert.match(b.text, /111 22 33/);
  await Promise.all([Msg.deleteMany({}), Th.deleteMany({})]);
});

test('eski tartibdagi taklif (yechilmagan): vaqt tanlaganda yechiladi, telefon baribir yopiq', async () => {
  const v = await offerOld('k1');
  assert.equal(await bal(), 1);
  sent = [];
  await iv.handleCallback({ data: `iv:p:${v.id}:0`, chatId: 'k200', now: MON8 });
  assert.equal(await bal(), 0);
  assert.equal((await pair('k1'))[0].phone, false);
  assert.ok(sent.some(x => x.chat === 'c100' && /Aziza/.test(x.text) && !/998901112233/.test(x.text)));
});

test('nomzod "umuman bormayman" / 24 soatda tanlamadi — kredit qaytadi, qayta chaqirish mumkin', async () => {
  const v = await offer('k1');
  await iv.handleCallback({ data: `iv:x:${v.id}`, chatId: 'k200', now: MON8 });
  assert.equal((await ivDoc(v.id)).status, 'declined');
  assert.equal(await bal(), 1);
  assert.equal((await item('k1')).reason, 'no_show');

  const v2 = await offer('k1');
  assert.equal(await bal(), 0);
  await iv.tick(new Date(MON8.getTime() + 25 * H));
  assert.equal((await ivDoc(v2.id)).status, 'expired');
  assert.equal(await bal(), 1);
});

test('1 kredit bilan ikkinchi nomzodni chaqirib bo\'lmaydi; eski tartibdagi javob kutayotgan taklif ham balansni band qiladi', async () => {
  await offerOld('k1');
  await assert.rejects(() => offer('k2'), e => e.code === 'no_credits');
  assert.equal(await M.Interview.countDocuments({ candidateId: 'k2' }), 0);
  await offer('k1');
  await assert.rejects(() => offer('k2'), e => e.code === 'no_credits');
  // Shu nomzodni qayta chaqirish (yangi vaqt) — o'zi bilan to'qnashmaydi
  const again = await offer('k1');
  assert.equal(again.status, 'offered');
});

test('eski tartib, aniq vaqt: "Boraman" bosilganda yechiladi; tasdiqlamay kelgan — "keldi"da yechiladi', async () => {
  const at = new Date(MON8.getTime() + 6 * H);
  const v = await offerOld('k1', { mode: 'fixed', at });
  assert.equal(v.status, 'scheduled');
  assert.equal(await bal(), 1);
  await iv.handleCallback({ data: `iv:y:${v.id}`, chatId: 'k200', now: MON8 });
  assert.equal(await bal(), 0);
  assert.equal((await item('k1')).state, 'interview');

  // Ikkinchi nomzod: kredit to'ldirildi, tasdiqlamadi, lekin keldi
  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 1 } });
  const at2 = new Date(MON8.getTime() + 8 * H);
  const v2 = await offerOld('k2', { mode: 'fixed', at: at2 });
  const after = new Date(at2.getTime() + H + 60e3);
  const r = await iv.clientSays(await ivDoc(v2.id), true, { now: after });
  assert.equal(r.ok, true);
  assert.equal(await bal(), 0, 'keldi = qabul');
  assert.equal((await item('k2')).state, 'interview');
});

test('eski tartib: tasdiqlamadi va kelmadi — yechilmaydi', async () => {
  const at = new Date(MON8.getTime() + 6 * H);
  const v = await offerOld('k1', { mode: 'fixed', at });
  const after = new Date(at.getTime() + H + 60e3);
  await iv.clientSays(await ivDoc(v.id), false, { now: after });
  assert.equal((await ivDoc(v.id)).status, 'noshow');
  assert.equal(await bal(), 1);
  assert.equal(await M.CreditLedger.countDocuments({ clientId: 'cl1' }), 0);
});

test('eski tartib, balans yetmadi (shu orada tugagan): chaqiruv saqlanadi, kontakt yopiq, mijozga xabar; to\'ldirilgach tick yechadi', async () => {
  const v = await offerOld('k1');
  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 0 } });      // boshqa yo'l bilan sarflangan
  sent = [];
  await iv.handleCallback({ data: `iv:p:${v.id}:0`, chatId: 'k200', now: MON8 });
  const d = await ivDoc(v.id);
  assert.equal(d.status, 'scheduled', 'vaqt saqlandi');
  assert.equal(d.chargedAt, null);
  assert.equal(d.chargeTries, 1);
  assert.equal((await item('k1')).state, 'selected', 'kontakt yopiq');
  assert.ok(sent.some(x => x.chat === 'c100' && /balansda nomzod qolmadi/i.test(x.text)));

  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 3 } });
  sent = [];
  const t = await iv.tick(new Date(MON8.getTime() + 90 * 60e3));
  assert.equal(t.charged, 1);
  assert.equal(await bal(), 2);
  assert.equal((await item('k1')).state, 'interview');
  assert.ok(sent.some(x => x.chat === 'c100' && /suhbatga keladi/.test(x.text) && !/998901112233/.test(x.text)));
});

test('kontakti avval ochilgan nomzod — odatdagidek (kechiktirilmaydi, qayta yechilmaydi)', async () => {
  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 2 } });
  await require('../src/services/shortlist').reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k1' });
  assert.equal(await bal(), 1);
  const v = await offer('k1');
  assert.equal(v.pendingCharge, false);
  await iv.handleCallback({ data: `iv:p:${v.id}:0`, chatId: 'k200', now: MON8 });
  assert.equal(await bal(), 1);
});

test('qaror istisnolari: "nomzod o\'zi rad etdi" — kredit qaytadi; "profildagidek emas" — qaytadi va agentlik tekshiradi', async () => {
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'df@test.uz', adminPassword: 'secret1', telegram: { adminChatId: 'adm' } });
  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 2 } });
  const at = new Date(MON8.getTime() + 6 * H), after = new Date(at.getTime() + H + 60e3);
  const v1 = await offer('k1', { mode: 'fixed', at });
  await iv.handleCallback({ data: `iv:y:${v1.id}`, chatId: 'k200', now: MON8 });
  await iv.clientSays(await ivDoc(v1.id), true, { now: after });
  assert.equal(await bal(), 1);
  sent = [];
  const r = await iv.handleCallback({ data: `iv:hn:${v1.id}:cand_refused`, chatId: 'c100', now: after });
  assert.equal(r.ok, true);
  assert.equal(await bal(), 2, 'kredit qaytdi');
  assert.equal((await item('k1')).state, 'refunded');
  assert.ok(sent.some(x => x.chat === 'adm' && /rad etdi/.test(x.text)));
  assert.ok(!sent.some(x => x.chat === 'k200'), 'nomzodga "boshqasi tanlandi" ketmaydi');

  const at2 = new Date(MON8.getTime() + 8 * H), after2 = new Date(at2.getTime() + H + 60e3);
  const v2 = await offer('k2', { mode: 'fixed', at: at2 });
  await iv.handleCallback({ data: `iv:y:${v2.id}`, chatId: 'k300', now: MON8 });
  await iv.clientSays(await ivDoc(v2.id), true, { now: after2 });
  sent = [];
  await iv.handleCallback({ data: `iv:hn:${v2.id}:misrepresented`, chatId: 'c100', now: after2 });
  assert.equal(await bal(), 2, 'olinmadi — qaytdi');
  assert.equal((await item('k2')).state, 'not_fit');
  assert.ok(sent.some(x => x.chat === 'adm' && /TEKSHIRING/.test(x.text)));
});

test('mijoz suhbatni oldindan bekor qildi — yechilgan kredit qaytadi; kech bekor qilish — qaytmaydi', async () => {
  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 2 } });
  const at = new Date(MON8.getTime() + 6 * H);
  const v = await offer('k1', { mode: 'fixed', at });
  await iv.handleCallback({ data: `iv:y:${v.id}`, chatId: 'k200', now: MON8 });
  assert.equal(await bal(), 1);
  await iv.cancel({ agencyId: A, clientId: 'cl1', id: v.id, now: MON8 });     // 6 soat oldin
  assert.equal(await bal(), 2, 'oldindan bekor — qaytdi');

  const at2 = new Date(MON8.getTime() + 6 * H);
  const v2 = await offer('k2', { mode: 'fixed', at: at2 });
  await iv.handleCallback({ data: `iv:y:${v2.id}`, chatId: 'k300', now: MON8 });
  assert.equal(await bal(), 1);
  await iv.cancel({ agencyId: A, clientId: 'cl1', id: v2.id, now: new Date(at2.getTime() - H) });   // 1 soat qoldi
  assert.equal(await bal(), 1, 'kech bekor — qaytmadi');
});

test('keldi, mijoz 3 kun qaror bermadi — nomzoddan so\'raladi; "ha" — ishga olingan, mijozga xabar', async () => {
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'df2@test.uz', adminPassword: 'secret1', telegram: { adminChatId: 'adm' } });
  const at = new Date(MON8.getTime() + 6 * H), after = new Date(at.getTime() + H + 60e3);
  const v = await offer('k1', { mode: 'fixed', at });
  await iv.handleCallback({ data: `iv:y:${v.id}`, chatId: 'k200', now: MON8 });
  await iv.clientSays(await ivDoc(v.id), true, { now: after });
  sent = [];
  const day3 = new Date(at.getTime() + 3 * 24 * H + H);            // kunduzi
  const r = await iv.tick(day3);
  assert.equal(r.hireAsk, 1);
  const q = sent.find(x => x.chat === 'k200' && /ishga olishdimi/.test(x.text));
  assert.ok(q);
  assert.equal((await iv.tick(day3)).hireAsk || 0, 0, 'bir marta');
  sent = [];
  await iv.handleCallback({ data: `iv:hy:${v.id}`, chatId: 'k200', now: day3 });
  assert.equal((await item('k1')).state, 'hired');
  assert.ok(sent.some(x => x.chat === 'c100' && /ishga olingan deb belgiladik/.test(x.text)));
});

test('"Oldim" — ishga chiqish kuni so\'raladi; "Ertaga" — kafolat ertangi 09:00 dan', async () => {
  await M.Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'df3@test.uz', adminPassword: 'secret1', telegram: { adminChatId: 'adm' } });
  const Placement = require('../src/models/Placement'); await Placement.syncIndexes();
  const at = new Date(MON8.getTime() + 6 * H), after = new Date(at.getTime() + H + 60e3);
  const v = await offer('k1', { mode: 'fixed', at });
  await iv.handleCallback({ data: `iv:y:${v.id}`, chatId: 'k200', now: MON8 });
  await iv.clientSays(await ivDoc(v.id), true, { now: after });
  const r = await iv.handleCallback({ data: `iv:h1:${v.id}`, chatId: 'c100', now: after });
  assert.match(r.edit, /Qachon ishga chiqadi/);
  const btn = r.keyboard.flat().find(b => /:hs:/.test(b.callback_data) && b.callback_data.endsWith(':1'));
  assert.ok(btn);
  const r2 = await iv.handleCallback({ data: btn.callback_data, chatId: 'c100', now: after });
  assert.match(r2.edit, /ishga chiqadi/);
  const p = await Placement.findOne({ candidateId: 'k1' }).lean();
  const L = new Date(after.getTime() + 5 * H);
  assert.equal(new Date(p.hiredAt).getTime(), Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), L.getUTCDate() + 1, 4, 0));
  await Placement.deleteMany({});
});

// ── 2026-12-22: ekranlar auditi ──
test('eski tartib (yechilmagan): mijozga ogohlantirishda ism ham, telefon ham yo\'q; jamoaga — bor', async () => {
  await M.Restaurant.collection.insertOne({ id: A, name: 'TalentHub', telegram: { adminChatId: 'adm' } });
  const at = new Date(MON8.getTime() + 8 * H);                       // Du 16:00
  await offerOld('k1', { mode: 'fixed', at });
  sent = [];
  const r = await iv.tick(new Date(MON8.getTime() + 3 * H));         // 11:00
  assert.equal(r.warn, 1);
  const c = sent.filter(x => x.chat === 'c100');
  assert.equal(c.length, 1);
  assert.match(c[0].text, /A-1/);
  assert.doesNotMatch(c[0].text, /Aziza|998901112233/);
  assert.ok(sent.some(x => x.chat === 'adm' && /998901112233/.test(x.text)), 'jamoaga telefon');
  // Suhbatdan keyingi savol va muddati o'tgan taklifda ham ism chiqmaydi
  sent = [];
  await iv.tick(new Date(at.getTime() + H + 60e3));
  assert.ok(sent.some(x => x.chat === 'c100'));
  assert.ok(!sent.some(x => x.chat === 'c100' && /Aziza|998901112233/.test(x.text)));
});

test('"Yetib keldim": erta bosilsa rad; joyida — kredit yechiladi, mijozga [Keldi]; keyin "kelmadi" — ziddiyat, kredit qaytmaydi', async () => {
  const at = new Date(MON8.getTime() + 6 * H);
  const v = await offer('k1', { mode: 'fixed', at });
  const early = await iv.handleCallback({ data: `iv:ar:${v.id}`, chatId: 'k200', now: new Date(at.getTime() - 2 * H) });
  assert.equal(early.ok, false);
  assert.equal((await ivDoc(v.id)).candSaid, '');
  sent = [];
  const t10 = new Date(at.getTime() - 20 * 60e3);                    // 20 daqiqa oldin keldi
  const r = await iv.handleCallback({ data: `iv:ar:${v.id}`, chatId: 'k200', now: t10 });
  assert.equal(r.ok, true);
  const d = await ivDoc(v.id);
  assert.equal(d.candSaid, 'went'); assert.ok(d.arrivedAt); assert.equal(d.status, 'confirmed');
  assert.equal(await bal(), 0, 'kelgan = qabul qilgan');
  const m = sent.filter(x => x.chat === 'c100' && /yetib keldi/.test(x.text));      // (balans tugadi xabari alohida)
  assert.equal(m.length, 1);
  assert.match(m[0].text, /Aziza/); assert.doesNotMatch(m[0].text, /998901112233/);
  assert.match(JSON.stringify(m[0].extra), new RegExp('iv:cc:' + v.id));
  // Eski xabardagi "Bora olmayman" endi suhbatni bekor qilmaydi
  assert.equal((await iv.handleCallback({ data: `iv:x:${v.id}`, chatId: 'k200', now: t10 })).ok, false);
  // Kelgan nomzoddan "bordingizmi?" qayta so'ralmaydi, mijozdan so'raladi
  sent = [];
  await iv.tick(new Date(at.getTime() + H + 60e3));
  assert.equal(sent.filter(x => x.chat === 'k200').length, 0);
  assert.equal(sent.filter(x => x.chat === 'c100').length, 1);
  await iv.clientSays(await ivDoc(v.id), false, { now: new Date(at.getTime() + 2 * H) });
  assert.equal((await ivDoc(v.id)).status, 'conflict');
  assert.equal(await bal(), 0);
});

test('"Yetib keldim"dan keyin mijoz suhbat vaqtidan oldin ham "Keldi" bosa oladi, "Kelmadi" — yo\'q', async () => {
  const at = new Date(MON8.getTime() + 6 * H);
  const v = await offer('k1', { mode: 'fixed', at });
  const t = new Date(at.getTime() - 40 * 60e3);
  assert.equal((await iv.clientSays(await ivDoc(v.id), true, { now: t })).ok, false, 'hali kelmagan');
  await iv.handleCallback({ data: `iv:ar:${v.id}`, chatId: 'k200', now: t });
  assert.equal((await iv.clientSays(await ivDoc(v.id), false, { now: t })).ok, false, 'vaqti kelmasdan "kelmadi" bo\'lmaydi');
  assert.equal((await iv.clientSays(await ivDoc(v.id), true, { now: t })).ok, true);
  assert.equal((await ivDoc(v.id)).status, 'done');
});

test('bitta tick\'da ikkita bir xil savol ketmaydi (kunduzgi eslatma + bir kun oldingi)', async () => {
  const at = new Date(MON8.getTime() + 28 * H);                      // ertaga 12:00, taklif 28 soat oldin
  const v = await offer('k1', { mode: 'fixed', at });
  sent = [];
  await iv.tick(new Date(MON8.getTime() + 5 * H));                   // 13:00 — ikkalasining ham vaqti
  assert.equal(sent.filter(x => x.chat === 'k200').length, 1);
  const d = await ivDoc(v.id);
  assert.ok(d.nudgeAt && d.r24At);
});

// Jonli ko'rilgan (2026-12-23): mijozga "Sabab: refund.client_cancel" xom kalit borgan
test('har qaytarish sababining mijozga uz va ru matni bor', () => {
  const I = require('../public/js/th-i18n.js');
  for (const { key } of require('../src/data/pipeline').REFUND_REASONS) for (const L of ['uz', 'ru']) assert.ok(I.D[L]['refund.' + key], `${L} refund.${key}`);
});
