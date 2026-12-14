// ── Tashqi vakansiyalar (services/extVacancies): yig'ish -> AI shablon -> kutish ro'yxati -> qo'shish -> manba tekshiruvi ──
// Manba sahifalari va AI soxta (tarmoqqa chiqilmaydi); baza, routes va qoidalar haqiqiy.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

process.env.EXT_AUTO_MAX = '6';    // chegara testi uchun (avtomatik joylash)
let rs, M = {}, ext, R = {}, pages = {}, aiCalls = [];
const A = 'agEXT';

const posting = o => `<html><script type="application/ld+json">${JSON.stringify(Object.assign({ '@context': 'https://schema.org', '@type': 'JobPosting',
  datePosted: new Date(Date.now() - 2 * 864e5).toISOString(), validThrough: new Date(Date.now() + 20 * 864e5).toISOString(),
  jobLocation: { '@type': 'Place', address: { addressLocality: 'Yunusobod tumani' } } }, o))}</script></html>`;
const listing = items => '# Restoranlar\n\n' + items.map(i => `[](/vacancies/${i.slug}?from=category)\n\n### ${i.title}\n\n${i.org}\n\nToshkent shahri, Yunusobod tumani\n\n3 000 000 so'm\n`).join('\n');

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['ExtVacancy', 'Vacancy', 'Client', 'Application']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const ai = require('../src/services/ai');
  ai.complete = async (o) => {
    aiCalls.push(o);
    if (/vakansiya muharririsan/.test(o.system)) {
      const txt = o.messages[0].content;
      if (/Popcorn/.test(txt)) return { ok: false, reason: 'Jins bo\'yicha talab', role: 'boshqa', title: 'Popkorn sotuvchi', shift: null, minExp: null, headcount: null,
        salaryFrom: null, salaryTo: null, salaryPeriod: null, payout: null, schedule: null, venue: null, landmark: null, hook: null, conditions: null,
        perks: [], duties: [], requirements: [], employerAbout: null, address: null, phone: null };
      return { ok: true, reason: '', role: /Хостес/.test(txt) ? 'xostess' : 'ofitsiant', title: /Хостес/.test(txt) ? 'Xostess' : 'Ofitsiant',
        shift: null, minExp: 1, headcount: 2, salaryFrom: 200000, salaryTo: 400000, salaryPeriod: 'day', payout: 'daily', schedule: '6/1, 10:00–22:00',
        venue: 'Restoran, Yunusobod', landmark: null, hook: 'Maosh har kuni to\'lanadi', conditions: null, perks: ['ovqat', 'notogri'],
        duties: ['Mehmonlarni kutib olish', 'Bron qabul qilish'], requirements: ['Rus va o\'zbek tilini bilish'], employerAbout: 'Restoran',
        address: 'Yunusobod, 4-kvartal', phone: null };
    }
    return null;   // fillRu tarjimasi — o'tkazib yuboriladi
  };
  ext = require('../src/services/extVacancies');
  ext._t.setGap(0);
  ext._t.setFetcher(async (url) => {
    const key = Object.keys(pages).find(k => url.startsWith(k));
    const v = key ? pages[key] : undefined;
    const body = typeof v === 'function' ? v(url) : v;
    return { status: body == null ? 404 : (body.status || 200), text: async () => (body && body.body != null ? body.body : body) || '' };
  });
  const r = require('../src/routes/ext');
  const h = (m, p) => { const l = r.stack.find(x => x.route && x.route.path === p && x.route.methods[m]); return l.route.stack[l.route.stack.length - 1].handle; };
  R.list = h('get', '/'); R.imp = h('post', '/import'); R.patch = h('patch', '/:id'); R.status = h('post', '/:id/status');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

const call = (fn, req) => new Promise((resolve, reject) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, set() { return this; }, json(j) { resolve({ code: this.code, j }); } };
  fn(Object.assign({ user: { restaurantId: A }, params: {}, body: {}, query: {}, headers: {}, get: () => 'test.local', protocol: 'https' }, req), res,
    e => (e ? reject(e) : resolve({ code: 0 })));
});

test('yig\'ish: anonim, begona lavozim va eski e\'lon olinmaydi; AI shablon, afzallik tozalanadi, shubhali — rad etilgan', async () => {
  const CL = 'https://cloz.uz/r/tashkent_city/categories/';
  pages = {};
  pages[CL + 'restoranlar-kafelar-barlar-6?page=2'] = '# bo\'sh';
  pages[CL + 'restoranlar-kafelar-barlar-6'] = listing([
    { slug: 'hostes-133453', title: 'Хостес', org: 'Sezam Garden' },
    { slug: 'oshpaz-111', title: 'Tajribali oshpaz', org: 'Anonim ish beruvchi' },
    { slug: 'popcorn-222', title: 'Popcorn sotuvchilar', org: 'Kino Bar' },
    { slug: 'eski-333', title: 'Ofitsiant', org: 'Eski Kafe' }
  ]);
  pages[CL + 'sotuv-savdo-call-markaz-1'] = listing([{ slug: 'sotuvchi-444', title: 'Sotuvchi', org: 'Do\'kon' }]);
  pages['https://cloz.uz/vacancies/hostes-133453'] = url => url === 'https://cloz.uz/vacancies/hostes-133453' ? posting({ title: 'Хостес', hiringOrganization: { name: 'Sezam Garden' },
    baseSalary: { value: { minValue: 200000, maxValue: 400000, unitText: 'DAY' } } }) : null;
  pages['https://cloz.uz/vacancies/popcorn-222'] = posting({ title: 'Popcorn sotuvchilar', hiringOrganization: { name: 'Kino Bar' } });
  pages['https://cloz.uz/vacancies/eski-333'] = posting({ title: 'Ofitsiant', hiringOrganization: { name: 'Eski Kafe' }, datePosted: new Date(Date.now() - 40 * 864e5).toISOString() });
  // markdown so'rovi (Accept) — xuddi shu URL; soxta fetcher HTML qaytaradi, matn JSON-LD tavsifidan olinadi
  pages['https://tozaish.uz/sitemap-vacancies-uz.xml'] = '<urlset><url><loc>https://tozaish.uz/vakansiya/6278-kassir-toshkent/</loc></url><url><loc>https://tozaish.uz/vakansiya/6267-mebel-jilvirlovchi-kerak-sergeli/</loc></url></urlset>';
  pages['https://t.me/s/toza_ish'] = '<div class="tgme_widget_message_wrap" data-post="toza_ish/2700">Kassir kerak 📞 Murojaat: +998 99 599 66 00 <a href="https://tozaish.uz/vakansiya/6278-kassir-toshkent/">Saytda</a></div>';
  pages['https://tozaish.uz/vakansiya/6278-kassir-toshkent/'] = posting({ title: 'Kassir', hiringOrganization: { name: 'MAJOR OPTOVIK do\'koni' },
    description: '<section><h2>Talablar</h2><ul><li>Halol bo\'lish</li></ul></section>' });

  const r = await ext.collect(A, { sources: ['tg', 'tozaish', 'cloz'] });
  const rows = await M.ExtVacancy.find({ agencyId: A }).lean();
  const titles = rows.map(x => x.raw.title).sort();
  assert.deepEqual(titles, ['Kassir', 'Popcorn sotuvchilar', 'Хостес'], 'anonim, sotuvchi (bizda nomzod yo\'q), 40 kunlik — olinmadi');
  assert.equal(r.drafted, 3);

  const h = rows.find(x => x.raw.title === 'Хостес');
  assert.equal(h.status, 'new');
  assert.equal(h.raw.org, 'Sezam Garden');
  assert.equal(h.raw.salaryMin, 200000);
  assert.equal(h.draft.title, 'Xostess');
  assert.equal(h.draft.role, 'xostess');
  assert.deepEqual(h.draft.perks, ['ovqat'], 'noma\'lum afzallik tashlandi');
  assert.equal(h.draft.location, 'Yunusobod');
  assert.equal(h.draft.salaryPeriod, 'day');

  const k = rows.find(x => x.raw.title === 'Kassir');
  assert.equal(k.raw.phone, '+998995996600', 'telefon kanaldagi postdan');
  assert.equal(k.employer.phone, '+998995996600');
  assert.match(k.raw.text, /Halol/);

  const p = rows.find(x => x.raw.title === 'Popcorn sotuvchilar');
  assert.equal(p.status, 'rejected');
  assert.match(p.aiNote, /Jins/);
  assert.match(aiCalls[0].system, /O'YLAB TOPMA/);

  const again = await ext.collect(A, { sources: ['tg', 'tozaish', 'cloz'] });
  assert.equal(again.added, 0, 'qayta yig\'ishda takror yozilmaydi');

  const L = await call(R.list, { query: { status: 'new' } });
  assert.equal(L.j.items.length, 2);
  assert.equal(L.j.counts.rejected, 1);
  assert.match(L.j.items.find(x => x.raw.title === 'Хостес').salary, /200 000/);
});

test('qo\'shish: apply:false yozmaydi; apply:true — Kutilmoqda mijoz + vakansiya (manba bilan); takror yo\'q; mavjud mijoz qayta ishlatiladi', async () => {
  const h = await M.ExtVacancy.findOne({ agencyId: A, 'raw.title': 'Хостес' }).lean();
  const k = await M.ExtVacancy.findOne({ agencyId: A, 'raw.title': 'Kassir' }).lean();
  await M.Client.create({ id: 'cl-major', agencyId: A, name: 'Major Optovik do\'koni', status: 'active' });

  // cloz telefonni yashiradi — kontaktsiz qo'shilmaydi (Anas: "kontaktlari bizda turishi kerak")
  const noC = await call(R.imp, { body: { ids: [h.id], apply: true } });
  assert.equal(noC.j.created, 0);
  assert.equal(noC.j.results[0].needContact, true);
  assert.equal((await call(R.list, { query: { status: 'new' } })).j.items.find(x => x.id === h.id).hasContact, false);

  // Tahrir — qo'shishdan oldin: kontakt + sarlavha
  const e = await call(R.patch, { params: { id: h.id }, body: { phone: '90 123 45 67', title: 'Xostess (restoran)', duties: ['Mehmonlarni kutib olish', 'Bron qabul qilish', 'Zalni ko\'rsatish'] } });
  assert.equal(e.j.draft.title, 'Xostess (restoran)');
  assert.equal(e.j.employer.phone, '+998901234567');
  assert.equal(e.j.hasContact, true);

  const dry = await call(R.imp, { body: { ids: [h.id, k.id] } });
  assert.equal(dry.j.apply, false);
  assert.equal(await M.Vacancy.countDocuments({ agencyId: A }), 0, 'ko\'rinishda yozilmaydi');
  assert.equal(dry.j.results.find(r => r.id === k.id).client.existing, true, 'nomi bir xil mijoz topildi');

  const ok = await call(R.imp, { body: { ids: [h.id, k.id], apply: true } });
  assert.equal(ok.j.created, 2);
  const v = await M.Vacancy.findOne({ agencyId: A, title: 'Xostess (restoran)' }).lean();
  assert.equal(v.source, 'ext');
  assert.equal(v.status, 'open'); assert.equal(v.listed, true);
  assert.equal(v.ext.url, 'https://cloz.uz/vacancies/hostes-133453');
  assert.equal(v.duties.length, 3);
  assert.equal(v.location, 'Yunusobod');
  const cl = await M.Client.findOne({ agencyId: A, id: v.clientId }).lean();
  assert.equal(cl.name, 'Sezam Garden'); assert.equal(cl.status, 'pending'); assert.equal(cl.showName, false);
  assert.equal(cl.phone, '+998901234567', 'kontakt mijoz yozuvida');
  assert.match(cl.note, /cloz\.uz/);
  const kv = await M.Vacancy.findOne({ agencyId: A, title: 'Ofitsiant', clientId: 'cl-major' }).lean();
  assert.ok(kv, 'mavjud mijozga qo\'shildi');
  assert.equal(await M.Client.countDocuments({ agencyId: A }), 2, 'ortiqcha mijoz yaratilmadi');

  const twice = await call(R.imp, { body: { ids: [h.id], apply: true } });
  assert.equal(twice.j.created, 0);
  assert.match(twice.j.results[0].error, /Allaqachon/);

  const p = await M.ExtVacancy.findOne({ agencyId: A, status: 'rejected' }).lean();
  const sk = await call(R.status, { params: { id: p.id }, body: { status: 'skipped' } });
  assert.equal(sk.j.status, 'skipped');
});

test('Telegram kanallar: kontaktsiz va Toshkentdan tashqari olinmaydi; boshqa kanaldagi nusxa — dublikat; kontakt mijozga yoziladi', async () => {
  const post = (id, text, date) => `<div class="tgme_widget_message_wrap" data-post="X/${id}"><time datetime="${date || new Date().toISOString()}"></time>` +
    `<div class="tgme_widget_message_text js-message_text">${text.replace(/\n/g, '<br>')}</div></div>`;
  pages['https://t.me/s/jobsgo?before'] = '';
  pages['https://t.me/s/jobsgo'] = post(101, 'Ofitsiant kerak\nRestoranga, Toshkent, Chilonzor tumani\nMaosh 4 mln\n📞 +998 93 111 22 33') +
    post(102, 'Ofitsiant kerak\nKafe, Toshkent, Yunusobod. Batafsil saytda: cloz.uz — murojaat uchun saytga kiring') +
    post(103, 'Oshpaz kerak\nSamarqand shahri, restoran. Murojaat: +998 91 555 44 33');
  pages['https://t.me/s/rabota_uz'] = post(77, 'Ofitsiant kerak!\nToshkent, Chilonzor tumani restoraniga\nMaosh 4 mln\nTel: +998 93 111 22 33', new Date(Date.now() - 36e5).toISOString());
  const before = await M.ExtVacancy.countDocuments({ agencyId: A, source: 'tg' });
  await ext.collect(A, { sources: ['tg'], channels: ['jobsgo', 'rabota_uz'] });
  const rows = await M.ExtVacancy.find({ agencyId: A, source: 'tg' }).sort({ fetchedAt: 1 }).lean();
  assert.equal(rows.length - before, 2, 'kontaktsiz va Samarqand — olinmadi');
  assert.equal(rows[0].url, 'https://t.me/jobsgo/101');
  assert.equal(rows[0].raw.phone, '+998931112233');
  assert.equal(rows[1].dupOf, 'ext:' + rows[0].id, 'bir e\'lon ikki kanalda — dublikat');
  // Kompaniya nomi va manzil majburiy (2026-11-30) — Telegram postida nom yo'q: HR kiritadi
  const no = await call(R.imp, { body: { ids: [rows[0].id], apply: true } });
  assert.match(no.j.results[0].error, /kompaniya nomi/);
  await call(R.patch, { params: { id: rows[0].id }, body: { employerName: 'Chilonzor restorani', location: 'Chilonzor' } });
  const ok = await call(R.imp, { body: { ids: [rows[0].id], apply: true } });
  assert.equal(ok.j.created, 1);
  const v = await M.Vacancy.findOne({ agencyId: A, 'ext.url': 'https://t.me/jobsgo/101' }).lean();
  const cl = await M.Client.findOne({ agencyId: A, id: v.clientId }).lean();
  assert.equal(cl.phone, '+998931112233');
  assert.ok(v.ext.postedAt, 'Telegram posti sanasi — 30 kunlik muddat uchun');
});

test('avtomatik joylash: yoqilsa tayyorlari darhol qo\'shiladi; kontaktsiz, dublikat va rad etilgan — kutadi; yangi qoralama o\'zi qo\'shiladi', async () => {
  const Restaurant = require('../src/models/Restaurant');
  await Restaurant.create({ id: A, name: 'TalentHub', kind: 'agency', active: true, adminEmail: 'ext@test.uz', adminPassword: 'secret1' });
  const mk = (id, o) => M.ExtVacancy.create(Object.assign({ id, agencyId: A, source: 'tg', sourceId: 'ch/' + id, url: 'https://t.me/ch/' + id, status: 'new', role: 'kassir',
    raw: { title: 'Kassir', text: 'Kassir kerak', datePosted: new Date() },
    draft: { title: 'Kassir', role: 'kassir', salaryFrom: 3000000, schedule: '6/1', location: 'Chilonzor', requirements: ['Kassa bilan ishlash'], duties: ['Kassada ishlash'] }, employer: { name: 'Do\'kon ' + id, phone: '+99890111' + id } }, o));
  await mk('2201');
  await mk('2202', { employer: { name: 'Kontaktsiz', phone: '' } });
  await mk('2203', { dupOf: 'ext:x' });
  await mk('2204', { status: 'rejected', aiNote: 'Jins bo\'yicha talab' });
  const auto = (() => { const r = require('../src/routes/ext'); const l = r.stack.find(x => x.route && x.route.path === '/auto'); return l.route.stack[l.route.stack.length - 1].handle; })();
  const on = await call(auto, { body: { on: true } });
  assert.equal(on.j.auto, true);
  assert.equal(on.j.imported, 1, 'faqat xavfsiz qoralama');
  const st = id => M.ExtVacancy.findOne({ id }).lean().then(x => x.status);
  assert.equal(await st('2201'), 'imported');
  assert.equal(await st('2202'), 'new'); assert.equal(await st('2203'), 'new'); assert.equal(await st('2204'), 'rejected');
  assert.equal((await call(R.list, { query: { status: 'new' } })).j.auto, true);

  // Yangi qoralama tayyor bo'lishi bilan o'zi qo'shiladi
  await mk('2205', { draft: null, employer: null, raw: { title: 'Ofitsiant kerak', org: 'Bahor kafe', district: 'Yunusobod', text: 'Ofitsiant kerak, Toshkent. +998 93 777 66 55', datePosted: new Date(), phone: '+998937776655' } });
  await ext.draftPending(A, 10);
  assert.equal(await st('2205'), 'imported');

  // Chegara (6): bitta joy qoldi — kassir va ofitsiant tayyor; ofitsiant muhimroq (Anas: xostess/ofitsiant majburiy)
  assert.equal(await M.Vacancy.countDocuments({ agencyId: A, source: 'ext', status: 'open' }), 5);
  await call(auto, { body: { on: false } });
  await mk('2207');
  await mk('2206', { role: 'ofitsiant', draft: { title: 'Ofitsiant', role: 'ofitsiant', salaryFrom: 4000000, shift: 'kechki', location: 'Mirobod', requirements: ['Xushmuomalalik'], duties: ['Mehmonlarga xizmat'] } });
  const on2 = await call(auto, { body: { on: true } });
  assert.equal(on2.j.imported, 1);
  assert.equal(await st('2206'), 'imported');
  assert.equal(await st('2207'), 'new', 'chegara to\'ldi — kutadi');
  await call(auto, { body: { on: false } });
});

test('kontakt AI\'dan oldin kiritilsa: qoralama bo\'sh yozuvga aylanmaydi, AI kontaktni o\'chirmaydi; "kontakt yo\'q" sayt e\'lonida rad sababi emas', async () => {
  const x = await M.ExtVacancy.create({ id: 'kc1', agencyId: A, source: 'cloz', sourceId: 'kc1', url: 'https://cloz.uz/vacancies/kc1', status: 'new', role: 'ofitsiant',
    raw: { title: 'Ofitsiant', org: 'Kontakt Kafe', text: 'Ofitsiant kerak', datePosted: new Date() } });
  const p = await call(R.patch, { params: { id: x.id }, body: { phone: '+998 90 555 44 33' } });
  assert.equal(p.j.draft, null, 'qoralama tegilmadi — AI navbatida qoladi');
  const ai = require('../src/services/ai');
  const prev = ai.complete;
  ai.complete = async () => ({ ok: false, reason: 'Ish beruvchi kontakti yo\'q', role: 'ofitsiant', title: 'Ofitsiant', phone: null, perks: [], duties: [], requirements: [] });
  await ext.draftPending(A, 50);
  ai.complete = prev;
  const d = await M.ExtVacancy.findOne({ id: 'kc1' }).lean();
  assert.equal(d.status, 'new', 'sayt e\'lonida "kontakt yo\'q" — rad sababi emas');
  assert.equal(d.employer.phone, '+998905554433', 'qo\'lda kiritilgan kontakt saqlandi');
  assert.equal(d.draft.title, 'Ofitsiant');
});

test('to\'liqlik: maosh/grafik/vazifasiz avtomatik chiqmaydi; chala ochiqlari apply:false ko\'rsatiladi, apply:true yopiladi', async () => {
  const vac = require('../src/services/vacancy');
  assert.deepEqual(vac.missing({ title: 'Kassir', salaryFrom: 1, schedule: '6/1', location: 'Chilonzor', requirements: ['x'], duties: ['x'] }, 'Kafe'), []);
  assert.deepEqual(vac.missing({ shift: 'kechki', duties: ['x'] }), ['nomi', 'maosh', 'manzil', 'talablar']);
  assert.deepEqual(vac.missing({ title: 'K', salaryFrom: 1, shift: 'kechki', location: 'X', requirements: ['x'], duties: ['x'] }, ''), ['kompaniya'], 'kompaniya nomi shart');
  await M.ExtVacancy.create({ id: 'inc1', agencyId: A, source: 'tg', sourceId: 'ch/inc1', url: 'https://t.me/ch/inc1', status: 'new', role: 'ofitsiant',
    raw: { title: 'Ofitsiant', text: 'x', datePosted: new Date() }, draft: { title: 'Ofitsiant', role: 'ofitsiant', duties: ['x'] },
    employer: { name: 'Chala Kafe', phone: '+998901119999' } });
  const auto = (() => { const r = require('../src/routes/ext'); const l = r.stack.find(x => x.route && x.route.path === '/auto'); return l.route.stack[l.route.stack.length - 1].handle; })();
  await call(auto, { body: { on: true } });
  assert.equal((await M.ExtVacancy.findOne({ id: 'inc1' }).lean()).status, 'new', 'chala — chiqmadi');
  assert.deepEqual((await call(R.list, { query: { status: 'new' } })).j.items.find(x => x.id === 'inc1').missing, ['maosh', 'grafik', 'manzil', 'talablar']);
  await call(auto, { body: { on: false } });

  const v = await M.Vacancy.create({ id: 'vinc', agencyId: A, clientId: 'c', title: 'Kassir', role: 'kassir', source: 'ext', status: 'open', duties: ['x'] });
  await M.ExtVacancy.create({ id: 'inc2', agencyId: A, source: 'tg', sourceId: 'ch/inc2', url: 'https://t.me/ch/inc2', status: 'imported', vacancyId: v.id, role: 'kassir',
    raw: { title: 'Kassir' }, draft: { title: 'Kassir' } });
  const s = require('../src/services/extVacancies');
  const dry = await s.cleanup(A);
  assert.ok(dry.list.some(x => x.id === 'vinc'));
  assert.equal((await M.Vacancy.findOne({ id: 'vinc' }).lean()).status, 'open', 'ko\'rinishda yopilmaydi');
  await s.cleanup(A, { apply: true });
  assert.equal((await M.Vacancy.findOne({ id: 'vinc' }).lean()).status, 'closed');
  assert.equal((await M.ExtVacancy.findOne({ id: 'inc2' }).lean()).status, 'new', 'kutish ro\'yxatiga qaytdi');
});

test('AI bo\'sh javob (maosh, grafik, vazifasiz) — qoralama saqlanmaydi, urinish soni oshadi, 3 tadan keyin navbatdan chiqadi', async () => {
  await M.ExtVacancy.create({ id: 'emp1', agencyId: A, source: 'cloz', sourceId: 'emp1', url: 'https://cloz.uz/vacancies/emp1', status: 'new', role: 'xostess',
    raw: { title: 'Hostes', org: 'Bo\'sh Kafe', text: 'Maosh 250 000 – 400 000 so\'m (kunlik). Grafik 6/1, 10:00–23:00. Obed va forma beriladi. '.repeat(3), datePosted: new Date() } });
  const ai = require('../src/services/ai');
  const prev = ai.complete;
  const tiers = [];
  ai.complete = async (o) => { tiers.push(o.tier); return { ok: true, reason: '', role: 'xostess', title: 'Xostess', perks: [], duties: [], requirements: [] }; };
  for (let i = 0; i < 4; i++) await ext.draftPending(A, 50);
  ai.complete = prev;
  const x = await M.ExtVacancy.findOne({ id: 'emp1' }).lean();
  assert.equal(x.draft, null, 'bo\'sh qoralama saqlanmadi');
  assert.equal(x.tries, 3);
  assert.match(x.error, /bo'sh/);
  assert.deepEqual(tiers.slice(0, 3), ['smart', 'fast', 'smart'], 'qayta urinishda boshqa model');
  assert.equal(tiers.length, 3, '3 tadan keyin navbatdan chiqdi');
});

test('kontakt qarori serverda: AI sayt e\'lonini "kontakt yo\'q" deb rad etsa ham to\'ldiriladi; Telegram postida kontakt yo\'q — server rad etadi', async () => {
  const draft = ext._t.draft;
  const ai = require('../src/services/ai');
  const prev = ai.complete;
  ai.complete = async () => ({ ok: false, reason: 'Ish beruvchi kontakti yo\'q', role: 'xostess', title: 'Xostess', salaryFrom: 250000, salaryTo: 400000,
    salaryPeriod: 'day', schedule: '6/1, 10:00–23:00', perks: [], duties: ['Mehmonlarni kutib olish'], requirements: [] });
  const site = await draft({ source: 'cloz', role: 'xostess', raw: { title: 'Hostes', org: 'EFENDI', text: 'x'.repeat(200) } }, A);
  assert.equal(site.ok, true, 'sayt e\'loni — rad etilmaydi');
  assert.equal(site.draft.salaryFrom, 250000);
  ai.complete = async () => ({ ok: true, reason: '', role: 'ofitsiant', title: 'Ofitsiant', salaryFrom: 4000000, schedule: '6/1', perks: [], duties: ['x'], requirements: [], phone: null, telegram: null });
  const tg = await draft({ source: 'tg', category: 'ch', role: 'ofitsiant', raw: { title: 'Ofitsiant', text: 'y'.repeat(200) } }, A);
  assert.equal(tg.ok, false);
  assert.match(tg.reason, /kontakt/);
  ai.complete = prev;
});

test('lavozim ulushi: operator 10 tadan oshmaydi, ofitsiant cheklovsiz', async () => {
  const s = require('../src/services/extVacancies');
  // Chegara testida 6 ta (EXT_AUTO_MAX) — ulushni alohida tekshiramiz: 11 ta operator tayyor, joy yetarli bo'lsa ham 10 tadan oshmaydi
  const before = await M.Vacancy.countDocuments({ agencyId: 'agCAP', source: 'ext', status: 'open', role: 'operator' });
  assert.equal(before, 0);
  for (let i = 0; i < 10; i++) await M.Vacancy.create({ id: 'op' + i, agencyId: 'agCAP', clientId: 'c', title: 'Operator', role: 'operator', source: 'ext', status: 'open' });
  assert.equal(await s._t.roleRoom('agCAP', 'operator'), 0);
  assert.equal(await s._t.roleRoom('agCAP', 'ofitsiant'), Infinity);
});

test('manba tekshiruvi: yopilgan — bizda ham yopiladi va kutish ro\'yxatida "gone"; ochiq — confirmedAt yangilanadi', async () => {
  const old = new Date(Date.now() - 10 * 864e5);
  await M.Vacancy.updateMany({ agencyId: A, source: 'ext' }, { $set: { confirmedAt: old, 'ext.checkedAt': old } });
  delete pages['https://cloz.uz/vacancies/hostes-133453'];          // 404 — manbada o'chirilgan
  pages['https://t.me/jobsgo/101'] = '<div class="tgme_widget_message_text">Ofitsiant kerak</div>';   // post hali bor
  ext._t.resetRefresh();
  const r = await ext.refreshTick(new Date(), { force: true, limit: 50 });
  // (avtomatik testidagi soxta t.me/ch/... postlari ham 404 — ular ham yopiladi)
  assert.ok(r.checked >= 3); assert.ok(r.closed >= 1);
  assert.equal((await M.Vacancy.findOne({ agencyId: A, 'ext.url': 'https://t.me/jobsgo/101' }).lean()).status, 'open');
  const h = await M.Vacancy.findOne({ agencyId: A, 'ext.source': 'cloz' }).lean();
  assert.equal(h.status, 'closed');
  assert.equal((await M.ExtVacancy.findOne({ agencyId: A, vacancyId: h.id }).lean()).status, 'gone');
  const k = await M.Vacancy.findOne({ agencyId: A, 'ext.source': 'tozaish' }).lean();
  assert.equal(k.status, 'open');
  assert.ok(Date.now() - new Date(k.confirmedAt).getTime() < 60e3, 'ochiq — nomzodga ko\'rinishda qoladi');

  const again = await ext.refreshTick(new Date());
  assert.equal(again.skipped, true, '3 soatda bir marta');
});

test('Telegram post: kanal reklamasi (━━━ dan keyin) kesiladi — kanal @nomi kontakt bo\'lib o\'tmaydi (2026-12-14)', () => {
  const html = '<div class="tgme_widget_message_wrap"><div data-post="rabotarestouz/1"><time datetime="2026-12-11T10:00:00Z"></time>'
    + '<div class="tgme_widget_message_text js-message_text">Ищем хостес в ресторан, Юнусабад<br/>Оплата 200 000 сум<br/>━━━━━━━━━━━━━━━<br/>'
    + '@RABOTARESTOUZ · OBUNA BO‘LING<br/>📱 @rabotarestouz</div></div></div>';
  const [p] = ext._t.tgPosts(html);
  assert.equal(p.id, '1');
  assert.ok(!/rabotarestouz/i.test(p.text), p.text);
  assert.match(p.text, /Оплата 200 000/);
  // Reklamasiz post — o'zgarishsiz
  const [q] = ext._t.tgPosts(html.replace(/━+<br\/>@RABOTARESTOUZ[^<]*<br\/>📱 @rabotarestouz/, 'Тел: +998901234567'));
  assert.match(q.text, /\+998901234567/);
});
