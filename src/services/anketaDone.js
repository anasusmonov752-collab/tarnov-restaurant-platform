// ── ANKETA TUGADI: NOMZODGA RAHMAT VA AGENTLIKKA XABAR ───────
// Ikki yo'l bitta joydan: anketa.html (routes/anketa /submit) va ovozli
// anketa (services/voiceIntake). Biri xabar yuborib, ikkinchisi unutmasin.

const Vacancy = require('../models/Vacancy');
const Restaurant = require('../models/Restaurant');
const tg = require('./telegram');
const vac = require('./vacancy');
const I18N = require('../../public/js/th-i18n');

/**
 * @param r    SurveyResponse
 * @param out  survey.finalize natijasi { candidate, created, applied, vacancy }
 * @returns {Promise<{jobs:number, matches:number, next:string}>}
 */
async function afterFinalize(r, out, { appBase, lang, via = 'anketa' }) {
  const c = out.candidate;
  // Ochiq ishlar soni — nomzod kabineti ro'yxati qoidasi bilan bir xil (routes/candidate /vacancies)
  const fresh = new Date(Date.now() - vac.STALE_DAYS * 864e5);
  const vq = { agencyId: r.agencyId, status: 'open', listed: { $ne: false }, confirmedAt: { $gte: fresh } };
  if (!r.isTest) vq.isTest = { $ne: true };               // sinov vakansiyasi — faqat sinov nomzodiga
  const [jobs, matches] = await Promise.all([
    Vacancy.countDocuments(vq),
    c.role && c.role !== 'boshqa' ? Vacancy.countDocuments(Object.assign({ role: c.role }, vq)) : 0
  ]);
  // ariza(lar) bo'lsa — "Arizalarim"; e'lon avto-arizasi (survey.AUTO_APPLY) — "Ish o'rinlari" (Anas, 2026-12-07)
  const next = out.applied && !out.auto ? 'apps' : 'jobs';

  // Nomzodga — rahmat va TUGMA bilan
  try {
    const token = tg.platformToken();
    const chat = r.chatId || r.tgUserId;
    await tg.setChatMenuButton(token, chat, I18N.t(lang, 'ank.menu'), `${appBase}/profil.html`)
      .catch(e => console.error('[ANKETA] menyu tugmasi:', e.message));
    // Vakansiya havolasidan kelgan ham ARIZA bergan — matn buni aytadi (ovozli yo'lda boshqa
    // "ariza ketdi" ekrani yo'q). Ariza bo'lsa xulosa gap tugmaga mos: "Arizalarim", ishlar emas.
    const nApplied = !out.applied ? 0 : ((out.appliedTo || []).length || (out.vacancy ? 1 : 0));
    // Avto-ariza: qaysi ish beruvchiga va qaysi ishga ketgani aytiladi, tugma — boshqa ishlar
    const autoTxt = out.auto ? I18N.t(lang, 'ank.botAuto', { name: (c.fullName || '').split(' ')[0] || '',
      v: (out.appliedTo || []).map(v => '«' + vac.titleFor(v, lang) + '»').join(', ') }) : '';
    await tg.sendMessage(token, chat,
      autoTxt ? autoTxt + (!c.hasPhoto ? '\n\n' + I18N.t(lang, 'ank.botNoPhoto') : '') : (I18N.t(lang, nApplied ? 'ank.botThanksA' : 'ank.botThanks2', { name: (c.fullName || '').split(' ')[0] || '',
        jobs: nApplied ? I18N.t(lang, 'ank.botApplied', { n: nApplied })
          : matches ? I18N.t(lang, 'ank.botThanksJobs', { n: matches }) : '' })
        // Rasmsiz yuborgan ("Keyinroq qo'shaman") — eslatma, kabinetda 1 daqiqa
        + (!c.hasPhoto ? '\n\n' + I18N.t(lang, 'ank.botNoPhoto') : '')),
      { reply_markup: { inline_keyboard: [[
        out.applied && !out.auto
          ? { text: I18N.t(lang, 'ank.botApps'), web_app: { url: `${appBase}/profil.html#apps` } }
          : { text: I18N.t(lang, 'ank.botJobs'), web_app: { url: `${appBase}/profil.html#jobs` } },
        { text: I18N.t(lang, 'ank.botProfile'), web_app: { url: `${appBase}/profil.html` } }
      ],
      // Videotanishuv (services/videoIntro) — anketa tugagan payt eng to'g'ri vaqt; videosi bo'lsa tugma yo'q
      ...(c.videoIntro && c.videoIntro.fileId ? [] : [[{ text: I18N.t(lang, 'vi2.bStart'), callback_data: 'vid:redo' }]])
      ] } });
  } catch (e) { console.error('[ANKETA] rahmat xabari ketmadi:', e.message); }

  // Agentlikka. Ariza bo'lsa applications.submit o'zi xabar bergan — ikkinchisini yubormaymiz.
  if (!out.applied) {
    try {
      const agency = await Restaurant.findOne({ id: r.agencyId });
      const chat = agency && agency.telegram && agency.telegram.adminChatId;
      if (chat) {
        const CH = require('./survey').CHANNELS;
        await tg.sendMessage(tg.platformToken(), chat,
          `${via === 'voice' ? '🎤' : '📝'} ${out.created ? (via === 'voice' ? 'Yangi ovozli rezyume' : 'Yangi anketa') : 'Anketa yangilandi'}` +
          (r.channel ? ` · ${CH[r.channel] || r.channel}` : '') + `\n\n` +
          `${c.fullName || 'Nomsiz'} — ${c.desiredPosition || ''}\n` +
          `${c.phone || ''}${c.phoneVerifiedAt ? ' ✓' : ' (qo\'lda)'}`);
      }
    } catch (e) { console.error('[ANKETA] agentlik xabari ketmadi:', e.message); }
  }
  // Bot savollari (prescreen) — rahmatdan KEYIN: faol savol chatning eng pastida (survey.finalize izohi)
  if (out.prescreenFor) {
    const fc = await require('../models/Candidate').findOne({ _id: c._id }).lean();
    await require('./prescreen').start({ app: out.prescreenFor.app, cand: fc || c, vacancy: out.prescreenFor.vacancy })
      .catch(e => console.error('[ANKETA] prescreen:', e.message));
  }
  return { jobs, matches, next };
}

module.exports = { afterFinalize };
