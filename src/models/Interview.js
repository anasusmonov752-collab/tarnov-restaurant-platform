const mongoose = require('mongoose');

// ── SUHBAT (restorandagi uchrashuv) ──────────────────────────
// Qoida YAGONA — services/interviews.js. Mijoz Mini App'da "Suhbatga
// chaqirish" ni bosadi: nomzodga botda bo'sh vaqtlar boradi, u o'zi
// tanlaydi, bir kun va 2 soat oldin eslatma oladi, suhbatdan keyin ikki
// tomondan "keldimi?" so'raladi. Kelmasa — kontakt krediti qaytadi.
//
// Tanlovdagi holat (Shortlist.items[].state = 'interview', interviewAt)
// ham yangilanadi — voronka, appLife va panel o'sha yerdan o'qiydi. Bu
// yozuv esa jarayonning o'zi: kim nima dedi, qaysi eslatma ketdi.
//
// status:
//   offered   — nomzodga vaqtlar yuborildi, hali tanlamagan
//   scheduled — vaqt belgilangan (nomzod tanladi yoki mijoz aniq vaqt berdi)
//   confirmed — nomzod eslatmada "Boraman" dedi
//   done      — keldi
//   declined  — nomzod "bormayman" dedi
//   expired   — nomzod vaqt tanlamadi (24 soat)
//   noshow    — kelmadi
//   conflict  — mijoz "kelmadi", nomzod "bordim" — agentlik hal qiladi
//   cancelled — mijoz bekor qildi yoki yangi taklif bilan almashtirildi
const InterviewSchema = new mongoose.Schema({
  id:          { type: String, required: true },     // qisqa (callback_data 64 bayt)
  agencyId:    { type: String, required: true },
  clientId:    { type: String, required: true },
  candidateId: { type: String, required: true },
  shortlistId: { type: String, required: true },
  vacancyId:   { type: String, default: '' },

  status:  { type: String, default: 'offered' },
  mode:    { type: String, default: 'pick' },        // pick — nomzod tanlaydi | fixed — mijoz aniq vaqt
  slots:   { type: [Date], default: [] },            // taklif qilingan vaqtlar
  at:      { type: Date, default: null },            // belgilangan vaqt
  address: { type: String, default: '' },
  placeName: { type: String, default: '' },
  // Ish joyi suhbat joyidan alohida (2026-12-22) — qoida services/workPlace.js
  workName: { type: String, default: '' },
  viaApp: { type: Boolean, default: false },            // birinchi xabar qisqa, to'liq taklif Mini App'da (inviteView)
  workKind: { type: String, default: '' },            // other | same | many | area | ''
  // Yetkazildi / ko'rdi (2026-12-04): Telegram "o'qildi" bermaydi — birinchi xabar qisqa, "Ko'rish" bosilganda
  // to'liq taklif ochiladi va seenAt yoziladi. deliverFail — xabar yetmadi (botni bloklagan). escalatedAt — 3 soatda
  // javob bo'lmadi, jamoaga xabar va qo'ng'iroq navbati (callQueue)
  deliveredAt: { type: Date, default: null },
  deliverFail: { type: Boolean, default: false },
  seenAt:      { type: Date, default: null },
  msgId:       { type: Number, default: null },
  escalatedAt: { type: Date, default: null },           // tanlangan filial (Client.places)
  geo: { lat: { type: Number, default: null }, lng: { type: Number, default: null } },   // nomzodga xarita pini

  offeredAt:   { type: Date, default: null },
  offerRemindAt: { type: Date, default: null },      // tanlamagan nomzodga bitta eslatma
  zaxAt: { type: Date, default: null },         // javobsiz: shu vaqt zaxiradagi odamga taklif qilingan (services/rekruter)
  nudgeAt:     { type: Date, default: null },        // aniq vaqtga javob bermagan nomzodga kunduzgi eslatma (2026-12-06)
  agencyAnswer: { type: String, default: '' },       // HR telefonda so'radi: yes | no (2026-12-06)
  scheduledAt: { type: Date, default: null },
  confirmedAt: { type: Date, default: null },
  onWayAt:     { type: Date, default: null },
  // Taxminiy yetish vaqti (services/yol): at — qachon yetadi, on — qachon o'lchandi, src — gps | home. Nuqta YOZILMAYDI
  eta: { at: { type: Date, default: null }, on: { type: Date, default: null }, src: { type: String, default: '' } },
  dayAt:       { type: Date, default: null },        // ertalabki / kechki "kuchdami?" xabari (2026-12-22)
  arrivedAt:   { type: Date, default: null },        // nomzod joyida "Yetib keldim" bosdi (2026-12-22)
  declinedAt:  { type: Date, default: null },
  r24At:       { type: Date, default: null },        // bir kun oldingi eslatma ketdi
  r2At:        { type: Date, default: null },        // 2 soat oldingi eslatma ketdi
  warnAt:      { type: Date, default: null },        // mijozga "tasdiqlamadi" ogohlantirishi
  askedAt:     { type: Date, default: null },        // suhbatdan keyin "keldimi?" so'raldi
  reaskAt:     { type: Date, default: null },

  // Filial rahbari (services/hrBranch): suhbat haqida aytildi, bekor bo'lgani aytildi, nomzod yoqdimi (yes | no)
  brToldAt: { type: Date, default: null },
  brOffAt:  { type: Date, default: null },
  brSay:    { type: String, default: '' },
  clientSaid: { type: String, default: '' },          // came | noshow
  candSaid:   { type: String, default: '' },          // went | missed
  refundedAt: { type: Date, default: null },
  refundTries: { type: Number, default: 0 },          // yiqilgan qaytarish urinishlari (tick 8-qadam)
  refundError: { type: String, default: '' },

  // Kredit nomzod QABUL QILGANDA (2026-12-15, Anas: docs/tarix.md "Ko'k yoqa biznes modeli"): mijoz kontakt ochmasdan
  // chaqiradi (deferred) — kredit nomzod vaqtni tanlaganda / "Boraman" deganda / suhbatga kelganda yechiladi
  // (interviews.chargeDeferred). Tanlamasa, bormasa — umuman yechilmaydi.
  deferred:    { type: Boolean, default: false },
  chargedAt:   { type: Date, default: null },
  chargeTries: { type: Number, default: 0 },          // balans yetmay yechilmadi — tick 9-qadam qayta urinadi
  chargeTryAt: { type: Date, default: null },         // oxirgi qayta urinish (soatiga bir)
  // 2-bosqich: keldi, lekin mijoz 3 kun qaror bermadi — nomzoddan "ishga olishdimi?" (yashirin ishga olishni ushlaydi)
  hireAskAt:   { type: Date, default: null },
  candHire:    { type: String, default: '' },         // yes | no
  chargeError: { type: String, default: '' },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

InterviewSchema.index({ id: 1 }, { unique: true });
InterviewSchema.index({ agencyId: 1, shortlistId: 1, candidateId: 1, createdAt: -1 });
InterviewSchema.index({ status: 1, at: 1 });
InterviewSchema.index({ clientId: 1, status: 1, at: 1 });

module.exports = mongoose.model('Interview', InterviewSchema);
