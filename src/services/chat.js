// ── SUHBAT XIZMATI ───────────────────────────────────────────
// Mijoz<->nomzod va mijoz<->agentlik yozishmalari.
//
// Agentlik<->nomzod BU YERDA EMAS — u botRelay/BotMessage'da qoladi
// (Telegram reply plumbing'i bilan). Inbox ikkala manbani qo'shib
// ko'rsatadi.

const { v4: uuidv4 } = require('uuid');
const ChatThread = require('../models/ChatThread');
const ChatMessage = require('../models/ChatMessage');
const BotMessage = require('../models/BotMessage');
const Shortlist = require('../models/Shortlist');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');

const PREVIEW = 120;   // ro'yxatda ko'rinadigan qism

// ── Thread topish yoki ochish ────────────────────────────────
// Poyga xavfsiz: unikal indeks (agencyId+clientId+candidateId+kind)
// ikkinchi threadni yaratishga yo'l qo'ymaydi, E11000 bo'lsa mavjudini
// o'qiymiz.
async function ensureThread({ agencyId, clientId, candidateId = '', shortlistId = '', kind }) {
  const q = { agencyId, clientId, kind };
  if (kind === 'cc') q.candidateId = candidateId;

  const found = await ChatThread.findOne(q);
  if (found) return found;

  try {
    return await ChatThread.create({
      id: uuidv4(), agencyId, kind, clientId,
      candidateId: kind === 'cc' ? candidateId : '',
      shortlistId
    });
  } catch (e) {
    if (e && e.code === 11000) return await ChatThread.findOne(q);
    throw e;
  }
}

// ── Xabar qo'yish ────────────────────────────────────────────
// `from` kim yozganini bildiradi. O'qilmaganlar hisobi faqat BOSHQA
// tomonlarga oshadi — o'z xabaringiz sizga o'qilmagan bo'lib ko'rinmaydi.
async function post({ agencyId, threadId, from, text, kind = 'text', appBase = '' }) {
  let clean = String(text || '').trim().slice(0, 4000);
  if (!clean) throw new Error('Xabar bo\'sh');
  // Telefon ishga olingandagina ochiladi (contactView.phoneOpen) — chat orqali ham o'tib ketmasin (services/ask bilan bir qoida)
  if (from === 'client' || from === 'candidate') {
    const t0 = await ChatThread.findOne({ agencyId, id: threadId }, 'kind clientId candidateId').lean();
    if (t0 && t0.kind === 'cc' && !await require('./contactView').isPhoneOpen({ agencyId, clientId: t0.clientId, candidateId: t0.candidateId }))
      clean = require('./anonymize').hideContacts(clean);
  }

  const msg = await ChatMessage.create({
    id: uuidv4(), agencyId, threadId, from, kind, text: clean
  });

  const inc = {};
  if (from !== 'client')    inc.unreadClient = 1;
  if (from !== 'candidate') inc.unreadCandidate = 1;
  // Tizim xabari sizga "o'qilmagan" bo'lib chiqmasin — siz uni o'zingiz
  // keltirib chiqargansiz (kontakt ochish va h.k.)
  if (from !== 'agency' && from !== 'system') inc.unreadAgency = 1;

  const th = await ChatThread.findOneAndUpdate({ agencyId, id: threadId }, {
    $set: {
      lastMsgAt: msg.createdAt,
      lastMsgText: clean.slice(0, PREVIEW),
      lastMsgFrom: from,
      updatedAt: new Date()
    },
    $inc: inc
  }, { new: true });

  // Push — qarshi tomon Mini App'ni ochiq tutmaydi
  if (th && await pushNotify({ agencyId, th, from, text: clean, appBase })) {
    await ChatMessage.updateOne({ agencyId, id: msg.id }, { $set: { tgPushedAt: new Date() } });
  }

  return msg;
}


// ── TELEGRAM BILDIRISHNOMASI ─────────────────────────────────
// Mini App doim ochiq turmaydi va o'z push'i YO'Q. Bildirishnoma
// bo'lmasa odam yozadi, javob ko'rmaydi va chatni tashlab ketadi —
// keyin telefonga qaytadi. Shuning uchun har xabar bot orqali
// qarshi tomonga ham boradi.
//
// Yiqilsa jim o'tadi: xabar bazaga allaqachon yozilgan.
async function pushNotify({ agencyId, th, from, text, appBase }) {
  try {
    const token = tg.platformToken();
    if (!token || !appBase) return;

    const cut = String(text || '').slice(0, 140);
    const targets = [];

    // Kimga boradi: yozgan tomondan BOSHQASIGA.
    // 'system' uchun push yo'q — reveal o'z xabarlarini allaqachon
    // yuborgan, ikkinchisi takror bo'lardi.
    if (from === 'system') return;

    // lang — qabul qiluvchining tili. Mijoz — Client.lang/tgLang; nomzod
    // kabineti hali o'zbekcha, shuning uchun nomzodga 'uz'.
    if (from !== 'client') {
      // Asosiy akkaunt + jamoa a'zolari (Client.chatsOf)
      const cl = await Client.findOne({ agencyId, id: th.clientId }, 'tgChatId tgTeam lang tgLang').lean();
      Client.chatsOf(cl).forEach(chatId => targets.push({ chatId, url: appBase + '/miniapp.html?tab=chat',
        lang: I18N.resolve(cl.lang, cl.tgLang) }));
    }
    if (from !== 'candidate' && th.kind === 'cc' && th.candidateId) {
      const cd = await Candidate.findOne({ restaurantId: agencyId, id: th.candidateId }, 'tgChatId lang tgLang').lean();
      const cl = from === 'client' ? await Client.findOne({ agencyId, id: th.clientId }, 'name').lean() : null;
      if (cd && cd.tgChatId) targets.push({ chatId: cd.tgChatId, url: appBase + '/profil.html#chat=' + encodeURIComponent(th.clientId), lang: I18N.resolve(cd.lang, cd.tgLang),
        cand: true, who: (cl && cl.name) || '' });
    }
    if (!targets.length) return;

    await Promise.all(targets.map(t => {
      const label = from === 'agency' ? 'TalentHub' : I18N.t(t.lang, 'push.new');
      // Nomzodga: kim yozdi va javobni botning o'zida yozsa ham yetadi (telegram.js -> routeCandidateReply)
      const body = t.cand && t.who ? `💬 ${I18N.t(t.lang, 'push.fromC', { c: t.who })}\n\n${cut}\n\n${I18N.t(t.lang, 'push.replyHere')}` : `💬 ${label}\n\n${cut}`;
      return tg.sendMessage(token, t.chatId, body, {
        reply_markup: { inline_keyboard: [[{ text: I18N.t(t.lang, 'push.open'), web_app: { url: t.url } }]] }
      }).catch(e => console.error('[CHAT] push:', e.message));
    }));
    return true;
  } catch (e) {
    console.error('[CHAT] push umuman ketmadi:', e.message);
  }
}

// ── O'qildi deb belgilash ────────────────────────────────────
async function markRead({ agencyId, threadId, side }) {
  const field = { client: 'unreadClient', candidate: 'unreadCandidate', agency: 'unreadAgency' }[side];
  if (!field) return;
  const at = { client: 'readClientAt', candidate: 'readCandidateAt', agency: 'readAgencyAt' }[side];
  await ChatThread.updateOne({ agencyId, id: threadId }, { $set: { [field]: 0, [at]: new Date() } });
}

// Xabarni kim o'qishi kerak: cc — mijoz <-> nomzod, ca — mijoz <-> agentlik. Agentlikning cc'dagi xabari — belgisiz.
// Telegram botga "o'qildi" demaydi: ✓✓ — qabul qiluvchi suhbatni ILOVADA (Mini App / kabinet / panel) ochgani.
function readerAt(th, from) {
  if (!th) return undefined;
  if (th.kind === 'cc') return from === 'client' ? th.readCandidateAt : from === 'candidate' ? th.readClientAt : undefined;
  return from === 'client' ? th.readAgencyAt : from === 'agency' ? th.readClientAt : undefined;
}

// ── Kontakt ochilganda ───────────────────────────────────────
// Suhbatni ochadi va BITTA tizim xabarini qo'yadi. Ikki tomonga ikki
// xil matn yozmaymiz: thread bitta, ikkalasi bir xil narsani ko'radi —
// shunda nizoda "menga boshqacha ko'rsatilgan" degan gap chiqmaydi.
//
// Tizim xabari ataylab 'system' — uni tomonlardan biri yozgandek
// ko'rsatish yozishmani dalil sifatida ishlatishni buzardi.
async function onReveal({ agencyId, clientId, candidateId, shortlistId, clientName, publicCode }) {
  const th = await ensureThread({ agencyId, clientId, candidateId, shortlistId, kind: 'cc' });
  await post({
    agencyId, threadId: th.id, from: 'system', kind: 'system',
    text: `Kontakt ochildi — «${clientName || 'Mijoz'}» va ${publicCode || 'nomzod'} endi bevosita yozisha oladi.`
  });
  return th;
}



// ── Eski ochilgan kontaktlarga suhbat ────────────────────────
// Chat kontakt ochish oqimidan KEYIN qo'shildi: ungacha ochilgan
// kontaktlarda thread yo'q va mijoz ularni inboxda ko'rmaydi.
//
// Migratsiya skripti o'rniga inbox ochilganda to'ldirib boramiz —
// o'zini o'zi tuzatadi va kelajakda ham (reveal yiqilib thread
// ochilmay qolsa) bo'shliq qolmaydi. ensureThread idempotent.
async function backfill({ agencyId, clientId = '', candidateId = '' }) {
  const q = { agencyId };
  if (clientId) q.clientId = clientId;
  if (candidateId) q['items.candidateId'] = candidateId;

  const rows = await Shortlist.find(q, 'id clientId items').limit(200).lean();
  const want = [];
  for (const s of rows) {
    for (const it of (s.items || [])) {
      // "Ochilgan" ta'rifi YAGONA (contactView.isOpen): to'lanmagan yoki qaytarilgan — suhbat yo'q
      if (!require('./contactView').isOpen(it)) continue;
      if (candidateId && it.candidateId !== candidateId) continue;
      want.push({ clientId: s.clientId, candidateId: it.candidateId, shortlistId: s.id });
    }
  }
  if (!want.length) return;
  // Bor suhbatlar BITTA so'rovda — ilgari har ochilgan kontakt uchun alohida findOne (inbox
  // har ochilishda yuzlab so'rov). Faqat yo'qlari yaratiladi.
  const have = await ChatThread.find({ agencyId, kind: 'cc', candidateId: { $in: [...new Set(want.map(w => w.candidateId))] } },
    'clientId candidateId').lean();
  const has = new Set(have.map(t => t.clientId + '|' + t.candidateId));
  for (const w of want) {
    const k = w.clientId + '|' + w.candidateId;
    if (has.has(k)) continue;
    has.add(k);
    try { await ensureThread({ agencyId, clientId: w.clientId, candidateId: w.candidateId, shortlistId: w.shortlistId, kind: 'cc' }); }
    catch (e) { console.error('[CHAT] backfill:', e.message); }
  }
}
// ── INBOX ────────────────────────────────────────────────────
// Ikkala kabinetda bir xil ko'rinish: tepada qadalgan "TalentHub ✓",
// ostida haqiqiy suhbatlar.
//
// Qadalgan suhbat IKKI XIL MANBADAN keladi va buni shu yerda yashiramiz,
// UI bilmasin:
//   mijoz tomoni  -> ChatThread kind='ca'   (yangi)
//   nomzod tomoni -> BotMessage             (mavjud relay, Telegram
//                    reply plumbing'i bilan — ko'chirmaymiz)
// Nomzod tomonidagi qadalgan suhbatning id'si — AGENCY_THREAD.
const AGENCY_THREAD = 'agency';

// BotMessage'dagi 'system' yozuvlar — agentlikning ichki jurnali
// ("Havola yaratildi (qo'lda uzatish): <link>", "Taklif yuborildi (sms)",
// "Nomzod Telegramga ulandi", ovozli xabar belgisi). Ular adminga
// yozilgan va uchinchi shaxsda; nomzod ularni o'z suhbatida ko'rmasin.
const CANDIDATE_VISIBLE = (agencyId, candidateId) =>
  ({ restaurantId: agencyId, candidateId, kind: { $ne: 'system' } });

// ── Tizim xabari — har tomonga o'z tilida (2026-12-03, Anas: "Kontakt ochildi" ni ikkala tomon ham tushunmaydi) ──
// Bazada matn bitta va o'zgarmaydi (dalil sifatida — onReveal izohi). Ko'rsatishda tomonga qarab almashtiriladi:
// mijoz — "siz kontaktni ochdingiz, shu yerda yozing"; nomzod — "«Restoran» arizangizni ko'rib chiqdi". Agentlik — xom.
const REVEAL_RX = /^Kontakt ochildi — «(.*)» va .+ endi bevosita yozisha oladi\.$/;
function sysText(text, side, lang = 'uz') {
  const m = REVEAL_RX.exec(String(text || ''));
  if (!m || !['client', 'candidate'].includes(side)) return text;
  return I18N.t(lang, side === 'client' ? 'chs.revC' : 'chs.revK', { c: m[1] || '' });
}

function row(t, side, lang) {
  const unread = { client: t.unreadClient, candidate: t.unreadCandidate, agency: t.unreadAgency }[side] || 0;
  return {
    id: t.id, kind: t.kind, state: t.state,
    candidateId: t.candidateId, clientId: t.clientId,
    lastMsgAt: t.lastMsgAt, lastMsgText: t.lastMsgFrom === 'system' ? sysText(t.lastMsgText, side, lang) : t.lastMsgText,
    lastMsgFrom: t.lastMsgFrom,
    unread, pinned: false
  };
}

// Mijoz inboxi: qadalgan agentlik + kontakt ochilgan nomzodlar
async function inboxForClient(agencyId, clientId, lang = 'uz') {
  await backfill({ agencyId, clientId });
  const [pin, threads] = await Promise.all([
    ensureThread({ agencyId, clientId, kind: 'ca' }),
    ChatThread.find({ agencyId, clientId, kind: 'cc' }).sort({ lastMsgAt: -1 }).limit(100).lean()
  ]);
  const head = Object.assign(row(pin.toObject ? pin.toObject() : pin, 'client'), {
    pinned: true, title: 'TalentHub', verified: true,
    subtitle: pin.lastMsgText || 'Yordam chati — savolingizni yozing'
  });
  return [head, ...threads.map(t => row(t, 'client', lang))];
}

// Qadalgan "TalentHub" suhbatida o'qilmaganlar: agentlik xabarlari nomzod
// shu suhbatni oxirgi ochganidan (Candidate.supportSeenAt) keyin. BotMessage'da
// o'qilganlik maydoni yo'q — vaqt bo'yicha sanaymiz. seenAt yo'q — 0
// (birinchi ko'rishda chegara qo'yiladi, eski xabarlar "yangi" bo'lib chiqmasin).
async function supportUnread(agencyId, candidateId, seenAt) {
  if (!seenAt) return 0;
  return BotMessage.countDocuments(Object.assign(CANDIDATE_VISIBLE(agencyId, candidateId),
    { direction: { $ne: 'in' }, createdAt: { $gt: new Date(seenAt) } }));
}

// Nomzod inboxi: qadalgan agentlik (BotMessage'dan) + uni ochgan mijozlar
async function inboxForCandidate(agencyId, candidateId, seenAt = null, lang = 'uz') {
  await backfill({ agencyId, candidateId });
  const [last, threads] = await Promise.all([
    BotMessage.findOne(CANDIDATE_VISIBLE(agencyId, candidateId)).sort({ createdAt: -1 }).lean(),
    ChatThread.find({ agencyId, candidateId, kind: 'cc' }).sort({ lastMsgAt: -1 }).limit(100).lean()
  ]);
  const head = {
    id: AGENCY_THREAD, kind: 'ca', state: 'open', pinned: true,
    title: 'TalentHub', verified: true,
    subtitle: (last && last.text) ? String(last.text).slice(0, PREVIEW) : 'Yordam chati — savolingizni yozing',
    lastMsgAt: last ? last.createdAt : null,
    lastMsgFrom: last ? (last.direction === 'in' ? 'candidate' : 'agency') : '',
    unread: await supportUnread(agencyId, candidateId, seenAt)
  };
  return [head, ...threads.map(t => row(t, 'candidate', lang))];
}

// ── Xabarlar ─────────────────────────────────────────────────
// Nomzodning qadalgan suhbati uchun BotMessage'ni bir xil shaklga
// keltiramiz — UI ikkala manbani farqlamasin.
async function messages({ agencyId, threadId, candidateId = '', limit = 200, side = '', lang = 'uz' }) {
  if (threadId === AGENCY_THREAD) {
    const rows = await BotMessage.find(CANDIDATE_VISIBLE(agencyId, candidateId))
      .sort({ createdAt: -1 }).limit(limit).lean();
    return rows.reverse().map(m => ({
      id: m.id,
      from: m.direction === 'in' ? 'candidate' : 'agency',
      kind: 'text',
      text: m.text, createdAt: m.createdAt
    }));
  }
  const [rows, th] = await Promise.all([
    ChatMessage.find({ agencyId, threadId }).sort({ createdAt: -1 }).limit(limit).lean(),
    ChatThread.findOne({ agencyId, id: threadId }, 'kind readClientAt readCandidateAt readAgencyAt').lean()
  ]);
  return rows.reverse().map(m => {
    const r = readerAt(th, m.from);
    return { id: m.id, from: m.from, kind: m.kind, text: m.from === 'system' ? sysText(m.text, side, lang) : m.text, createdAt: m.createdAt,
      ...(r === undefined ? {} : { read: !!(r && new Date(r) >= new Date(m.createdAt)) }) };
  });
}
// ── Nomzod BOTDA javob yozdi (2026-12-07) — mijoz kutayotgan suhbatga ──
// So'nggi 72 soatda mijoz yozgan 'cc' suhbat (eng yangisi). Bo'lmasa null — eski yo'l (AI yordamchi / agentlik).
const REPLY_WINDOW = 72 * 3600e3;
async function routeCandidateReply({ agencyId, candidateId, text, appBase = '' }) {
  const since = new Date(Date.now() - REPLY_WINDOW);
  const ths = await ChatThread.find({ agencyId, candidateId, kind: 'cc', lastMsgAt: { $gte: since } }).sort({ lastMsgAt: -1 }).limit(5).lean();
  for (const th of ths) {
    if (!await ChatMessage.exists({ agencyId, threadId: th.id, from: 'client', createdAt: { $gte: since } })) continue;
    await post({ agencyId, threadId: th.id, from: 'candidate', text, appBase });
    const cl = await Client.findOne({ agencyId, id: th.clientId }, 'name').lean();
    return { threadId: th.id, clientName: (cl && cl.name) || '' };
  }
  return null;
}

module.exports = {
  routeCandidateReply, ensureThread, post, markRead, readerAt, onReveal, backfill, sysText,
  inboxForClient, inboxForCandidate, supportUnread, messages,
  PREVIEW, AGENCY_THREAD
};
