// ── Kredit nomzod QABUL QILGANDA (2026-12-15, Anas: docs/tarix.md "Ko'k yoqa biznes modeli") ──
// Mijoz kontakt ochmasdan suhbatga chaqiradi (deferred): kredit nomzod vaqt tanlaganda / "Boraman" / keldi bo'lganda
// yechiladi. Tanlamasa, bormasa, kelmasa (qabul qilmagan) — umuman yechilmaydi. Javob kutilayotgan chaqiruvlar balansni
// band qiladi. Balans yetmasa — chaqiruv saqlanadi, kontakt yopiq, to'ldirilgach tick yechadi.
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

test('chaqirish kredit yechmaydi; nomzod vaqt tanlaganda yechiladi va mijozga telefon boradi', async () => {
  const v = await offer('k1');
  assert.equal(v.status, 'offered');
  assert.equal(v.pendingCharge, true);
  assert.equal(await bal(), 1, 'chaqirishda yechilmadi');
  assert.equal((await item('k1')).state, 'selected', 'kontakt yopiq');
  sent = [];
  const r = await iv.handleCallback({ data: `iv:p:${v.id}:0`, chatId: 'k200', now: MON8 });
  assert.equal(r.ok, true);
  assert.equal(await bal(), 0, 'vaqt tanlaganda -1');
  const it = await item('k1');
  assert.equal(it.state, 'interview');
  assert.ok(it.revealedAt);
  assert.ok((await ivDoc(v.id)).chargedAt);
  const m = sent.find(x => x.chat === 'c100' && /Aziza/.test(x.text));
  assert.ok(m && /\+998901112233/.test(m.text), 'mijozga telefon');
  assert.equal(await M.CreditLedger.countDocuments({ clientId: 'cl1', reason: 'reveal' }), 1);
});

test('nomzod "umuman bormayman" / 24 soatda tanlamadi — kredit umuman yechilmaydi, qaytarish yozuvi ham yo\'q', async () => {
  const v = await offer('k1');
  await iv.handleCallback({ data: `iv:x:${v.id}`, chatId: 'k200', now: MON8 });
  assert.equal((await ivDoc(v.id)).status, 'declined');
  assert.equal(await bal(), 1);
  assert.equal(await M.CreditLedger.countDocuments({ clientId: 'cl1' }), 0);
  assert.equal((await item('k1')).state, 'selected', 'qayta chaqirish mumkin');

  const v2 = await offer('k1');
  await iv.tick(new Date(MON8.getTime() + 25 * H));
  assert.equal((await ivDoc(v2.id)).status, 'expired');
  assert.equal(await bal(), 1);
  assert.equal(await M.CreditLedger.countDocuments({ clientId: 'cl1' }), 0);
});

test('javob kutilayotgan chaqiruv balansni band qiladi: 1 kredit bilan ikkinchi nomzodni chaqirib bo\'lmaydi', async () => {
  await offer('k1');
  await assert.rejects(() => offer('k2'), e => e.code === 'no_credits');
  // Shu nomzodni qayta chaqirish (yangi vaqt) — o'zi bilan to'qnashmaydi
  const again = await offer('k1');
  assert.equal(again.status, 'offered');
});

test('aniq vaqt: "Boraman" bosilganda yechiladi; tasdiqlamay kelgan — "keldi"da yechiladi', async () => {
  const at = new Date(MON8.getTime() + 6 * H);
  const v = await offer('k1', { mode: 'fixed', at });
  assert.equal(v.status, 'scheduled');
  assert.equal(await bal(), 1);
  await iv.handleCallback({ data: `iv:y:${v.id}`, chatId: 'k200', now: MON8 });
  assert.equal(await bal(), 0);
  assert.equal((await item('k1')).state, 'interview');

  // Ikkinchi nomzod: kredit to'ldirildi, tasdiqlamadi, lekin keldi
  await M.Client.updateOne({ id: 'cl1' }, { $set: { credits: 1 } });
  const at2 = new Date(MON8.getTime() + 8 * H);
  const v2 = await offer('k2', { mode: 'fixed', at: at2 });
  const after = new Date(at2.getTime() + H + 60e3);
  const r = await iv.clientSays(await ivDoc(v2.id), true, { now: after });
  assert.equal(r.ok, true);
  assert.equal(await bal(), 0, 'keldi = qabul');
  assert.equal((await item('k2')).state, 'interview');
});

test('aniq vaqt, tasdiqlamadi va kelmadi — yechilmaydi', async () => {
  const at = new Date(MON8.getTime() + 6 * H);
  const v = await offer('k1', { mode: 'fixed', at });
  const after = new Date(at.getTime() + H + 60e3);
  await iv.clientSays(await ivDoc(v.id), false, { now: after });
  assert.equal((await ivDoc(v.id)).status, 'noshow');
  assert.equal(await bal(), 1);
  assert.equal(await M.CreditLedger.countDocuments({ clientId: 'cl1' }), 0);
});

test('balans yetmadi (shu orada tugagan): chaqiruv saqlanadi, kontakt yopiq, mijozga xabar; to\'ldirilgach tick yechadi', async () => {
  const v = await offer('k1');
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
  assert.ok(sent.some(x => x.chat === 'c100' && /kontakt ochildi/.test(x.text) && /\+998901112233/.test(x.text)));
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

test('qaror istisnolari: "nomzod o\'zi rad etdi" — kredit qaytadi; "profildagidek emas" — agentlik tekshiradi (avtomatik qaytmaydi)', async () => {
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
  assert.equal(await bal(), 1, 'avtomatik qaytmaydi');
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
test('kontakt yopiq (yechilmagan): mijozga ogohlantirishda ism ham, telefon ham yo\'q; jamoaga — bor', async () => {
  await M.Restaurant.collection.insertOne({ id: A, name: 'TalentHub', telegram: { adminChatId: 'adm' } });
  const at = new Date(MON8.getTime() + 8 * H);                       // Du 16:00
  await offer('k1', { mode: 'fixed', at });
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
  assert.match(m[0].text, /Aziza/); assert.match(m[0].text, /998901112233/);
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
