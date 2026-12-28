// ── NOMZOD TELEFONI: QO'NG'IROQ RAQAMI VA TELEGRAM RAQAMI ────
// Ko'p odamning Telegrami bir raqamda, o'zi gaplashadigani boshqa raqamda (2026-12-28, Anas). Shuning uchun ikki maydon:
//   phone    — ish beruvchi qo'ng'iroq qiladigan raqam (hamma joyda shu ko'rinadi)
//   tgPhone  — Telegram tasdiqlagan raqam ("Raqamni ulashish"); phone boshqa bo'lsa ham yo'qolmaydi
// phoneVerifiedAt faqat phone'ning O'ZI Telegram tasdiqlagan bo'lsa turadi. phoneOwn — nomzod boshqa raqamni ataylab
// aytgan: keyin kontakt ulashilsa ham ustidan yozilmaydi. Telefonni nomzod tomonidan yozadigan har joy shu yerdan o'tadi.

const { phoneKey } = require('../utils/candidateKeys');
const { validPhone } = require('./applyReveal');

const norm = p => require('./survey').normPhone(p);
const same = (a, b) => !!phoneKey(a) && phoneKey(a) === phoneKey(b);

// Tasdiqlangan raqam eski yozuvlarda faqat phone'da turadi — almashtirishdan oldin tgPhone'ga ko'chiriladi
function keepTg(c) {
  if (!c.tgPhoneAt && c.phoneVerifiedAt && c.phone) { c.tgPhone = c.phone; c.tgPhoneAt = c.phoneVerifiedAt; }
}

/** Nomzod qo'ng'iroq raqamini o'zi yozdi. @returns {boolean} o'zgardimi */
function own(c, phone) {
  if (!validPhone(phone)) return false;
  if (same(c.phone, phone)) return false;
  keepTg(c);
  const tg = same(c.tgPhone, phone);
  c.phone = norm(phone);
  c.phoneVerifiedAt = tg ? c.tgPhoneAt : null;
  c.phoneOwn = !tg;
  return true;
}

/** Telegram kontakti keldi. O'zi aytgan boshqa raqami bo'lsa — qo'ng'iroq raqami o'sha qoladi (force — shu raqamni tanladi) */
function shared(c, phone, at = new Date(), force = false) {
  c.tgPhone = norm(phone); c.tgPhoneAt = at;
  if (c.phoneOwn && c.phone && !force && !same(c.phone, phone)) return false;
  c.phone = norm(phone); c.phoneVerifiedAt = at; c.phoneOwn = false;
  return true;
}

/** Odam Telegram raqami bilan tasdiqlangan (qo'ng'iroq raqami boshqa bo'lsa ham) */
const confirmed = c => !!(c && (c.phoneVerifiedAt || c.tgPhoneAt));
/** Telegramdagi raqami, agar qo'ng'iroq raqamidan boshqa bo'lsa */
const other = c => (c && c.tgPhoneAt && c.tgPhone && !same(c.tgPhone, c.phone) ? c.tgPhone : '');

module.exports = { own, shared, confirmed, other, same, keepTg };
