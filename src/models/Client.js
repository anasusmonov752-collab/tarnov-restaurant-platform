const mongoose = require('mongoose');

// ── MIJOZ RESTORAN ───────────────────────────────────────────
// Nomzod bazasini SOTIB OLUVCHI tomon. Bu RestoOne'dagi `Restaurant`
// emas: mijozda menyu, xodim, o'quv moduli yo'q — u faqat nomzod
// qidiradi va kontakt sotib oladi.
//
// Ishlash joyi: faqat Telegram (bot + Mini App). Veb paneli yo'q,
// parol yo'q — bog'lanish bir martalik havola orqali.

const ClientSchema = new mongoose.Schema({
  id:       { type: String, required: true },
  agencyId: { type: String, required: true },   // kimning bazasidan foydalanadi

  name:        { type: String, required: true, trim: true },  // "Chaykhana Navruz"
  contactName: { type: String, default: '' },                 // menejer ismi
  phone:       { type: String, default: '' },
  note:        { type: String, default: '' },

  // Nomzodga qo'ng'iroq qilganda birinchi so'raladigan narsa — "qayerda?".
  // Bu mijozning doimiy ma'lumoti, har so'rovda qayta so'ralmaydi.
  // Taklif shartlari (maosh, smena) esa Shortlist.offer da — ular
  // har vakansiyada o'zgaradi.
  location: { type: String, default: '' },   // tuman: "Chilonzor"
  address:  { type: String, default: '' },   // to'liq manzil / mo'ljal
  about:    { type: String, default: '' },   // "150 o'rinli, yevropa oshxonasi"
  // Nomzodga restoran NOMI kontaktdan oldin ko'rinadimi. Standart: YO'Q —
  // begona restoran nomini oldindan bersak, nomzod to'g'ridan-to'g'ri o'ziga
  // boradi va agentlik ishi bekor ketadi. Lekin o'z restoranimiz yoki
  // tanilgan brend uchun nomni yashirish ariza sonini kamaytiradi — shunda
  // yoqiladi (Anas qarori, 2026-11-15: Tarnov ochiq).
  showName: { type: Boolean, default: false },
  // Suhbat bo'yicha telefon (2026-12-07, Anas): nomzodga suhbat xabarlarida "📞 Savol bo'lsa: …". Bo'sh — chiqmaydi
  // (agentlik boshqaradigan mijozda ish beruvchi raqami nomzodga ko'rinmasin). Raqam BAZADA — ochiq repoda emas.
  ivPhone: { type: String, default: '' },
  // Suhbat vaqtlari (services/interviews.js): nomzodga shu oraliqdan bo'sh
  // vaqtlar taklif qilinadi. days — 1 (Du) .. 7 (Ya), Toshkent vaqti.
  // Birinchi ish kuni ma'lumoti (services/onboard): ishga olingan xodimga bot yuboradi
  onboard: {
    address: { type: String, default: '' },
    time:    { type: String, default: '' },     // "Dushanba 09:30" yoki "Soat 10:00 da"
    contact: { type: String, default: '' },     // kim kutib oladi (ism, telefon)
    dress:   { type: String, default: '' },
    bring:   { type: String, default: '' },     // hujjatlar: pasport, sanitar kitobcha...
    note:    { type: String, default: '' }
  },
  ivPrefs: {
    days:    { type: [Number], default: undefined },
    from:    { type: String, default: '' },     // "11:00"
    to:      { type: String, default: '' },     // "17:00"
    address: { type: String, default: '' },     // suhbat manzili (bo'sh bo'lsa — address)
    dur:     { type: Number, default: 20 }      // bitta suhbat, daqiqa (15/20/30) — vaqt qadami (2026-12-03)
  },
  // Filiallar lokatsiyasi (2026-12-03, Anas: "suhbatga chaqirsam, lokatsiyam borsin"): suhbat taklifida filial
  // tanlanadi — nomzodga Telegram xarita pini (sendVenue) taklif va eslatmalar bilan boradi
  places: { type: [{ _id: false, id: String, name: String, address: String, lat: Number, lng: Number }], default: [] },
  // Restoran logotipi — agentlik panelda yuklaydi (brauzer 256px gacha
  // kichraytiradi, ~20-40 KB). Nomzod kontakt ochilgach kompaniya kartasida
  // ko'radi (contactView.companyOf), bosganda kattalashadi (th-viewer).
  logo:   { type: String, default: '' },     // data:image/...;base64
  logoAt: { type: Date, default: null },     // kesh uchun (?v=)

  // ── Telegram ──
  tgChatId:    { type: String, default: '' },
  tgUsername:  { type: String, default: '' },
  tgLinkToken: { type: String, default: '' },   // bir martalik, bosilgach kuyadi
  // Jamoa a'zolari (2026-12-08, Anas: "sherigim ham Tarnovda ishlatsin") — asosiy akkaunt (tgChatId) UZILMAYDI.
  // Mini App va bot ularni ham shu mijoz deb taniydi (Client.chatQ). Havola — tgTeamToken (team_<token>), bir martalik.
  // role (TalentHub HR): 'rek' — rekruter (faqat o'z so'rovlari), bo'sh — HR rahbari bilan teng
  tgTeam:      { type: [{ _id: false, chatId: String, username: String, name: String, addedAt: Date, role: String }], default: [] },
  tgTeamToken: { type: String, default: '' },
  tgTeamRole:  { type: String, default: '' },   // shu havola bilan kelgan odamning roli
  // Filial rahbarlari (TalentHub HR, services/hrBranch). ALOHIDA ro'yxat: chatQ va chatsOf ularni bilmaydi — kompaniya ilovasi ochilmaydi
  tgBranch:    { type: [{ _id: false, chatId: String, username: String, name: String, places: [String], lang: String, addedAt: Date }], default: [] },

  // pending — botga yozsa ham HECH NARSA ko'rsatilmaydi.
  // Botga istalgan odam kira oladi; tasdiqlamasak raqobatchi bazani ko'radi.
  status: { type: String, default: 'pending' }, // pending | active | blocked
  // Agentlik boshqaradi (2026-11-29, Anas: "mijoz o'zi harakat qilmasin, faqat qaror qiladi"): tashqi manbadan kelgan
  // ish beruvchi. Mini App'da arizaga faqat "Suhbatga chaqirish / Kerak emas"; kontaktni HR kelishib beradi.
  // Eski yozuvlar uchun — services/vacancy.isManaged (note "Tashqi manba" bo'yicha ham taniydi).
  managed:   { type: Boolean, default: false },
  invitedAt: { type: Date, default: null },     // potensial mijozga taklif havolasi tayyorlangan payt
  // Potensial mijoz qadamlari (2026-12-02, Anas: "analitikasi qadamlari bo'yicha"): botni ochdi -> Mini App -> rezyumelar
  // (Application/Offer seenAt) -> "Tajribali nomzodlar" -> qaror. Panel /tashqi.html kartasida chiziq bo'lib ko'rinadi.
  lead: {
    linkedAt: { type: Date, default: null },    // taklif havolasidan botga kirdi (Start)
    appAt:    { type: Date, default: null },    // Mini App'ni birinchi ochgani
    appLast:  { type: Date, default: null },    // oxirgi ochgani
    appOpens: { type: Number, default: 0 },     // necha marta ochgan (30 daqiqa ichidagisi bitta)
    nudgeAt:  { type: Date, default: null },    // "havolani ochmadi, qo'ng'iroq qiling" eslatmasi berildi (services/leadPitch)
    ofAt:     { type: Date, default: null }     // "Tajribali nomzodlarni ko'rish" ni birinchi bosgani
  },

  // Kontakt krediti. Haqiqiy manba — CreditLedger; bu tezlik uchun nusxa.
  credits: { type: Number, default: 0 },
  // VIP (2026-12-06, services/vip): kontakt ochish bepul; shu oy "suhbatga keldi" soni cap ga yetguncha. Keyin — oddiy kredit.
  vip: {
    on:    { type: Boolean, default: false },
    cap:   { type: Number, default: 35 },
    since: { type: Date, default: null }
  },

  // Sinov mijozi (admin test rejimi — services/testMode): haqiqiy nomzod
  // kontaktini ocha olmaydi, "Bugun" sanoqlari va kreditlar jamiga kirmaydi
  isTest: { type: Boolean, default: false },

  // TalentHub HR (kompyuterdagi panel, services/hr). since — yoqilgan kun: undan oldin olinganlar bo'sh o'ringa sanalmaydi
  hr: {
    on:    { type: Boolean, default: false },
    since: { type: Date, default: null },
    ai:    { type: String, default: '' },          // AI rekruter (services/rekruter): '' o'chiq | ask | auto
    aiXab: { type: String, default: '' },          // oxirgi kunlik xabar: 'YYYYMMDD-t' ertalab | '-k' kechqurun
    aiZ:   { type: [String], default: undefined }, // AI faqat shu vakansiyalarda; yo'q bo'lsa — hammasida
    creditAskAt: { type: Date, default: null },    // rekruter «kredit tugadi» deb rahbarga yozgan payt (kuniga bir marta)
    goals: { type: Object, default: undefined },   // { muddat, tez, kelish, javob }
    invites: { type: [{ _id: false, token: String, placeId: String, at: Date }], default: undefined }   // filial rahbari havolalari (fil_<token>)
  },

  // Tarif (src/data/plans.js, services/billing): faol tarif va muddati.
  // key '' — tarifsiz; 'trial' — bepul sinov. trialUsedAt — sinov olingan payt.
  plan: {
    key:        { type: String, default: '' },
    startedAt:  { type: Date, default: null },
    endsAt:     { type: Date, default: null },
    remindedAt: { type: Date, default: null },   // 3 kun oldin eslatildi
    expiredAt:  { type: Date, default: null },   // muddat tugadi, kreditlar yondi
    lowAt:      { type: Date, default: null },   // "kredit kam qoldi" taklifi yuborildi (davrda bir marta)
    guaranteeExtendedAt: { type: Date, default: null }  // kafolat bajarilmay muddat uzaytirildi (bir marta)
  },
  trialUsedAt: { type: Date, default: null },

  // Avto-yangilash: Payme Subscribe karta tokeni (karta raqami bizga KELMAYDI —
  // Mini App to'g'ridan-to'g'ri Payme'da tokenlaydi). Muddat tugashidan 1 kun
  // oldin billing.tick shu tarifni qayta sotib oladi.
  autoRenew: {
    on:       { type: Boolean, default: false },
    provider: { type: String, default: '' },       // payme
    token:    { type: String, default: '' },
    masked:   { type: String, default: '' },       // 860006******6311
    triedAt:  { type: Date, default: null },       // shu davrda urinildi
    error:    { type: String, default: '' }
  },

  // Tavsiya dasturi (billing.referralLink/rewardReferral): kod — t.me/<bot>?start=ref_<kod>.
  // Taklif qilingan restoran birinchi marta to'lasa ikkalasiga bonus kredit.
  referralCode:       { type: String, default: '' },
  referredBy:         { type: String, default: '' },   // taklif qilgan mijoz id
  referralRewardedAt: { type: Date, default: null },

  // Interfeys tili: 'uz' | 'ru'. Bo'sh — hali tanlamagan, Telegram
  // language_code bo'yicha taxmin qilinadi (public/js/th-i18n.js).
  // Brauzerda emas, shu yerda: bot xabarlari ham shu tilda bo'lishi kerak.
  lang: { type: String, default: '' },
  // Telegram language_code (oxirgi ko'rilgani). lang bo'sh bo'lganda
  // bildirishnomalar (kontakt ochildi, yangi ariza) shundan til oladi —
  // u yerda Telegram so'rovi yo'q. Qoida: th-i18n.resolve(lang, tgLang).
  tgLang: { type: String, default: '' },

  createdAt:  { type: Date, default: Date.now },
  lastSeenAt: { type: Date, default: null },

  // ── Botga birinchi kirish (services/firstTouch) ──
  // Tasdiqlanmagan restoran AI qidiruvini NAMOYISH tarzida ko'ra oladi
  // (anonim natija, kontakt ochib bo'lmaydi) — nechta marta ko'rgani.
  demoSearches: { type: Number, default: 0 },
  trialAskedAt: { type: Date, default: null },   // "Bepul sinov" tugmasi bosilgan vaqt
  trialAskedRole: { type: String, default: '' }
});

ClientSchema.index({ agencyId: 1, createdAt: -1 });
ClientSchema.index({ agencyId: 1, id: 1 }, { unique: true });
// Bitta Telegram akkaunt — bitta mijoz (Mini App kirishi findOne({tgChatId}) — ikkitasi bo'lsa
// tasodifiy biri ochilardi). Bo'sh qiymat ('' — ulanmagan) hisoblanmaydi. Eski noyob emas indeks
// (tgChatId_1) migrations.uniqueIndexes da o'chiriladi — takror bo'lsa indeks qurilmaydi, xabar beriladi.
ClientSchema.index({ tgChatId: 1 }, { name: 'tgChatId_uniq', unique: true, partialFilterExpression: { tgChatId: { $gt: '' } } });
ClientSchema.index({ tgLinkToken: 1 }, { sparse: true });
ClientSchema.index({ 'tgTeam.chatId': 1 }, { sparse: true });
ClientSchema.index({ tgTeamToken: 1 }, { sparse: true });
ClientSchema.index({ 'tgBranch.chatId': 1 }, { sparse: true });
ClientSchema.index({ 'hr.invites.token': 1 }, { sparse: true });

// Shu Telegram akkaunt qaysi mijoz: asosiy ulanish YOKI jamoa a'zosi. Mijozni chat bo'yicha
// qidiradigan HAMMA joy shu filtrdan foydalansin (aks holda a'zo botda "nomzod" bo'lib qoladi).
ClientSchema.statics.chatQ = function (chatId) {
  const id = String(chatId || '');
  return { $or: [{ tgChatId: id }, { 'tgTeam.chatId': id }] };
};
// Mijozga bildirishnoma boradigan hamma chatlar (asosiy + jamoa), takrorsiz
ClientSchema.statics.chatsOf = function (cl) {
  if (!cl) return [];
  return [...new Set([cl.tgChatId, ...((cl.tgTeam || []).map(m => m && m.chatId))].filter(Boolean).map(String))];
};
ClientSchema.index({ referralCode: 1 }, { unique: true, partialFilterExpression: { referralCode: { $gt: '' } } });
ClientSchema.index({ agencyId: 1, referredBy: 1 }, { partialFilterExpression: { referredBy: { $gt: '' } } });

module.exports = mongoose.model('Client', ClientSchema);
