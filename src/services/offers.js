// ── QO'SHIMCHA NOMZODLAR (agentlik taklifi) — 2026-11-30, Anas ──
// Arizachilardan keyin ilmoq: agentlik o'z bazasidan (hh.uz rezyumelari) qo'lda tanlagan tajribali nomzodlar.
// Mijoz ularni Mini App'da arizachilar bilan bir xil kartada ko'radi ("Suhbatga chaqirish / Kerak emas").
// hh.uz nomi mijozga HECH QAYERDA chiqmaydi — u uchun bu "bazamizdagi nomzodlar".
const { v4: uuidv4 } = require('uuid');
const Offer = require('../models/Offer');
const Candidate = require('../models/Candidate');
const Vacancy = require('../models/Vacancy');
const Shortlist = require('../models/Shortlist');
const Restaurant = require('../models/Restaurant');
const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');
const vac = require('./vacancy');

const isOfferId = id => /^of_/.test(String(id || ''));

/** Agentlik qo'shadi/olib tashlaydi. Faqat 'offered' holatdagini olib tashlash mumkin (mijoz qaror qilmagan). */
async function setOffered({ agencyId, client, vacancyId, candidateIds, on, appBase }) {
  const v = await Vacancy.findOne({ agencyId, clientId: client.id, id: vacancyId }, 'id title role shift ru').lean();
  if (!v) { const e = new Error('Vakansiya topilmadi'); e.status = 404; throw e; }
  const ids = [...new Set((candidateIds || []).map(String))].slice(0, 30);
  const found = await Candidate.find({ restaurantId: agencyId, id: { $in: ids }, isTest: { $ne: true } }, 'id').lean();
  let changed = 0;
  if (on) {
    for (const c of found) {
      const r = await Offer.updateOne({ clientId: client.id, vacancyId: v.id, candidateId: c.id },
        { $setOnInsert: { id: 'of_' + uuidv4(), agencyId, clientId: client.id, vacancyId: v.id, candidateId: c.id, state: 'offered', createdAt: new Date() } },
        { upsert: true });
      if (r.upsertedCount) changed++;
    }
  } else {
    changed = (await Offer.deleteMany({ agencyId, clientId: client.id, vacancyId: v.id, candidateId: { $in: ids }, state: 'offered' })).deletedCount;
  }
  // Botni ochgan mijozga — BITTA xabar va "Ko'rish" tugmasi (ilmoq)
  let clientNotified = false;
  if (on && changed && client.tgChatId && client.status === 'active' && tg.isPlatformReady() && appBase) {
    const lang = I18N.resolve(client.lang, client.tgLang);
    await tg.sendMessage(tg.platformToken(), client.tgChatId, I18N.t(lang, 'of.new', { n: changed, v: vac.titleFor(v, lang) }),
      { reply_markup: { inline_keyboard: [[{ text: I18N.t(lang, 'of.open'), web_app: { url: `${appBase}/miniapp.html?apps=${encodeURIComponent(v.id)}` } }]] } })
      .then(() => { clientNotified = true; }, e => console.error('[OF] xabar:', e.message));
  }
  return { changed, clientNotified };
}

/** Mini App arizalari bilan bir xil shakl uchun "soxta ariza"lar (appsView shu bilan karta yig'adi) */
async function pseudoApps(client) {
  const rows = await Offer.find({ agencyId: client.agencyId, clientId: client.id }).sort({ createdAt: 1 }).lean();
  return rows.map(o => ({ id: o.id, vacancyId: o.vacancyId, candidateId: o.candidateId, offer: true, kind: o.kind || '',
    // ochilgan rezyume (seenAt) — ko'k "yangi" nuqtasiz, arizadagi 'seen' kabi
    state: o.state === 'picked' ? 'shortlisted' : o.state === 'declined' ? 'rejected' : o.seenAt ? 'seen' : 'new', createdAt: o.createdAt, shortlistId: o.shortlistId }));
}

/** Mijoz qarori: pick — tanlovga (HR qo'ng'iroq qiladi), reject — "Kerak emas". Atomik: ikki bosish ikki tanlov yaratmaydi */
async function decide({ client, offerId, action }) {
  const agencyId = client.agencyId;
  const o = await Offer.findOneAndUpdate({ agencyId, clientId: client.id, id: offerId, state: 'offered' },
    { $set: { state: action === 'pick' ? 'picked' : 'declined', decidedAt: new Date() } }, { new: true });
  if (!o) {
    const e = new Error(await Offer.exists({ agencyId, clientId: client.id, id: offerId }) ? 'Bu nomzod bo\'yicha qaror qabul qilingan' : 'Nomzod topilmadi');
    e.status = 400; throw e;
  }
  if (action !== 'pick') return { ok: true, state: 'rejected' };
  const v = await Vacancy.findOne({ agencyId, id: o.vacancyId }).lean();
  let sl = await Shortlist.findOne({ agencyId, clientId: client.id, vacancyId: o.vacancyId, status: { $ne: 'done' } });
  if (!sl) sl = await Shortlist.create({ id: uuidv4(), agencyId, clientId: client.id, vacancyId: o.vacancyId,
    summary: (v && v.title) || 'Agentlik taklifi', items: [], status: 'new' });
  if (!sl.items.some(i => i.candidateId === o.candidateId)) {
    sl.items.push({ candidateId: o.candidateId, state: 'selected' });
    sl.updatedAt = new Date();
    await sl.save();
  }
  await Offer.updateOne({ _id: o._id }, { $set: { shortlistId: sl.id } });
  await Candidate.updateOne({ restaurantId: agencyId, id: o.candidateId }, { $addToSet: { shownToClients: client.id } });
  // Agentlikka — kontakt bilan (nomzod ariza bermagan: unga xabar yo'q, HR o'zi qo'ng'iroq qiladi)
  try {
    const ag = await Restaurant.findOne({ id: agencyId }, 'telegram').lean();
    const chat = ag && ag.telegram && ag.telegram.adminChatId;
    const c = await Candidate.findOne({ restaurantId: agencyId, id: o.candidateId }, 'fullName phone desiredPosition publicCode').lean();
    if (chat && c) {
      await tg.sendMessage(tg.platformToken(), chat,
        `${client.isTest ? '🧪 SINOV · ' : '⭐ '}${client.name} ${o.kind === 'app' ? 'nomzodni tanladi' : 'qo\'shimcha nomzodni tanladi (bazadan)'}\nVakansiya: ${(v && v.title) || '—'}\n${'—'.repeat(22)}\n\n` +
        `${c.fullName || 'Nomsiz'} (${c.publicCode || '—'})\n${c.desiredPosition || ''}\n📞 ${c.phone || 'telefon yo\'q'}`,
        { reply_markup: require('./shortlist').cbKeyboard(sl.id, o.candidateId) });
    }
  } catch (e) { console.error('[OF] agentlik xabari:', e.message); }
  return { ok: true, state: 'shortlisted', shortlistId: sl.id };
}

module.exports = { isOfferId, setOffered, pseudoApps, decide };
