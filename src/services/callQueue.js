// ── QO'NG'IROQ RO'YXATI — QOIDA BITTA JOYDA ──────────────────
// 2026-11-23: 50 nomzod qo'ng'iroq kutardi, 46 tasi 24 soatdan oshgan. Tor joy —
// inson halqasi: arizalar bir sahifada, anketa nomzodlari boshqasida, "javob
// bermadi" hech qayerda yozilmasdi (keyin kimga qayta qo'ng'iroq qilish kerakligi
// esda qolardi). Endi bitta ro'yxat (panel /qongiroq.html):
//
// Kim tushadi (bir odam — bitta qator, bir nechta arizasi bo'lsa ham):
//   • arizasi bor, qaror yo'q, "Bog'landim" yo'q, vakansiya ochiq/pauzada
//     (Arizalar sahifasining "Javob kutmoqda" qoidasi), sinov emas;
//   • anketani o'zi to'ldirgan, hali hech kim bog'lanmagan (contactLog.WAITING).
// Natija (record):
//   talked      — aloqa yoziladi (arizalar contactedAt, nomzod firstContactAt) — chiqadi
//   noanswer    — ertaga 10:00 (Toshkent) qayta chiqadi; 3-marta — unreachable
//   unfit       — kutayotgan arizalari rad etiladi (nomzodga yumshoq xabar), arizasiz
//                 anketa nomzodi bosqichi 'rejected' (mijoz qidiruvida chiqmaydi)
// Ulanmagan (unreachable) nomzod yangi ariza bersa — yana ro'yxatga tushadi.
// "Bugun" sahifasi va yon menyu sanog'i ham SHU yerdan (counts) — ikki ta'rif bo'lmasin.

const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const contactLog = require('./contactLog');

const H = 36e5, DAY = 24 * H;
const MAX_TRIES = 3;
const RESULTS = ['talked', 'noanswer', 'unfit'];
const FIELDS = 'id fullName phone role desiredPosition experienceYears age location source hasPhoto updatedAt ' +
  'tgUsername tgState createdAt status firstContactAt callTries callLast callLastAt callNextAt isTest ' +
  'salaryExpectation phoneVerifiedAt voiceIntro.dur videoIntro.status';   // ovoz/video — Arizalar saralash filtri

/** Ertaga 10:00 Toshkent vaqti (UTC+5, yozgi vaqt yo'q) */
function nextMorning(now = new Date()) {
  const shift = 5 * H;
  const dayStart = Math.floor((now.getTime() + shift) / DAY) * DAY - shift;
  return new Date(dayStart + DAY + 10 * H);
}

/**
 * @returns {{ due:object[], later:object[], unreachable:object[], counts:object }}
 * Har qator: { cand, apps:[{id, vacancyId, vacancy, client, createdAt, message}], anketa:bool,
 *              since, waitingMs, late, retry }
 */
async function build(agencyId, now = new Date()) {
  const vacs = await Vacancy.find({ agencyId, status: { $in: ['open', 'paused'] } }, 'id title clientId venue').lean();
  const vBy = Object.fromEntries(vacs.map(v => [v.id, v]));
  const [apps, anks] = await Promise.all([
    Application.find({ agencyId, state: { $in: ['new', 'seen'] }, contactedAt: null, isTest: { $ne: true },
      vacancyId: { $in: vacs.map(v => v.id) } }, 'id vacancyId candidateId clientId createdAt message').lean(),
    Candidate.find(Object.assign({ restaurantId: agencyId, source: 'anketa', isTest: { $ne: true } }, contactLog.WAITING), FIELDS).lean()
  ]);
  // Arizasi bo'yicha allaqachon bog'lanilgan (Arizalar sahifasida "Bog'landim", qaror) anketa
  // nomzodi — kutmayapti (2026-11-26 gacha "Bog'landim" nomzodning firstContactAt'ini yozmasdi)
  const touched = new Set(anks.length ? await Application.distinct('candidateId', { agencyId,
    candidateId: { $in: anks.map(c => c.id) },
    $or: [{ contactedAt: { $ne: null } }, { state: 'shortlisted' }, { state: 'rejected', reason: { $nin: ['withdrawn', 'vac_closed'] } },
      { state: 'rejected', rejectWhy: { $in: ['unfit', 'exp', 'declined', 'filled'] } }] }) : []);
  const cBy = Object.fromEntries(anks.map(c => [c.id, c]));
  const missing = [...new Set(apps.map(a => a.candidateId))].filter(id => !cBy[id]);
  if (missing.length) {
    const more = await Candidate.find({ restaurantId: agencyId, id: { $in: missing }, isTest: { $ne: true } }, FIELDS).lean();
    more.forEach(c => { cBy[c.id] = c; });
  }
  const clients = await Client.find({ agencyId, id: { $in: [...new Set(vacs.map(v => v.clientId))] } }, 'id name status isTest').lean();
  const kBy = Object.fromEntries(clients.map(k => [k.id, k]));

  const rows = {};
  const row = c => rows[c.id] || (rows[c.id] = { cand: c, apps: [], anketa: false, since: null });
  for (const c of anks) { if (touched.has(c.id)) continue; const r = row(c); r.anketa = true; r.since = c.createdAt; }
  // Suhbat taklifiga 3 soatda javob bermagan (interviews.tick eskalatsiyasi) — shundan keyin qo'ng'iroq qilinmagan bo'lsa
  const Interview = require('../models/Interview');
  const ivs = await Interview.find({ agencyId, status: { $in: ['offered', 'scheduled'] }, escalatedAt: { $ne: null }, confirmedAt: null,
    $or: [{ at: null }, { at: { $gt: now } }] }, 'id status candidateId clientId at seenAt deliverFail escalatedAt').lean();
  if (ivs.length) {
    const need = ivs.map(x => x.candidateId).filter(id => !cBy[id]);
    if (need.length) (await Candidate.find({ restaurantId: agencyId, id: { $in: need }, isTest: { $ne: true } }, FIELDS).lean()).forEach(c => { cBy[c.id] = c; });
    const ivCl = Object.fromEntries((await Client.find({ agencyId, id: { $in: [...new Set(ivs.map(x => x.clientId))] } }, 'id name isTest').lean()).map(k => [k.id, k]));
    for (const x of ivs) {
      const c = cBy[x.candidateId], k = ivCl[x.clientId];
      if (!c || (k && k.isTest)) continue;
      if (c.callLastAt && new Date(c.callLastAt) > new Date(x.escalatedAt)) continue;   // qo'ng'iroq qilingan
      const r = row(c);
      r.ivAsk = { id: x.id, status: x.status, client: (k && k.name) || '', at: x.at || null, seen: !!x.seenAt, fail: !!x.deliverFail };
      if (!r.since || new Date(x.escalatedAt) < new Date(r.since)) r.since = x.escalatedAt;
    }
  }
  for (const a of apps) {
    const c = cBy[a.candidateId];
    const v = vBy[a.vacancyId];
    const k = v && kBy[v.clientId];
    if (!c || (k && k.isTest)) continue;          // sinov nomzodi / sinov mijozining vakansiyasi
    const r = row(c);
    r.apps.push({ id: a.id, vacancyId: a.vacancyId, createdAt: a.createdAt, message: a.message || '',
      vacancy: { title: (v && v.title) || '', venue: (v && v.venue) || '' },
      client: { name: (k && k.name) || '', status: (k && k.status) || '' } });
    if (!r.since || new Date(a.createdAt) < new Date(r.since)) r.since = a.createdAt;
  }

  const t = now.getTime();
  const out = { due: [], later: [], unreachable: [] };
  for (const r of Object.values(rows)) {
    const c = r.cand;
    r.waitingMs = t - new Date(r.since).getTime();
    r.late = r.waitingMs > DAY;
    r.retry = (c.callTries || 0) > 0 && c.callLast === 'noanswer';
    r.callMe = c.callLast === 'callme';           // botda "Hozir gaplasha olaman" bosdi — navbat boshida
    const newest = Math.max(r.anketa ? new Date(c.createdAt).getTime() : 0, ...r.apps.map(a => new Date(a.createdAt).getTime()));
    if (c.callLast === 'unreachable' && c.callLastAt && new Date(c.callLastAt).getTime() >= newest) out.unreachable.push(r);
    else if (c.callNextAt && new Date(c.callNextAt).getTime() > t) out.later.push(r);
    else out.due.push(r);
  }
  // Tartib: bugun kelganlar (24 soat va'dasi hali bajarilishi mumkin) -> qayta qo'ng'iroq
  // vaqti kelganlar -> kechikkanlar. Har guruh ichida yangilari oldin (ish qidirayotgan bo'lishi ehtimoli katta).
  const rank = r => (r.ivAsk ? -2 : r.callMe ? -1 : !r.late ? 0 : r.retry ? 1 : 2);
  out.due.sort((a, b) => rank(a) - rank(b) || a.waitingMs - b.waitingMs);
  out.later.sort((a, b) => new Date(a.cand.callNextAt) - new Date(b.cand.callNextAt));
  out.unreachable.sort((a, b) => new Date(b.cand.callLastAt) - new Date(a.cand.callLastAt));
  out.counts = {
    due: out.due.length,
    late: out.due.filter(r => r.late).length,
    apps: out.due.filter(r => r.apps.length).length,
    anketa: out.due.filter(r => !r.apps.length).length,
    later: out.later.length,
    unreachable: out.unreachable.length
  };
  return out;
}

async function counts(agencyId, now = new Date()) {
  return (await build(agencyId, now)).counts;
}

/**
 * Qo'ng'iroq natijasi. @returns {{ ok, result, tries?, nextAt?, apps? }}
 * apps — "talked" dan keyin panel "Ish beruvchiga taklif" ni taklif qiladi.
 */
async function record({ agencyId, candId, result, why = 'unfit', appBase, now = new Date() }) {
  if (!RESULTS.includes(result)) { const e = new Error('Natija noto\'g\'ri'); e.status = 400; throw e; }
  const c = await Candidate.findOne({ restaurantId: agencyId, id: candId }, 'id status callTries').lean();
  if (!c) { const e = new Error('Nomzod topilmadi'); e.status = 404; throw e; }
  const waitQ = { agencyId, candidateId: candId, state: { $in: ['new', 'seen'] }, contactedAt: null };
  const waiting = await Application.find(waitQ, 'id vacancyId').lean();

  if (result === 'noanswer') {
    const up = await Candidate.findOneAndUpdate({ restaurantId: agencyId, id: candId },
      { $inc: { callTries: 1 }, $set: { callLastAt: now } }, { returnDocument: 'after', projection: 'callTries' });
    const tries = up.callTries;
    const gaveUp = tries >= MAX_TRIES;
    await Candidate.updateOne({ restaurantId: agencyId, id: candId }, { $set: gaveUp
      ? { callLast: 'unreachable', callNextAt: null }
      : { callLast: 'noanswer', callNextAt: nextMorning(now) } });
    await contactLog.seen(agencyId, [candId]);
    // Kartani ochganga teng — arizalar "Ko'rilmagan" bo'lib qolmasin (aloqa EMAS)
    await Application.updateMany(Object.assign({ agencySeenAt: null }, waitQ), { $set: { agencySeenAt: now } });
    // Nomzodga: "qo'ng'iroq qildik, ulana olmadik" + "Hozir gaplasha olaman" (ilgari u "HR 24 soatda qo'ng'iroq
    // qiladi" deb kutib qolardi, biz esa jim ertaga qayta urinardik)
    const told = await tellNoAnswer(agencyId, candId, waiting.length > 0);
    return { ok: true, result: gaveUp ? 'unreachable' : 'noanswer', tries, nextAt: gaveUp ? null : nextMorning(now), told };
  }

  const done = { callLast: result, callLastAt: now, callNextAt: null, callTries: 0 };
  if (result === 'talked') {
    await Application.updateMany(waitQ, { $set: { contactedAt: now } });
    await Application.updateMany({ agencyId, candidateId: candId, agencySeenAt: null, id: { $in: waiting.map(a => a.id) } },
      { $set: { agencySeenAt: now } });
    await contactLog.contacted(agencyId, [candId]);
    await Candidate.updateOne({ restaurantId: agencyId, id: candId }, { $set: done });
    return { ok: true, result, apps: waiting.map(a => ({ id: a.id, vacancyId: a.vacancyId })) };
  }

  // unfit
  // Hammasi bitta xabar bilan, sababga qarab (applications.agencyRejectMany)
  const rejected = (await require('./applications').agencyRejectMany({ agencyId, appIds: waiting.map(a => a.id), why, appBase })).length;
  const set = Object.assign({}, done);
  if (!waiting.length && c.status === 'new') Object.assign(set, { status: 'rejected', statusChangedAt: now });
  await contactLog.contacted(agencyId, [candId]);
  await Candidate.updateOne({ restaurantId: agencyId, id: candId }, { $set: set });
  return { ok: true, result, rejected };
}

// ── "Javob bermadi" — nomzodga xabar va qayta qo'ng'iroq so'rovi ──
const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');
const CB_CALLME = /^cq:now:([A-Za-z0-9-]{1,40})$/;

async function tellNoAnswer(agencyId, candId, hasApps) {
  try {
    const c = await Candidate.findOne({ restaurantId: agencyId, id: candId }, 'id tgChatId tgState lang tgLang').lean();
    if (!c || !c.tgChatId || ['blocked', 'stopped'].includes(c.tgState) || !tg.isPlatformReady()) return false;
    const L = I18N.resolve(c.lang, c.tgLang);
    await tg.sendMessage(tg.platformToken(), c.tgChatId, I18N.t(L, hasApps ? 'cq.noAnswerApp' : 'cq.noAnswerAnk'),
      { reply_markup: { inline_keyboard: [[{ text: I18N.t(L, 'cq.bCallMe'), callback_data: 'cq:now:' + c.id }]] } });
    return true;
  } catch (e) { console.error('[CQ] javob bermadi xabari:', e.message); return false; }
}

/**
 * Nomzod botda "Hozir gaplasha olaman" bosdi: navbat boshiga (callLast 'callme', urinishlar saqlanadi),
 * agentlikka telefon bilan xabar. Faqat o'zi bosa oladi (chat = nomzod chati).
 * @returns {{ok, text, edit?}|null} null — bu tugma emas
 */
async function onCallMe({ data, chatId, now = new Date() }) {
  const m = CB_CALLME.exec(String(data || ''));
  if (!m) return null;
  const c = await Candidate.findOne({ id: m[1], tgChatId: String(chatId) }, 'id restaurantId fullName phone lang tgLang callLast').lean();
  if (!c) return { ok: false, text: '' };
  const L = I18N.resolve(c.lang, c.tgLang);
  if (c.callLast !== 'callme') {
    await Candidate.updateOne({ _id: c._id }, { $set: { callLast: 'callme', callLastAt: now, callNextAt: null } });
    try {
      const Restaurant = require('../models/Restaurant');
      const ag = await Restaurant.findOne({ id: c.restaurantId }, 'telegram').lean();
      const chat = ag && ag.telegram && ag.telegram.adminChatId;
      if (chat) await tg.sendMessage(tg.platformToken(), chat, `📞 ${c.fullName || 'Nomzod'} hozir gaplasha olishini aytdi\n${c.phone || ''}\nArizalar sahifasida navbat boshida.`);
    } catch (e) { /* jim */ }
  }
  return { ok: true, text: I18N.t(L, 'cq.callMeOk'), edit: I18N.t(L, 'cq.callMeOk') };
}

module.exports = { build, counts, record, nextMorning, onCallMe, tellNoAnswer, MAX_TRIES, RESULTS };
