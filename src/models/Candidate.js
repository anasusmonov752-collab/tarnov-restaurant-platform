const mongoose = require('mongoose');
const { phoneKey } = require('../utils/candidateKeys');

// ── NOMZODLAR BAZASI (rezyume) ───────────────────────────────
// ALOHIDA kolleksiya — Restaurant hujjatiga solinmaydi.
// Sabab: rezyumelar cheksiz o'sadi (yuzlab nomzod) va har birida to'liq
// matn + original PDF (base64) bo'lishi mumkin. Buni Restaurant ichiga
// solsak har API so'rovi og'irlashadi va 16 MB hujjat limitiga uriladi.
//
// Ma'lumot manbai: restoran admini hh.uz (yoki boshqa manbadan) O'ZI
// yuklab olgan rezyume fayllari. Platforma faqat o'qiydi, saralaydi va
// saqlaydi — hech qanday tashqi saytga ulanmaydi.

// Ish tarixi bandi — qaysi kompaniya, qaysi lavozimda, qancha muddat
const WorkSchema = new mongoose.Schema({
  company:     { type: String, default: '' },
  position:    { type: String, default: '' },
  period:      { type: String, default: '' },  // masalan "2021-2023" yoki "2 yil"
  description: { type: String, default: '' },  // shu ish joyidagi majburiyatlar (rezyumeda yozilgani)
  end:         { type: String, default: '' }   // qaysi yilgacha: 'now' | '2025' | 'lt2023' (I18N.endText, 2026-12-24)
}, { _id: false });

// Tahrirlanadigan xom qator (anketa javobi): joy, lavozim kaliti, muddat
// oralig'i. periodText/desc — rezyumedan kelgan asl muddat va vazifalar:
// nomzod boshqa maydonni o'zgartirganda ular yo'qolmasin.
const WorkRawSchema = new mongoose.Schema({
  place:      { type: String, default: '' },
  role:       { type: String, default: '' },
  other:      { type: String, default: '' },
  dur:        { type: String, default: '' },
  mo:         { type: Number, default: 0 },    // aniq muddat, oyda (nomzod "1 yil 4 oy" deb kiritadi, 2026-11-30). dur — shundan
  periodText: { type: String, default: '' },
  desc:       { type: String, default: '' },
  end:        { type: String, default: '' }
}, { _id: false });

const CandidateSchema = new mongoose.Schema({
  id:           { type: String, required: true },     // uuid
  restaurantId: { type: String, required: true },

  photo:             { type: String, default: '' },   // ixtiyoriy avatar (base64 dataURL) — list'da qaytarilmaydi
  hasPhoto:          { type: Boolean, default: false },// foto bor-yo'qligi (yengil list uchun)
  photoAt:           { type: Date, default: null },   // oxirgi o'zgargan vaqt (rasm havolasida ?v= — kesh yangilansin)

  // ── AI ajratib olgan maydonlar ──
  fullName:          { type: String, default: '' },
  phone:             { type: String, default: '' },
  email:             { type: String, default: '' },
  desiredPosition:   { type: String, default: '' },   // rezyumedagi asl lavozim matni
  role:              { type: String, default: 'boshqa' }, // normallashtirilgan: ROLE_KEYS yoki 'boshqa'
  experienceYears:   { type: Number, default: 0 },
  // Tajriba oylarda (anketa: muddat oraliqlarining pastki chegarasi, "6 oygacha" = 1).
  // 0 yil, lekin 6–12 oy ishlagan nomzod "Tajribasiz" bo'lib chiqmasin
  experienceMonths:  { type: Number, default: 0 },
  experienceSummary: { type: String, default: '' },
  workHistory:       { type: [WorkSchema], default: [] }, // ish tarixi (kompaniya/lavozim/muddat)
  // Anketa/kabinet javobining XOM ko'rinishi — tahrir oynasi shundan
  // to'ldiriladi (workHistory ko'rsatish uchun matnga aylantirilgan).
  // services/survey.js: cleanWork -> workSet -> workToHistory.
  workRaw:           { type: [WorkRawSchema], default: [] },
  workNone:          { type: Boolean, default: false },  // "tajribam yo'q" deb BELGILAGAN (bo'sh ro'yxatdan farqli)
  shift:             { type: String, default: '' },   // kunduzgi | kechki | ikkalasi
  fitScore:          { type: Number, default: 0 },    // AI moslik bahosi 0-5
  fitReason:         { type: String, default: '' },   // moslik sababi (qisqa, UZ)
  skills:            { type: [String], default: [] },
  languages:         { type: [String], default: [] },
  location:          { type: String, default: '' },
  // Yashaydigan hududi — xaritadagi doira markazi, ~100 m (services/distance). Ish beruvchiga faqat km chiqadi
  home: { lat: { type: Number, default: null }, lng: { type: Number, default: null }, at: { type: Date, default: null } },
  age:               { type: Number, default: null },
  education:         { type: String, default: '' },
  salaryExpectation: { type: String, default: '' },
  summary:           { type: String, default: '' },   // AI qisqa xulosa (UZ)

  // ── Xom ma'lumot ──
  rawText:  { type: String, default: '' },            // to'liq matn — kalit so'z qidiruvi uchun
  fileName: { type: String, default: '' },
  fileData: { type: String, default: '' },            // original PDF base64 (list'da qaytarilmaydi)
  fileType: { type: String, default: '' },

  // ── Admin boshqaruvi ──
  branch:  { type: String, default: '' },              // filial/bo'lim (Podrazdelenie)
  source:  { type: String, default: 'hh' },            // hh | manual | referral | telegram | other
  // hh.uz API orqali qo'shilgan (services/hh.importResume) — takror qo'shilmasin, rezyumega havola
  hhResumeId: { type: String, default: '' },
  hhUrl:      { type: String, default: '' },
  // Sinov nomzodi (admin test rejimi): haqiqiy mijozlar qidiruvida chiqmaydi,
  // sanoqlarga kirmaydi; panelda "SINOV" belgisi bilan ko'rinadi
  isTest:  { type: Boolean, default: false },
  // "Sizga mos ish" xabarlari (services/jobPost): oxirgisi va o'chirib qo'yganmi
  jobAlertAt:   { type: Date, default: null },
  jobAlertsOff: { type: Boolean, default: false },
  // Ovozli rezyume (services/voiceIntake) — Telegram file_id; mijoz chatiga yuboriladi
  voiceIntro: {
    fileId: { type: String, default: '' },
    dur:    { type: Number, default: 0 },
    q:      { type: String, default: '' }        // qaysi savolga javob (services/ovoz); bo'sh — o'zi haqida
  },
  // Videotanishuv (services/videoIntro, 2026-12-03): Telegram dumaloq videosi; agentlik tasdiqlagach (status ok)
  // faqat nomzod ariza bergan/tavsiya qilingan mijozga ko'rinadi. Fayl Telegram'da (file_id), Atlas'da emas.
  videoIntro: {
    fileId:     { type: String, default: '' },
    uniqueId:   { type: String, default: '' },
    dur:        { type: Number, default: 0 },
    size:       { type: Number, default: 0 },
    kind:       { type: String, default: '' },   // note | video
    at:         { type: Date, default: null },
    status:     { type: String, default: '' },   // pending | ok | rejected
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: String, default: '' },
    rejectWhy:  { type: String, default: '' },   // contact | quality | content | age | other
    consentAt:  { type: Date, default: null }
  },
  videoAskAt: { type: Date, default: null },
  // Ovoz bilan muloqot qiladi (ovozli xabar yuborgan) — AI ovozli javob (services/tts)
  prefersVoice: { type: Boolean, default: false },
  // "Do'stingni olib kel" (services/placements): refCode — shaxsiy havola
  // t.me/<bot>?start=f_<kod>; referredBy — kim taklif qilgan; do'sti 30 kun
  // ishlasa taklif qilganga mukofot (refRewards — nechta)
  refCode:    { type: String, default: undefined },
  referredBy: { type: String, default: '' },
  refRewards: { type: Number, default: 0 },
  // Qadalgan "TalentHub" suhbatini oxirgi ochgan payt — o'qilmaganlar sanog'i (chat.supportUnread)
  supportSeenAt: { type: Date, default: null },
  status:  { type: String, default: 'new' },           // kanban bosqichi (VALID_STATUS)
  statusChangedAt: { type: Date, default: Date.now },  // shu bosqichga qachon o'tgan ("N kun bu bosqichda")
  rating:  { type: Number, default: 0 },               // 0-5 qo'lda baho
  notes:   { type: String, default: '' },
  tags:    { type: [String], default: [] },
  aiParsed:{ type: Boolean, default: false },          // AI tahlili muvaffaqiyatli bo'ldimi

  // ── Telegram aloqasi ──
  // Bot o'zi birinchi bo'lib yoza olmaydi (Telegram qoidasi), shuning uchun
  // nomzodga SMS/email orqali deep link yuboriladi. U bosgach chatId bog'lanadi.
  tgChatId:       { type: String, default: '' },
  tgUsername:     { type: String, default: '' },
  tgState:        { type: String, default: 'none' },  // none|invited|linked|blocked|stopped
  tgInviteToken:  { type: String, default: '' },      // deep link payload, bir martalik
  tgInviteSentAt: { type: Date,   default: null },
  tgInviteChannel:{ type: String, default: '' },      // sms | email | hh | manual
  tgLinkedAt:     { type: Date,   default: null },
  tgUnread:       { type: Number, default: 0 },       // o'qilmagan kiruvchi xabarlar
  tgLastMsgAt:    { type: Date,   default: null },

  // ── Mijozga ko'rsatish (TalentHub) ──
  // Mijoz ism va kontaktni ko'rmaydi, shuning uchun nomzodga suhbatda
  // murojaat qilish uchun qisqa kod kerak ("A-3F7C haqida gaplashaylik").
  publicCode:  { type: String, default: '' },
  // hh.uz'dagidek: mijoz eski nomzodga vaqt sarflamasligi uchun
  jobStatus:   { type: String, default: 'unknown' },  // active|considering|not_looking|unknown
  jobStatusAt: { type: Date,   default: null },
  shownToClients: { type: [String], default: [] },    // takror ko'rsatmaslik uchun
  // Smena bozori (services/shifts): "smena takliflari kerak emas" va oxirgi taklif (6 soatda bittadan)
  shiftOptOut:  { type: Boolean, default: false },
  shiftOfferAt: { type: Date,    default: null },

  // Sanitar kitobcha — oziq-ovqat sohasida MAJBURIY hujjat. hh'da u
  // profil tubida ko'milgan, bizda esa birinchi savollardan biri:
  // kitobchasi yo'q nomzodni restoran ishga ololmaydi.
  sanitaryBook:      { type: String, default: '' },   // yes | no | expired
  sanitaryBookUntil: { type: Date,   default: null },

  // Interfeys tili (nomzod kabineti va bot): 'uz' | 'ru' | '' (hali
  // tanlamagan — Telegram language_code'dan taxmin). Client.lang bilan bir xil.
  lang: { type: String, default: '' },
  // Telegram language_code — bot xabarlari uchun (u yerda initData yo'q).
  // Kabinet guard'ida yangilanadi. Qoida: th-i18n.resolve(lang, tgLang).
  tgLang: { type: String, default: '' },

  // ── Anketa (services/survey.js) ──
  gender:          { type: String, default: '' },   // male | female
  birthDate:       { type: Date,   default: null },  // age shundan hisoblanadi
  // Telefon Telegram "kontaktni ulashish" orqali kelgan — raqam haqiqiy
  // va shu odamniki. Qo'lda yozilgan telefonda null.
  phoneVerifiedAt: { type: Date,   default: null },
  // Qo'ng'iroq raqami (phone) Telegramdagidan boshqa bo'lishi mumkin — qoida services/telefon.js
  tgPhone:         { type: String, default: '' },
  tgPhoneAt:       { type: Date,   default: null },
  phoneOwn:        { type: Boolean, default: false },
  // Nomzod yuborilgan anketasini o'zi tuzatgani (services/tuzat): qachon va nimani (savol kalitlari)
  anketaEdits:     { type: [{ at: Date, keys: [String], _id: false }], default: [] },
  // Kabinetdagi profil kartasining rangi (services/profileStyle) — nomzod
  // o'zi tanlaydi; tgColor — Telegram profil rangidan
  // (boshlang'ich). Faqat o'z kabinetida, restoranlarga ko'rinmaydi.
  profileStyle: {
    color:       { type: String, default: '' },
    tgColor:     { type: String, default: '' },
    tgCheckedAt: { type: Date,   default: null }
  },
  // Ma'lumotni qayta ishlash va ish beruvchilarga ko'rsatishga rozilik.
  // Agentlik modeli uchun shart; 14 kunlik ariza qoidasi ham shunga tayanadi.
  consentAt:       { type: Date,   default: null },
  channel:         { type: String, default: '' },   // e'lon manbasi (ig, tg, olx, qr ...)
  // "Qachondan ish boshlay olasiz" — now | w1 | w2 | m1 va taxminiy sana
  // (anketa yuborilgan kundan hisoblanadi; ish beruvchi kartada ko'radi)
  startWhen:       { type: String, default: '' },
  availableFrom:   { type: Date,   default: null },
  // Konstruktorda qo'shilgan o'z savollari javoblari (maydoni yo'q):
  // { q: savol matni, a: javob } — panel kartasida "Anketa javoblari"
  extraAnswers:    { type: [{ q: String, a: String, _id: false }], default: [] },
  // ── O'zi kelgan nomzodga javob (panel "Anketadan" bo'limi) ──
  // seenAt — agentlik kartani birinchi ochgan payt (ko'rilmagan belgisi);
  // firstContactAt — birinchi aloqa: bosqich o'zgardi, xabar yozildi yoki
  // qo'ng'iroq qilindi. "N kundan beri javobsiz" shundan hisoblanadi.
  // Qoidasi bitta joyda — services/contactLog.js.
  seenAt:          { type: Date,   default: null },
  // Nomzod saqlagan ishlar (♡, kabinet "Saqlanganlar"; 2026-12-04, Anas: "yoqqan ishni saqlab, keyin qaytib ko'rish")
  savedVac:        { type: [String], default: [] },
  firstContactAt:  { type: Date,   default: null },
  // Shaxsiy raqamdan taklif SMS ketgan payt (services/outreach) — navbat
  // shu bo'yicha filtrlanadi, bir odamga ikki marta yozilmasin
  smsSentAt:       { type: Date,   default: null },
  // ── Qo'ng'iroq ro'yxati (services/callQueue) ──
  // callLast: talked | noanswer | unreachable | unfit. "Javob bermadi" — ertaga
  // ertalab qayta (callNextAt); 3-marta ulanmasa — unreachable, ro'yxatdan chiqadi.
  callTries:       { type: Number, default: 0 },
  callLast:        { type: String, default: '' },
  callLastAt:      { type: Date,   default: null },
  callNextAt:      { type: Date,   default: null },
  // "Hali ish qidiryapsizmi?" bot so'rovi (services/lookCheck) — oxirgi so'ralgan payt
  lookAskedAt:     { type: Date,   default: null },
  waitAskedAt:     { type: Date,   default: null },     // javobsiz arizasi haqida oxirgi holat xabari (lookCheck.waitTick)

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

CandidateSchema.index({ restaurantId: 1, createdAt: -1 });
// "Hali ish qidiryapsizmi?" taymeri (services/lookCheck, kunduzi har 2 daqiqa) — faqat Telegramga
// ulanganlar o'qilsin, PDF'li hujjatlar to'liq skanerlanmasin
CandidateSchema.index({ tgState: 1, lookAskedAt: 1 });
// Manba bo'yicha bo'limlar (Anketadan / hh.uz bazasi)
CandidateSchema.index({ restaurantId: 1, source: 1, createdAt: -1 });
// Panel yon menyusi sanoqlari (har sahifada, agency/today): isTest indeksda bo'lmasa har nomzod
// hujjati (ichida PDF — fileData) o'qilardi; endi sanoq faqat indeksdan (COUNT_SCAN)
CandidateSchema.index({ restaurantId: 1, isTest: 1, createdAt: -1 });
CandidateSchema.index({ restaurantId: 1, source: 1, isTest: 1, createdAt: -1 });
CandidateSchema.index({ restaurantId: 1, id: 1 }, { unique: true });
CandidateSchema.index({ refCode: 1 }, { unique: true, sparse: true });   // do'st tavsiyasi havolasi
// Deep link tokenini yechish (sparse — ko'pchilikda bo'sh)
CandidateSchema.index({ tgInviteToken: 1 }, { sparse: true });
// Kiruvchi Telegram xabarini nomzodga bog'lash
CandidateSchema.index({ restaurantId: 1, tgChatId: 1 }, { sparse: true });
// Nomzod kabineti guard'i agentliksiz, faqat tgChatId bo'yicha qidiradi —
// yuqoridagi indeks ishlamasdi, har so'rovda butun kolleksiya ko'rilardi
CandidateSchema.index({ tgChatId: 1 }, { sparse: true });
// Mijoz ko'rgan qisqa kod bo'yicha topish
CandidateSchema.index({ restaurantId: 1, publicCode: 1 }, { sparse: true });

// ── Dublikat kalitlari (utils/candidateKeys.js) ──
// phoneKey har saqlashda telefondan qayta hisoblanadi — telefon qayerda
// o'zgarmasin (panel, nomzod o'zi, AI qayta tahlili), kalit mos turadi.
// textHash faqat yaratishda qo'yiladi: rezyume matni keyin o'zgarmaydi.
CandidateSchema.add({
  phoneKey: { type: String, default: '' },
  textHash: { type: String, default: '' }
});
// Kutilayotgan maosh RAQAM bo'lib (so'm, pastki chegara) — qidiruvdagi "maosh N gacha" filtri
// uchun. Matn (salaryExpectation) asosiy, bu undan hisoblanadi (matchScore.parseMoney bilan
// bir xil qoida). Dollardagisi — null: so'm bilan solishtirilmaydi.
CandidateSchema.add({ salaryMin: { type: Number, default: null } });
const salaryMinOf = s => {
  if (!s || /(\$|usd|dollar|доллар|у\.е)/i.test(s)) return null;
  const n = require('../services/matchScore').parseMoney(s);
  return n && n >= 3e5 && n <= 2e8 ? n : null;
};
CandidateSchema.pre('save', function () {
  this.phoneKey = phoneKey(this.phone);
  if (this.isNew || this.isModified('salaryExpectation')) this.salaryMin = salaryMinOf(this.salaryExpectation);
});
CandidateSchema.statics.salaryMinOf = salaryMinOf;

// ── Og'ir fayllar alohida (models/CandidateBlob, 2026-12-10) ──
// Rasm va PDF qayerdan yozilmasin (anketa, bot, hh importi, panel yuklash, dublikat birlashtirish) — shu ilgaklar ularni
// CandidateBlob'ga ko'chiradi va Candidate'da bo'sh qoldiradi. O'qish: services/blobs (eski yozuvlarga ham qaytadi).
// Blob yozilmasa (xato) — xato otiladi, Candidate ham yozilmaydi: fayl yo'qolmaydi.
const BLOB = ['photo', 'fileData'];
const Blob = () => require('./CandidateBlob');
CandidateSchema.pre('save', async function () {
  const set = {};
  for (const f of BLOB) if (this.isModified(f) && this[f]) set[f] = this[f];
  if (!Object.keys(set).length) return;
  await Blob().updateOne({ restaurantId: this.restaurantId, candidateId: this.id }, { $set: Object.assign(set, { at: new Date() }) }, { upsert: true });
  require('../services/blobs').forget(this.restaurantId, this.id);
  for (const f of Object.keys(set)) if (f !== 'at') this[f] = '';
});
for (const op of ['updateOne', 'findOneAndUpdate', 'updateMany']) {
  CandidateSchema.pre(op, async function () {
    const u = this.getUpdate() || {};
    const $set = u.$set || {};
    const mv = {};
    for (const f of BLOB) {
      const v = $set[f] !== undefined ? $set[f] : u[f];
      if (typeof v === 'string') mv[f] = v;          // '' ham — rasm o'chirilsa blob'da ham o'chadi
    }
    if (!Object.keys(mv).length) return;
    const docs = await this.model.find(this.getFilter(), 'restaurantId id').lean();
    if (!docs.length) return;                         // yangi (upsert) hujjat — o'zgarishsiz qoladi, o'qish baribir topadi
    await Blob().bulkWrite(docs.map(d => ({ updateOne: { filter: { restaurantId: d.restaurantId, candidateId: d.id },
      update: { $set: Object.assign({}, mv, { at: new Date() }) }, upsert: true } })));
    for (const d of docs) require('../services/blobs').forget(d.restaurantId, d.id);
    for (const f of Object.keys(mv)) { if ($set[f] !== undefined) $set[f] = ''; if (u[f] !== undefined) u[f] = ''; }
    this.setUpdate(u);
  });
}
// Nomzod o'chirilsa — fayllari ham (dublikat birlashtirish, tozalash): yetim blob Atlas joyini egallamasin
for (const op of ['deleteOne', 'deleteMany', 'findOneAndDelete']) {
  CandidateSchema.pre(op, { document: false, query: true }, async function () {
    const docs = await this.model.find(this.getFilter(), 'restaurantId id').limit(op === 'deleteMany' ? 0 : 1).lean();
    if (docs.length) await Blob().deleteMany({ $or: docs.map(d => ({ restaurantId: d.restaurantId, candidateId: d.id })) });
  });
}
CandidateSchema.index({ restaurantId: 1, phoneKey: 1 });
CandidateSchema.index({ restaurantId: 1, textHash: 1 });

module.exports = mongoose.model('Candidate', CandidateSchema);
