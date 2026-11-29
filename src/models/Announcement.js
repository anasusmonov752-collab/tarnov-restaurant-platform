const mongoose = require('mongoose');

// ── TUGMALI E'LON (services/announce, 2026-11-29) ────────────
// Agentlik admini botga e'lon (rasm/video + matn yoki matn) yuboradi — bot uni
// ostida "📝 Anketa" tugmasi bilan qaytaradi va kanalga / istalgan chatga (inline)
// joylaydi. Tugma faqat BOT yuborgan xabarda bo'ladi (Telegram qoidasi).
// Inline natija uchun fayl id va matn shu yerda saqlanadi.

const AnnouncementSchema = new mongoose.Schema({
  id:           { type: String, required: true, unique: true },   // qisqa kod (inline so'rov matni)
  agencyId:     { type: String, required: true },
  chatId:       { type: String, required: true },                 // admin chati
  srcMsgId:     { type: Number, default: null },                  // admin yuborgan xabar
  previewMsgId: { type: Number, default: null },                  // bot qaytargan tugmali nusxa
  ctlMsgId:     { type: Number, default: null },                  // "Qayerga joylaymiz?" xabari

  kind:     { type: String, default: 'text' },                    // text | photo | video | animation
  fileId:   { type: String, default: '' },
  text:     { type: String, default: '' },                        // matn yoki izoh
  entities: { type: mongoose.Schema.Types.Mixed, default: null }, // formatlash (qalin, havola...)

  vacancyId: { type: String, default: '' },                       // bo'sh — umumiy anketa
  posts: [{ chatId: String, msgId: Number, url: String, at: Date, _id: false }],

  createdAt: { type: Date, default: Date.now }
});

AnnouncementSchema.index({ agencyId: 1, chatId: 1, createdAt: -1 });

module.exports = mongoose.model('Announcement', AnnouncementSchema);
