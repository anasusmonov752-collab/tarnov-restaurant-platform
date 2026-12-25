// ── TANLOV USTIDA AMALLAR ────────────────────────────────────
// Mijoz Mini App'da nomzodlarni tanlaydi -> siz nomzod bilan gaplashasiz
// -> rozi bo'lsa kontakt ochiladi va kredit yechiladi.
//
// Bu fayl AYNAN shu mantiqni saqlaydi, chunki uni IKKI joydan chaqiramiz:
//   1. sayt    — /api/shortlists/:id/reveal/:candidateId
//   2. Telegram — xabardagi inline tugma
// Mantiq ikkiga bo'linsa, bir kun bittasida kredit yechilmay qoladi.

const Shortlist = require('../models/Shortlist');
const Candidate = require('../models/Candidate');
const Client = require('../models/Client');
const credits = require('./credits');
const CreditLedger = require('../models/CreditLedger');
const tg = require('./telegram');
const pipeline = require('../data/pipeline');
const chat = require('./chat');
const contactView = require('./contactView');
const { isValidRole } = require('../data/roles');
const I18N = require('../../public/js/th-i18n');

const MANUAL_STATES = pipeline.AGENCY_STATES;

function isManualState(s) { return MANUAL_STATES.includes(s); }

// ── Nomzod holatini qo'lda o'zgartirish (agentlik tomoni) ──
async function setItemState({ agencyId, shortlistId, candidateId, state, reason = '', note = '' }) {
  if (!isManualState(state)) throw new Error('Holat noto\'g\'ri');
  if (reason && !pipeline.CAND_REASON_KEYS.includes(reason)) throw new Error('Sabab noto\'g\'ri');

  const set = {
    'items.$.state': state,
    'items.$.note': note,
    updatedAt: new Date()
  };
  // Sabab faqat rad etishda saqlanadi — boshqa holatga o'tganda
  // eski sabab osilib qolmasligi kerak.
  set['items.$.reason'] = state === 'candidate_no' ? reason : '';

  // Ochilgan va yakuniy holatlarni orqaga qaytarib bo'lmaydi: pul
  // harakatlangan yoki mijoz qaror qilgan, tarix buzilmasligi kerak.
  const locked = ['revealed', 'refunded', 'interview', 'hired', 'not_fit'];
  const sl = await Shortlist.findOneAndUpdate(
    {
      agencyId, id: shortlistId,
      items: { $elemMatch: { candidateId, state: { $nin: locked } } }
    },
    { $set: set },
    { new: true }
  );

  if (!sl) {
    const exists = await Shortlist.findOne({ agencyId, id: shortlistId, 'items.candidateId': candidateId });
    throw new Error(exists
      ? 'Bu bosqichdan keyin holatni o\'zgartirib bo\'lmaydi'
      : 'Tanlov yoki nomzod topilmadi');
  }
  await syncKanban(agencyId, candidateId, state);
  return sl;
}

// ── Kanbanni tanlov bo'yicha oldinga surish ──────────────────
// Tanlovda nomzod suhbatga chiqsa, kanbanda ham suhbatda bo'lishi kerak.
// Faqat OLDINGA: bir mijoz rad etsa, boshqasida erishilgan bosqich
// yo'qolmaydi.
//
// Yiqilsa throw qilmaydi — asosiy amal (kredit, holat) allaqachon
// bajarilgan, kanban esa ko'rsatma qatlam.
async function syncKanban(agencyId, candidateId, state) {
  const target = pipeline.STATE_TO_KANBAN[state];
  if (!target) return;

  try {
    const c = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'status').lean();
    if (!c || !pipeline.isForward(c.status, target)) return;

    const set = { status: target, statusChangedAt: new Date(), updatedAt: new Date() };
    // Ishga olindi — bu global fakt: boshqa mijozlarga ko'rsatmaymiz
    if (target === 'hired') {
      set.jobStatus = 'not_looking';
      set.jobStatusAt = new Date();
    }
    await Candidate.updateOne({ restaurantId: agencyId, id: candidateId }, { $set: set });
  } catch (e) {
    console.error('[SL] kanban sinxronlanmadi:', e.message);
  }
}

// ── Mijoz tomoni: suhbat / ishga olish / rad ──
// Faqat kontakt ochilgandan keyin mantiqiy — ochilmagan nomzodni
// suhbatga chaqirib bo'lmaydi, uning raqami mijozda yo'q.
async function setClientState({ agencyId, shortlistId, clientId, candidateId, state, reason = '', interviewAt = null,
  appBase = process.env.APP_URL || '' }) {
  if (!pipeline.CLIENT_STATES.includes(state)) throw new Error('Holat noto\'g\'ri');
  if (reason && !pipeline.CLIENT_REASON_KEYS.includes(reason)) throw new Error('Sabab noto\'g\'ri');

  const now = new Date();
  const set = { 'items.$.state': state, updatedAt: now };
  set['items.$.reason'] = state === 'not_fit' ? reason : '';

  if (state === 'interview') {
    const d = interviewAt ? new Date(interviewAt) : null;
    if (!d || isNaN(d.getTime())) throw new Error('Suhbat sanasi noto\'g\'ri');
    set['items.$.interviewAt'] = d;
  } else {
    set['items.$.decidedAt'] = now;
  }

  // Telegramda yo'q odamning qo'lda qo'yilgan vaqtini yana qo'lda o'zgartirish mumkin (Telegramdagisiniki — interviews.offer)
  const qayta = state === 'interview' && !require('./interviews').reachable(await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'tgChatId tgState').lean());
  // Oldingi holat: kontakt ochilgan yoki suhbat belgilangan bo'lishi
  // kerak. 'hired'/'not_fit' esa yakuniy — qayta o'zgartirilmaydi.
  // Mijoz hali ochilmagan (tanlab qo'yilgan, chaqirilmagan) nomzodni ham rad eta oladi: kredit yechilmagan (2026-12-25)
  const allowedFrom = state === 'interview' ? ['revealed'].concat(qayta ? ['interview'] : []) : ['revealed', 'interview'].concat(state === 'not_fit' && clientId ? pipeline.REVEALABLE_STATES : []);
  // clientId berilmasa — agentlik belgilayapti (mijoz telefonda aytgan,
  // Mini App'da bosmagan). Ilgari natijani faqat mijoz qo'ya olardi va
  // ko'p tanlov "kontakt ochilgan"da qotib qolardi (2026-10-20 audit).
  // Suhbatga kelmagan (kredit qaytgan, no_show) — "Qayta ishlash": qayta chaqirish (interview), mos kelmadi, ishga olish
  // mumkin (2026-12-04); kredit qaytgani o'zgarmaydi
  const filter = { agencyId, id: shortlistId,
    items: { $elemMatch: { candidateId, $or: [{ state: { $in: allowedFrom } }, { state: 'refunded', reason: { $in: contactView.REINVITE } }] } } };
  if (clientId) filter.clientId = clientId;
  const sl = await Shortlist.findOneAndUpdate(
    filter,
    { $set: set },
    { new: true }
  );

  if (!sl) throw new Error('Bu nomzod uchun hali kontakt ochilmagan yoki qaror qabul qilingan');
  await syncKanban(agencyId, candidateId, state);
  // Qaror suhbat natijasidan oldin bosilgan bo'lsa — suhbat ham yakunlanadi: "keldimi?" deb qayta so'ralmaydi, kelgusi
  // vaqti bekor bo'ladi (nomzod rad xabarini oladi). "Keldi" — 3 kundan keyin nomzoddan "ishga olishdimi?" so'raladi.
  if (qayta) await require('../models/Interview').updateMany({ agencyId, shortlistId, candidateId, status: { $in: ['offered', 'scheduled', 'confirmed'] } }, { $set: { status: 'cancelled', updatedAt: now } });
  if (state !== 'interview') {
    const Iv = require('../models/Interview'), q = { agencyId, shortlistId, candidateId };
    await Iv.updateMany({ ...q, status: { $in: ['scheduled', 'confirmed'] }, at: { $lte: now } },
      { $set: reason === 'no_show' ? { status: 'noshow', clientSaid: 'noshow', updatedAt: now } : { status: 'done', clientSaid: 'came', updatedAt: now } });
    await Iv.updateMany({ ...q, status: { $in: ['offered', 'scheduled', 'confirmed'] } }, { $set: { status: 'cancelled', updatedAt: now } });
  }
  // Ishga olindi — 1/7/30-kun kuzatuvi va kafolat (services/placements)
  if (state === 'hired') {
    await require('./placements').create({ agencyId, shortlistId, candidateId, hiredAt: now });
    await chargeHired(sl, candidateId);
  }
  // Mos kelmadi — nomzodga yumshoq xabar (ariza bosqichidagi rad bilan bir xil matn).
  // Ilgari suhbatdan keyingi rad nomzodga umuman yetmasdi. "Kelmadi" (no_show) —
  // bu yerda emas: o'zi bormagan odamga "boshqa nomzod tanlandi" deyish noto'g'ri.
  // Mijoz Mini App'i, panel natijasi, botdagi "Ishga olasizmi?" — hammasi shu nuqtadan.
  // 2-bosqich istisnolari (2026-12-15): nomzod o'zi rad etdi — kredit avtomatik qaytadi (nomzodga "boshqasi tanlandi"
  // deyilmaydi — o'zi rad etgan); profildagidek emas — agentlik tekshiradi va panelda qaytaradi (sabab: misrepresented)
  if (state === 'not_fit' && (reason === 'cand_refused' || reason === 'misrepresented')) {
    const cand = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'fullName publicCode phone').lean();
    const cl = await Client.findOne({ agencyId, id: sl.clientId }, 'name').lean();
    const who = `${(cand && (cand.fullName || cand.publicCode)) || '—'}${cand && cand.phone ? ' (' + cand.phone + ')' : ''}`;
    let note = '';
    if (reason === 'cand_refused') {
      const r = await refund({ agencyId, shortlistId, candidateId, reason: 'cand_refused' }).catch(e => ({ error: e.message }));
      note = r.error ? `kredit qaytmadi: ${r.error}` : 'kredit qaytarildi';
    } else {
      const back = await giveBack({ agencyId, shortlistId, candidateId, reason: 'not_hired' });
      note = (back.credited ? 'kredit qaytdi. ' : '') + 'TEKSHIRING: nomzod bilan gaplashing — profili yolg\'on bo\'lsa, to\'g\'rilang';
    }
    await require('./placements').adminSayPub(agencyId,
      `↩️ ${(cl && cl.name) || '—'}: ${who} — «${pipeline.reasonLabel(reason)}». ${note}.`).catch(() => {});
    return sl;
  }
  // Suhbatdan keyin olinmadi — kredit qaytadi (2026-12-23, Anas: "ishga qabul qilinmasa, kredit qaytadi")
  if (state === 'not_fit') await giveBack({ agencyId, shortlistId, candidateId, reason: reason === 'no_show' ? 'no_show' : 'not_hired' });
  if (state === 'not_fit' && reason !== 'no_show') {
    try {
      const cand = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }).lean();
      const vacancy = sl.vacancyId
        ? await require('../models/Vacancy').findOne({ agencyId, id: sl.vacancyId }, 'id title role shift ru').lean() : null;
      await require('./appLife').notify(cand, 'rejected', { vacancy, vacTitle: sl.summary || '', appBase });
    } catch (e) { console.error('[SL] rad xabari:', e.message); }
  }
  return sl;
}

// ── "Ishga oldim" xato bosilgan — bekor qilish (2026-12-06) ──
// Faqat 'hired' va undoDays ichida: 14 kun, hech kim tasdiqlamagan bo'lsa 90 (xato tuzatish; undan keyin — "Ketdi", placements.markLeft). Aslida nima bo'lgani —
// mijoz sababi (CLIENT_REASONS: no_show, other...). Kanban 'hired' dan qaytadi (isForward orqaga yurmaydi — shu yerda
// to'g'ridan-to'g'ri), nomzod yana "faol ish qidirmoqda". Rad xabari: paket ketgan bo'lsa — tuzatish xabarining o'zi
// yetadi (ikki xabar emas); paket ketmagan va sabab "kelmadi" emas — oddiy yumshoq rad (setClientState bilan bir xil).
// Ishga chiqqani hech kim tomonidan tasdiqlanmagan bo'lsa (na mijoz, na nomzod) — 14 kun emas, 90: odam ishga kelmagan, mijoz
// buni kechroq belgilayapti va undan boshqa yo'l yo'q edi (2026-12-25)
const UNDO_DAYS = 14, UNDO_DAYS_YOQ = 90;
const undoDays = pl => pl && (pl.clientOk || pl.candOk) ? UNDO_DAYS : UNDO_DAYS_YOQ;
const canUndo = (it, pl, now = new Date()) => it.state === 'hired' && !!it.decidedAt && now - new Date(it.decidedAt) <= undoDays(pl) * 864e5;
async function undoHire({ agencyId, shortlistId, clientId, candidateId, reason = 'other', appBase = process.env.APP_URL || '' }) {
  if (!pipeline.CLIENT_REASON_KEYS.includes(reason)) throw new Error('Sabab noto\'g\'ri');
  const now = new Date();
  const pl = await require('../models/Placement').findOne({ agencyId, shortlistId, candidateId }, 'hiredAt status replacedAt clientOk candOk').lean(), kun = undoDays(pl);
  const filter = { agencyId, id: shortlistId,
    items: { $elemMatch: { candidateId, state: 'hired', decidedAt: { $gte: new Date(now.getTime() - kun * 864e5) } } } };
  if (clientId) filter.clientId = clientId;
  const sl = await Shortlist.findOneAndUpdate(filter,
    { $set: { 'items.$.state': 'not_fit', 'items.$.reason': reason, 'items.$.decidedAt': now, updatedAt: now } }, { new: true });
  if (!sl) throw new Error('Bu nomzod ishga olingan holatda emas yoki ' + kun + ' kundan oshgan');
  const c = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }).lean();
  if (c && c.status === 'hired') {
    await Candidate.updateOne({ restaurantId: agencyId, id: candidateId }, { $set: {
      status: reason === 'no_show' ? 'phone' : 'interview', statusChangedAt: now,
      jobStatus: 'active', jobStatusAt: now, updatedAt: now } });
  }
  const r = await require('./placements').cancel({ agencyId, shortlistId, candidateId });
  // Aslida olinmagan — kredit qaytadi. Kafolat bilan qaytgan bo'lsa — ikkinchi marta emas; 3 kundan keyin bitim yopilgan,
  // "xato bosdim" deyilsa agentlik hal qiladi
  if (!(pl && (pl.replacedAt || pl.status === 'left'))) {
    if (!pl || now - new Date(pl.hiredAt) <= 3 * 864e5) await giveBack({ agencyId, shortlistId, candidateId, reason: 'not_hired' });
    else await require('./placements').adminSayPub(agencyId,
      `⚠️ ${(c && (c.fullName || c.publicCode)) || '—'}: mijoz «ishga oldim»ni 3 kundan keyin bekor qildi — kredit avtomatik QAYTMADI. Nomzoddan so'rang, rost bo'lsa panelda qaytaring.`).catch(() => {});
  }
  if (!r.packSent && !['no_show', 'cand_refused'].includes(reason) && c) {
    try {
      const vacancy = sl.vacancyId
        ? await require('../models/Vacancy').findOne({ agencyId, id: sl.vacancyId }, 'id title role shift ru').lean() : null;
      await require('./appLife').notify(c, 'rejected', { vacancy, vacTitle: sl.summary || '', appBase });
    } catch (e) { console.error('[SL] rad xabari:', e.message); }
  }
  return { sl, told: r.told };
}

// ── Kontaktni mijozga ochish (-1 kredit) ──
//
// Tartib muhim:
//   1. nomzodni atomik "band qilamiz" (ikki parallel so'rov ikki marta
//      yechmasin)
//   2. kredit yechamiz
//   3. yechilmasa — bandlikni bekor qilamiz
//   4. mijozga xabar yuboramiz (bu bosqich yiqilsa ham ochilgan holda qoladi:
//      kontakt kabinetda ko'rinadi, kredit bekorga ketmaydi)
// viaApplication — mijoz arizadan o'zi ochdi (services/applyReveal.js).
// Oqim bir xil, faqat xabarlar matni boshqa: agentlik nomzod bilan
// gaplashmagan, nomzod o'zi ariza bergan.
// Sinov mijozi (admin test rejimi) faqat sinov nomzodining kontaktini ochadi:
// aks holda haqiqiy odamga "kontaktingiz ochildi" boradi, ismi va telefoni
// sinov uchun ochilib ketadi. Holat o'zgarishidan va kredit yechilishidan OLDIN.
const TEST_REVEAL_ERR = 'Sinov rejimi: haqiqiy nomzodning kontakti ochilmaydi';
async function guardTestReveal(agencyId, shortlistId, candidateId) {
  const sl = await Shortlist.findOne({ agencyId, id: shortlistId }, 'clientId').lean();
  if (!sl) return;
  const cl = await Client.findOne({ agencyId, id: sl.clientId }, 'isTest').lean();
  const cand = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'isTest').lean();
  if (cl && cl.isTest && (!cand || !cand.isTest)) throw Object.assign(new Error(TEST_REVEAL_ERR), { status: 400 });
  // Teskarisi ham: HAQIQIY mijoz sinov nomzodi uchun kredit to'lamasin (panelda adashib qo'shilsa)
  if (cl && !cl.isTest && cand && cand.isTest) {
    throw Object.assign(new Error('Bu sinov nomzodi — haqiqiy mijozga ochilmaydi'), { status: 400 });
  }
}

// quiet — mijoz va nomzodga alohida "kontakt ochildi" xabari ketmaydi: agentlik suhbatni o'zi
// belgilayapti (interviews.agencySchedule), kontakt va vaqt BITTA xabarda boradi
// again — suhbatga kelmagan yoki mijoz bekor qilgan (kredit qaytgan) nomzod qayta chaqirilyapti: kredit yana yechiladi.
async function reveal({ agencyId, shortlistId, candidateId, appBase = '', viaApplication = false, quiet = false, again = false }) {
  const now = new Date();
  await guardTestReveal(agencyId, shortlistId, candidateId);

  // Oldingi holatni band qilishdan OLDIN o'qiymiz — kredit yetmay qolsa
  // aynan shu holatga qaytaramiz. Qattiq 'candidate_ok' yozsak, 'selected'
  // dan ochishga urinilganda holat noto'g'ri o'zgarib qolardi.
  const before = await Shortlist.findOne(
    { agencyId, id: shortlistId, 'items.candidateId': candidateId },
    { 'items.$': 1 }
  ).lean();
  const prev = (before && before.items && before.items[0]) || {};
  const prevState = prev.state || 'candidate_ok';

  // Kompaniyaning o'z arizachisi (contactView.ownIds) — kredit yechilmaydi, telefon ham ochiq
  const slOwner = await Shortlist.findOne({ agencyId, id: shortlistId }, 'clientId').lean();
  const own = !!slOwner && (await contactView.ownIds({ agencyId, clientId: slOwner.clientId, candidateIds: [candidateId] })).has(candidateId);

  const claimed = await Shortlist.findOneAndUpdate(
    {
      agencyId, id: shortlistId,
      items: { $elemMatch: { candidateId, $or: [{ state: { $in: pipeline.REVEALABLE_STATES } },
        ...(again ? [{ state: 'refunded', reason: { $in: contactView.REINVITE } }] : [])] } }
    },
    { $set: { 'items.$.state': 'revealed', 'items.$.revealedAt': now, 'items.$.phoneClosed': !own, 'items.$.own': own,
      'items.$.reason': '', 'items.$.refundedAt': null, updatedAt: now } },
    { new: true }
  );

  // Band qilib bo'lmadi — yo allaqachon ochilgan, yo umuman yo'q
  if (!claimed) {
    const sl = await Shortlist.findOne({ agencyId, id: shortlistId, 'items.candidateId': candidateId });
    if (!sl) throw new Error('Tanlov yoki nomzod topilmadi');

    const it = (sl.items || []).find(x => x.candidateId === candidateId);
    const st = (it && it.state) || '';

    // Nomzod bosh tortgan — ochadigan narsa yo'q. Avval bu holatdan ham
    // ochilib, kredit bekorga yechilardi.
    if (st === 'candidate_no') {
      throw new Error('Nomzod bu ishdan bosh tortgan — kontakt ochilmaydi');
    }
    // Ochilgan yoki undan keyingi holat (interview/hired/not_fit/refunded):
    // takroriy bosish. Pul yechilmaydi va mijozning qarori saqlanadi.
    return { already: true, shortlist: sl, state: st };
  }

  // Shu mijoz bu nomzodni BOSHQA tanlovda allaqachon ochgan — kontakt
  // uning qo'lida, ikkinchi marta kredit yechilmaydi. Bo'lardi: nomzod
  // yangi qidiruvda yana chiqib tanlanadi; arizadan ochishda ikki bosish
  // ikkita tanlov yaratadi (2026-10-20 auditda topildi). Bu tanlovda
  // ham ochilgan bo'lib qoladi; xabar va chat qayta yuborilmaydi.
  // FAQAT haqiqatan pul yechilgan ochilish hisoblanadi (jurnalda 'reveal'): bir vaqtda
  // kelgan ikki so'rov bir-birining hali to'lanmagan bandligini ko'rib, ikkalasi ham
  // bepul ochib yuborardi (2026-11-20 tekshiruvi).
  // 2026-12-23: faqat HALI YAKUNLANMAGAN bitim (suhbat kutilyapti) hisoblanadi. Olinmagan — kredit qaytgan, olingan —
  // o'sha ish uchun to'langan: yangi chaqiruv yangi bitim.
  const priorIds = (await contactView.openPairs({ agencyId, clientId: claimed.clientId, candidateId }))
    .filter(p => p.shortlistId !== shortlistId && ['revealed', 'interview'].includes(p.state)).map(p => p.shortlistId);
  const prior = priorIds.length ? await CreditLedger.exists({
    agencyId, clientId: claimed.clientId, candidateId, reason: 'reveal', shortlistId: { $in: priorIds }
  }) : null;
  if (prior) {
    await syncKanban(agencyId, candidateId, 'revealed');
    return { already: true, shortlist: claimed, state: 'revealed', openedBefore: true };
  }

  let balance;
  try {
    // VIP (services/vip): shu oy "keldi" soni cap dan kam — ochish bepul (jurnalda delta 0)
    const cl0 = await Client.findOne({ agencyId, id: claimed.clientId }, 'id agencyId credits vip').lean();
    const vs = own ? null : await require('./vip').state(cl0);
    const r = own ? await require('./vip').revealFree({ agencyId, clientId: claimed.clientId, shortlistId, candidateId, balance: cl0.credits, note: 'O\'z arizachisi' })
      : vs.free ? await require('./vip').revealFree({ agencyId, clientId: claimed.clientId, shortlistId, candidateId, balance: cl0.credits })
      : await credits.chargeItem({ agencyId, clientId: claimed.clientId, shortlistId, candidateId });
    balance = r.balance;
  } catch (e) {
    // Kredit yetmadi — bandlikni qaytaramiz, aks holda nomzod "ochilgan"
    // bo'lib qoladi-yu, mijoz uni ko'rmaydi.
    await Shortlist.updateOne(
      { agencyId, id: shortlistId, 'items.candidateId': candidateId },
      { $set: { 'items.$.state': prevState, 'items.$.revealedAt': prev.revealedAt || null, 'items.$.phoneClosed': !!prev.phoneClosed,
        'items.$.reason': prev.reason || '', 'items.$.refundedAt': prev.refundedAt || null } }
    );
    throw e;
  }

  const cand = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }).lean();
  const client = await Client.findOne({ agencyId, id: claimed.clientId }).lean();
  if (!quiet) await notifyClient({ agencyId, clientId: claimed.clientId, cand, balance, viaApplication, appBase });

  // Suhbat ochish va nomzodga xabar — ikkalasi yiqilsa ham jim o'tadi:
  // kredit yechilgan, kontakt mijozda. Bular ustiga qo'shimcha qatlam.
  try {
    await chat.onReveal({
      agencyId, clientId: claimed.clientId, candidateId, shortlistId,
      clientName: client && client.name, publicCode: cand && cand.publicCode
    });
  } catch (e) { console.error('[SL] suhbat ochilmadi:', e.message); }

  if (!quiet) await notifyCandidate({ cand, clientName: client && client.name, appBase, viaApplication });
  await syncKanban(agencyId, candidateId, 'revealed');
  // Kredit kam qoldi — tarif taklifi (davrda bir marta). Agentlik yo'lida (quiet) yo'q: bepul 3 tadan
  // birinchisidayoq "tarifni yangilang" mijozni qo'rqitadi; balans tugasa panel aytadi, tarifni HR gaplashadi
  if (!quiet) await require('./billing').lowBalance({ agencyId, clientId: claimed.clientId, balance, appBase })
    .catch(e => console.error('[SL] kam balans:', e.message));

  return { already: false, shortlist: claimed, balance, candidate: cand, prevState };
}

// ── Kreditni qaytarish (+1) ──
// Kafolat: ishlamaydigan kontakt uchun mijoz to'lamaydi. Ilgari
// 'refunded' holati kodda o'qilardi, lekin hech qayerda qo'yilmasdi —
// qaytarishning yagona yo'li "qo'lda +1" edi va nomzod "ochilgan"
// bo'lib qolardi (2026-10-20 auditda topildi).
//   1. holatni atomik 'refunded' ga o'tkazamiz (ikki bosish ikki kredit
//      qaytarmasin; refunded — yakuniy, qayta ochilmaydi)
//   2. shu element uchun haqiqatan kredit yechilgan bo'lsa — +1. Boshqa
//      tanlovda ochilgani uchun bepul ochilgan bo'lsa (openedBefore) —
//      qaytariladigan pul yo'q
//   3. kredit qaytmasa — holat avvalgisiga qaytadi
async function refund({ agencyId, shortlistId, candidateId, reason }) {
  if (!pipeline.REFUND_REASON_KEYS.includes(reason)) throw new Error('Qaytarish sababini tanlang');
  const now = new Date();
  const before = await Shortlist.findOneAndUpdate(
    { agencyId, id: shortlistId,
      items: { $elemMatch: { candidateId, state: { $in: pipeline.REFUNDABLE_STATES } } } },
    { $set: { 'items.$.state': 'refunded', 'items.$.refundedAt': now, 'items.$.reason': reason, updatedAt: now } },
    { new: false }
  ).lean();

  if (!before) {
    const sl = await Shortlist.findOne({ agencyId, id: shortlistId, 'items.candidateId': candidateId }).lean();
    if (!sl) throw new Error('Tanlov yoki nomzod topilmadi');
    const st = ((sl.items || []).find(x => x.candidateId === candidateId) || {}).state;
    if (st === 'refunded') return { already: true };
    if (st === 'hired') throw new Error('Ishga olingan nomzod uchun kredit qaytarilmaydi');
    throw new Error('Kontakt ochilmagan — qaytaradigan kredit yo\'q');
  }
  const prev = (before.items.find(x => x.candidateId === candidateId) || {});

  // Yechilgan bo'lsagina qaytadi: qayta chaqirilganda yana yechiladi va yana qaytishi mumkin (credits.isPaid)
  // VIP bepul ochgan (delta 0) — qaytaradigan kredit yo'q
  const charged = await credits.isPaid({ agencyId, shortlistId, candidateId });
  let balance = null;
  if (charged) {
    try {
      const r = await credits.returnItem({ agencyId, clientId: before.clientId, shortlistId, candidateId,
        note: pipeline.reasonLabel(reason) });
      balance = r.balance;
    } catch (e) {
      await Shortlist.updateOne({ agencyId, id: shortlistId, 'items.candidateId': candidateId },
        { $set: { 'items.$.state': prev.state, 'items.$.refundedAt': null, 'items.$.reason': prev.reason || '' } });
      throw e;
    }
    // Shu to'lov tufayli BOSHQA tanlovlarda bepul ochilgan nusxalar ham yopiladi — aks holda
    // kredit qaytgach kontakt, chat va rezyume mijozda tekin qolardi
    await Shortlist.updateMany(
      { agencyId, clientId: before.clientId, id: { $ne: shortlistId },
        items: { $elemMatch: { candidateId, state: { $in: pipeline.REFUNDABLE_STATES } } } },
      { $set: { 'items.$[it].state': 'refunded', 'items.$[it].refundedAt': now, 'items.$[it].reason': reason, updatedAt: now } },
      { arrayFilters: [{ 'it.candidateId': candidateId, 'it.state': { $in: pipeline.REFUNDABLE_STATES } }] }
    );
  }

  if (charged) await sayReturned({ agencyId, clientId: before.clientId, candidateId, reason, balance });
  return { already: false, credited: !!charged, balance };
}

// Mijozga — o'z tilida, ism bilan (mijoz uni ko'rgan). Yiqilsa jim: kredit qaytgan, kabinetda ko'rinadi.
async function sayReturned({ agencyId, clientId, candidateId, reason, balance }) {
  try {
    const client = await Client.findOne({ agencyId, id: clientId }).lean();
    if (!client || !client.tgChatId) return;
    const cand = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'publicCode fullName').lean();
    const T = (k, v) => I18N.t(I18N.resolve(client.lang, client.tgLang), k, v);
    await tg.sendMessage(tg.platformToken(), client.tgChatId, [
      T('nc.refunded', { code: (cand && (cand.fullName || cand.publicCode)) || '' }),
      T('nc.refundWhy', { r: T('refund.' + reason) }),
      '', T('nc.balance', { n: balance })
    ].join('\n'));
  } catch (e) { console.error('[SL] qaytarish xabari ketmadi:', e.message); }
}

/**
 * Suhbatdan keyin ishga olinmadi — kredit qaytadi, holat "mos kelmadi" bo'lib QOLADI (tarix, sabab, ism).
 * Faqat yangi qoidadagi (telefoni yopiq) element: raqami eski tartibda ochilganlar o'sha shartda qoladi, aks holda eski
 * ro'yxatni "mos kelmadi" qilib chiqib, ishlatilgan kontaktlarni qaytarib olish mumkin bo'lardi.
 * Takror xavfsiz: refundedAt atomik.
 */
async function giveBack({ agencyId, shortlistId, candidateId, reason }) {
  const q = { agencyId, id: shortlistId };
  const own = await Shortlist.findOneAndUpdate(
    { ...q, items: { $elemMatch: { candidateId, state: 'not_fit', phoneClosed: true, refundedAt: null } } },
    { $set: { 'items.$.refundedAt': new Date() } }, { new: true }).lean();
  if (!own) return { credited: false };
  try {
    if (!await credits.isPaid({ agencyId, shortlistId, candidateId })) return { credited: false };   // VIP yoki boshqa tanlovda to'langan
    const r = await credits.returnItem({ agencyId, clientId: own.clientId, shortlistId, candidateId, note: pipeline.reasonLabel(reason) });
    await sayReturned({ agencyId, clientId: own.clientId, candidateId, reason, balance: r.balance });
    return { credited: true, balance: r.balance };
  } catch (e) {
    // Qaytmadi — belgi olinadi va jamoa biladi: "olmasangiz qaytadi" va'dasi jimgina buzilmasin
    await Shortlist.updateOne({ ...q, 'items.candidateId': candidateId }, { $set: { 'items.$.refundedAt': null } });
    console.error('[SL] olinmagan nomzod krediti qaytmadi:', e.message);
    await require('./placements').adminSayPub(agencyId, `⚠️ Kredit qaytmadi (ishga olinmagan nomzod): ${e.message}. Panelda qo'lda qaytaring.`).catch(() => {});
    return { credited: false, error: e.message };
  }
}

/**
 * Ishga olindi, lekin kredit bu vaqtda qaytgan (avval "kelmadi" deyilgan, keyin keldi) — ishga olingan xodim uchun
 * to'lanadi. Balans yetmasa — qaror to'xtatilmaydi, jamoa biladi. Yangi qoidadagi (telefoni yopiq) elementlarga.
 */
async function chargeHired(sl, candidateId) {
  const it = (sl.items || []).find(x => x.candidateId === candidateId);
  if (!it || !it.phoneClosed || !it.refundedAt) return;
  const { agencyId, clientId, id: shortlistId } = sl;
  try {
    if (await credits.isPaid({ agencyId, shortlistId, candidateId })) return;
    const cl = await Client.findOne({ agencyId, id: clientId }, 'id agencyId credits vip').lean();
    if ((await require('./vip').state(cl)).free) return;
    await credits.chargeItem({ agencyId, clientId, shortlistId, candidateId, note: 'Ishga olindi' });
    await Shortlist.updateOne({ agencyId, id: shortlistId, 'items.candidateId': candidateId }, { $set: { 'items.$.refundedAt': null } });
  } catch (e) {
    await require('./placements').adminSayPub(agencyId, `⚠️ Ishga olingan nomzod uchun kredit yechilmadi: ${e.message}. Panelda tekshiring.`).catch(() => {});
  }
}

// ── Ochilgan kontaktni mijozga yuborish ──
// Yiqilsa throw qilmaydi: kontakt ochilgan, kredit yechilgan — xabar
// ketmagani butun amalni bekor qilishga asos emas.
async function notifyClient({ agencyId, clientId, cand, balance, viaApplication = false, appBase = '' }) {
  try {
    const client = await Client.findOne({ agencyId, id: clientId }).lean();
    if (!client || !client.tgChatId || !cand) return;
    // Mijoz tilida (tanlagan yoki Telegram tili)
    const lang = I18N.resolve(client.lang, client.tgLang);
    const T = (k, v) => I18N.t(lang, k, v);
    // Lavozim — rol bo'yicha bir xil (Mini App kabi), xom rezyume matni emas
    const position = isValidRole(cand.role) ? T('role.' + cand.role) : (cand.desiredPosition || '');

    // 2026-12-03 (Anas: "Kontakt ochildi — ikkala tomon ham tushunmaydi"): mijozga — kim, telefon va KEYINGI QADAM
    // (suhbatga chaqirish — TalentHub nomzod bilan kelishadi), tugma to'g'ri shu nomzod sahifasiga
    const lines = [
      T('nc.opened2', { n: cand.fullName || T('nc.noName') }),
      [position, cand.publicCode || ''].filter(Boolean).join(' · ')
    ];
    // Arizadan ochilganda agentlik nomzod bilan gaplashmagan — yolg'on "biz gaplashdik" demaymiz
    lines.push('', T(viaApplication ? 'nc.viaApp' : 'nc.viaAgency'), '', T('nc.next'), '', T('nc.balance', { n: balance }));
    const base = String(appBase || process.env.APP_URL || '').replace(/\/+$/, '');
    const opts = base ? { reply_markup: { inline_keyboard: [[
      { text: T('nc.btnIv'), web_app: { url: `${base}/miniapp.html?open=cand&c=${encodeURIComponent(cand.id)}` } }
    ]] } } : {};
    await tg.sendMessage(tg.platformToken(), client.tgChatId, lines.join('\n'), opts);
  } catch (e) {
    console.error('[SL] mijozga kontakt xabari ketmadi:', e.message);
  }
}

// ── Kontakt ochilganini NOMZODGA bildirish ──
// Ilgari nomzod hech narsa bilmasdi: mijozda uning telefoni bor edi,
// o'zi esa kim qo'ng'iroq qilishini bilmasdi. Kontakt ochilish payti —
// o'zaro tanishtirish payti, shuning uchun restoran nomini aytamiz.
//
// Yiqilsa throw qilmaydi — kredit allaqachon yechilgan.
async function notifyCandidate({ cand, clientName, appBase, viaApplication = false }) {
  try {
    if (!cand || !cand.tgChatId) return;
    // 2026-12-03 (Anas): "kontaktingizni oldi" — nomzod tushunmasdi. Endi: kim, nima bo'ldi (arizani ko'rib chiqdi,
    // tanishmoqchi), keyingi qadam (suhbat — vaqtni kelishamiz, telefon yoqiq bo'lsin), yozish yo'li. Nomzod tilida.
    const L = I18N.resolve(cand.lang, cand.tgLang);
    const T = (k, v) => I18N.t(L, k, v);
    const who = clientName || T('ncK.emp');
    const lines = [T(viaApplication ? 'ncK.app' : 'ncK.base', { c: who }), '', T('ncK.next'), '', T('ncK.chat')];
    const base = String(appBase || process.env.APP_URL || '').replace(/\/+$/, '');
    const opts = base ? { reply_markup: { inline_keyboard: [[
      { text: T('ncK.btn'), web_app: { url: `${base}/profil.html#chat` } }
    ]]}} : {};
    await tg.sendMessage(tg.platformToken(), cand.tgChatId, lines.join('\n'), opts);
  } catch (e) {
    console.error('[SL] nomzodga xabar ketmadi:', e.message);
  }
}

// ── Telegram inline tugma formati ────────────────────────────
// callback_data 64 baytdan oshmasligi kerak, UUID esa 36 ta belgi —
// ikkitasi sig'maydi. Har ikkalasining birinchi 8 belgisini yuboramiz,
// prefiks bo'yicha topamiz. 8 ta hex = 4 mlrd variant, bitta agentlik
// ichida to'qnashuv amalda bo'lmaydi.
//
//   r:<sl8>:<c8>  — kontaktni och (-1 kredit)
//   n:<sl8>:<c8>  — nomzod rozi emas (kredit yechilmaydi)
//
// Format shu yerda turadi: uni yuboruvchi (miniapp) va qabul qiluvchi
// (telegram webhook) alohida fayllarda, ikki joyda yozilsa ajralib ketadi.
const CB_RE = /^([rn]):([0-9a-f]{8}):([0-9a-f]{8})$/;

function cbData(action, shortlistId, candidateId) {
  return `${action}:${shortlistId.slice(0, 8)}:${candidateId.slice(0, 8)}`;
}

function parseCb(data) {
  const m = CB_RE.exec(String(data || ''));
  return m ? { action: m[1], sl8: m[2], c8: m[3] } : null;
}

// Nomzod kartasi uchun tugmalar
function cbKeyboard(shortlistId, candidateId) {
  return { inline_keyboard: [[
    { text: '✅ Rozi (1 kredit)', callback_data: cbData('r', shortlistId, candidateId) },
    { text: '❌ Yo\'q',          callback_data: cbData('n', shortlistId, candidateId) }
  ]]};
}

module.exports = {
  setItemState, setClientState, undoHire, canUndo, reveal, refund, giveBack, notifyClient, notifyCandidate,
  MANUAL_STATES, isManualState,
  cbData, parseCb, cbKeyboard
};
