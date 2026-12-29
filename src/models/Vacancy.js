const mongoose = require('mongoose');

// ── VAKANSIYA ────────────────────────────────────────────────
// Ikkala kabinetning markazi: mijoz shu yerda nima kerakligini yozadi,
// nomzod shu ro'yxatdan ko'radi va ariza beradi.
//
// Ikki qismga bo'lingan — bu ataylab:
//   TALAB   — kimni qidiramiz. Qidiruv filtri shundan quriladi.
//   TAKLIF  — nima beramiz. Qo'ng'iroqda aytiladi, nomzod shuni o'qiydi.
//
// Avval ikkisi aralash edi va qo'ng'iroq paytida "qancha maosh?" degan
// savolga javob topib bo'lmasdi.

const VacancySchema = new mongoose.Schema({
  id:       { type: String, required: true },
  agencyId: { type: String, required: true },
  clientId: { type: String, required: true },

  title: { type: String, required: true, trim: true },   // "Ofitsiant, kechki smena"
  role:  { type: String, default: 'boshqa' },            // ROLE_KEYS dan

  // ── TALAB ──
  minExp:    { type: Number, default: null },   // yil
  minAge:    { type: Number, default: null },
  maxAge:    { type: Number, default: null },
  ageAny:    { type: Boolean, default: false },   // yosh "farqi yo'q" deb aniq aytilgan (4 asosiy talab, 2026-12-06)
  languages: { type: [String], default: [] },
  shift:     { type: String, default: '' },     // kunduzgi | kechki | ikkalasi
  location:  { type: String, default: '' },     // tuman; bo'sh bo'lsa mijoznikidan olinadi

  // ── TAKLIF ──
  salaryFrom: { type: Number, default: null },
  salaryTo:   { type: Number, default: null },
  schedule:   { type: String, default: '' },    // "6/1, 10:00-22:00"
  conditions: { type: String, default: '' },    // ovqat, forma, yo'l kira
  startDate:  { type: Date,   default: null },  // qachon kerak
  headcount:  { type: Number, default: 1 },     // nechta odam

  notes: { type: String, default: '' },

  // ── NOMZOD UCHUN TAVSIF (2026-10-22) ──
  // Ilgari 13 ta vakansiya "Ofitsiant · Toshkentda restoran" bo'lib bir-
  // biridan farq qilmasdi, kunlik maosh matn ichida yashirin edi — soxtaga
  // o'xshardi. Hammasi ixtiyoriy: eski vakansiyalar o'zgarishsiz ishlaydi.
  venue:        { type: String, default: '' },   // joy tavsifi NOMSIZ: "Uyg'ur oshxonasi restorani, 3 filial"
  landmark:     { type: String, default: '' },   // mo'ljal: "Bodomzor metrosi yonida"
  // Aniq joy xaritada (2026-12-02, Anas: "nomzod bosib, kattalashtirib aniq manzilni ko'rsin" — aniq nuqta,
  // taxminiy hudud emas, uning qarori). Panelda xaritadan tanlanadi; nomzodga — kabinetda xarita, botda lokatsiya.
  geo: {
    lat:     { type: Number, default: null },
    lng:     { type: Number, default: null },
    address: { type: String, default: '' }       // ko'cha, uy: "Yusuf Xos Hojib ko'chasi, 62/2"
  },
  salaryPeriod: { type: String, default: 'month' }, // month | day | shift — salaryFrom/To nimaga
  salaryNego: { type: Boolean, default: false },    // raqamsiz "maosh kelishiladi" (e'londa aniq yozilgan) — to'liq hisoblanadi
  // uzs | usd — top lavozimlarda maosh dollarda aytiladi ("1000 $ dan", 2026-11-17).
  // usd vakansiya so'mli hisoblarga (bozor maoshi, moslik bali, maosh oralig'i) KIRMAYDI.
  salaryCurrency: { type: String, default: 'uzs' },
  payout:       { type: String, default: '' },   // daily | weekly | tenday | twice | monthly — qachon to'lanadi
  perks:        { type: [String], default: [] }, // th-i18n PERK_KEYS
  duties:       { type: [String], default: [] }, // vazifalar — qisqa bandlar
  requirements: { type: [String], default: [] }, // talablar — qisqa bandlar (minExp/yosh/tildan tashqari)
  hook:         { type: String, default: '' },   // bir qatorli jalb — e'londagi haqiqiy fakt
  // Agentlik ish beruvchiga qo'ng'iroq qilib o'rin ochiqligini tasdiqladi.
  // confirmedAt'dan farqi: u — "ro'yxatda tursin" taymeri, bu — ishonch belgisi.
  verifiedAt:   { type: Date, default: null },

  // ── RUSCHA MATN (2026-11-18) ──
  // Nomzod kabineti va bot rus tilida, lekin erkin matn (joy, vazifalar,
  // shartlar) faqat o'zbekcha edi — ruscha kabinetda yarmi o'zbekcha chiqardi.
  // Bo'sh maydon — asosiy (o'zbekcha) matn ko'rsatiladi: vac.tx() qoidasi.
  // Tuman (location) bu yerda YO'Q — u qidiruv filtri, joy nomlari bir xil.
  ru: {
    title:        { type: String, default: '' },
    venue:        { type: String, default: '' },
    landmark:     { type: String, default: '' },
    hook:         { type: String, default: '' },
    schedule:     { type: String, default: '' },
    conditions:   { type: String, default: '' },
    duties:       { type: [String], default: [] },
    requirements: { type: [String], default: [] }
  },

  status: { type: String, default: 'open' },    // open | paused | closed
  // TOP status (2026-12-03, Anas: "Telegram Premium kabi — status bo'yicha vakansiyalar tepada"):
  // muddatgacha nomzod ro'yxatida birinchi (bir lavozimda ko'pi bilan vacancy.TOP_PER_ROLE ta), "TOP" belgisi bilan.
  topUntil: { type: Date, default: null },
  topAt:    { type: Date, default: null },
  topFree:  { type: Boolean, default: false },   // sinov uchun bepul berilgan (sotuv ilmog'i)
  // Sinov mijozining vakansiyasi — haqiqiy nomzodlarga ko'rinmaydi (pastdagi hook)
  isTest: { type: Boolean, default: false },

  // Agentlik kanalidagi e'lon (services/jobPost). closedAt — vakansiya
  // yopilgach postga "Yopildi" yozilgan.
  channelPost: {
    chatId:    { type: String, default: '' },
    messageId: { type: Number, default: 0 },
    url:       { type: String, default: '' },
    postedAt:  { type: Date, default: null },
    closedAt:  { type: Date, default: null },
    // Joylab bo'lmadi (bot admin emas, kanal o'zgargan) — avtomatik qayta urinish 6 soatdan keyin
    failedAt:  { type: Date, default: null },
    error:     { type: String, default: '' }
  },
  // Bazadagi mos nomzodlarga "sizga mos ish" xabari (services/jobPost)
  alertedAt: { type: Date, default: null },
  alertedN:  { type: Number, default: 0 },

  // Qayerdan paydo bo'lgan: manual = mijoz/agentlik qo'lda yozgan,
  // search = bot qidiruvidan tanlov qilinganda o'zi yaratilgan
  // (services/vacancyAuto.js). search'da sarlavha shablondan yasaladi.
  source: { type: String, default: 'manual' },
  // source = 'ext' — tashqi manbadan (services/extVacancies): manba havolasi, oxirgi tekshiruv.
  // Har kuni manba qayta ko'riladi: yopilgan bo'lsa bizda ham yopiladi, ochiq bo'lsa confirmedAt yangilanadi.
  ext: {
    source:       { type: String, default: '' },   // cloz | tozaish
    url:          { type: String, default: '' },
    sourceId:     { type: String, default: '' },
    validThrough: { type: Date, default: null },
    postedAt:     { type: Date, default: null },   // manbada joylangan sana (Telegram posti — 30 kundan keyin yopiladi)
    checkedAt:    { type: Date, default: null }
  },

  // Nomzodlarning ochiq ro'yxatida ko'rinadimi. Avtomatik vakansiya
  // yopiq tug'iladi — mijoz e'lon qilmoqchi bo'lmagan, faqat qidirgan.
  // Eski hujjatlarda maydon yo'q: so'rovlarda { $ne: false } ishlatiladi.
  listed: { type: Boolean, default: true },

  // Soxta e'lon muammosining yechimi: mijoz vakansiyani muntazam
  // tasdiqlab turadi. Tasdiqlanmasa nomzodlarga ko'rsatilmaydi —
  // "2 kun oldin tasdiqlangan" degan belgi ishonch beradi.
  confirmedAt: { type: Date, default: Date.now },

  // Yangi mos nomzod chiqsa mijozga xabar berilsinmi
  autoNotify: { type: Boolean, default: true },

  // Qaysi filialga (Client.places). Bo'sh — aytilmagan (services/hr joy nomidan taxmin qiladi, yozib qo'ymaydi)
  placeId: { type: String, default: '' },
  // TalentHub HR: kim qidiradi, qachongacha, tarixi. Nomzodga hech narsasi ko'rinmaydi
  hr: {
    owner:  { type: String, default: '' },         // a'zo id (services/hr memberId); bo'sh — HR rahbari
    due:    { type: Date, default: null },
    at:     { type: Date, default: null },         // tasdiqlangan payt — olinganlar shundan sanaladi
    pausedAt: { type: Date, default: null },
    nice:   { type: [String], default: undefined },   // «bo'lsa yaxshi» talab turlari (lang | exp | time ...); qolgani shart
    qa:     { type: [{ _id: false, q: String, a: String }], default: undefined },   // nomzodlar savoliga HR javobi — AI shuni aytadi
    savol:  { type: [{ _id: false, id: String, q: String, ru: String }], default: undefined },   // kompaniyaning o'z savollari — AI oxirida so'raydi
    aiLim:  { type: Number, default: 0 },          // shuncha mos odam topilsa, AI yangi suhbat ochmaydi (0 — cheksiz)
    vaqt:   { days: { type: [Number], default: undefined }, from: String, to: String },      // shu ish uchun suhbat kunlari va soatlari; yo'q bo'lsa kompaniyaniki (ivPrefs)
    zaxira: { type: Boolean, default: false },      // tasdiqlamagan odam o'rniga keyingi mos odamga shu vaqt taklif qilinadi
    baho:   { type: Object, default: undefined },   // 100 ballik baho savollari: hammaga bir xil. { id, Q, taj, at, kim } (services/topshiriq.toplam)
    aiAt:   { type: Date, default: null },         // vazifa AI'ga topshirilgan payt
    aiTek:  { at: { type: Date, default: null }, ok: Number, n: Number },      // oxirgi tekshiruv (rekKonsol.tekshir)
    hidden: { type: [String], default: [] },       // bazadan taklif qilingan, «mos emas» deyilgan nomzodlar
    log:    { type: [{ _id: false, t: Date, by: String, m: String }], default: [] }
  },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  closedAt:  { type: Date, default: null },
  // "Hali ochiqmi?" mijozga so'ralgan payt (services/vacancyRefresh) — har tasdiq davrida bir marta
  staleAskAt: { type: Date, default: null }
});

VacancySchema.index({ agencyId: 1, id: 1 }, { unique: true });
VacancySchema.index({ agencyId: 1, clientId: 1, createdAt: -1 });
// Nomzodga ko'rsatiladigan ro'yxat uchun
VacancySchema.index({ agencyId: 1, status: 1, role: 1, confirmedAt: -1 });

// Vakansiya uch joyda yaratiladi (panel, Mini App formasi, avtomatik) —
// "sinov mijozining vakansiyasi = sinov" qoidasi shu yerda, bir marta
VacancySchema.pre('validate', async function () {
  if (!this.isNew || !this.clientId || this.isTest) return;
  const Client = require('./Client');
  const c = await Client.findOne({ agencyId: this.agencyId, id: this.clientId }, 'isTest').lean();
  if (c && c.isTest) this.isTest = true;
});

module.exports = mongoose.model('Vacancy', VacancySchema);
