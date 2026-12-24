// ── ARIZANING HAYOT YO'LI ────────────────────────────────────
// Nomzod "Ariza berish"ni bosgach nima bo'layotganini bilishi kerak.
// Ilgari "Arizalarim"da faqat "Ko'rib chiqilmoqda" turardi va uni faqat
// mijoz o'zgartirardi — kanaldan olingan (tizimga kirmaydigan) restoran
// vakansiyasida u abadiy qotib qolardi. Agentlikning ishi esa ko'rinmasdi.
//
// Bosqichlar ikki manbadan YIG'ILADI, alohida saqlanmaydi:
//   Application — yuborildi, HR ko'rdi, HR bog'landi, taklif / rad
//   Shortlist elementi (tanlovga o'tgach) — suhbat, natija
// Shunda panel, mijoz Mini App va nomzod bir xil haqiqatni ko'radi.

const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');

// O'zbekcha — panel va eski chaqiruvlar uchun; nomzodga til bo'yicha (lug'at 'al.*')
const STEP_LABEL = {
  sent:      'Ariza yuborildi',
  // agentlik (agencySeenAt) yoki mijoz (seenAt) ko'rgan — kim ekanini nomzodga aytmaymiz
  reviewed:  'Arizangiz ko\'rib chiqildi',
  contacted: 'HR siz bilan bog\'landi',
  proposed:  'Ish beruvchiga taklif qilindi',
  interview: 'Suhbat',
  hired:     'Ishga qabul qilindingiz',
  closed:    'Bu safar boshqa nomzod tanlandi',
  ended:     'Suhbat bo\'lmadi',            // kelmadi / bekor bo'ldi / kredit qaytgan — "boshqasi tanlandi" emas
  withdrawn: 'Ariza qaytarib olindi',       // nomzod o'zi (kabinet) — panel va nomzodga bir xil gap
  vacClosed: 'O\'rin yopildi'                // vakansiya yopildi, arizaga qaror qilinmagan edi
};
// Tanlovdagi holatdan nomzod ko'radigan natija (pipeline.STATES)
const FINAL_BAD = ['candidate_no', 'not_fit'];

/**
 * Nomzod uchun bosqichlar: [{ key, label, at, done }] va joriy holat.
 * @param {object} a     Application (lean)
 * @param {object} item  Shortlist elementi (ixtiyoriy)
 * @param {string} lang  'uz' | 'ru' — nomzod tili
 */
function stepsFor(a, item, lang = 'uz') {
  const s = [];
  const L = key => I18N.t(lang, 'al.' + key);
  const add = (key, at, label) => s.push({ key, label: label || L(key), at: at || null, done: true });
  add('sent', a.createdAt);
  const seen = a.agencySeenAt || a.seenAt;
  // Nomzod o'zi qaytarib olgan (reason 'withdrawn') — "ko'rib chiqildi" deb yozilmaydi
  const withdrawn = a.state === 'rejected' && a.reason === 'withdrawn';
  // Vakansiya yopilgani uchun yakunlangan — hech kim "tanlanmagan", "ko'rib chiqildi" ham deyilmaydi
  const vacClosed = a.state === 'rejected' && a.reason === 'vac_closed';
  if (seen || a.contactedAt || a.state === 'shortlisted' || (a.state === 'rejected' && !withdrawn && !vacClosed)) add('reviewed', seen);
  if (a.contactedAt) add('contacted', a.contactedAt);

  let final = '';
  if (a.state === 'rejected') final = withdrawn ? 'withdrawn' : vacClosed ? 'vacClosed' : 'closed';
  if (a.state === 'shortlisted') {
    add('proposed', a.decidedAt);
    if (item) {
      if (item.interviewAt && ['interview', 'hired', 'not_fit'].includes(item.state)) add('interview', item.interviewAt);
      if (item.state === 'hired') final = 'hired';
      else if (FINAL_BAD.includes(item.state)) final = 'closed';
      else if (item.state === 'refunded') final = 'ended';
    }
  }
  if (final) add(final, a.state === 'rejected' ? a.decidedAt : (item && item.decidedAt));

  const last = s[s.length - 1];
  return {
    steps: s,
    stage: last.key,
    stageLabel: last.key === 'interview' && last.at ? `${L('interview')}: ${fmt(last.at, lang)}` : last.label,
    final: !!final,
    tone: final === 'hired' ? 'ok' : ['closed', 'vacClosed', 'ended'].includes(final) ? 'no' : (last.key === 'sent' ? 'wait' : 'go')
  };
}

// "24-oktabr, 15:00" / "24 октября, 15:00" — Toshkent vaqti (+5), server qayerda bo'lmasin
function fmt(d, lang = 'uz') {
  const x = new Date(new Date(d).getTime() + 5 * 3600e3);
  const hh = String(x.getUTCHours()).padStart(2, '0'), mm = String(x.getUTCMinutes()).padStart(2, '0');
  const m = I18N.t(lang, 'cb.months').split(',')[x.getUTCMonth()];
  return `${I18N.t(lang, 'cb.dateFmt', { d: x.getUTCDate(), m })}, ${hh}:${mm}`;
}

/**
 * Nomzodning hozirgi arizalari va suhbati — bot yordamchisi (agent.handleCandidate) uchun faqat FAKT, AI'ga matn.
 * Ish beruvchi nomi berilmaydi (tanlovgacha yashirin bo'lishi mumkin).
 */
async function brief(cand, now = new Date()) {
  const Application = require('../models/Application'), Vacancy = require('../models/Vacancy'), Shortlist = require('../models/Shortlist');
  const apps = await Application.find({ agencyId: cand.restaurantId, candidateId: cand.id }).sort({ createdAt: -1 }).limit(8).lean();
  const [vs, sls] = await Promise.all([
    Vacancy.find({ agencyId: cand.restaurantId, id: { $in: apps.map(a => a.vacancyId) } }, 'id title').lean(),
    Shortlist.find({ agencyId: cand.restaurantId, 'items.candidateId': cand.id }, 'vacancyId items').lean()
  ]);
  const V = Object.fromEntries(vs.map(v => [v.id, v.title]));
  const lines = apps.map(a => {
    const sl = a.state === 'shortlisted' && sls.find(s => s.vacancyId === a.vacancyId);
    const life = stepsFor(a, sl && (sl.items || []).find(i => i.candidateId === cand.id));
    return `- ${V[a.vacancyId] || 'ish'}: ${life.stageLabel} (ariza ${Math.floor((now - new Date(a.createdAt)) / 864e5)} kun oldin)`;
  });
  const iv = await require('./interviews').currentOf(cand.restaurantId, cand.id, now);
  return { hasInterview: !!iv, hasApps: !!apps.length,
    text: 'ARIZALARI:\n' + (lines.join('\n') || 'yo\'q') + '\nSUHBATI: ' + (!iv ? 'yo\'q' : iv.at ? fmt(iv.at) + (iv.address ? ', suhbat joyi: ' + iv.address : '') : 'taklif yuborilgan, vaqt tanlanmagan') +
      (iv && iv.workName ? iv.workKind === 'same' ? ' (ish joyi ham shu yerda)' : ', ISH JOYI: ' + iv.workName + (iv.workKind === 'many' ? ' (qaysi biri — suhbatda kelishiladi)' : '') : '') };
}

// ── Nomzodga xabar ──
// Faqat nomzod uchun ma'noli o'zgarishlarda: taklif qilindi va rad.
// Rad matni yumshoq va keyingi qadam bilan — "rad etildi" deb tashlab
// qo'ymaymiz. Yiqilsa throw qilmaydi: asosiy amal allaqachon bajarilgan.
async function notify(cand, kind, { vacancy = null, vacTitle = '', appBase = '', openJobs = 0 } = {}) {
  try {
    if (!cand || !cand.tgChatId || ['blocked', 'stopped'].includes(cand.tgState)) return false;
    // Nomzod tili: kabinetda tanlagani, aks holda Telegram tili (Candidate.tgLang)
    const lang = I18N.resolve(cand.lang, cand.tgLang);
    // Avtomatik sarlavha bazada o'zbekcha — o'quvchi tilida (vacancy.titleFor)
    const title = vacancy && vacancy.title ? require('./vacancy').titleFor(vacancy, lang) : vacTitle;
    const key = kind === 'proposed' ? 'al.nProposed' : kind === 'vacClosed' ? 'al.nVacClosed' : 'al.nClosed';
    let text = I18N.t(lang, key, { v: title });
    // Hozir nechta ochiq ish bor — bazadan; nol bo'lsa umuman aytilmaydi (to'qima raqam yo'q)
    let opts = appBase ? { reply_markup: { inline_keyboard: [[
      { text: I18N.t(lang, kind === 'proposed' ? 'al.bApps' : 'al.bJobs'), web_app: { url: `${appBase}/profil.html#${kind === 'proposed' ? 'apps' : 'jobs'}` } }
    ]] } } : {};
    // Rad / o'rin yopildi — qo'llab-quvvatlash va bazadan mos ishlar (rejectTail)
    if (kind !== 'proposed') {
      const tl = await rejectTail(cand, lang, appBase, vacancy ? [vacancy.id] : []);
      // Mos ish topilmadi — umumiy ochiq ishlar soni (bazadan; nol bo'lsa aytilmaydi)
      if (!tl.matched && kind === 'vacClosed' && openJobs > 0) text += '\n\n' + I18N.t(lang, 'al.nOpenJobs', { n: openJobs });
      text = headOnly(text, tl) + tl.text; if (tl.kb.length) opts = { reply_markup: { inline_keyboard: tl.kb } };
    }
    await tg.sendMessage(tg.platformToken(), cand.tgChatId, text, opts);
    return true;
  } catch (e) {
    console.error('[APP] nomzodga holat xabari ketmadi:', e.message);
    return false;
  }
}


// ── Rad xabari oxiri (2026-12-06): qo'llab-quvvatlash + bazadan mos ishlar + bitta tugma ──
// Matn nomzod uchun (docs/auditoriya.md): agentlik tili yo'q, raqamlar BAZADAN, va'da yo'q. Yiqilsa — bo'sh (asosiy xabar ketadi).
const MOT_N = 3;
const headOnly = (text, tl) => tl && tl.matched ? String(text).split('\n\n')[0] : text;
async function rejectTail(cand, lang, appBase, excludeVacIds = []) {
  const out = { text: '', matched: false, kb: appBase ? [[{ text: I18N.t(lang, 'al.bJobs'), web_app: { url: `${appBase}/profil.html#jobs` } }]] : [] };
  try {
    // Har nomzodga o'z gapi (id bo'yicha) — bir odam har safar boshqasini emas, hamma bir xilini ham emas
    const h = [...String(cand.id || '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const parts = [I18N.t(lang, 'rj.mot' + (1 + (h % MOT_N)))];
    const agencyId = cand.restaurantId;
    if (agencyId) {
      const Candidate = require('../models/Candidate'), Vacancy = require('../models/Vacancy'), Application = require('../models/Application');
      const full = await Candidate.findOne({ restaurantId: agencyId, id: cand.id }).lean() || cand;
      const fresh = new Date(Date.now() - require('./vacancy').STALE_DAYS * 864e5);
      const [vacs, applied] = await Promise.all([
        Vacancy.find({ agencyId, status: 'open', listed: { $ne: false }, confirmedAt: { $gte: fresh }, isTest: { $ne: true } }).limit(300).lean(),
        Application.find({ agencyId, candidateId: cand.id }, 'vacancyId').lean()
      ]);
      const skip = new Set([...excludeVacIds, ...applied.map(a => a.vacancyId)].filter(Boolean));
      const ms = require('./matchScore'), vac = require('./vacancy');
      const fit = vacs.filter(v => !skip.has(v.id)).map(v => ({ v, m: ms.forCandidate(full, v) })).filter(x => x.m.match)
        .sort((a, b) => b.m.score - a.m.score);
      if (fit.length) {
        const placeOf = v => String(v.location || '').split(/\s*[,;·]\s*/).filter(Boolean).length > 1 ? '' : String(v.location || '').trim();
        parts.push(I18N.t(lang, 'rj.mHead', { n: fit.length }) + '\n' + fit.slice(0, 3).map(({ v }) => {
          const sal = vac.salaryText(v, lang), pl = placeOf(v);
          return '• ' + vac.titleFor(v, lang) + (pl ? ', ' + pl : '') + (sal ? ' — ' + sal : '');
        }).join('\n'));
        out.matched = true;
        if (appBase) out.kb = [[{ text: I18N.t(lang, 'rj.bMatch', { n: fit.length }), web_app: { url: `${appBase}/profil.html#jobs` } }]];
      }
    }
    out.text = '\n\n' + parts.join('\n\n');
  } catch (e) { console.error('[APP] rad oxiri:', e.message); }
  return out;
}

// ── Mijoz arizani SABAB bilan rad etdi (2026-12-03, Anas: "rad etishda sabab tanlansin, nomzodga muloyimlik bilan
// — shu sababga ko'ra Tarnov sizga rad javobini berdi") ──
// Ish beruvchi nomi faqat Client.showName ochiq bo'lsa (aks holda "Ish beruvchi"). Sabab — tayyor shablon (rj.w.*),
// mijoz matn yozmaydi (nomzodga qo'pol/shaxsiy so'z ketmasin).
const RJ_KEYS = ['exp', 'req', 'sched', 'salary', 'filled', 'other'];
async function notifyClientReject(cand, { vacancy = null, vacancies = vacancy ? [vacancy] : [], client = null, why = 'other', appBase = '' } = {}) {
  try {
    if (!cand || !cand.tgChatId || ['blocked', 'stopped'].includes(cand.tgState)) return false;
    const lang = I18N.resolve(cand.lang, cand.tgLang);
    const title = [...new Set(vacancies.filter(v => v && v.title).map(v => require('./vacancy').titleFor(v, lang)))].join(', ');
    const who = client && client.showName && client.name ? `«${client.name}»` : I18N.t(lang, 'rj.emp');
    const tl = await rejectTail(cand, lang, appBase, vacancies.filter(Boolean).map(v => v.id));
    const text = headOnly(I18N.t(lang, 'rj.msg', { who, v: title, w: I18N.t(lang, 'rj.w.' + (RJ_KEYS.includes(why) ? why : 'other')) }), tl) + tl.text;
    const opts = tl.kb.length ? { reply_markup: { inline_keyboard: tl.kb } } : {};
    await tg.sendMessage(tg.platformToken(), cand.tgChatId, text, opts);
    return true;
  } catch (e) {
    console.error('[APP] rad (sabab) xabari ketmadi:', e.message);
    return false;
  }
}

// ── Ariza boshqa vakansiyaga o'tkazildi (mijoz: "ofitsiantga yozgan, call-operatorga mos") — nomzodga ijobiy xabar ──
async function notifyMoved(cand, { vacancy = null, client = null, appBase = '' } = {}) {
  try {
    if (!cand || !cand.tgChatId || ['blocked', 'stopped'].includes(cand.tgState)) return false;
    const lang = I18N.resolve(cand.lang, cand.tgLang);
    const title = vacancy && vacancy.title ? require('./vacancy').titleFor(vacancy, lang) : '';
    const who = client && client.showName && client.name ? `«${client.name}»` : I18N.t(lang, 'rj.emp');
    const opts = appBase ? { reply_markup: { inline_keyboard: [[
      { text: I18N.t(lang, 'al.bApps'), web_app: { url: `${appBase}/profil.html#apps` } }]] } } : {};
    await tg.sendMessage(tg.platformToken(), cand.tgChatId, I18N.t(lang, 'mv.msg', { who, v: title }), opts);
    return true;
  } catch (e) {
    console.error('[APP] o\'tkazish xabari ketmadi:', e.message);
    return false;
  }
}

// Nomzodga ko'rinadigan ochiq ishlar soni — nomzod kabineti ro'yxati qoidasi
async function openJobsCount(agencyId) {
  const Vacancy = require('../models/Vacancy');
  const fresh = new Date(Date.now() - require('./vacancy').STALE_DAYS * 864e5);
  return Vacancy.countDocuments({ agencyId, status: 'open', listed: { $ne: false }, confirmedAt: { $gte: fresh }, isTest: { $ne: true } });
}

// ── Vakansiya yopildi ──
// Qaror qilinmagan arizalar (new / seen) yakunlanadi va nomzodga halol xabar
// boradi: "o'rin yopildi" (boshqa nomzod tanlanmagan — shunday deyish yolg'on).
// Ilgari ariza abadiy "HR 24 soat ichida qo'ng'iroq qiladi" holatida qolardi
// (2026-11-18: yopilgan 33 ta import vakansiyaning arizachilari 25 kun kutgan).
// Tanlovga o'tgan (shortlisted) arizalar — mijoz qo'lida, bu yerda tegilmaydi.
// Atomik: shu holatdagi arizani faqat BITTA chaqiruv yakunlaydi — xabar ikki marta ketmaydi.
// quiet — xabar yubormaydi, yakunlangan arizalarni qaytaradi (closedSweep o'zi guruhlaydi)
async function closeForVacancy(agencyId, vacancy, { appBase = process.env.APP_URL || '', dry = false, quiet = false } = {}) {
  const Application = require('../models/Application');
  const Candidate = require('../models/Candidate');
  const open = await Application.find({ agencyId, vacancyId: vacancy.id, state: { $in: ['new', 'seen'] } }).lean();
  if (dry || !open.length) return { closed: open.length, notified: 0, apps: open };
  const now = new Date();
  const openJobs = quiet ? 0 : await openJobsCount(agencyId);
  let closed = 0, notified = 0;
  const apps = [];
  for (const a of open) {
    const set = { state: 'rejected', reason: 'vac_closed', decidedAt: now };
    if (a.screen && a.screen.step && !['done', 'stopped'].includes(a.screen.step)) set['screen.step'] = 'stopped';
    const up = await Application.findOneAndUpdate({ _id: a._id, state: a.state }, { $set: set });
    if (!up) continue;
    closed++; apps.push(a);
    if (quiet) continue;
    const cand = await Candidate.findOne({ restaurantId: agencyId, id: a.candidateId }).lean();
    if (await notify(cand, 'vacClosed', { vacancy, appBase, openJobs })) notified++;
  }
  return { closed, notified, apps };
}

// ── Avvaldan yopilgan vakansiyalar (bir martalik tozalash) ──
// Bitta odam bir nechta yopilgan o'ringa ariza bergan bo'lishi mumkin (jonli bazada
// 12 kishiga 29 ta ariza, bittasida 7 ta) — har odamga BITTA xabar, o'rinlar ro'yxati bilan.
async function closedSweep(agencyId, { appBase = process.env.APP_URL || '', apply = false } = {}) {
  const Vacancy = require('../models/Vacancy');
  const Candidate = require('../models/Candidate');
  const vs = await Vacancy.find({ agencyId, status: 'closed' }).sort({ createdAt: 1, _id: 1 }).lean();   // ro'yxat tartibi barqaror
  const byCand = new Map();
  let closed = 0;
  for (const v of vs) {
    const r = await closeForVacancy(agencyId, v, { appBase, dry: !apply, quiet: true });
    closed += r.closed;
    for (const a of r.apps) {
      if (!byCand.has(a.candidateId)) byCand.set(a.candidateId, []);
      byCand.get(a.candidateId).push(v);
    }
  }
  const openJobs = await openJobsCount(agencyId);
  let notified = 0;
  if (apply) {
    for (const [cid, list] of byCand) {
      const cand = await Candidate.findOne({ restaurantId: agencyId, id: cid }).lean();
      if (list.length === 1) {
        if (await notify(cand, 'vacClosed', { vacancy: list[0], appBase, openJobs })) notified++;
      } else if (await notifyMany(cand, list, { appBase, openJobs })) notified++;
    }
  }
  return { apply, closed, people: byCand.size, notified, openJobs,
    perPerson: [...byCand.values()].map(l => l.length).sort((a, b) => b - a) };
}

async function notifyMany(cand, list, { appBase = '', openJobs = 0 } = {}) {
  try {
    if (!cand || !cand.tgChatId || ['blocked', 'stopped'].includes(cand.tgState)) return false;
    const lang = I18N.resolve(cand.lang, cand.tgLang);
    const vac = require('./vacancy');
    const titles = [...new Set(list.map(v => vac.titleFor(v, lang)))];
    const lines = titles.slice(0, 5).map(x => '• ' + x).join('\n') + (titles.length > 5 ? '\n…' : '');
    let text = I18N.t(lang, 'al.nVacClosedMany', { list: lines });
    if (openJobs > 0) text += '\n\n' + I18N.t(lang, 'al.nOpenJobs', { n: openJobs });
    const opts = appBase ? { reply_markup: { inline_keyboard: [[
      { text: I18N.t(lang, 'al.bJobs'), web_app: { url: `${appBase}/profil.html#jobs` } }]] } } : {};
    await tg.sendMessage(tg.platformToken(), cand.tgChatId, text, opts);
    return true;
  } catch (e) {
    console.error('[APP] yopilgan o\'rinlar xabari ketmadi:', e.message);
    return false;
  }
}

// ── Agentlik rad etdi (applications.agencyRejectMany) — sababga qarab BITTA xabar ──
// Bir nechta ariza: «Ofitsiant» (4 ta o'rin), «Ranner». Ish beruvchi nomi yozilmaydi (potensial mijoz ham bor).
const WHY_KEY = { unfit: 'al.rUnfit', exp: 'al.rExp', declined: 'al.rDeclined', filled: 'al.rFilled' };
async function notifyRejected(cand, vacs, why, { appBase = '' } = {}) {
  try {
    if (!cand || !cand.tgChatId || ['blocked', 'stopped'].includes(cand.tgState) || !vacs.length) return false;
    const lang = I18N.resolve(cand.lang, cand.tgLang);
    const vac = require('./vacancy');
    const count = new Map();
    vacs.forEach(v => { const t = vac.titleFor(v, lang); count.set(t, (count.get(t) || 0) + 1); });
    const list = [...count.entries()].map(([t, n]) => `«${t}»` + (n > 1 ? ' (' + I18N.t(lang, 'al.nPlaces', { n }) + ')' : ''));
    const v = list.slice(0, 4).join(', ') + (list.length > 4 ? ' …' : '');
    const key = WHY_KEY[why] || WHY_KEY.unfit;
    // Ko'plik shakli faqat kerak joyda ("arizalaringizni"); yo'q bo'lsa birlik matni
    const keyN = key + 'N';
    // "Bormayman" degan (declined) — o'zi voz kechgan, mos ishlar ro'yxati baribir foydali
    const tl = await rejectTail(cand, lang, appBase, vacs.map(x => x.id));
    const text = headOnly(I18N.t(lang, vacs.length > 1 && I18N.t(lang, keyN) !== keyN ? keyN : key, { v }), tl) + tl.text;
    const opts = tl.kb.length ? { reply_markup: { inline_keyboard: tl.kb } } : {};
    await tg.sendMessage(tg.platformToken(), cand.tgChatId, text, opts);
    return true;
  } catch (e) {
    console.error('[APP] rad xabari ketmadi:', e.message);
    return false;
  }
}

// ── AI saralash qarorlari (services/aiScreen.act) — nomzodga BITTA xabar ──
// items: [{ kind: reserve|reject ("mos" nomzodga xabar bormaydi — aiScreen.act), v: Vacancy, client, why: exp|sched|req|role, req: talab matni }]
// Ish beruvchi nomi — faqat nomzod kabinetda ham ko'radigan bo'lsa (Client.showName, vacancy.forCandidate qoidasi).
// Rad etishni agentlik qiladi — "restoran rad etdi" deyilmaydi (ish beruvchi arizani ko'rmagan bo'lishi mumkin).
function decisionsText(items, lang = 'uz') {
  const vac = require('./vacancy');
  const T = (k, x) => I18N.t(lang, k, x);
  const label = d => '«' + vac.titleFor(d.v, lang) + '»' + (d.client && d.client.showName && d.client.name ? ', ' + d.client.name : '');
  // Talab matni nomzod tilida (vacancy.tx — ruscha tarjima bo'lsa o'sha)
  const reqOf = d => (d.reqIdx >= 0 ? ((vac.reqsFor(d.v, lang) || [])[d.reqIdx] || (d.v.requirements || [])[d.reqIdx] || '') : '');
  const why = d => d.why === 'req' && reqOf(d) ? T('sc.w.req', { r: String(reqOf(d)).trim().replace(/[.;]+$/, '') })
    : T('sc.w.' + (['exp', 'sched', 'role'].includes(d.why) ? d.why : 'unfit'));
  if (items.length === 1) {
    const d = items[0];
    if (d.kind === 'reserve') return T('sc.res1', { v: label(d) });
    return T('sc.rej1', { v: label(d), w: why(d) });
  }
  const part = (kind, head, fmt) => {
    const xs = items.filter(d => d.kind === kind);
    return xs.length ? T(head) + '\n' + xs.map(fmt).join('\n') : '';
  };
  const blocks = [
    part('reserve', 'sc.resL', d => '• ' + label(d)),
    part('reject', 'sc.rejL', d => '• ' + label(d) + ' — ' + why(d))
  ].filter(Boolean);
  const tail = [items.some(d => d.kind === 'reserve') ? T('sc.resT') : '',
    items.some(d => d.kind === 'reject') ? T('sc.rejT') : ''].filter(Boolean);
  return [T('sc.head'), ...blocks, tail.join(' ')].join('\n\n');
}
async function notifyDecisions(cand, items, { appBase = '' } = {}) {
  try {
    if (!cand || !cand.tgChatId || ['blocked', 'stopped'].includes(cand.tgState) || !items.length) return false;
    const lang = I18N.resolve(cand.lang, cand.tgLang);
    let opts = appBase ? { reply_markup: { inline_keyboard: [[
      { text: I18N.t(lang, 'al.bJobs'), web_app: { url: `${appBase}/profil.html#jobs` } }]] } } : {};
    let text = decisionsText(items, lang);
    if (items.some(d => d.kind === 'reject')) {
      const tl = await rejectTail(cand, lang, appBase, items.map(d => d.v && d.v.id));
      text += tl.text; if (tl.kb.length) opts = { reply_markup: { inline_keyboard: tl.kb } };
    }
    await tg.sendMessage(tg.platformToken(), cand.tgChatId, text, opts);
    return true;
  } catch (e) {
    console.error('[APP] saralash xabari ketmadi:', e.message);
    return false;
  }
}

// Bir nechta ariza ish beruvchilarga yuborildi — bitta xabar (ish stoli, /applications/bulk)
async function notifyProposedMany(cand, vacs, { appBase = '' } = {}) {
  try {
    if (!cand || !cand.tgChatId || ['blocked', 'stopped'].includes(cand.tgState) || !vacs.length) return false;
    const lang = I18N.resolve(cand.lang, cand.tgLang);
    const vac = require('./vacancy');
    const list = vacs.map(v => '• ' + vac.titleFor(v, lang)).join('\n');
    const opts = appBase ? { reply_markup: { inline_keyboard: [[
      { text: I18N.t(lang, 'al.bApps'), web_app: { url: `${appBase}/profil.html#apps` } }]] } } : {};
    await tg.sendMessage(tg.platformToken(), cand.tgChatId, I18N.t(lang, 'al.nProposedN', { list }), opts);
    return true;
  } catch (e) {
    console.error('[APP] taklif xabari ketmadi:', e.message);
    return false;
  }
}

module.exports = { brief, stepsFor, notify, notifyRejected, rejectTail, notifyClientReject, notifyMoved, RJ_KEYS, notifyProposedMany, decisionsText, notifyDecisions, closeForVacancy, closedSweep, openJobsCount, STEP_LABEL, fmt };
