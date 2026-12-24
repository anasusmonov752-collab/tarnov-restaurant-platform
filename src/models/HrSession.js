// ── TALENTHUB HR (veb): KIRISH ───────────────────────────────
// Parol yo'q: kompyuterda havola ochiladi, Telegramda tasdiqlanadi (services/hrLogin). Bitta yozuv — bitta brauzer.
//   wait — havola berilgan, Telegram javobi kutilmoqda (5 daqiqa)
//   ok   — Telegramda tasdiqlandi, brauzer hali cookie olmagan
//   on   — ishlayapti (30 kun)
// Bazada kalitning o'zi emas, xeshi turadi: baza nusxasi bilan birovning nomidan kirib bo'lmaydi.
const mongoose = require('mongoose');

const HrSessionSchema = new mongoose.Schema({
  hash:  { type: String, required: true },       // sha256: 'wait'/'ok' da brauzer kaliti, 'on' da cookie
  token: { type: String, default: '' },          // bot havolasi: hr_<token> (bir martalik)
  num:   { type: Number, default: 0 },           // ekrandagi raqam — Telegramda shuni tanlaydi
  opts:  { type: [Number], default: [] },
  state: { type: String, default: 'wait' },      // wait | ok | on | no
  chatId:   { type: String, default: '' },
  agencyId: { type: String, default: '' },
  clientId: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true }
});

HrSessionSchema.index({ hash: 1 }, { unique: true });
HrSessionSchema.index({ token: 1 }, { partialFilterExpression: { token: { $gt: '' } } });
HrSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('HrSession', HrSessionSchema);
