const mongoose = require('mongoose');

// ── ANKETA TO'LDIRILISHI ─────────────────────────────────────
// Nomzod havolani bosgan zahoti yaratiladi (bot /start), har javobda
// yangilanadi. Nomzod (Candidate) faqat OXIRIDA, rozilik berilgach
// yasaladi — chala anketa bazani axlatga to'ldirmasin.
//
// step — oxirgi javob berilgan savol: qaysi savolda tashlab
// ketilayotganini shu ko'rsatadi (keyingi bosqich — statistika va eslatma).

const SurveyResponseSchema = new mongoose.Schema({
  id:        { type: String, required: true },
  agencyId:  { type: String, required: true },
  surveyId:  { type: String, required: true },
  vacancyId: { type: String, default: '' },     // vakansiya havolasidan kelgan bo'lsa
  channel:   { type: String, default: '' },     // e'lon manbasi: ig, tg, olx, qr ...

  tgUserId:  { type: String, required: true },  // kim to'ldiryapti (initData bilan tekshiriladi)
  chatId:    { type: String, default: '' },
  lang:      { type: String, default: '' },     // anketa tili (uz | ru)
  tgLang:    { type: String, default: '' },     // Telegram tili (taxmin) — faqat eslatma tili uchun, anketa tili emas

  // Botda (vakansiyasiz /start) tanlangan lavozim va o'sha ekranda ko'rsatilgan ishlar:
  // anketa lavozimni QAYTA so'ramaydi (survey.presetRoleOf), tugagach shu ishlarga ariza
  // o'zi ketadi (survey.finalize). Bot matni shuni va'da qiladi (ft.cAsk).
  role:      { type: String, default: '' },
  offerIds:  { type: [String], default: [] },

  answers:   { type: mongoose.Schema.Types.Mixed, default: {} },
  photo:     { type: String, default: '' },     // dataURL — answers'da emas, ro'yxatlar yengil bo'lsin

  // Tizim galereyasi/kamerasi ochildi (anketa.html pick): shundan keyin rasm yo'q bo'lsa — ilova yopilib qolgan
  // bo'lishi mumkin; qaytganda sahifa ichidagi kamera birinchi taklif qilinadi. photoOs — qaysi telefonda
  photoTryAt: { type: Date, default: null },
  photoOs:    { type: String, default: '' },

  // Telefon: "Raqamni ulashish" — Telegram bot'ga kontakt xabari yuboradi,
  // webhook uni SHU YERGA yozadi (contact.user_id === from.id). Mini App
  // qaytargan raqamga ishonmaymiz — u brauzer tomonida.
  phone:           { type: String, default: '' },
  phoneVerifiedAt: { type: Date, default: null },

  step:        { type: String, default: '' },
  // started | done | merged; edit | edited — yuborilgan anketani tuzatish (services/tuzat): yangi anketa EMAS,
  // statistika, eslatma va ariza yo'llariga kirmaydi
  status:      { type: String, default: 'started' },
  touched:     { type: [String], default: [] },        // tuzatishda javobi o'zgargan savollar
  was:         { type: mongoose.Schema.Types.Mixed, default: null },   // tuzatishdan oldingi telefon va tajriba (agentlik xabari)
  finalizingAt: { type: Date, default: null },         // survey.finalize atomik egallashi (ikki bosish)
  // merged — javobsiz takror yozuv asosiysiga qo'shilgan (services/migrations mergeShells;
  // o'chirilmaydi, statistikaga kirmaydi). Eski tugma uni ochsa — asosiysi ochiladi.
  mergedInto:  { type: String, default: '' },
  isTest:      { type: Boolean, default: false },           // admin test rejimida boshlangan
  candidateId: { type: String, default: '' },

  startedAt:   { type: Date, default: Date.now },
  updatedAt:   { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },

  // Chala anketa eslatmasi (services/reminders): nechta yuborildi, oxirgisi
  // qachon; remindStop — botni bloklagan, boshqa yozilmaydi
  reminders:   { type: Number, default: 0 },
  remindedAt:  { type: Date, default: null },
  remindStop:  { type: Boolean, default: false },

  // Ovozli anketa (services/voiceIntake): nomzod gapiradi, AI javoblarni
  // to'ldiradi, yetishmaganini bot chatda bittadan so'raydi. Oxiri — o'sha
  // survey.finalize (dublikat, ariza, telefon qoidalari bitta).
  // vstep: consent -> wait (ovoz kutilmoqda) -> review (AI tushungani) -> chase (yetishmagan savol)
  refBy:       { type: String, default: '' },      // do'st tavsiyasi (f_<kod>) — taklif qilgan nomzod id
  mode:        { type: String, default: '' },      // '' | 'voice'
  vstep:       { type: String, default: '' },
  vAsk:        { type: String, default: '' },      // hozir so'ralayotgan savol id
  vSummary:    { type: String, default: '' },      // AI qisqa tavsifi (rezyumedagi "o'zi haqida")
  voiceFileId: { type: String, default: '' },      // ovozli rezyume (mijoz eshitadi)
  voiceDur:    { type: Number, default: 0 }
});

SurveyResponseSchema.index({ agencyId: 1, id: 1 }, { unique: true });
SurveyResponseSchema.index({ id: 1 });
SurveyResponseSchema.index({ tgUserId: 1, status: 1, updatedAt: -1 });
SurveyResponseSchema.index({ agencyId: 1, surveyId: 1, status: 1 });

module.exports = mongoose.model('SurveyResponse', SurveyResponseSchema);
