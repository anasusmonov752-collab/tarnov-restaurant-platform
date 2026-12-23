// ── TARIFLAR — YAGONA JADVAL ─────────────────────────────────
// 2026-12-15, Anas tasdiqladi (docs/tarix.md "Ko'k yoqa biznes modeli"): ommaviy lavozimlar uchun
// Start 299 000 — 3 nomzod, Biznes 799 000 — 10, Tarmoq 1 500 000 — 30; hammasi 30 kun; yangi restoranga 1 bepul.
// Kalitlar (base/pro/max) o'zgarmaydi — to'lov tizimlari, buyurtmalar va bazadagi `plan.key` shularga bog'langan;
// ko'rinadigan nomi th-i18n `plan.*` da.
// 1 kredit = suhbatga chaqirilgan 1 nomzod. Kelmasa yoki ishga olinmasa — qaytadi (shortlist.giveBack, 2026-12-23). Muddat tugaganda
// ishlatilmagan kreditlar yonadi (billing.tick), yangi tarif olinsa qolgani YANGISIGA qo'shiladi.
// Tarif darajasidagi kafolat ("kamida N nomzod", "oy ichida 1 xodim") 2026-12-15 dan YO'Q — kafolat har nomzodda
// (kelmasa qaytadi; ishga chiqqandan keyin — services/placements).
// Eski narxlar (2026-10-23): Base 499 000/14 kun/10, Pro 999 000/30/30, Max 2 999 000/30/100 + shaxsiy HR.

const PLANS = {
  base: { key: 'base', price: 299000,  days: 30, contacts: 3 },
  pro:  { key: 'pro',  price: 799000,  days: 30, contacts: 10, popular: true },
  max:  { key: 'max',  price: 1500000, days: 30, contacts: 30 }
};
const PLAN_KEYS = Object.keys(PLANS);

// Bepul sinov — har mijozga bir marta: 1 nomzod
const TRIAL = { key: 'trial', contacts: 1, days: 7 };

// Muddat tugashidan necha kun oldin eslatiladi
const REMIND_DAYS = 3;

const isPlan = k => PLAN_KEYS.includes(k);

module.exports = { PLANS, PLAN_KEYS, TRIAL, REMIND_DAYS, isPlan };
