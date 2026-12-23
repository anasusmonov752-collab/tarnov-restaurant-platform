// ── Suhbatni avtomatik kelishish (services/interviews) ──
// Vaqt tanlash, eslatmalar, "keldimi?", kelmasa kredit qaytishi, conflict.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, iv, sl, sent = [];
const A = 'agIV';
// Dushanba, 2026-11-09 08:00 Toshkent (03:00 UTC)
const MON8 = new Date(Date.UTC(2026, 10, 9, 3, 0));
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
  sl = require('../src/services/shortlist');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  sent = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Rayhon', credits: 5, status: 'active', tgChatId: 'c100',
    address: 'Chilonzor 9', ivPrefs: { days: [1, 2, 3, 4, 5, 6], from: '11:00', to: '17:00' } });
  await M.Candidate.create([
    { id: 'k1', restaurantId: A, fullName: 'Aziza Karimova', phone: '+998901112233', publicCode: 'A-1', tgChatId: 'k200', tgState: 'linked' },
    { id: 'k2', restaurantId: A, fullName: 'Bekzod', phone: '+998901112244', publicCode: 'B-2' }
  ]);
  await M.Shortlist.create({ id: 's1', agencyId: A, clientId: 'cl1', items: [
    { candidateId: 'k1', state: 'candidate_ok' }, { candidateId: 'k2', state: 'candidate_ok' }] });
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k1' });       // -1 kredit
  sent = [];
});

const bal = async () => (await M.Client.findOne({ id: 'cl1' }).lean()).credits;
const item = async c => (await M.Shortlist.findOne({ id: 's1' }).lean()).items.find(i => i.candidateId === c);
const local = d => { const x = new Date(new Date(d).getTime() + 5 * H); return { wd: x.getUTCDay() || 7, hh: x.getUTCHours(), mm: x.getUTCMinutes() }; };
const btns = m => ((m && m.extra && m.extra.reply_markup && m.extra.reply_markup.inline_keyboard) || []).flat();
const offerPick = (now = MON8) => iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', now });

test('bo\'sh vaqtlar: 3 kun, kuniga 4 tagacha, oraliq ichida, yakshanba yo\'q, band vaqt chiqadi', () => {
  const p = { days: [1, 2, 3, 4, 5, 6], from: '11:00', to: '17:00' };
  const s = iv.makeSlots(p, MON8);
  const days = new Set(s.map(d => local(d).wd));
  assert.equal(days.size, 3);
  for (const d of s) { const L = local(d); assert.ok(L.hh >= 11 && L.hh <= 16, 'soat ' + L.hh); assert.notEqual(L.wd, 7); }
  for (const wd of days) assert.ok(s.filter(d => local(d).wd === wd).length <= 4);
  assert.ok(s[0].getTime() >= MON8.getTime() + 3 * H);
  const busy = iv.makeSlots(p, MON8, [s[0]]);
  assert.ok(!busy.some(d => d.getTime() === s[0].getTime()));
  // Shanba kechqurun: yakshanba o'tkazib yuboriladi
  const sat = new Date(Date.UTC(2026, 10, 14, 16, 0));      // Sh 21:00
  assert.ok(iv.makeSlots(p, sat).every(d => local(d).wd !== 7));
});

test('taklif -> nomzod vaqt tanlaydi -> tanlovda "suhbat", mijozga xabar', async () => {
  const v = await offerPick();
  assert.equal(v.status, 'offered');
  // Birinchi xabar darhol TO'LIQ (2026-12-06): manzil va kun tugmalari — "Ko'rish" bosqichi yo'q (teaser javobni kamaytirgan)
  const m = sent.find(x => x.chat === 'k200');
  assert.ok(m && /Rayhon/.test(m.text));
  assert.ok(/Chilonzor 9/.test(m.text), 'manzil birinchi xabarda');
  assert.ok(!btns(m).some(b => /^iv:v:/.test(b.callback_data)), 'Ko\'rish tugmasi yo\'q');
  assert.ok((await M.Interview.findOne({ id: v.id }).lean()).deliveredAt, 'yetkazildi');
  const view = { keyboard: m.extra.reply_markup.inline_keyboard };
  // Avval kun (to'liq nomi va sanasi bilan), keyin soat; "Orqaga" kunlarga qaytaradi (2026-12-04, "Sh" tushunilmasdi)
  const dayBtn = view.keyboard.flat().find(b => /^iv:d:/.test(b.callback_data));
  assert.ok(dayBtn, 'kun tugmasi');
  assert.match(dayBtn.text, /(Dushanba|Seshanba|Chorshanba|Payshanba|Juma|Shanba), \d+-/);
  assert.ok(!view.keyboard.flat().some(b => /^iv:p:/.test(b.callback_data)), 'soatlar kun tanlangandan keyin');
  const dayV = await iv.handleCallback({ data: dayBtn.callback_data, chatId: 'k200', now: MON8 });
  assert.match(dayV.edit, /qaysi soatda/);
  assert.ok(dayV.keyboard.flat().every(b => !/^(Du|Se|Ch|Pa|Ju|Sh) /.test(b.text)), 'soat tugmasida qisqa kun yo\'q');
  const back = dayV.keyboard.flat().find(b => /^iv:b:/.test(b.callback_data));
  assert.ok(back, 'Orqaga');
  assert.ok((await iv.handleCallback({ data: back.callback_data, chatId: 'k200', now: MON8 })).keyboard.flat().some(b => /^iv:d:/.test(b.callback_data)));
  const pick = dayV.keyboard.flat().find(b => /^iv:p:/.test(b.callback_data));
  sent = [];
  const r = await iv.handleCallback({ data: pick.callback_data, chatId: 'k200', now: MON8 });
  assert.equal(r.ok, true);
  const doc = await M.Interview.findOne({ id: v.id }).lean();
  assert.equal(doc.status, 'scheduled');
  const it = await item('k1');
  assert.equal(it.state, 'interview');
  assert.equal(new Date(it.interviewAt).getTime(), new Date(doc.at).getTime());
  assert.ok(sent.some(x => x.chat === 'c100' && /Aziza/.test(x.text)));
});

test('boshqa chatdan bosilgan tugma rad etiladi', async () => {
  const v = await offerPick();
  const r = await iv.handleCallback({ data: `iv:p:${v.id}:0`, chatId: 'c100', now: MON8 });
  assert.equal(r.ok, false);
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'offered');
});

test('eslatmalar: 2 soat oldin bir marta; tasdiqlamasa mijozga ogohlantirish — ERTA (2026-12-07), bir marta', async () => {
  const at = new Date(MON8.getTime() + 6 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  assert.equal(v.status, 'scheduled');
  sent = [];
  const t2 = new Date(at.getTime() - 2 * H + 60e3);
  let r = await iv.tick(t2);
  assert.equal(r.r2, 1);
  assert.equal(r.warn, 1, 'taklifdan 2 soat o\'tdi, suhbatga 15 soatdan kam — ogohlantirish shu yerda');
  assert.equal((await iv.tick(t2)).r2, 0);                       // takror yo'q
  assert.ok(btns(sent.find(x => x.chat === 'k200')).some(b => /^iv:y:/.test(b.callback_data)));
  assert.ok(sent.some(x => x.chat === 'c100' && /tasdiqlamadi/.test(x.text)));
  r = await iv.tick(new Date(at.getTime() - 20 * 60e3));
  assert.equal(r.warn, 0, 'ikkinchi marta yo\'q');
});

test('nomzod "umuman bormayman" — kredit qaytadi, mijozga xabar', async () => {
  const v = await offerPick();
  assert.equal(await bal(), 4);
  await iv.handleCallback({ data: `iv:n:${v.id}`, chatId: 'k200', now: MON8 });
  const r = await iv.handleCallback({ data: `iv:x:${v.id}`, chatId: 'k200', now: MON8 });
  assert.equal(r.ok, true);
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'declined');
  assert.equal(await bal(), 5);
  assert.equal((await item('k1')).state, 'refunded');
  assert.ok(sent.some(x => x.chat === 'c100' && /bora olmasligini/.test(x.text)));
});

test('suhbatdan keyin: mijoz "kelmadi" — kredit qaytadi; ikkinchi bosish ta\'sir qilmaydi', async () => {
  const at = new Date(MON8.getTime() + 5 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  const after1h = new Date(at.getTime() + H + 60e3);
  sent = [];
  const r = await iv.tick(after1h);
  assert.equal(r.asked, 1);
  assert.ok(sent.some(x => x.chat === 'c100') && sent.some(x => x.chat === 'k200'));
  await iv.handleCallback({ data: `iv:cn:${v.id}`, chatId: 'c100', now: after1h });
  assert.equal(await bal(), 5);
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'noshow');
  await iv.handleCallback({ data: `iv:cn:${v.id}`, chatId: 'c100', now: after1h });
  assert.equal(await bal(), 5);
});

test('kelmagan nomzod: kontakt ochiq qoladi (ism, rezyume), qayta chaqirish mumkin; yana kelmasa — kredit ikkinchi marta qaytmaydi', async () => {
  const cv = require('../src/services/contactView');
  const at = new Date(MON8.getTime() + 5 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  const after1h = new Date(at.getTime() + H + 60e3);
  await iv.tick(after1h);
  await iv.handleCallback({ data: `iv:cn:${v.id}`, chatId: 'c100', now: after1h });
  assert.equal(await bal(), 5, 'kelmadi — kredit qaytdi');
  const it1 = await item('k1');
  assert.equal(it1.state, 'refunded');
  assert.equal(it1.reason, 'no_show');
  assert.equal(cv.isOpen(it1), true, 'kontakt yopilmaydi');
  assert.equal(await cv.isOpenPair({ agencyId: A, clientId: 'cl1', candidateId: 'k1' }), true);
  // Qayta chaqirish (boshqa kun)
  const at2 = new Date(MON8.getTime() + 30 * H);
  const v2 = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at: at2, now: after1h });
  assert.equal(v2.status, 'scheduled');
  assert.equal((await item('k1')).state, 'interview');
  // Yana kelmadi — kredit qaytmaydi (bir element uchun bir marta)
  const after2 = new Date(at2.getTime() + H + 60e3);
  await iv.tick(after2);
  await iv.handleCallback({ data: `iv:cn:${v2.id}`, chatId: 'c100', now: after2 });
  assert.equal(await bal(), 5, 'ikkinchi qaytarish yo\'q');
});

test('holat menyusi: vaqt tanlamagan nomzod ham "suhbatga keldi" bo\'ladi; kelmadi deb belgilangan ham — agentlikka xabar', async () => {
  // Vaqt tanlamagan (offered) — tasdiqsiz kelib olgan (Anas, 2026-12-04: Ashurova Samira)
  const v = await offerPick();
  assert.equal(v.status, 'offered');
  const r = await iv.markCame({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', now: MON8 });
  assert.equal(r.ok, true);
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'done');
  const it1 = await item('k1');
  assert.equal(it1.state, 'interview');
  // Ishga olish keyin odatdagidek
  await sl.setClientState({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', state: 'hired' });
  await assert.rejects(iv.markCame({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1' }), /Qaror/);
  // Kontakt ochilmagan nomzod — mumkin emas
  await assert.rejects(iv.markCame({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k2' }), /ochilmagan/);
});

test('holat menyusi: "kelmadi" (kredit qaytgan) -> "keldi" — kredit qayta yechilmaydi, agentlik ogohlantiriladi', async () => {
  await M.Restaurant.collection.insertOne({ id: A, name: 'Agentlik', telegram: { adminChatId: 'adm' } });
  const at = new Date(MON8.getTime() + 5 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  const after1h = new Date(at.getTime() + H + 60e3);
  await iv.tick(after1h);
  await iv.handleCallback({ data: `iv:cn:${v.id}`, chatId: 'c100', now: after1h });
  assert.equal(await bal(), 5);
  sent = [];
  await iv.markCame({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', now: after1h });
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'done');
  assert.equal((await item('k1')).state, 'interview');
  assert.equal(await bal(), 5);
  assert.ok(sent.some(m => m.chat === 'adm' && /suhbatga keldi/.test(m.text)));
});

test('Qayta ishlash: kelmagan nomzodni "Mos kelmadi" qilish mumkin (kredit qaytgani o\'zgarmaydi)', async () => {
  const at = new Date(MON8.getTime() + 5 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  const after1h = new Date(at.getTime() + H + 60e3);
  await iv.tick(after1h);
  await iv.handleCallback({ data: `iv:cn:${v.id}`, chatId: 'c100', now: after1h });
  assert.equal((await item('k1')).state, 'refunded');
  await sl.setClientState({ agencyId: A, shortlistId: 's1', clientId: 'cl1', candidateId: 'k1', state: 'not_fit', reason: 'other' });
  assert.equal((await item('k1')).state, 'not_fit');
  assert.equal(await bal(), 5);
});

test('conflict: nomzod "bordim", mijoz "kelmadi" — kredit qaytmaydi', async () => {
  const at = new Date(MON8.getTime() + 5 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  const later = new Date(at.getTime() + 2 * H);
  await iv.tick(later);
  await iv.handleCallback({ data: `iv:kg:${v.id}`, chatId: 'k200', now: later });
  await iv.handleCallback({ data: `iv:cn:${v.id}`, chatId: 'c100', now: later });
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'conflict');
  assert.equal(await bal(), 4);
});

test('mijoz "keldi" -> "ishga olaman" — tanlovda hired', async () => {
  const at = new Date(MON8.getTime() + 5 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  const later = new Date(at.getTime() + 2 * H);
  const r = await iv.handleCallback({ data: `iv:cc:${v.id}`, chatId: 'c100', now: later });
  assert.ok(r.keyboard.flat().some(b => b.callback_data === `iv:h1:${v.id}`));
  await iv.handleCallback({ data: `iv:h1:${v.id}`, chatId: 'c100', now: later });
  assert.equal((await item('k1')).state, 'hired');
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'done');
  assert.equal(await bal(), 4);
});

test('24 soatda vaqt tanlamadi — yopiladi, kredit qaytadi', async () => {
  const v = await offerPick();
  const r = await iv.tick(new Date(MON8.getTime() + 25 * H));
  assert.equal(r.expired, 1);
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'expired');
  assert.equal(await bal(), 5);
});

test('Telegramsiz nomzod — avtomatik taklif yo\'q (no_tg)', async () => {
  await sl.reveal({ agencyId: A, shortlistId: 's1', candidateId: 'k2' });
  await assert.rejects(iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k2', now: MON8 }), e => e.code === 'no_tg');
});

test('yangi taklif oldingisini bekor qiladi (bitta faol suhbat)', async () => {
  const a = await offerPick();
  const b = await offerPick();
  assert.equal((await M.Interview.findOne({ id: a.id }).lean()).status, 'cancelled');
  assert.equal((await M.Interview.findOne({ id: b.id }).lean()).status, 'offered');
  const r = await iv.handleCallback({ data: `iv:p:${a.id}:0`, chatId: 'k200', now: MON8 });
  assert.equal(r.ok, false);
});

test('mijoz aniq soatlarni o\'zi belgilaydi: o\'tganlar, takror va band vaqt chiqadi, nomzodga shu soatlar boradi', async () => {
  const t12 = new Date(MON8.getTime() + 28 * H);                     // Se 12:00
  const t15 = new Date(MON8.getTime() + 31 * H);                     // Se 15:00
  const past = new Date(MON8.getTime() - H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', now: MON8,
    slots: [t15.toISOString(), t12.toISOString(), t12.toISOString(), past.toISOString(), 'xato'] });
  assert.equal(v.status, 'offered');
  const doc = await M.Interview.findOne({ id: v.id }).lean();
  assert.deepEqual(doc.slots.map(d => new Date(d).getTime()), [t12.getTime(), t15.getTime()]);
  const m = sent.find(x => x.chat === 'k200');
  // Birinchi xabar to'liq (2026-12-06); bitta kun — darhol soatlar
  assert.equal(btns(m).filter(b => /^iv:p:/.test(b.callback_data)).length, 2);
  // Hammasi o'tib ketgan — tushunarli xato, oldingi taklif buzilmaydi
  await assert.rejects(iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', now: MON8, slots: [past.toISOString()] }),
    /o'tib ketgan yoki band/);
  assert.equal((await M.Interview.findOne({ id: v.id }).lean()).status, 'offered');
});

// ── Javobsizlikka qarshi (2026-12-06) ──
test('aniq vaqt: birinchi xabar to\'liq (vaqt, ✅/❌), kun nomi to\'liq', async () => {
  const at = new Date(MON8.getTime() + 28 * H);                       // Seshanba 12:00
  await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  const m = sent.find(x => x.chat === 'k200');
  assert.match(m.text, /Seshanba, 10-noyabr, 12:00/);
  assert.ok(btns(m).some(b => /^iv:y:/.test(b.callback_data)) && btns(m).some(b => /^iv:n:/.test(b.callback_data)));
});

test('kechki taklif, ertangi suhbat: kunduzi BITTA eslatma; 1.5 soatda jamoaga', async () => {
  await M.Restaurant.create({ id: A, name: 'TH', adminEmail: 'n@pl.uz', adminPassword: 'x'.repeat(10), telegram: { adminChatId: 'adm' } });
  const off = new Date(MON8.getTime() + 10 * H);                      // Du 18:00
  const at = new Date(MON8.getTime() + 28 * H);                       // Se 12:00 (18 soat — r24 ishlamaydi)
  await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: off });
  sent = [];
  const r1 = await iv.tick(new Date(off.getTime() + 1.6 * H));       // 19:36 — eslatma hali emas, jamoaga — ha
  assert.equal(r1.escalated, 1);
  assert.equal(r1.nudge, 0);
  const r2 = await iv.tick(new Date(off.getTime() + 2.5 * H));       // 20:30 — kunduz, 2 soatdan o'tdi
  assert.equal(r2.nudge, 1);
  assert.ok(sent.some(x => x.chat === 'k200' && /Javobingizni kutyapmiz/.test(x.text) && btns(x).some(b => /^iv:y:/.test(b.callback_data))));
  assert.equal((await iv.tick(new Date(off.getTime() + 15 * H))).nudge, 0, 'takror yo\'q');
});

test('HR telefonda so\'radi: Boradi — tasdiq, ikki tomonga xabar; Bormaydi — yopiladi, kontakt qaytadi', async () => {
  const at = new Date(MON8.getTime() + 28 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  sent = [];
  const r = await iv.agencyAnswer({ agencyId: A, id: v.id, went: true });
  assert.equal(r.status, 'confirmed');
  const d = await M.Interview.findOne({ id: v.id }).lean();
  assert.equal(d.status, 'confirmed'); assert.equal(d.agencyAnswer, 'yes'); assert.ok(d.confirmedAt);
  assert.ok(sent.some(x => x.chat === 'c100') && sent.some(x => x.chat === 'k200' && btns(x).some(b => /^iv:w:/.test(b.callback_data))));
  const b0 = await bal();
  const v2 = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  await iv.agencyAnswer({ agencyId: A, id: v2.id, went: false });
  assert.equal((await M.Interview.findOne({ id: v2.id }).lean()).status, 'declined');
  assert.equal(await bal(), b0 + 1, 'kontakt qaytdi');
  await assert.rejects(iv.agencyAnswer({ agencyId: 'boshqa', id: v2.id, went: true }));
});

test('bir kun oldin: tasdiqlagan nomzoddan qayta "Borasizmi?" so\'ralmaydi', async () => {
  const at = new Date(MON8.getTime() + 52 * H);                       // Chorshanba 12:00
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  await iv.handleCallback({ data: `iv:y:${v.id}`, chatId: 'k200', now: MON8 });
  sent = [];
  const r = await iv.tick(new Date(at.getTime() - 24 * H + 60e3));
  assert.equal(r.r24, 1);
  const m = sent.find(x => x.chat === 'k200');
  assert.match(m.text, /Kutamiz/);
  assert.ok(!btns(m).some(b => /^iv:y:/.test(b.callback_data)), '✅ Boraman qayta so\'ralmaydi');
});

test('taklifda uchinchi variant: [💬 Ish beruvchiga yozish] — kabinet chat\'i (web_app)', async () => {
  process.env.APP_URL = 'https://th.example';
  try {
    const at = new Date(MON8.getTime() + 28 * H);
    await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
    // Birinchi xabar qisqa (test/ivinvite.test.js); uchinchi tugma to'liq xabarda — eslatma va tasdiqda
    const d = await M.Interview.findOne({ candidateId: 'k1', status: 'scheduled' }).lean();
    const full = await iv.handleCallback({ data: `iv:v:${d.id}`, chatId: 'k200', now: MON8 });
    const m = { extra: { reply_markup: { inline_keyboard: full.keyboard } } };
    const ask = btns(m).find(b => b.web_app);
    assert.ok(ask, 'ish beruvchiga yozish tugmasi');
    assert.equal(ask.web_app.url, 'https://th.example/profil.html#chat=cl1');
    assert.ok(btns(m).some(b => /^iv:y:/.test(b.callback_data)) && btns(m).some(b => /^iv:n:/.test(b.callback_data)));
  } finally { delete process.env.APP_URL; }
});

test('tasdiqlamagan nomzod: mijozga ERTA ogohlantirish, telefonsiz — qo\'ng\'iroqni jamoa qiladi (kechki taklif -> o\'sha kechqurun), bir marta', async () => {
  const off = new Date(MON8.getTime() + 10 * H);                      // Du 18:00
  const at = new Date(MON8.getTime() + 27 * H);                       // Se 11:00
  await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: off });
  sent = [];
  assert.equal((await iv.tick(new Date(off.getTime() + 1.5 * H))).warn, 0, '2 soat o\'tmagan');
  const r = await iv.tick(new Date(off.getTime() + 2.2 * H));        // 20:12 — kunduz, suhbatga 14.8 soat
  assert.equal(r.warn, 1);
  const w = sent.find(x => x.chat === 'c100' && /tasdiqlamadi/.test(x.text));
  assert.ok(w && !/998901112233/.test(w.text), 'mijozga telefonsiz');
  assert.equal((await iv.tick(new Date(off.getTime() + 3 * H))).warn, 0, 'takror yo\'q');
});

test('suhbat xabarida mijozning "suhbat bo\'yicha telefoni" (Client.ivPhone); bo\'sh bo\'lsa — chiqmaydi', async () => {
  const at = new Date(MON8.getTime() + 28 * H);
  await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  assert.ok(!/Savol bo'lsa/.test(sent.find(x => x.chat === 'k200').text), 'bo\'sh — yo\'q');
  await M.Client.updateOne({ id: 'cl1' }, { $set: { ivPhone: '+998 90 111 22 33' } });
  sent = [];
  await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at, now: MON8 });
  assert.match(sent.find(x => x.chat === 'k200').text, /📞 Savol bo'lsa: \+998 90 111 22 33/);
});

test('qayta eslatish (agentlik): javobsiz nomzodga "Javobingizni kutyapmiz" + ✅/❌; tasdiqlagan / o\'tgan — rad', async () => {
  const at = new Date(Date.now() + 28 * H);
  const v = await iv.offer({ agencyId: A, clientId: 'cl1', shortlistId: 's1', candidateId: 'k1', mode: 'fixed', at });
  sent = [];
  const r = await iv.remindNow({ agencyId: A, id: v.id });
  assert.equal(r.delivered, true);
  const m = sent.find(x => x.chat === 'k200');
  assert.match(m.text, /Javobingizni kutyapmiz/);
  assert.ok(btns(m).some(b => /^iv:y:/.test(b.callback_data)));
  assert.ok((await M.Interview.findOne({ id: v.id }).lean()).nudgeAt);
  await iv.handleCallback({ data: `iv:y:${v.id}`, chatId: 'k200' });
  await assert.rejects(iv.remindNow({ agencyId: A, id: v.id }), /tasdiqlangan/);
  await assert.rejects(iv.remindNow({ agencyId: 'boshqa', id: v.id }), /topilmadi/);
});
