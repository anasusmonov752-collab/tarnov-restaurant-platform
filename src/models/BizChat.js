const mongoose = require('mongoose');

// ── TELEGRAM BUSINESS: avtomatik javob jurnali (services/bizReply, 2026-12-08) ──
// Anasning shaxsiy akkauntiga (Telegram Business -> Chatbotlar) bot ulangan: odam yozsa, bot shu akkaunt
// NOMIDAN bir marta shaxsiy javob beradi (ism, vaqt, lavozim + anketa havolasi).
// Bitta suhbat — bitta yozuv: javob berilgan (repliedAt) yoki akkaunt egasi o'zi yozgan (ownerAt) — keyin jim.

const BizChatSchema = new mongoose.Schema({
  connectionId: { type: String, required: true },     // business_connection_id
  chatId:       { type: String, required: true },     // suhbatdosh (nomzod) chat id
  ownerId:      { type: String, default: '' },        // akkaunt egasi (Telegram user id)
  name:         { type: String, default: '' },        // suhbatdosh ismi (Telegram profilidan)
  username:     { type: String, default: '' },
  firstText:    { type: String, default: '' },        // birinchi xabari (200 belgi)
  role:         { type: String, default: '' },        // matndan tanilgan lavozim (bizReply.roleOf)
  repliedAt:    { type: Date, default: null },        // bot javob berdi
  ownerAt:      { type: Date, default: null },        // egasi o'zi yozdi — bot aralashmaydi
  error:        { type: String, default: '' },
  createdAt:    { type: Date, default: Date.now }
});

BizChatSchema.index({ connectionId: 1, chatId: 1 }, { unique: true });
BizChatSchema.index({ createdAt: -1 });

module.exports = mongoose.model('BizChat', BizChatSchema);
