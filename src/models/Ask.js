const mongoose = require('mongoose');

// Mijozning nomzodga savoli — kontakt ochilmasdan (services/ask, 2026-12-22)
const AskSchema = new mongoose.Schema({
  id:          { type: String, required: true, unique: true },
  agencyId:    { type: String, required: true },
  clientId:    { type: String, required: true },
  candidateId: { type: String, required: true },
  vacancyId:   { type: String, default: '' },
  key:         { type: String, default: '' },        // tayyor savol kaliti (aq.q.<key> yoki ov.<lavozim>.<n>) — nomzodga o'z tilida boradi
  voice:       { type: Boolean, default: false },    // «Ovozini so'rash»: ovozli javob kutiladi (services/ovoz)
  text:        { type: String, default: '' },        // o'zi yozgan savol
  // sent — botda nomzodga ketdi; hr — nomzod botda yo'q, savol HR'ga tushdi; answered — javob keldi
  xabar:       { type: Boolean, default: false },    // savol emas, HR xabari (panel: AI'ga buyruq): javobi shart emas, savollar chegarasiga kirmaydi
  status:      { type: String, default: 'sent', enum: ['sent', 'hr', 'answered'] },
  answer:      { type: String, default: '' },
  own:         { type: Boolean, default: false },    // kompaniyaning o'z arizachisi: aloqa ochiq, matn yashirilmaydi
  voiceFileId: { type: String, default: '' },        // ovozli javob. TalentHub nomzodiniki chaqirilgandan keyin eshitiladi (ovozda telefon aytib yuborishi mumkin)
  voiceDur:    { type: Number, default: 0 },
  tgMessageId: { type: Number, default: null },      // nomzodga ketgan xabar — unga "reply" ham javob
  replyAt:     { type: Date, default: null },        // "Javob berish" bosilgan vaqt
  createdAt:   { type: Date, default: Date.now },
  answeredAt:  { type: Date, default: null }
});
AskSchema.index({ agencyId: 1, clientId: 1, candidateId: 1, createdAt: -1 });
AskSchema.index({ agencyId: 1, candidateId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Ask', AskSchema);
