// ── TASHQI ISH BERUVCHIGA TAKLIF: e'lon eskirmasidan (2026-12-22, Anas) ──
// Muammo (o'lchandi 2026-12-22): 20 ta ochiq tashqi vakansiyada 500+ ariza, taklif — 0 ta. Nomzodni har mijozga bittalab
// qo'lda tanlash kerak edi, tanlanmaguncha taklif matni ham chiqmasdi — e'lon eskirib ketardi.
// Endi: har kuni 10–12 da agentlik admin chatiga BITTA xabar "Bugungi takliflar" (yangi e'lon birinchi) -> ish beruvchi ->
// eng mos 5 nomzod -> bir bosishda tanlanadi va ish beruvchi chati tayyor matn bilan ochiladi. Matnni ODAM yuboradi
// (bot ish beruvchiga birinchi yoza olmaydi). Panel /tashqi.html ham shu funksiyalarni chaqiradi.
//
// Saralash — AI'siz, faqat fakt (matchScore.compare): qizil band (lavozim, talab qilingan tajriba/til) bo'lsa — chiqmaydi;
// tartib: shu ishda ishlagan -> boshqa joyga tavsiya qilinmagan -> aniqlanadigan bandi kam -> botda "chiqa olaman" degan ->
// tajribasi uzoqroq -> yangi ariza. Tanlanmaganlar RAD ETILMAYDI, nomzodga hech narsa bormaydi.
//
// Tugmalar: lp:l (ro'yxat) | lp:v:<mijoz> (nomzodlar) | lp:s:<mijoz> (tanlash + matn) | lp:r:<mijoz> (ruscha matn) | lp:d:<mijoz> (yubordim)

const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Client = require('../models/Client');
const Restaurant = require('../models/Restaurant');
const Vacancy = require('../models/Vacancy');
const tg = require('./telegram');
const vac = require('./vacancy');
const matchScore = require('./matchScore');
const I18N = require('../../public/js/th-i18n');

const DAY = 864e5;
const PER_VACANCY = 5;            // bitta vakansiyaga ko'pi bilan
const MAX_PLACES = 2;             // bitta odam bir vaqtda ko'pi bilan shuncha ish beruvchiga
const APP_DAYS = 30;              // bundan eski ariza — odam ish topgan bo'lishi mumkin
const DIGEST = 6;                 // bitta xabarda ish beruvchilar soni
const NUDGE_DAYS = 2;             // taklifdan keyin shuncha kun ochmasa — eslatma
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };

const VAC_F = 'id clientId title role status minExp salaryFrom salaryTo salaryPeriod salaryCurrency location landmark shift schedule requirements duties ru ext createdAt';
const CAND_F = 'id fullName phone age location role desiredPosition experienceYears experienceMonths workNone workHistory workRaw skills salaryExpectation shift education rawText languages tgChatId tgState jobStatus startWhen availableFrom';

const postedAt = v => new Date((v.ext && v.ext.postedAt) || v.createdAt || 0);
const ageDays = (d, now = Date.now()) => Math.max(0, Math.floor((now - new Date(d).getTime()) / DAY));
const ageTx = n => (n <= 0 ? 'bugun' : n === 1 ? 'kecha' : n + ' kun oldin');
const telegramOf = c => { const m = /Telegram:\s*(@\w{4,})/.exec((c && c.note) || ''); return m ? m[1] : ''; };

/** Bitta arizani ko'rsatsa bo'ladimi (to'siqlar). Sabab qaytarsa — bo'lmaydi */
function blocked(k, scr, cmp) {
  if (!k || !k.phone) return 'phone';
  if (cmp.bad) return 'req';
  if (scr.fit === 'no') return 'fit';
  if (scr.start === 'busy') return 'busy';
  if (k.jobStatus === 'not_looking') return 'not_looking';
  if (k.tgState === 'blocked') return 'bot';
  if (k.age && k.age < 18) return 'age';
  return '';
}

/**
 * Mijozning ochiq vakansiyalari bo'yicha eng mos arizachilar (hech narsa yozilmaydi).
 * -> [{ v, total, already, fit, picks:[{appId, candidateId, name, age, location, job, start, warn}] }]
 *   already — oldin tavsiya qilingan (5 tagacha to'ldiriladi), fit — to'siqsizlar jami
 */
async function pick(agencyId, client, now = new Date()) {
  const vs = await Vacancy.find({ agencyId, clientId: client.id, status: 'open', isTest: { $ne: true } }, VAC_F).lean();
  if (!vs.length) return [];
  const apps = await Application.find({ agencyId, vacancyId: { $in: vs.map(v => v.id) }, state: { $ne: 'rejected' }, isTest: { $ne: true } },
    'id candidateId vacancyId state recommendedAt screen createdAt').lean();
  const open = apps.filter(a => ['new', 'seen'].includes(a.state) && !a.recommendedAt && now - new Date(a.createdAt) < APP_DAYS * DAY);
  const ids = [...new Set(open.map(a => a.candidateId))];
  const [cands, elsewhere] = await Promise.all([
    Candidate.find({ restaurantId: agencyId, id: { $in: ids }, isTest: { $ne: true } }, CAND_F).lean(),
    Application.find({ agencyId, candidateId: { $in: ids }, clientId: { $ne: client.id }, state: { $ne: 'rejected' }, isTest: { $ne: true },
      recommendedAt: { $gte: new Date(now - 14 * DAY) } }, 'candidateId clientId').lean()
  ]);
  const C = Object.fromEntries(cands.map(k => [k.id, k]));
  const places = id => new Set(elsewhere.filter(e => e.candidateId === id).map(e => e.clientId)).size;
  const used = new Set(apps.filter(a => a.recommendedAt).map(a => a.candidateId));       // bitta odam — shu mijozga bir marta
  return vs.sort((a, b) => postedAt(b) - postedAt(a)).map(v => {
    const mine = apps.filter(a => a.vacancyId === v.id);
    const already = mine.filter(a => a.recommendedAt).length;
    const fit = open.filter(a => a.vacancyId === v.id).map(a => {
      const k = C[a.candidateId], scr = a.screen || {};
      const cmp = k ? matchScore.compare(k, v, scr) : { bad: 1, warn: 0, jobs: [], sameMo: 0 };
      return { a, k, scr, cmp, n: places(a.candidateId), no: blocked(k, scr, cmp) };
    }).filter(x => !x.no && x.n < MAX_PLACES);
    const ready = x => (x.scr.fit === 'ok' ? 1 : 0) + (['now', 'week'].includes(x.scr.start) ? 1 : 0);
    fit.sort((x, y) => (!!y.cmp.sameMo - !!x.cmp.sameMo) || (x.n - y.n) || (x.cmp.warn - y.cmp.warn) || (ready(y) - ready(x))
      || (y.cmp.sameMo - x.cmp.sameMo) || (new Date(y.a.createdAt) - new Date(x.a.createdAt)));
    const picks = [];
    for (const x of fit) {
      if (picks.length >= Math.max(0, PER_VACANCY - already)) break;
      if (used.has(x.k.id)) continue;
      used.add(x.k.id);
      const j = x.cmp.jobs[0];
      picks.push({ appId: x.a.id, candidateId: x.k.id, name: x.k.fullName || 'Nomzod', age: x.k.age || null,
        location: String(x.k.location || '').replace(/^Toshkent,\s*/, ''),
        job: j ? [j.role, j.place, j.dur].filter(Boolean).join(', ') : 'tajribasiz',
        start: x.scr.start === 'now' ? 'darhol chiqa oladi' : x.scr.start === 'week' ? '1 haftada chiqa oladi' : '',
        warn: x.cmp.rows.filter(r => r.st === 'warn').map(r => r.label.toLowerCase()) });
    }
    return { v, total: mine.length, already, fit: fit.length, picks };
  });
}

/** Tavsiya qilish / olib tashlash (yagona joy: panel /tanlov.html, "Moslarini tanlash", bot). Botni ochgan mijozga BITTA xabar */
async function recommend({ agencyId, client, appIds, on = true, appBase = '' }) {
  const ids = (appIds || []).map(String).slice(0, 50);
  // Qaror qilingan (shortlisted) arizani yashirib bo'lmaydi; allaqachon tavsiya qilingani qayta sanalmaydi
  const q = { agencyId, clientId: client.id, id: { $in: ids }, state: { $in: ['new', 'seen'] }, recommendedAt: on ? null : { $ne: null } };
  const changed = await Application.find(q, 'id vacancyId').lean();
  if (changed.length) await Application.updateMany({ ...q, id: { $in: changed.map(a => a.id) } }, { $set: { recommendedAt: on ? new Date() : null } });
  let clientNotified = false;
  if (on && changed.length && client.tgChatId && client.status === 'active' && tg.isPlatformReady()) {
    const lang = I18N.resolve(client.lang, client.tgLang);
    const cnt = changed.reduce((m, a) => (m[a.vacancyId] = (m[a.vacancyId] || 0) + 1, m), {});
    const vs = await Vacancy.find({ agencyId, id: { $in: Object.keys(cnt) } }, 'id title role shift ru').lean();
    for (const v of vs) {
      await tg.sendMessage(tg.platformToken(), client.tgChatId, I18N.t(lang, 'inv.recNew', { v: vac.titleFor(v, lang), n: cnt[v.id] }),
        { reply_markup: { inline_keyboard: [[{ text: I18N.t(lang, 'inv.open'),
          web_app: { url: `${appBase}/miniapp.html?apps=${encodeURIComponent(v.id)}` } }]] } })
        .then(() => { clientNotified = true; }, e => console.error('[EXT] tavsiya xabari:', e.message));
    }
  }
  return { changed: changed.length, clientNotified };
}

/** Taklif matni + havola (client — mongoose hujjati). Hech narsa yuborilmaydi. mark — "tayyorlandi" belgisi (panel) */
async function invite(agencyId, c, { mark = true } = {}) {
  if (!tg.isPlatformReady()) fail('Bot sozlanmagan');
  // Mijoz Mini App'da faqat tavsiya qilinganlarni ko'radi (vacancy.clientAppFilter) — matn ham faqat ular haqida
  const apps = await Application.find({ agencyId, clientId: c.id, state: { $nin: ['shortlisted', 'rejected'] }, isTest: { $ne: true },
    ...vac.clientAppFilter(c) }, 'candidateId vacancyId').sort({ recommendedAt: 1 }).limit(20).lean();
  if (!apps.length) fail('Avval nomzodlarni tanlang — mijoz faqat siz tanlaganlarni ko\'radi');
  if (!c.tgLinkToken) c.tgLinkToken = require('./botRelay').makeToken();
  if (mark) c.invitedAt = new Date();
  await c.save();
  const link = tg.deepLink(await tg.platformUsername(), 'client_' + c.tgLinkToken);
  // Qisqa ilmoq (Anas, 2026-11-30: "nomzodlarni ketma-ket yozibsan, tushunarsiz"): nomzodlar ro'yxati YO'Q —
  // qaysi e'longa nechta odam ariza bergani (bazadan) va saralanganlar soni; oxirida havola — Telegram uning ostida
  // botning kartasini va "Botni ochish" tugmasini o'zi chiqaradi (shaxsiy xabarda tugma qo'yib bo'lmaydi)
  const people = new Set(apps.map(a => a.candidateId)).size;
  const vids = [...new Set(apps.map(a => a.vacancyId))];
  const [vs, allApps] = await Promise.all([
    Vacancy.find({ agencyId, id: { $in: vids } }, 'id title role shift ru createdAt').lean().then(vac.byOpened),
    Application.find({ agencyId, clientId: c.id, vacancyId: { $in: vids }, state: { $ne: 'rejected' }, isTest: { $ne: true } }, 'vacancyId').lean()
  ]);
  const applied = id => allApps.filter(a => a.vacancyId === id).length;
  const text = lang => vs.length === 1
    ? I18N.t(lang, 'inv.msgOne', { v: vac.titleFor(vs[0], lang), a: applied(vs[0].id), n: people, link })
    : I18N.t(lang, 'inv.msgMany', { n: people, link,
      x: vs.map(v => I18N.t(lang, 'inv.vacLine', { v: vac.titleFor(v, lang), a: applied(v.id) })).join('\n') });
  return { link, phone: c.phone || '', telegram: telegramOf(c), text: { uz: text('uz'), ru: text('ru') } };
}

/** Ish beruvchi chati, matn yozilgan holda ochiladi. Telegram nomi bo'lmasa — telefon raqami bo'yicha */
function chatUrl(d, text) {
  const digits = String(d.phone || '').replace(/\D/g, '');
  const base = d.telegram ? 'https://t.me/' + d.telegram.slice(1) : digits.length === 12 ? 'https://t.me/+' + digits : '';
  if (!base) return '';
  if (/bot$/i.test(d.telegram)) return base;                         // HR boti — tayyor matn qabul qilmaydi
  const full = base + '?text=' + encodeURIComponent(text);
  return full.length <= 2000 ? full : base;
}

// ── Navbat: taklif yuborilmagan ish beruvchilar, e'loni yangisi birinchi ──
async function queue(agencyId, now = new Date()) {
  const vs = await Vacancy.find({ agencyId, status: 'open', isTest: { $ne: true } }, 'id clientId title ext createdAt').lean();
  const clients = (await Client.find({ agencyId, id: { $in: [...new Set(vs.map(v => v.clientId))] }, isTest: { $ne: true }, status: { $ne: 'blocked' } },
    'id name phone note managed status tgChatId invitedAt lead').lean()).filter(c => vac.isManaged(c) && !c.tgChatId);
  const newest = c => Math.max(...vs.filter(v => v.clientId === c.id).map(v => postedAt(v).getTime()));
  const items = [];
  for (const c of clients.filter(x => !x.invitedAt).sort((a, b) => newest(b) - newest(a))) {
    const groups = await pick(agencyId, c, now);
    const n = groups.reduce((s, g) => s + g.already + g.picks.length, 0);
    if (n) items.push({ client: c, groups, n, age: ageDays(newest(c), now.getTime()) });
  }
  const silent = clients.filter(c => c.invitedAt && now - new Date(c.invitedAt) >= NUDGE_DAYS * DAY && !(c.lead && c.lead.nudgeAt));
  return { items, silent };
}

const contactTx = c => [telegramOf(c), c.phone].filter(Boolean).join(' · ') || 'kontakt yo\'q';
function listView({ items, silent }) {
  const top = items.slice(0, DIGEST);
  const L = ['<b>Bugungi takliflar</b>'];
  if (top.length) {
    L.push('Yangi e\'lon birinchi. Ish beruvchini bosing: nomzodlar tayyor, matn ham.', '');
    top.forEach((x, i) => L.push(`${i + 1}. <b>${esc(x.client.name)}</b> · ${esc(x.groups.map(g => g.v.title).join(', '))}\n    e'lon ${ageTx(x.age)} · mos ${x.n} ta`));
    if (items.length > top.length) L.push('', `Yana ${items.length - top.length} ta ish beruvchi navbatda.`);
  } else L.push('', 'Navbat bo\'sh: hamma ish beruvchiga taklif yuborilgan yoki mos ariza yo\'q.');
  if (silent.length) {
    L.push('', '<b>Havolani ochmadi, qo\'ng\'iroq qiling:</b>');
    silent.slice(0, 5).forEach(c => L.push(`• ${esc(c.name)}: ${esc(contactTx(c))}`));
  }
  return { html: true, edit: L.join('\n'), keyboard: top.map((x, i) => [{ text: `${i + 1}. ${x.client.name}`.slice(0, 40), callback_data: 'lp:v:' + x.client.id }]) };
}
const BACK = { text: '‹ Ro\'yxat', callback_data: 'lp:l' };

function clientView(c, groups) {
  const L = [`<b>${esc(c.name)}</b>`, esc(contactTx(c))];
  let n = 0;
  for (const g of groups) {
    L.push('', `<b>${esc(g.v.title)}</b>: ${g.total} ta ariza, talabga mosi ${g.fit + g.already}`);
    if (g.already) L.push(`Oldin tanlangan: ${g.already}`);
    g.picks.forEach(p => { n++;
      L.push(`• ${esc([p.name, p.age ? p.age + ' yosh' : ''].filter(Boolean).join(', '))}\n   ${esc([p.job, p.location, p.start].filter(Boolean).join(' · '))}${p.warn.length ? `\n   aniqlang: ${esc(p.warn.join(', '))}` : ''}`); });
  }
  const has = n + groups.reduce((s, g) => s + g.already, 0);
  if (!has) L.push('', 'Hozircha mos ariza yo\'q.');
  return { html: true, edit: L.join('\n').slice(0, 4000), keyboard: [...(has ? [[{ text: n ? `Shu ${n} tasini tanlash va matn` : 'Taklif matni', callback_data: 'lp:s:' + c.id }]] : []), [BACK]] };
}

function textView(c, d, lang) {
  const url = chatUrl(d, d.text[lang]);
  // Matn <code> ichida: bosilsa nusxa olinadi, havola esa bosilmaydi (admin o'zini mijoz qilib ulab qo'ymasin)
  return { html: true, edit: `<b>${esc(c.name)}</b>\n${esc(contactTx(c))}\n\n<code>${esc(d.text[lang])}</code>\n\nYuborgach, «Yubordim»ni bosing.`,
    keyboard: [...(url ? [[{ text: d.telegram ? `${d.telegram} chatini ochish` : 'Telegramda ochish (raqam bo\'yicha)', url }]] : []),
      [{ text: lang === 'uz' ? 'Ruscha matn' : 'O\'zbekcha matn', callback_data: (lang === 'uz' ? 'lp:r:' : 'lp:s:') + c.id }, { text: 'Yubordim', callback_data: 'lp:d:' + c.id }], [BACK]] };
}

const agencyOf = chatId => Restaurant.findOne({ 'telegram.adminChatId': String(chatId), kind: 'agency', active: true }, 'id').lean();
/** /taklif buyrug'i: admin chati bo'lsa — ro'yxat, aks holda null */
async function listFor(chatId) { const ag = await agencyOf(chatId); return ag ? listView(await queue(ag.id)) : null; }

async function handleCallback({ data, chatId, appBase = '' }) {
  const m = /^lp:(l|[vsrd]:([\w-]{1,40}))$/.exec(String(data || ''));
  const ag = m && await agencyOf(chatId);
  if (!ag) return { ok: false, text: 'Faqat agentlik admini uchun', alert: true };
  if (m[1] === 'l') return { ok: true, ...listView(await queue(ag.id)) };
  const op = m[1][0];
  const c = await Client.findOne({ agencyId: ag.id, id: m[2] });
  if (!c || !vac.isManaged(c)) return { ok: false, text: 'Ish beruvchi topilmadi', alert: true };
  if (op === 'd') {
    c.invitedAt = new Date();
    await c.save();
    const q = listView(await queue(ag.id));
    return { ok: true, text: 'Belgilandi. Havolani ochsa, xabar beraman', ...q };
  }
  const groups = await pick(ag.id, c);
  if (op === 'v') return { ok: true, ...clientView(c, groups) };
  // 's' — tanlash + matn; 'r' — o'sha matnning ruschasi (yangi nomzod qo'shilmaydi)
  if (op === 's') {
    const ids = groups.flatMap(g => g.picks.map(p => p.appId));
    if (ids.length) await recommend({ agencyId: ag.id, client: c, appIds: ids, appBase: appBase || process.env.APP_URL || '' });
  }
  try { return { ok: true, ...textView(c, await invite(ag.id, c, { mark: false }), op === 'r' ? 'ru' : 'uz') }; }
  catch (e) { return { ok: false, text: e.message, alert: true }; }
}

/** Har kuni 10–12 (Toshkent) bitta xabar. Belgi bazada (Restaurant.pitchAt) — deploy'dan keyin takrorlanmaydi */
async function tick(now = new Date()) {
  const out = { sent: 0 };
  const h = (now.getUTCHours() + 5) % 24;
  if (h < 10 || h >= 12 || !tg.isPlatformReady()) return out;
  const edge = new Date(now - 20 * 36e5);
  const ags = await Restaurant.find({ kind: 'agency', active: true, 'telegram.adminChatId': { $nin: ['', null] },
    $or: [{ pitchAt: null }, { pitchAt: { $lt: edge } }] }, 'id telegram.adminChatId pitchAt').lean();
  for (const ag of ags) {
    const won = await Restaurant.updateOne({ id: ag.id, pitchAt: ag.pitchAt || null }, { $set: { pitchAt: now } });
    if (!won.modifiedCount) continue;
    const q = await queue(ag.id, now);
    if (!q.items.length && !q.silent.length) continue;
    const v = listView(q);
    await tg.sendMessage(tg.platformToken(), ag.telegram.adminChatId, v.edit, { parse_mode: 'HTML', reply_markup: { inline_keyboard: v.keyboard } })
      .then(async () => {
        out.sent++;
        if (q.silent.length) await Client.updateMany({ agencyId: ag.id, id: { $in: q.silent.slice(0, 5).map(c => c.id) } }, { $set: { 'lead.nudgeAt': now } });
      }, e => console.error('[LP] xabar ketmadi:', e.message));
  }
  return out;
}

module.exports = { pick, recommend, invite, queue, listFor, chatUrl, handleCallback, tick, postedAt, PER_VACANCY, MAX_PLACES };
