// ── SARALASH (2026-12-22, Anas: "saralash jarayonlarini o'zing mustaqil ishlab, yakuniy platformani yasab ber") ──
// O'lchov (jonli, 2026-12-22): 678 odamning 1385 arizasi ochiq, 1100 tasi 7 kundan eski; qo'ng'iroq natijasi 5 kishida yozilgan.
// "Har biriga qo'ng'iroq qiling" navbati (services/callQueue) bir kishilik jamoada ishlamadi. Endi saralash birligi — VAKANSIYA:
// ariza AI'siz va ballsiz, faqat aniq faktlar bilan uch guruhga ajraladi, odam tasdiqlaydi va shubhalilarni ko'radi.
//
//   fit  — to'siq yo'q, hamma band to'g'ri keladi -> "Mijozga tavsiya qilish"
//   ask  — to'siq yo'q, lekin bir narsa aniqlanishi kerak (nima ekani yoziladi: smena, til, yo'l, telefon yo'q...)
//   no   — aniq to'siq: lavozim boshqa, talab qilingan tajriba/til yo'q, nomzod shartlarni rad etgan, 18 yoshga to'lmagan
//   sent — mijozga ko'rsatilgan (recommendedAt) yoki tanlangan
// Faktlar manbai YAGONA — matchScore.compare (leadPitch.pick, /tanlov.html bilan bir xil). Hech narsa o'zi rad etilmaydi.

const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Client = require('../models/Client');
const Vacancy = require('../models/Vacancy');
const vac = require('./vacancy');
const matchScore = require('./matchScore');

const DAY = 864e5;
const OLD_DAYS = 21;              // bundan eski ariza — "hali qidiryaptimi?" (rad emas, aniqlash)
const TTL = 60e3;                 // umumiy sanoq keshi: yon menyu har sahifada so'raydi
const VAC_F = 'id clientId title role status minExp minAge maxAge languages salaryFrom salaryTo salaryPeriod salaryCurrency salaryNego location landmark ' +
  'shift schedule requirements duties headcount ext createdAt confirmedAt listed';
const CAND_F = 'id publicCode fullName phone age gender location role desiredPosition experienceYears experienceMonths workNone workHistory workRaw skills ' +
  'salaryExpectation shift education rawText languages tgChatId tgState tgUsername jobStatus startWhen availableFrom hasPhoto updatedAt callTries callLast ' +
  'callLastAt phoneVerifiedAt tgPhoneAt source';
const APP_F = 'id candidateId vacancyId clientId state recommendedAt seenAt screen contactedAt createdAt reason rejectWhy';

const shortPlace = s => String(s || '').replace(/^(Toshkent|Ташкент)\s*(shahri|sh\.)?\s*,?\s*/i, '').trim();

/** Bitta ariza qaysi guruhda va NEGA. @returns {{ g, why:[{k,t}], close:'exp'|'unfit'|'cond'|'quiet'|'', cmp }} */
function classify(c, v, a, now = new Date()) {
  const scr = a.screen || {};
  const cmp = matchScore.compare(c || {}, v, scr);
  const sent = !!a.recommendedAt || a.state === 'shortlisted';
  const no = [], ask = [];
  let close = '';
  for (const r of cmp.rows) {
    if (r.k === 'reqs') {
      for (const s of r.sub || []) {
        if (s.st === 'bad') { no.push({ k: s.t, t: `${s.req} — ${s.cand}` }); close = close || (s.t === 'exp' ? 'exp' : 'unfit'); }
        else if (s.st === 'warn') ask.push({ k: s.t, t: `${s.req} — ${s.cand}` });
      }
    } else if (r.st === 'bad') {
      if (r.k === 'duties') continue;                        // "tajriba kerak" — talablar qatorida allaqachon yozilgan
      no.push({ k: r.k, t: r.k === 'role' ? `Boshqa lavozim qidiryapti: ${r.cand}` : `${r.label}: ${r.cand}` }); close = close || 'unfit';
    } else if (r.st === 'warn') ask.push({ k: r.k, t: `${r.label}: ${r.cand}` });
  }
  if (cmp.bad && !no.length) { no.push({ k: 'exp', t: 'Talab qilingan tajriba yo\'q' }); close = 'exp'; }
  if (scr.fit === 'no') { no.push({ k: 'fit', t: 'Botda shartlarga rozi bo\'lmagan' }); close = 'cond'; }
  if (c && c.jobStatus === 'not_looking') { no.push({ k: 'looking', t: 'Hozir ish qidirmayapti' }); close = 'quiet'; }
  if (c && c.age && c.age < 18) { no.push({ k: 'age', t: '18 yoshga to\'lmagan' }); close = close || 'unfit'; }
  if (!c || !c.phone) ask.push({ k: 'phone', t: 'Telefon raqami yo\'q' });
  if (scr.start === 'busy') ask.push({ k: 'busy', t: 'Hozir band — qachon chiqa olishini so\'rang' });
  if (c && c.tgState === 'blocked') ask.push({ k: 'bot', t: 'Botni bloklagan — faqat telefon' });
  const days = Math.floor((now - new Date(a.createdAt)) / DAY);
  if (days >= OLD_DAYS) ask.push({ k: 'old', t: `Ariza ${days} kun oldin — hali ish qidiryaptimi?` });
  const g = sent ? 'sent' : no.length ? 'no' : ask.length ? 'ask' : 'fit';
  return { g, why: g === 'no' ? no : ask, close: g === 'no' ? close || 'unfit' : '', cmp };
}

// Bitta odam nechta BOSHQA ish beruvchiga ko'rsatilgan (oxirgi 14 kun)
const placesOf = (sentApps, clientId) => new Set(sentApps.filter(x => x.clientId !== clientId).map(x => x.clientId)).size;

// Tartib: shu ishda ishlagan -> boshqa joyga ko'rsatilmagan -> aniqlanadigani kam -> tajribasi uzoq -> yangi ariza
function order(x, y) {
  return (!!y.cmp.sameMo - !!x.cmp.sameMo) || (x.places - y.places) || (x.why.length - y.why.length)
    || (y.cmp.sameMo - x.cmp.sameMo) || (new Date(y.a.createdAt) - new Date(x.a.createdAt));
}

async function load(agencyId, vacancyId) {
  const q = { agencyId, status: 'open', isTest: { $ne: true } };
  if (vacancyId) q.id = vacancyId;
  const vs = await Vacancy.find(q, VAC_F).lean();
  const clients = await Client.find({ agencyId, id: { $in: [...new Set(vs.map(v => v.clientId))] }, isTest: { $ne: true }, status: { $ne: 'blocked' } },
    'id name status managed note tgChatId invitedAt credits').lean();
  const K = Object.fromEntries(clients.map(c => [c.id, c]));
  const live = vs.filter(v => K[v.clientId]);
  const apps = await Application.find({ agencyId, vacancyId: { $in: live.map(v => v.id) }, state: { $ne: 'rejected' }, isTest: { $ne: true } }, APP_F).lean();
  const cands = await Candidate.find({ restaurantId: agencyId, id: { $in: [...new Set(apps.map(a => a.candidateId))] }, isTest: { $ne: true } }, CAND_F).lean();
  return { vs: live, K, apps, C: Object.fromEntries(cands.map(c => [c.id, c])) };
}

const clientView = c => ({ id: c.id, name: c.name, managed: vac.isManaged(c), linked: !!c.tgChatId, invitedAt: c.invitedAt || null, credits: c.credits || 0 });
const vacView = v => {
  const V = matchScore.vacParts(v);
  return { id: v.id, title: v.title, role: v.role || '', headcount: v.headcount || 1, location: v.location || '', schedule: v.schedule || '', shift: v.shift || '',
    salary: V.monthHi ? { lo: V.monthLo, hi: V.monthHi, usd: V.usd } : null, requirements: v.requirements || [], minExp: v.minExp || 0,
    postedAt: (v.ext && v.ext.postedAt) || v.createdAt, ext: !!v.ext };
};

// ── Umumiy ko'rinish: har ochiq vakansiyada nechta mos / aniqlash / to'g'ri kelmaydi / yuborilgan ──
const cache = new Map();                                     // agencyId -> { at, p }
function invalidate(agencyId) { cache.delete(agencyId); }
function overview(agencyId, now = new Date()) {
  const hit = cache.get(agencyId);
  if (hit && Date.now() - hit.at < TTL) return hit.p;
  const p = build(agencyId, now);
  cache.set(agencyId, { at: Date.now(), p });
  p.catch(() => cache.delete(agencyId));
  return p;
}
async function build(agencyId, now) {
  const { vs, K, apps, C } = await load(agencyId);
  const by = {};
  vs.forEach(v => { by[v.id] = Object.assign(vacView(v), { client: clientView(K[v.clientId]), n: { fit: 0, ask: 0, no: 0, sent: 0 }, fresh: 0, last: null }); });
  const VB = Object.fromEntries(vs.map(v => [v.id, v]));
  for (const a of apps) {
    const o = by[a.vacancyId], c = C[a.candidateId];
    if (!o || !c) continue;
    const g = classify(c, VB[a.vacancyId], a, now).g;
    o.n[g]++;
    if (g !== 'sent' && now - new Date(a.createdAt) < DAY) o.fresh++;
    if (!o.last || new Date(a.createdAt) > new Date(o.last)) o.last = a.createdAt;
  }
  const items = Object.values(by).sort((x, y) => (x.client.managed - y.client.managed) || ((y.n.fit > 0) - (x.n.fit > 0)) || (new Date(y.postedAt) - new Date(x.postedAt)));
  const sum = (L, k) => L.reduce((s, x) => s + x.n[k], 0);
  const mine = items.filter(x => !x.client.managed), leads = items.filter(x => x.client.managed && !x.client.linked && !x.client.invitedAt);
  return {
    items,
    totals: { fit: sum(items, 'fit'), ask: sum(items, 'ask'), no: sum(items, 'no'), sent: sum(items, 'sent'), people: new Set(apps.map(a => a.candidateId)).size },
    clientFit: sum(mine, 'fit'), clientVacs: mine.filter(x => x.n.fit).length,
    // Taklif yuborilmagan, lekin mos (yoki tanlangan) nomzodi tayyor ish beruvchilar
    leadReady: new Set(leads.filter(x => x.n.fit || x.n.sent).map(x => x.client.id)).size,
    fresh: items.reduce((s, x) => s + x.fresh, 0)
  };
}

// ── Bitta vakansiya: nomzodlar guruhi, sababi va solishtirma jadvali bilan ──
async function board(agencyId, vacancyId, now = new Date()) {
  const { vs, K, apps, C } = await load(agencyId, vacancyId);
  const v = vs[0];
  if (!v) throw Object.assign(new Error('Vakansiya topilmadi yoki yopilgan'), { status: 404 });
  const ids = [...new Set(apps.map(a => a.candidateId))];
  const [others, rel] = await Promise.all([
    Application.find({ agencyId, candidateId: { $in: ids }, vacancyId: { $ne: v.id }, state: { $ne: 'rejected' }, isTest: { $ne: true } },
      'id candidateId clientId vacancyId state recommendedAt createdAt').lean(),
    require('./reliability').forCandidates(agencyId, ids, now)
  ]);
  const ovs = Object.fromEntries((await Vacancy.find({ agencyId, id: { $in: [...new Set(others.map(o => o.vacancyId))] }, status: 'open' }, 'id title clientId').lean()).map(x => [x.id, x]));
  const ocs = Object.fromEntries((await Client.find({ agencyId, id: { $in: [...new Set(Object.values(ovs).map(x => x.clientId))] } }, 'id name').lean()).map(x => [x.id, x.name]));
  const lv = await require('./level').forCandidates(agencyId, ids.map(id => C[id]), rel);
  const rows = apps.filter(a => C[a.candidateId]).map(a => {
    const c = C[a.candidateId], oth = others.filter(o => o.candidateId === c.id && ovs[o.vacancyId]);
    const recent = oth.filter(o => o.recommendedAt && now - new Date(o.recommendedAt) < 14 * DAY);
    return Object.assign(classify(c, v, a, now), { a, c, oth, places: placesOf(recent, v.clientId) });
  }).sort(order);
  const people = rows.map(x => {
    const { a, c } = x, j = x.cmp.jobs[0];
    return {
      appId: a.id, candId: c.id, g: x.g, why: x.why, close: x.close,
      name: c.fullName || 'Nomzod', age: c.age || null, place: shortPlace(c.location), photo: !!c.hasPhoto, v: c.updatedAt,
      phone: c.phone || '', phoneOk: !!c.phoneVerifiedAt, tgUser: c.tgUsername || '', bot: !!(c.tgChatId && c.tgState !== 'blocked'),
      job: j ? { role: j.role || '', place: j.place || '', dur: j.dur || '', same: x.cmp.sameMo > 0 } : null, sameMo: x.cmp.sameMo,
      jobs: x.cmp.jobs.map(k => ({ role: k.role || '', place: k.place || '', dur: k.dur || '', desc: k.desc || '' })),
      salary: c.salaryExpectation || '', level: lv[c.id] || 'A', rel: rel[c.id] || null,
      rows: x.cmp.rows, at: a.createdAt, state: a.state, sentAt: a.recommendedAt || null, seenAt: a.seenAt || null,
      call: c.callLast ? { last: c.callLast, at: c.callLastAt, n: c.callTries || 0 } : null, contactedAt: a.contactedAt || null,
      voice: !!(a.screen && a.screen.voiceFileId), places: x.places,
      others: x.oth.map(o => ({ vacancyId: o.vacancyId, title: ovs[o.vacancyId].title, client: ocs[ovs[o.vacancyId].clientId] || '',
        sent: !!o.recommendedAt || o.state === 'shortlisted' }))
    };
  });
  const n = { fit: 0, ask: 0, no: 0, sent: 0 };
  people.forEach(p => { n[p.g]++; });
  return { vacancy: vacView(v), client: clientView(K[v.clientId]), n, people };
}

/** Mijozga tavsiya: mijoz Mini App'da ko'radi, botda unga BITTA xabar. Nomzodga hech narsa bormaydi. */
async function send({ agencyId, vacancyId, appIds, on = true, appBase = '' }) {
  const v = await Vacancy.findOne({ agencyId, id: vacancyId }, 'id clientId').lean();
  const client = v && await Client.findOne({ agencyId, id: v.clientId }).lean();
  if (!client) throw Object.assign(new Error('Vakansiya topilmadi'), { status: 404 });
  const own = await Application.distinct('id', { agencyId, vacancyId: v.id, id: { $in: (appIds || []).map(String).slice(0, 50) } });
  if (!own.length) throw Object.assign(new Error('Nomzod tanlanmagan'), { status: 400 });
  const r = await require('./leadPitch').recommend({ agencyId, client, appIds: own, on, appBase });
  invalidate(agencyId);
  return r;
}

/** Arizani yopish: sabab bo'yicha guruhlab — nomzodga bitta xabar (sababiga mos). why — HR tanlagan sabab (bo'lsa hammasiga shu) */
async function close({ agencyId, vacancyId, items, appBase = '' }) {
  const apps = require('./applications');
  const own = new Set(await Application.distinct('id', { agencyId, vacancyId, id: { $in: (items || []).map(x => String(x.appId)).slice(0, 50) } }));
  const by = {};
  (items || []).forEach(x => { if (own.has(String(x.appId))) (by[x.why || 'unfit'] = by[x.why || 'unfit'] || []).push(String(x.appId)); });
  // Saralash vakansiyama-vakansiya boradi: bir odam bir kunda bir nechta ishidan yopilsa ham unga BITTA xabar boradi
  const all = Object.values(by).flat();
  const cand = Object.fromEntries((await Application.find({ agencyId, id: { $in: all } }, 'id candidateId').lean()).map(a => [a.id, a.candidateId]));
  const told = new Set(await Application.distinct('candidateId', { agencyId, candidateId: { $in: Object.values(cand) }, state: 'rejected',
    reason: 'agency', decidedAt: { $gte: new Date(Date.now() - 20 * 36e5) } }));
  let done = 0, messages = 0;
  for (const [why, ids] of Object.entries(by)) {
    const quiet = ids.filter(id => why === 'quiet' || told.has(cand[id])), loud = ids.filter(id => !quiet.includes(id));
    const w = why === 'quiet' ? 'unfit' : why;
    if (quiet.length) done += (await apps.agencyRejectMany({ agencyId, appIds: quiet, why: w, quiet: true, appBase })).length;
    if (loud.length) { const r = await apps.agencyRejectMany({ agencyId, appIds: loud, why: w, appBase }); done += r.length; messages += new Set(r.map(a => a.candidateId)).size; }
  }
  invalidate(agencyId);
  return { done, messages };
}

/** Nomzodning qaysi vakansiyadan boshlash kerakligi (?c= havolasi): avval mosi, keyin oxirgi arizasi */
async function whereIs(agencyId, candId) {
  const apps = await Application.find({ agencyId, candidateId: candId, state: { $ne: 'rejected' }, isTest: { $ne: true } }, APP_F).sort({ createdAt: -1 }).lean();
  const vs = await Vacancy.find({ agencyId, id: { $in: apps.map(a => a.vacancyId) }, status: 'open' }, VAC_F).lean();
  const c = await Candidate.findOne({ restaurantId: agencyId, id: candId }, CAND_F).lean();
  const V = Object.fromEntries(vs.map(v => [v.id, v])), rank = { fit: 0, ask: 1, sent: 2, no: 3 };
  const best = apps.filter(a => V[a.vacancyId]).map(a => ({ a, g: classify(c, V[a.vacancyId], a).g })).sort((x, y) => rank[x.g] - rank[y.g])[0];
  return best ? { vacancyId: best.a.vacancyId, appId: best.a.id, g: best.g } : null;
}

module.exports = { classify, overview, board, send, close, whereIs, invalidate, OLD_DAYS };
