const mongoose = require('mongoose');

// ── TASHQI VAKANSIYA — KUTISH RO'YXATI (services/extVacancies, 2026-11-29) ──
// Anas: "nomzodlar ko'payib ketdi, vakansiyalar yetarli emas — manbalardan yig'ib, bizning shablon bo'yicha kirit".
// Yig'ilgan e'lon avval SHU YERGA tushadi (nomzodga ko'rinmaydi). Agentlik panelda (tashqi.html) ko'rib,
// tanlaganini "Qo'shish" bosadi — shunda ish beruvchi "Kutilmoqda" mijoz va haqiqiy Vacancy yaratiladi.

const ExtVacancySchema = new mongoose.Schema({
  id:       { type: String, required: true, unique: true },
  agencyId: { type: String, required: true },
  source:   { type: String, required: true },     // cloz | tozaish
  sourceId: { type: String, required: true },     // manbadagi id
  url:      { type: String, required: true },
  category: { type: String, default: '' },        // manba bo'limi (restoran, savdo...)

  // Manbadan — o'zgartirilmagan faktlar (AI qoralama shulardan yoziladi)
  raw: {
    title:       { type: String, default: '' },
    org:         { type: String, default: '' },   // ish beruvchi nomi
    district:    { type: String, default: '' },
    salaryMin:   { type: Number, default: null },
    salaryMax:   { type: Number, default: null },
    salaryUnit:  { type: String, default: '' },   // MONTH | DAY | HOUR ...
    phone:       { type: String, default: '' },
    text:        { type: String, default: '' },   // e'lon matni (markdown/oddiy)
    datePosted:  { type: Date, default: null },
    validThrough: { type: Date, default: null }
  },

  role:   { type: String, default: '' },
  draft:  { type: mongoose.Schema.Types.Mixed, default: null },   // vac.clean'dan o'tgan shablon maydonlari
  employer: { type: mongoose.Schema.Types.Mixed, default: null }, // { name, phone, about, address }
  aiNote: { type: String, default: '' },          // AI rad etgan bo'lsa — sababi
  edited: { type: Boolean, default: false },      // agentlik qo'lda tahrirlagan — qayta AI'dan o'tkazilmaydi
  tries:  { type: Number, default: 0 },           // AI bo'sh/xato javob soni — 3 tadan keyin navbatdan chiqadi

  // new — ko'rib chiqilmagan; imported — Vacancy yaratildi; skipped — agentlik rad etdi;
  // rejected — AI yaroqsiz deb topdi (firibgarlik belgisi, Toshkent emas, ish emas); gone — manbada yopildi
  status:    { type: String, default: 'new' },
  dupOf:     { type: String, default: '' },       // shu ish beruvchi+lavozim bo'yicha mavjud vakansiya id
  vacancyId: { type: String, default: '' },
  clientId:  { type: String, default: '' },
  error:     { type: String, default: '' },

  fetchedAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

ExtVacancySchema.index({ agencyId: 1, source: 1, sourceId: 1 }, { unique: true });
ExtVacancySchema.index({ agencyId: 1, status: 1, fetchedAt: -1 });

module.exports = mongoose.model('ExtVacancy', ExtVacancySchema);
