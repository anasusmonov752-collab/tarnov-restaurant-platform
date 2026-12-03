// ── AI SARALASH: ariza x vakansiya (2026-12-02, Anas) ─────────
// "Tushgan arizalar bilan sun'iy intellekt o'zi ishlashi kerak. Bitta nomzod Sezamda ofitsiantlikka to'g'ri
// kelmasligi, TETTO'da to'g'ri kelishi mumkin. 7 balldan o'tganlar mijozning saralangan ro'yxatiga. Professional
// bo'lsin — bitta xato pul turadi."
//
// Mezon FAQAT uchta (Anas): (1) shu lavozimdagi tajriba, (2) grafik — talabami, o'qish/aytgan vaqti ish vaqtiga
// to'g'ri keladimi, (3) vakansiyaning aniq talablari (til darajasi, talab qilingan tajriba). Yo'l/uzoqlik, maosh,
// yosh, jins, tashqi ko'rinish — BAHOGA KIRMAYDI (kamsitish, Anas: "uzoqligi kriteriyaga kirmaydi").
//
// Ishonchlilik qoidalari:
//  - Faktlar serverda yig'iladi (matchScore.jobsOf — ish tarixi, anketa javoblari); AI faqat shu faktlarni baholaydi.
//  - Qaror AI so'zidan emas, BALLdan: 7+ fit, 5–6 reserve, 1–4 reject.
//  - AI rad sababi faktga zid bo'lsa (vakansiya tajriba so'ramaydi-yu, "tajriba yo'q" deb rad) yoki ma'lumot yetmasa —
//    "review": HR hal qiladi. Nomzodga boradigan matn AI'niki emas — sabab kodi bo'yicha shablon (appLife.notifyDecisions).
//  - Bitta nomzodning hamma arizalari BITTA chaqiruvda (izchil baho, kam kvota) va BITTA xabarda.
//  - Bajarish (mijozga / zaxira / rad + xabar) — panel "AI saralash"da tasdiq bilan; Restaurant.aiScreenAuto yoqilsa o'zi.

const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const ai = require('./ai');
const ms = require('./matchScore');
const vac = require('./vacancy');
const { guessRole } = require('../data/roles');
const I18N = require('../../public/js/th-i18n');

const VER = 1;
const PASS = 7, RESERVE = 5;
const REASONS = ['exp', 'sched', 'req', 'role'];
const OPEN = ['new', 'seen'];
const WAIT_MIN = 15;          // ariza tushgach shuncha daqiqa kutiladi (bot savollariga javob bersin)
const MAX_TRIES = 3;

// ── Faktlar ──
const roleTx = k => { const l = I18N.t('uz', 'role.' + k); return /^role\./.test(l) ? (k || '') : l; };
const line = (txt, re) => { const m = re.exec(String(txt || '')); return m ? m[1].trim() : ''; };

/** Talabami: day | evening | distance | no | '' (noma'lum). Anketa javobi (rawText) yoki ta'lim qatori. */
function studyOf(c = {}) {
  const t = line(c.rawText, /Talabamisiz\?:\s*([^\n]+)/) || String(c.education || '');
  if (/kunduzgi|дневн|очн/i.test(t)) return 'day';
  if (/kechki|вечер/i.test(t)) return 'evening';
  if (/sirtqi|masofaviy|заочн|дистанц/i.test(t)) return 'distance';
  if (/o'qimaydi|talaba emas|не студент|^yo'q/i.test(t)) return 'no';
  return '';
}
const availOf = c => line(c.rawText, /Qaysi kunlari va soatlarda ishlay olasiz\?:\s*([^\n]+)/).slice(0, 200);

// Vakansiya tajriba talab qiladimi. "Tajriba shart emas", "o'rgatamiz" — talab EMAS
const NO_EXP = /(shart emas|talab qilinmaydi|tajribasiz|tajriba(si)? bo'lmasa ham|o'rgatamiz|без опыта|не обязател|обучим|можно без)/i;
const EXP_RE = /tajrib|опыт|ishlagan|стаж/i;
function needsExp(v = {}) {
  if (v.minExp > 0) return true;
  return (v.requirements || []).some(r => EXP_RE.test(r) && !NO_EXP.test(r));
}

function candFacts(c = {}) {
  const jobs = ms.jobsOf(c).map(j => ({ role: j.role, roleKey: j.key || '', place: j.place, months: j.months || null,
    duties: String(j.desc || '').slice(0, 220) }));
  const wantKey = c.role && c.role !== 'boshqa' ? c.role : guessRole(c.desiredPosition || '');
  const rus = ms.rusOf(c);
  return {
    wantedRole: c.desiredPosition || roleTx(wantKey) || '',
    study: studyOf(c) || 'unknown',
    availability: availOf(c) || '',
    shiftPreference: ({ kunduzgi: 'day', kechki: 'evening', ikkalasi: 'any' }[c.shift]) || 'unknown',
    declaredNoExperience: !!c.workNone,
    workHistory: jobs,
    experienceYearsClaimed: c.experienceYears || 0,
    russian: rus == null ? 'unknown' : ['none', 'basic', 'medium', 'fluent'][rus],
    languages: (c.languages || []).slice(0, 6),
    education: String(c.education || '').slice(0, 160),
    // hh rezyumesi: ish tarixi ajratilmagan bo'lishi mumkin — qisqa parcha
    resumeExcerpt: jobs.length ? '' : String(c.rawText || '').slice(0, 1200)
  };
}

function vacFacts(v = {}, a = {}) {
  const P = ms.vacParts(v);
  return {
    appId: a.id,
    title: v.title || '',
    roleKey: v.role || '',
    hours: P.hours || '',
    days: P.days || '',
    shift: v.shift || '',
    minExpYears: v.minExp || 0,
    experienceRequired: needsExp(v),
    // + "kunduzgi va kechki ta'lim talabalariga mos emas" (vac.studyClash) — nomzod ko'rgan ro'yxat bilan bir xil
    requirements: vac.reqsFor(v, 'uz').map(s => String(s).trim()).filter(Boolean).slice(0, 10),
    duties: P.duties.slice(0, 6),
    botAnswers: { conditionsOk: (a.screen && a.screen.fit) || '', canStart: (a.screen && a.screen.start) || '' }
  };
}

// ── AI ──
const SYSTEM = `You are a senior recruiter at a Tashkent staffing agency (restaurants, cafes, call-centres).
You evaluate job APPLICATIONS. One candidate may apply to several vacancies; judge EACH application against THAT vacancy only.

Use ONLY these three criteria:
1. EXPERIENCE for this role. Same role = full credit. Adjacent customer-facing roles give partial credit
   (waiter/host/runner/bartender/cashier/barista are adjacent to each other; call-centre/sales operator adjacent to each other;
   cooks/kitchen roles adjacent to each other). If experienceRequired is false, no experience is NOT a failure.
2. SCHEDULE fit. study=day means a full-time daytime student: a vacancy whose hours are mainly daytime (starts before ~14:00
   with no evening shift option) conflicts. Compare "availability" text and shiftPreference with the vacancy hours/days/shift.
   study=evening conflicts with evening-only work. study=no or distance = no conflict from study.
3. Explicit vacancy REQUIREMENTS that can be checked from facts (language level, required years of experience, specific skills).
   Soft requirements (polite, responsible, neat) cannot be checked — ignore them.

NEVER consider: distance, commute, district, salary expectations, age, gender, appearance, nationality, photo.
Unknown data is NOT a failure — mark it "unk". Do not invent facts.

Score 1-10 (integer):
 9-10 same-role experience meeting the requirement, schedule clearly fits, checkable requirements met.
 7-8  all hard requirements met and no schedule conflict (experience adequate, or not required and candidate is plausible).
 5-6  one point partial or doubtful (related but not same-role experience where experience is required; partial schedule overlap).
 3-4  one hard requirement clearly NOT met (experience required and none at all; clear schedule conflict; required language absent).
 1-2  several hard failures, or the candidate's background is unrelated and the vacancy requires experience.

For each application return:
 exp: {v: ok|part|none|unk, note}, sched: {v: ok|conflict|unk, note}, reqs: {v: ok|miss|unk, note}
 reason (only when score <= 4, else "none"): exp | sched | req | role — the MAIN failed criterion
 reqIdx: index in the vacancy requirements array of the failed requirement when reason=req, else -1
 dataGap: true if experience AND schedule are both unknown from the facts
 summary: ONE sentence in Uzbek (latin), max 160 chars, for the recruiter — concrete facts (e.g. "Ofitsiant 1,5 yil (Rayhon); kechki talaba — 18:00 dan keyin ishlay oladi").
Notes: short Uzbek (latin), max 90 chars each, factual.`;

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          appId: { type: 'string' },
          score: { type: 'integer' },
          exp: { type: 'object', properties: { v: { type: 'string', enum: ['ok', 'part', 'none', 'unk'] }, note: { type: 'string' } }, required: ['v', 'note'] },
          sched: { type: 'object', properties: { v: { type: 'string', enum: ['ok', 'conflict', 'unk'] }, note: { type: 'string' } }, required: ['v', 'note'] },
          reqs: { type: 'object', properties: { v: { type: 'string', enum: ['ok', 'miss', 'unk'] }, note: { type: 'string' } }, required: ['v', 'note'] },
          // Gemini bo'sh enum qiymatini qabul qilmaydi (400) — 'none'
          reason: { type: 'string', enum: ['none', 'exp', 'sched', 'req', 'role'] },
          reqIdx: { type: 'integer' },
          dataGap: { type: 'boolean' },
          summary: { type: 'string' }
        },
        required: ['appId', 'score', 'exp', 'sched', 'reqs', 'reason', 'reqIdx', 'dataGap', 'summary']
      }
    }
  },
  required: ['items']
};

const cut = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const VAL = { exp: ['ok', 'part', 'none', 'unk'], sched: ['ok', 'conflict', 'unk'], reqs: ['ok', 'miss', 'unk'] };

/**
 * AI javobini faktlar bilan tekshirib qarorga aylantiradi. Qaror — ball bo'yicha; zid yoki yetarsiz bo'lsa 'review'.
 * @param r  AI elementi   @param F  candFacts   @param V  vacFacts (+ months — kerakli tajriba oyda)
 */
// Yosh — faqat qonun himoyasi uchun (18 dan kichik — HR tekshiradi); AI'ga BERILMAYDI, bahoga kirmaydi
function ageOf(c = {}) {
  const m = /Tug'ilgan sanangiz:\s*(\d{4})-(\d{2})-(\d{2})/.exec(String(c.rawText || ''));
  const d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : (c.birthDate ? new Date(c.birthDate) : null);
  if (d && !isNaN(d)) return Math.floor((Date.now() - d.getTime()) / (365.25 * 864e5));
  return c.age || null;
}

function settle(r = {}, F = {}, V = {}, meta = {}) {
  const score = Math.max(1, Math.min(10, Math.round(+r.score || 0))) || 1;
  const crit = k => ({ v: VAL[k].includes(r[k] && r[k].v) ? r[k].v : 'unk', note: cut(r[k] && r[k].note, 120) });
  const out = { score, exp: crit('exp'), sched: crit('sched'), reqs: crit('reqs'), reason: '', reqIdx: -1,
    summary: cut(r.summary, 200), decision: score >= PASS ? 'fit' : score >= RESERVE ? 'reserve' : 'reject', guard: '' };
  const sameMo = (F.workHistory || []).filter(j => V.roleKey && j.roleKey === V.roleKey).reduce((s, j) => s + (j.months || 0), 0);
  const studyClash = ['day', 'evening'].includes(F.study) || !!F.availability ||
    (F.shiftPreference && !['any', 'unknown'].includes(F.shiftPreference) && V.shift && V.shift !== 'ikkalasi');

  let guard = '';
  const noWork = !(F.workHistory || []).length && !F.resumeExcerpt;
  const LANG_RE = /(rus|рус|ingliz|англ)/i;
  // 2026-12-02 jonli tekshiruvda Gemini: 14 yoshli nomzodga 9 ball; "Tajribasiz" anketaga "6 oy tajriba" deb yozgan;
  // kunduzgi talabani 13 soatlik smenaga "mos" degan; 5 yillik ofitsiantni rus tili bir daraja past deb rad etgan
  if (meta.age != null && meta.age < 18) guard = `Nomzod ${meta.age} yoshda (18 ga to'lmagan) — HR tekshiradi`;
  else if (['ok', 'part'].includes(out.exp.v) && noWork) guard = 'Tajriba yozilgan, lekin anketada ish tarixi yo\'q';
  else if (r.dataGap || (out.exp.v === 'unk' && out.sched.v === 'unk')) guard = 'Tajriba va grafik bo\'yicha ma\'lumot yetarli emas';
  else if (out.decision === 'reject') {
    const reason = REASONS.includes(r.reason) ? r.reason : '';
    out.reason = reason;
    if (!reason) guard = 'AI rad sababini ko\'rsatmadi';
    else if (reason === 'exp' && !V.experienceRequired) guard = 'Vakansiya tajriba talab qilmaydi — tajriba sababi bilan rad etilmaydi';
    else if (reason === 'exp' && V.minExpYears && sameMo >= V.minExpYears * 12) guard = 'Shu lavozimda talab qilingan tajriba bor';
    else if (reason === 'sched' && !studyClash) guard = 'Grafik ziddiyati faktlarda yo\'q';
    else if (reason === 'req') {
      const i = Number.isInteger(r.reqIdx) ? r.reqIdx : -1;
      if (!(V.requirements || [])[i]) guard = 'Qaysi talab bajarilmagani aniq emas';
      else if (LANG_RE.test(V.requirements[i]) && F.russian && !['none', 'unknown'].includes(F.russian)) guard = 'Til darajasi talabdan past, lekin biladi — HR hal qiladi';
      else out.reqIdx = i;
    }
  } else if (out.decision === 'fit' && V.experienceRequired && F.declaredNoExperience) {
    guard = 'Vakansiya tajriba talab qiladi, nomzod «tajribam yo\'q» deb belgilagan';
  } else if (out.decision !== 'reject' && F.study === 'day' && out.sched.v !== 'ok') {
    guard = 'Kunduzgi talaba — ish vaqtiga to\'g\'ri kelishi tasdiqlanmagan';
  }
  if (guard) { out.decision = 'review'; out.guard = guard; }
  return out;
}

// Nomzodning baholanadigan ochiq arizalari + faktlar (AI ham, lokal baholash ham shu bir xil faktlarni ko'radi)
async function loadFor(agencyId, candidateId, { force = false } = {}) {
  const q = { agencyId, candidateId, state: { $in: OPEN }, 'ai.actedAt': null };
  if (!force) q['ai.at'] = null;
  const apps = await Application.find(q).lean();
  if (!apps.length) return null;
  const [c, vs] = await Promise.all([
    Candidate.findOne({ restaurantId: agencyId, id: candidateId }).lean(),
    Vacancy.find({ agencyId, id: { $in: apps.map(a => a.vacancyId) } }).lean()
  ]);
  const VB = Object.fromEntries(vs.map(v => [v.id, v]));
  const list = apps.filter(a => VB[a.vacancyId] && VB[a.vacancyId].status !== 'closed' && VB[a.vacancyId].listed !== false);
  if (!c || !list.length) return null;
  return { c, list, F: candFacts(c), VF: list.map(a => vacFacts(VB[a.vacancyId], a)) };
}

// Baholash natijasini faktlar bilan tekshirib (settle) yozadi. by: 'gemini' | 'claude' — kim baholagani
async function saveResults(L, items, by) {
  const { list, F, VF } = L;
  const now = new Date();
  let n = 0;
  for (const [i, a] of list.entries()) {
    const r = (items || []).find(x => x && x.appId === a.id);
    if (!r) { await Application.updateOne({ _id: a._id }, { $inc: { 'ai.tries': 1 }, $set: { 'ai.err': 'Javobda ariza yo\'q' } }); continue; }
    const s = settle(r, F, VF[i], { age: ageOf(L.c) });
    // HR qarori (final) qayta baholashda saqlanadi
    // Gemini bahosi Claude bilan almashtirilsa — unga qo'yilgan vaqtinchalik "HR" (final) ham tozalanadi
    const clear = by === 'claude' && a.ai && a.ai.at && a.ai.by !== 'claude' ? { 'ai.final': '', 'ai.finalBy': '' } : {};
    await Application.updateOne({ _id: a._id, 'ai.actedAt': null }, { $set: { ...clear,
      'ai.score': s.score, 'ai.decision': s.decision, 'ai.reason': s.reason, 'ai.reqIdx': s.reqIdx,
      'ai.exp': s.exp, 'ai.sched': s.sched, 'ai.reqs': s.reqs, 'ai.summary': s.summary, 'ai.guard': s.guard,
      'ai.at': now, 'ai.ver': VER, 'ai.err': '', 'ai.by': by } });
    n++;
  }
  return n;
}

/** Bitta nomzodning baholanmagan ochiq arizalari — bitta AI chaqiruvi. @returns baholangan arizalar soni */
async function screenCandidate(agencyId, candidateId, { force = false } = {}) {
  const L = await loadFor(agencyId, candidateId, { force });
  if (!L) return 0;
  let res;
  try {
    res = await ai.complete({ system: SYSTEM, json: true, schema: SCHEMA, tier: 'smart', maxTokens: 400 + 450 * L.list.length,
      restaurantId: agencyId,
      messages: [{ role: 'user', content: JSON.stringify({ candidate: L.F, applications: L.VF }) }] });
  } catch (e) {
    await Application.updateMany({ _id: { $in: L.list.map(a => a._id) } }, { $inc: { 'ai.tries': 1 }, $set: { 'ai.err': cut(e.message, 200) } });
    throw e;
  }
  return saveResults(L, Array.isArray(res && res.items) ? res.items : [], 'gemini');
}

// ── Lokal baholash (2026-12-02, Anas: "API ulamaymiz, sen o'zing baholayverasan") ──
// Claude Code (Anasning Max tarifi) panel API orqali: /api/screen/facts — navbatdagi nomzodlar faktlari (AI ko'radigan
// aynan shu JSON), /api/screen/score — ballar. Qaror va faktga ziddiyat tekshiruvi (settle) server tomonida bir xil.
// redo — Gemini baholagan (ai.by claude emas) arizalarni qayta baholash uchun
async function pendingIds(agencyId, limit, redo = false) {
  const openV = await Vacancy.find({ agencyId, status: { $ne: 'closed' }, listed: { $ne: false } }, 'id').lean();
  const q = { agencyId, state: { $in: OPEN }, 'ai.actedAt': null, vacancyId: { $in: openV.map(v => v.id) } };
  Object.assign(q, redo ? { 'ai.at': { $ne: null }, 'ai.by': { $ne: 'claude' } } : { 'ai.at': null });
  const pend = await Application.find(q, 'candidateId').sort({ createdAt: 1 }).limit(limit * 8).lean();
  return [...new Set(pend.map(a => a.candidateId))].slice(0, limit);
}
async function pendingFacts(agencyId, { limit = 10, redo = false } = {}) {
  const out = [];
  for (const cid of await pendingIds(agencyId, limit, redo)) {
    const L = await loadFor(agencyId, cid, { force: redo });
    if (L) out.push({ candidateId: cid, name: L.c.fullName || '', candidate: L.F, applications: L.VF });
  }
  return out;
}
async function saveScores(agencyId, items, { by = 'claude' } = {}) {
  const byCand = {};
  const apps = await Application.find({ agencyId, id: { $in: (items || []).map(x => String(x.appId)) } }, 'id candidateId').lean();
  apps.forEach(a => { (byCand[a.candidateId] = byCand[a.candidateId] || []).push(a.id); });
  let n = 0;
  for (const cid of Object.keys(byCand)) {
    const L = await loadFor(agencyId, cid, { force: true });
    if (L) n += await saveResults(L, items, by);
  }
  return n;
}

// ── Bajarish ──
const effective = a => (a.ai && (a.ai.final || a.ai.decision)) || '';
const ACTS = ['fit', 'reserve', 'reject'];

/**
 * Qarorlarni bajaradi: fit — recommendedAt (potensial mijoz Mini App'da ko'radi), reserve — reserveAt,
 * reject — rad (sabab bilan). Har nomzodga BITTA xabar (appLife.notifyDecisions). apply:false — kimga nima ketishini
 * ko'rsatadi, hech narsa o'zgarmaydi. "review" va qarorsiz arizalar o'tkazib yuboriladi.
 */
async function act(agencyId, appIds, { apply = false, appBase = '' } = {}) {
  const apps = await Application.find({ agencyId, id: { $in: [...new Set(appIds || [])].map(String) },
    state: { $in: OPEN }, 'ai.actedAt': null }).lean();
  const todo = apps.filter(a => ACTS.includes(effective(a)));
  const [vs, cands] = await Promise.all([
    Vacancy.find({ agencyId, id: { $in: [...new Set(todo.map(a => a.vacancyId))] } }, 'id title role shift ru clientId requirements status').lean(),
    Candidate.find({ restaurantId: agencyId, id: { $in: [...new Set(todo.map(a => a.candidateId))] } }, 'id fullName tgChatId tgState lang tgLang').lean()
  ]);
  const cls = await Client.find({ agencyId, id: { $in: [...new Set(vs.map(v => v.clientId))] } }, 'id name showName managed note tgChatId status lang tgLang').lean();
  const VB = Object.fromEntries(vs.map(v => [v.id, v])), CB = Object.fromEntries(cls.map(c => [c.id, c]));
  const KB = Object.fromEntries(cands.map(c => [c.id, c]));
  const appLife = require('./appLife');
  const byCand = {};
  for (const a of todo) if (VB[a.vacancyId]) (byCand[a.candidateId] = byCand[a.candidateId] || []).push(a);

  const people = [];
  const now = new Date();
  const recByClient = {};
  for (const [cid, list] of Object.entries(byCand)) {
    const cand = KB[cid];
    const done = [];
    for (const a of list) {
      const kind = effective(a);
      if (apply) {
        const set = { 'ai.actedAt': now, 'ai.acted': kind };
        if (!a.agencySeenAt) set.agencySeenAt = now;
        if (kind === 'fit') { if (!a.recommendedAt) set.recommendedAt = now; }
        else if (kind === 'reserve') set.reserveAt = now;
        else Object.assign(set, { state: 'rejected', reason: 'agency', rejectWhy: a.ai.reason || 'unfit', decidedAt: now });
        const up = await Application.updateOne({ _id: a._id, state: { $in: OPEN }, 'ai.actedAt': null }, { $set: set });
        if (!up.modifiedCount) continue;
        if (kind === 'fit' && !a.recommendedAt) {
          const v = VB[a.vacancyId];
          (recByClient[v.clientId] = recByClient[v.clientId] || {})[v.id] = ((recByClient[v.clientId] || {})[v.id] || 0) + 1;
        }
      }
      const v = VB[a.vacancyId];
      done.push({ kind, v, client: CB[v.clientId] || null, why: a.ai.reason, reqIdx: a.ai.reason === 'req' ? a.ai.reqIdx : -1 });
    }
    if (!done.length) continue;
    // "Mos" nomzodga xabar YO'Q — u faqat mijozning ro'yxatiga tushadi, qarorni mijoz qiladi (Anas, 2026-12-02).
    // Javob faqat rad etilgan va zaxiradagilarga
    const told = done.filter(d => d.kind !== 'fit');
    const lang = I18N.resolve(cand && cand.lang, cand && cand.tgLang);
    const text = told.length ? appLife.decisionsText(told, lang) : '';
    let sent = false;
    if (apply && told.length) sent = await appLife.notifyDecisions(cand, told, { appBase });
    people.push({ candidateId: cid, name: (cand && cand.fullName) || '', inBot: !!(cand && cand.tgChatId && !['blocked', 'stopped'].includes(cand.tgState)),
      apps: done.map(d => ({ kind: d.kind, vacancy: d.v.title })), text, sent });
  }
  // Potensial mijoz botni ochgan bo'lsa — yangi tavsiyalar haqida vakansiya bo'yicha bitta xabar (ext /recommend bilan bir xil)
  let clientsNotified = 0;
  if (apply) {
    for (const [clId, cnt] of Object.entries(recByClient)) {
      const cl = CB[clId];
      if (!cl || !vac.isManaged(cl)) continue;
      clientsNotified += await notifyClientRec(cl, cnt, VB, appBase);
    }
  }
  return { apply, people: people.length, apps: people.reduce((s, p) => s + p.apps.length, 0),
    skipped: apps.length - todo.length, clientsNotified, items: people };
}

async function notifyClientRec(cl, cnt, VB, appBase) {
  const tg = require('./telegram');
  if (!cl.tgChatId || cl.status !== 'active' || !tg.isPlatformReady()) return 0;
  const lang = I18N.resolve(cl.lang, cl.tgLang);
  let n = 0;
  for (const [vid, k] of Object.entries(cnt)) {
    try {
      await tg.sendMessage(tg.platformToken(), cl.tgChatId, I18N.t(lang, 'inv.recNew', { v: vac.titleFor(VB[vid], lang), n: k }),
        { reply_markup: { inline_keyboard: [[{ text: I18N.t(lang, 'inv.open'),
          web_app: { url: `${appBase}/miniapp.html?apps=${encodeURIComponent(vid)}` } }]] } });
      n++;
    } catch (e) { console.error('[AIS] mijozga tavsiya xabari:', e.message); }
  }
  return n;
}

// ── Taymer (server.js, har 2 daqiqa) ──
// Baholash har doim (xabar yo'q, faqat yozuv). Avtomatik bajarish — faqat aiScreenAuto yoqilgan agentlikda va
// yoqilgandan KEYIN baholangan arizalarda (eski to'plam Anas tasdig'isiz bajarilmaydi). HR qo'ng'iroq qilgan
// (contactedAt) ariza avtomatik bajarilmaydi — odam allaqachon gaplashgan.
let busy = false;
async function tick({ perTick = 4 } = {}) {
  if (busy || !ai.isConfigured()) return { skipped: true };
  busy = true;
  try {
    const Restaurant = require('../models/Restaurant');
    const ags = await Restaurant.find({ kind: 'agency' }, 'id aiScreenAuto aiScreenAutoAt aiScreenLocal').lean();
    const out = { screened: 0, acted: 0 };
    for (const ag of ags) {
      // Yashirilgan (listed:false) vakansiya — yopilishi kutilmoqda, AI kvotasi unga sarflanmaydi
      const openV = await Vacancy.find({ agencyId: ag.id, status: { $ne: 'closed' }, listed: { $ne: false } }, 'id').lean();
      const pend = await Application.find({ agencyId: ag.id, state: { $in: OPEN }, 'ai.at': null,
        // $not — eski arizalarda `ai` maydoni umuman yo'q ($lt yo'q maydonga mos kelmaydi: 2026-12-02 jonli 0 ta olardi)
        'ai.tries': { $not: { $gte: MAX_TRIES } },
        'ai.actedAt': null, vacancyId: { $in: openV.map(v => v.id) },
        createdAt: { $lte: new Date(Date.now() - WAIT_MIN * 60e3) } }, 'candidateId').sort({ createdAt: 1 }).limit(80).lean();
      // Lokal rejim (Restaurant.aiScreenLocal): baholashni Claude Code qiladi — Gemini chaqirilmaydi
      const cids = ag.aiScreenLocal ? [] : [...new Set(pend.map(a => a.candidateId))].slice(0, perTick);
      for (const cid of cids) {
        try { out.screened += await screenCandidate(ag.id, cid); }
        catch (e) { console.error('[AIS] baholash:', e.message); if (ai.isBusy(e)) break; }
      }
      if (ag.aiScreenAuto && ag.aiScreenAutoAt) {
        const ready = await Application.find({ agencyId: ag.id, state: { $in: OPEN }, 'ai.actedAt': null, contactedAt: null,
          'ai.at': { $gte: ag.aiScreenAutoAt }, $or: [{ 'ai.final': { $in: ACTS } }, { 'ai.final': '', 'ai.decision': { $in: ACTS } }] },
          'id').limit(100).lean();
        if (ready.length) {
          const r = await act(ag.id, ready.map(a => a.id), { apply: true, appBase: process.env.APP_URL || '' });
          out.acted += r.apps;
        }
      }
    }
    return out;
  } finally { busy = false; }
}

module.exports = { ageOf, tick, screenCandidate, pendingFacts, saveScores, act, settle, candFacts, vacFacts, studyOf, needsExp, effective,
  SYSTEM, SCHEMA, PASS, RESERVE, REASONS, VER };
