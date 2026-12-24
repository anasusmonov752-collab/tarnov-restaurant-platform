// ── ARIZA BERISH — YAGONA YO'L ───────────────────────────────
// Ikki kirish bor: nomzod kabinetidagi "Ariza berish" (routes/candidate)
// va anketa vakansiya havolasidan to'ldirilganda (services/survey).
// Ikkalasi SHU yerdan o'tadi: ariza, nomzod holati, agentlik va mijozga
// xabar bir xil bo'lsin — biri xabar yuborib, ikkinchisi unutib qo'ymasin.

const { v4: uuidv4 } = require('uuid');
const Application = require('../models/Application');
const Client = require('../models/Client');
const Restaurant = require('../models/Restaurant');
const tg = require('./telegram');
const vac = require('./vacancy');
const { isValidRole } = require('../data/roles');
const { placeLabel } = require('../utils/labels');
const I18N = require('../../public/js/th-i18n');

// ── KIMNING NOMZODI (TalentHub HR, 2026-12-24) ──
// Kompaniya o'z e'loniga TalentHub HR bergan havolani (v_<id>_hr) qo'ysa — kelgan odam o'ziniki: bepul, ismi va telefoni ochiq.
// Shu kompaniyaga avval TalentHub orqali yozgan yoki unga taklif qilingan odam TalentHub nomzodi bo'lib qoladi —
// aks holda havolani o'sha odamga yuborib, kreditni chetlab o'tish mumkin bo'lardi.
const OWN_CHANNEL = 'hr';
async function ownFor(c, v) {
  const pair = { agencyId: c.restaurantId, clientId: v.clientId };
  if (!await Client.exists({ agencyId: c.restaurantId, id: v.clientId, 'hr.on': true })) return false;
  const [app, sl] = await Promise.all([
    Application.exists({ ...pair, candidateId: c.id, src: { $ne: 'own' } }),
    require('../models/Shortlist').exists({ ...pair, items: { $elemMatch: { candidateId: c.id, own: { $ne: true } } } })
  ]);
  return !app && !sl;
}

/**
 * @param {object} cand     Candidate (mongoose hujjati — jobStatus saqlanadi)
 * @param {object} v        Vacancy (lean)
 * @param {string} message  nomzodning qisqa xati
 * @param {string} appBase  Mini App manzili (mijozdagi "Ko'rish" tugmasi)
 * @param {string} via      agentlik xabarida ko'rinadi: 'kabinet' | 'anketa'
 * @throws code 11000 — takroriy ariza (unique indeks)
 */
// quiet — agentlikka ham, mijozga ham xabar yo'q: ommaviy tiklash (agency /auto-apply/backfill) uchun
// channel — havola kanali; 'hr' — kompaniyaning o'z e'loni (ownFor)
async function submit({ cand: c, vacancy: v, message = '', appBase, via = 'kabinet', prescreen = true, quiet = false, channel = '' }) {
  // Nomzod o'zi qaytarib olgan arizasi bo'lsa — o'sha yozuv QAYTA ochiladi (noyob indeks
  // {vacancyId, candidateId} ikkinchisini yaratishga yo'l qo'ymaydi; qaytarib olish abadiy emas)
  const now = new Date();
  const a = await Application.findOneAndUpdate(
    { vacancyId: v.id, candidateId: c.id, state: 'rejected', reason: 'withdrawn' },
    { $set: { state: 'new', reason: '', decidedAt: null, contactedAt: null, agencySeenAt: null, seenAt: null,
              slaWarnAt: null, slaLateAt: null, createdAt: now,
              message: String(message || '').trim().slice(0, 500) } },
    { new: true }
  ) || await Application.create({
    id: uuidv4(),
    agencyId: c.restaurantId,
    vacancyId: v.id,
    candidateId: c.id,
    clientId: v.clientId,
    isTest: !!c.isTest,                       // sinov nomzodining arizasi
    src: channel === OWN_CHANNEL && await ownFor(c, v) ? 'own' : '',
    message: String(message || '').trim().slice(0, 500)
  });
  // Nomzod yo'li: ariza berdi. Telegramsiz (panel) nomzod ham vakansiya
  // sanog'iga kirsin — kalit nomzod id'si bo'yicha
  require('./track').track('apply', { agencyId: c.restaurantId, tgUserId: c.tgChatId || ('cand:' + c.id),
    ref: v.id, candidateId: c.id, name: c.fullName, channel: c.channel, isTest: !!c.isTest });

  // Ariza bergan odam ish qidiryapti — holatini shunga keltiramiz
  if (c.jobStatus !== 'active') {
    c.jobStatus = 'active';
    c.jobStatusAt = new Date();
    await c.save();
  }

  // Agentlikka
  try {
    const agency = await Restaurant.findOne({ id: c.restaurantId });
    const chat = agency && agency.telegram && agency.telegram.adminChatId;
    if (chat && !quiet) {
      await tg.sendMessage(tg.platformToken(), chat,
        // Profil lavozimi faqat ariza ishidan FARQ qilsa ("Xostess" arizasi — profili "Ofitsiant");
        // ilgari "Ofitsiant — Ofitsiant / Ofitsiant" kabi takror chiqardi (2026-11-23 oqim auditi)
        [`${c.isTest ? '🧪 SINOV · ' : ''}📨 Yangi ariza${via === 'anketa' ? ' (anketa)' : ''}`, '',
         `${c.fullName || 'Nomsiz'} — ${v.title}`,
         [c.desiredPosition && c.desiredPosition.toLowerCase() !== String(v.title || '').toLowerCase() ? 'Profili: ' + c.desiredPosition : '',
          c.experienceYears ? c.experienceYears + ' yil tajriba' : ''].filter(Boolean).join(' · '),
         c.phone || ''].filter((x, i) => i < 2 || x).join('\n'));
    }
  } catch (e) { console.error('[APP] ariza xabari ketmadi:', e.message); }

  // Mijozga — ilgari umuman xabar bormasdi: vakansiya ichiga kirmaguncha
  // ariza kelganini bilmasdi. Matn ANONIM (ism, telefon yo'q) — kontakt
  // faqat ochilganda. "Ko'rish" to'g'ridan-to'g'ri shu vakansiya arizalarini
  // ochadi (?apps= — hash emas: Telegram launch parametrlarini hash'ga qo'yadi).
  try {
    const cl = await Client.findOne({ agencyId: c.restaurantId, id: v.clientId }, 'tgChatId tgTeam status lang tgLang isTest managed note').lean();
    // Sinov nomzodining arizasi haqiqiy mijozga bormaydi (test rejimi, hh nomzod).
    // Potensial mijozga ham — u faqat agentlik tavsiya qilganini ko'radi (ext.js /recommend o'zi xabar beradi)
    if (!quiet && cl && cl.tgChatId && cl.status === 'active' && appBase && (!c.isTest || cl.isTest) && !vac.isManaged(cl)) {
      // Mijoz tilida (Mini App bilan bir xil yozuv)
      const lang = I18N.resolve(cl.lang, cl.tgLang);
      const T = (k, x) => I18N.t(lang, k, x);
      const who = [isValidRole(c.role) ? T('role.' + c.role) : (c.desiredPosition || T('role.candidate')),
                   c.experienceYears ? T('fact.exp', { n: c.experienceYears }) : T('fact.noExp'),
                   placeLabel(c.location, lang)].filter(Boolean).join(' · ');
      // Asosiy akkaunt + jamoa a'zolari — har biriga alohida, biri yiqilsa qolganiga baribir boradi
      for (const chatId of Client.chatsOf(cl)) {
        await tg.sendMessage(tg.platformToken(), chatId,
          `${T('na.title', { v: vac.titleFor(v, lang) })}\n\n${who}`,
          { reply_markup: { inline_keyboard: [[
            // &a= — tugma o'sha nomzodning o'zini ochadi (filtr qoldirmaydi; miniapp renderCands)
            { text: T('bot.view'), web_app: { url: `${appBase}/miniapp.html?apps=${encodeURIComponent(v.id)}&a=${encodeURIComponent(a.id)}` } }
          ]] } }).catch(e => console.error('[APP] mijozga ariza xabari ketmadi:', chatId, e.message));
      }
    }
  } catch (e) { console.error('[APP] mijozga ariza xabari ketmadi:', e.message); }

  // Nomzodga botda 3 ta qisqa savol (HR qo'ng'irog'i o'rniga) — services/prescreen.
  // Yiqilsa jim: ariza allaqachon tushgan.
  if (prescreen) await require('./prescreen').start({ app: a, cand: c, vacancy: v });

  return a;
}

// Agentlik rad sababi -> nomzodga matn (appLife.notifyRejected). "boshqa nomzod tanlandi" YO'Q: agentlik ish
// beruvchiga yubormasdan rad etganda bu yolg'on bo'lardi (2026-11-30).
//   unfit    — talabga mos emas · exp — tajriba yetmaydi · filled — o'rin to'lgan
//   declined — nomzodning o'zi telefonda rozi bo'lmadi (ariza "qaytarib olindi" bo'lib yopiladi)
const REJECT_WHY = ['unfit', 'exp', 'declined', 'filled'];

/**
 * Agentlik arizalarni rad etadi — panel "Arizalar" (bitta ariza ham, "Hammasini rad etish" ham) shu yerdan.
 * Atomik: qaror qilingan arizaga tegilmaydi (ikki bosish ikki xabar yubormaydi). Nomzodga BITTA xabar —
 * nechta ariza yopilsa ham (ilgari 10 ta arizali odamga 10 ta xabar ketardi).
 * @returns {object[]} yopilgan arizalar
 */
async function agencyRejectMany({ agencyId, appIds, why = 'unfit', appBase = '', quiet = false }) {
  if (!REJECT_WHY.includes(why)) why = 'unfit';
  const now = new Date();
  const closed = [];
  for (const id of [...new Set(appIds || [])]) {
    const a = await Application.findOneAndUpdate(
      { agencyId, id, state: { $nin: ['shortlisted', 'rejected'] } },
      { $set: { state: 'rejected', reason: why === 'declined' ? 'withdrawn' : 'agency', rejectWhy: why, decidedAt: now } },
      { returnDocument: 'after' }).lean();
    if (!a) continue;
    if (!a.agencySeenAt) await Application.updateOne({ _id: a._id, agencySeenAt: null }, { $set: { agencySeenAt: now } });
    closed.push(a);
  }
  if (!closed.length || quiet) return closed;
  const Vacancy = require('../models/Vacancy');
  const Candidate = require('../models/Candidate');
  const byCand = {};
  closed.forEach(a => { (byCand[a.candidateId] = byCand[a.candidateId] || []).push(a); });
  for (const [cid, list] of Object.entries(byCand)) {
    const [vacs, cand] = await Promise.all([
      Vacancy.find({ agencyId, id: { $in: list.map(a => a.vacancyId) } }, 'id title role shift ru').lean(),
      Candidate.findOne({ restaurantId: agencyId, id: cid }, 'id fullName tgChatId tgState lang tgLang').lean()
    ]);
    // Bir vakansiyaga bir nechta ariza bo'lmaydi, lekin tartib arizalar bo'yicha qoladi
    const ordered = list.map(a => vacs.find(v => v.id === a.vacancyId)).filter(Boolean);
    await require('./appLife').notifyRejected(cand, ordered, why, { appBase });
  }
  return closed;
}

/** Bitta ariza (eski chaqiruvlar uchun) — agencyRejectMany ustida */
async function agencyReject({ agencyId, appId, appBase, why = 'unfit' }) {
  const r = await agencyRejectMany({ agencyId, appIds: [appId], why, appBase });
  return r[0] || null;
}

/** Nomzod "hozir ish qidirmayapman" dedi — qaror qilinmagan arizalari qaytarib olinadi. Tanlovdagilar (shortlisted) tegilmaydi. @returns {number} */
async function withdrawAll({ agencyId, candidateId, now = new Date() }) {
  const q = { agencyId, candidateId, state: { $in: ['new', 'seen'] } };
  await Application.updateMany(Object.assign({ 'screen.step': { $in: ['fit', 'fitWhy', 'start', 'commute', 'voice'] } }, q), { $set: { 'screen.step': 'stopped' } });
  const r = await Application.updateMany(q, { $set: { state: 'rejected', reason: 'withdrawn', decidedAt: now } });
  return r.modifiedCount || 0;
}

module.exports = { withdrawAll, submit, agencyReject, agencyRejectMany, REJECT_WHY };
