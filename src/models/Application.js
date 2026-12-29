const mongoose = require('mongoose');

// ── ARIZA ────────────────────────────────────────────────────
// Nomzod vakansiyaga o'zi ariza beradi. Bu qidiruvga QARAMA-QARSHI
// oqim: u yerda biz nomzodni topamiz, bu yerda nomzod bizni topadi.
//
// Lekin natija bir xil joyga quyiladi: mijoz arizachini ham anonim
// ko'radi, tanlaydi, siz tekshirasiz, kontakt ochiladi va kredit
// yechiladi. Alohida pul modeli yaratmadik — bitta oqim, ikki manba.
//
// Shuning uchun Application bosqichlari qisqa: u faqat "ariza tanlovga
// kirdimi yoki yo'qmi" ni kuzatadi. Undan keyingi hayot Shortlist'da.

const ApplicationSchema = new mongoose.Schema({
  id:          { type: String, required: true },
  agencyId:    { type: String, required: true },
  vacancyId:   { type: String, required: true },
  candidateId: { type: String, required: true },
  clientId:    { type: String, required: true },   // vakansiya egasi

  // new         - yangi, hali ko'rilmagan
  // seen        - mijoz ko'rdi
  // shortlisted - mijoz tanladi, Shortlist'ga o'tdi
  // rejected    - mijoz rad etdi
  state: { type: String, default: 'new' },
  isTest: { type: Boolean, default: false },   // sinov nomzodining arizasi — sanoqlarga kirmaydi

  // Nomzodning qisqa xati (ixtiyoriy)
  // 'own' — kompaniyaning O'Z e'loni orqali kelgan (TalentHub HR havolasi): ismi va telefoni ochiq, chaqirish bepul.
  // Bo'sh — TalentHub nomzodi: odatdagi qoida (services/applications ownFor)
  src:     { type: String, default: '' },
  message: { type: String, default: '' },
  // Mijozning rad sababi (Mini App: exp | req | sched | salary | filled | other — appLife.RJ_KEYS)
  reason:  { type: String, default: '' },
  // Mijoz arizani boshqa vakansiyasiga o'tkazdi (2026-12-03): qaysi vakansiyadan, qachon
  movedFrom: { type: String, default: '' },
  movedAt:   { type: Date, default: null },
  // Agentlik rad sababi (applications.REJECT_WHY): nomzodga boradigan matn shunga qarab tanlanadi
  rejectWhy: { type: String, default: '' },

  shortlistId: { type: String, default: '' },      // tanlangach to'ladi

  // Agentlik shu arizani ish beruvchiga tavsiya qildi (panel "Potensial mijozlar").
  // Potensial (managed) mijoz Mini App'da FAQAT tavsiya qilinganlarni ko'radi — vacancy.clientAppFilter
  recommendedAt: { type: Date, default: null },
  // Panel "Muqova" (2026-12-09): HR "Tanlanganlar"ga qo'ydi (yurakcha). Nomzodga xabar BORMAYDI, holat o'zgarmaydi
  starredAt: { type: Date, default: null },

  // Botdagi dastlabki tekshiruv (services/prescreen) — HR qo'ng'irog'i o'rniga.
  // step: fit -> fitWhy? -> start -> commute -> voice -> done
  screen: {
    step:      { type: String, default: '' },
    fit:       { type: String, default: '' },     // ok | sal | no — shartlar mosmi
    fitWhy:    { type: String, default: '' },     // sal | far | shift | other
    start:     { type: String, default: '' },     // now | week | later | busy
    startPre:  { type: Boolean, default: false }, // anketadagi "qachondan" dan olingan — so'ralmaydi
    geoPre:    { type: Boolean, default: false }, // uyi va ish joyi xaritada bor — yo'l so'ralmaydi (services/distance)
    commute:   { type: String, default: '' },     // 30 | 60 | 90 | na (daqiqa)
    voiceFileId: { type: String, default: '' },   // Telegram file_id (shu bot uchun)
    voiceDur:  { type: Number, default: 0 },
    voiceQ:    { type: String, default: '' },     // qaysi savolga javob: ov.<lavozim>.<n> (services/ovoz)
    startedAt: { type: Date, default: null },
    remindedAt: { type: Date, default: null },
    resentAt:  { type: Date, default: null },      // kabinetdagi "Javob berish" — savol qayta yuborildi
    doneAt:   { type: Date, default: null }
  },

  // AI rekruter suhbati (services/rekruter): holati, nomzod aytgan faktlar, yozishma va HR'ga savollari
  rek: {
    state:  { type: String, default: '' },        // ask | time | ready | hr | booked | quit
    why:    { type: String, default: '' },
    need:   { type: String, default: '' },
    til:    { type: String, default: '' },        // uz | kr | ru — oxirgi xabarining yozuvi
    facts:  { type: Object, default: undefined },
    turns:  { type: [{ _id: false, k: String, t: String, at: Date }], default: undefined },   // k: n — nomzod, b — AI
    ask:    { type: [{ _id: false, q: String, a: { type: String, default: '' }, at: Date }], default: undefined },
    prop:   { type: Date, default: null },        // «shu vaqtga yozaymi?» deb so'ralgan vaqt
    startedAt: { type: Date, default: null },
    lastAt: { type: Date, default: null },
    reAt:   { type: Date, default: null },        // eslatma ketgan
    re2At:  { type: Date, default: null },        // ikkinchi eslatma (ertasi kuni)
    wish:   { type: Date, default: null },        // TalentHub nomzodi tanlagan vaqt: chaqirishni HR tasdiqlaydi
    zax:    { type: Date, default: null },        // zaxiradan taklif qilingan band vaqt (services/rekruter.zaxira)
    odam:   { type: Date, default: null },        // suhbatni HR o'z qo'liga olgan: AI jim turadi
    vaz:    { type: Object, default: undefined }, // HR topshirig'i: savollari, javoblari va xulosasi (services/topshiriq)
    bal:    { type: Object, default: undefined }, // 100 ballik baho: { b, r, tp, t } — tp bir xil bo'lgandagina solishtiriladi (services/baho)
    mos:    { type: Date, default: null }         // HR «mos» deb qaror qilgan: talab qayta to'siq bo'lmaydi
  },

  // AI saralash (services/aiScreen) — ariza SHU vakansiya talablari bo'yicha baholanadi (1–10).
  // decision: fit (7+, mijozga) | reserve (5–6) | reject (1–4, sabab bilan) | review (ma'lumot yetmaydi yoki
  // AI xulosasi faktlarga zid — HR hal qiladi). final — HR o'zgartirgan qaror (bo'lsa shu bajariladi).
  // actedAt — qaror bajarildi va nomzodga javob ketdi (takror bajarilmaydi).
  ai: {
    score:    { type: Number, default: null },
    decision: { type: String, default: '' },
    reason:   { type: String, default: '' },      // exp | sched | req | role (rad sababi — nomzodga shablon matn)
    reqIdx:   { type: Number, default: -1 },      // reason=req: vakansiya talablaridan qaysi biri
    exp:      { v: { type: String, default: '' }, note: { type: String, default: '' } },
    sched:    { v: { type: String, default: '' }, note: { type: String, default: '' } },
    reqs:     { v: { type: String, default: '' }, note: { type: String, default: '' } },
    summary:  { type: String, default: '' },
    guard:    { type: String, default: '' },      // server nega "review"ga o'tkazdi
    final:    { type: String, default: '' },
    finalBy:  { type: String, default: '' },
    at:       { type: Date, default: null },
    ver:      { type: Number, default: 0 },
    by:       { type: String, default: '' },      // gemini | claude (lokal baholash, Claude Code)
    tries:    { type: Number, default: 0 },
    err:      { type: String, default: '' },
    actedAt:  { type: Date, default: null },
    acted:    { type: String, default: '' }
  },
  reserveAt: { type: Date, default: null },     // zaxira ro'yxatida (nomzodga xabar ketgan)

  createdAt: { type: Date, default: Date.now },
  seenAt:    { type: Date, default: null },      // mijoz ko'rdi
  decidedAt: { type: Date, default: null },
  // Agentlik tomoni (panel "Arizalar"): nomzod "ko'rib chiqildi / HR bog'landi"ni
  // sana bilan ko'radi — services/appLife.stepsFor
  agencySeenAt: { type: Date, default: null },
  contactedAt:  { type: Date, default: null },
  // "HR 24 soatda qo'ng'iroq qiladi" nazorati (services/slaAlert): admin chatiga
  // 18 soatda ogohlantirish, 24 soatda kechikish — har biri bir marta
  slaWarnAt:    { type: Date, default: null },
  slaLateAt:    { type: Date, default: null }
});

// Bitta nomzod bitta vakansiyaga bir marta ariza beradi
ApplicationSchema.index({ vacancyId: 1, candidateId: 1 }, { unique: true });
ApplicationSchema.index({ agencyId: 1, clientId: 1, state: 1, createdAt: -1 });
ApplicationSchema.index({ agencyId: 1, candidateId: 1, createdAt: -1 });
// Taymerlar (har 2 daqiqa): SLA nazorati va botdagi tekshiruv eslatmasi — kolleksiyani to'liq o'qimasin
ApplicationSchema.index({ state: 1, contactedAt: 1, createdAt: 1 });
ApplicationSchema.index({ 'screen.step': 1, 'screen.startedAt': 1 });
ApplicationSchema.index({ 'rek.state': 1, 'rek.lastAt': 1 });
ApplicationSchema.index({ 'rek.vaz.h': 1, 'rek.lastAt': 1 }, { partialFilterExpression: { 'rek.vaz.h': 'gap' } });
// AI saralash taymeri: baholanmagan qaror kutayotgan arizalar
ApplicationSchema.index({ agencyId: 1, state: 1, 'ai.at': 1, createdAt: 1 });

module.exports = mongoose.model('Application', ApplicationSchema);
