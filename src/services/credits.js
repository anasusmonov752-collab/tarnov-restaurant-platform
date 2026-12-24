// ── KREDIT HISOBI ────────────────────────────────────────────
// Kredit TANLAGANDA emas, KONTAKT OCHILGANDA yechiladi. Ya'ni mijoz
// bepul tanlaydi, siz nomzod bilan gaplashasiz, nomzod rozi bo'lsagina
// kontakt ochiladi va kredit ketadi. Kafolat shu oqimning ichida —
// mijoz hech qachon tekshirilmagan kontakt uchun to'lamaydi.
//
// Har harakat jurnalga yoziladi (CreditLedger) — pul masalasida
// "nega yechildi?" degan savolga aniq javob bo'lishi kerak.

const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const Client = require('../models/Client');
const CreditLedger = require('../models/CreditLedger');

// Balans va jurnal yozuvi BITTA tranzaksiyada: ilgari ular ikki alohida
// yozuv edi — server orasida o'chsa balans o'zgarib, jurnalda izi
// qolmasdi (2026-10-20 auditda topildi). Atlas replika to'plami —
// tranzaksiya ishlaydi; mahalliy yakka MongoDB'da ishlamasa eski yo'l.
let txnUnsupported = false;
const noTxn = e => e && (e.code === 20 || /replica set|Transaction numbers/i.test(e.message || ''));

/**
 * Kredit qo'shadi yoki yechadi va jurnalga yozadi.
 * Balansni $inc bilan o'zgartiramiz — ikki so'rov bir vaqtda kelsa ham
 * qiymat yo'qolmaydi (o'qib-yozish poygasi bo'lmaydi).
 *
 * @returns {Promise<{balance:number, entryId:string}>}
 */
async function move(args) {
  if (!Number.isFinite(args.delta) || args.delta === 0) throw new Error('delta noto\'g\'ri');
  return withTxn(session => moveIn(args, session));
}

/**
 * fn(session) ni BITTA tranzaksiyada bajaradi (bir nechta yozuv — hammasi yoki hech biri).
 * MongoDB tranzaksiyani qo'llamasa (replika emas) — fn(null): oldingi xatti-harakat.
 * billing.activate ham shundan foydalanadi (buyurtma + kredit + tarif).
 */
async function withTxn(fn) {
  if (!txnUnsupported) {
    try {
      return await mongoose.connection.transaction(session => fn(session));
    } catch (e) {
      if (!noTxn(e)) throw e;
      txnUnsupported = true;
      console.warn('[CREDITS] MongoDB tranzaksiyani qo\'llamaydi — jurnal alohida yoziladi');
    }
  }
  return fn(null);
}

async function moveIn({ agencyId, clientId, delta, reason, shortlistId = '', candidateId = '', note = '' }, session) {
  // Yechayotgan bo'lsak — yetarli kredit borligini SHU so'rovning o'zida
  // tekshiramiz, aks holda ikki parallel so'rov balansni minusga tushiradi.
  const filter = { agencyId, id: clientId };
  if (delta < 0) filter.credits = { $gte: -delta };

  const updated = await Client.findOneAndUpdate(
    filter,
    { $inc: { credits: delta } },
    { new: true, session }
  );

  if (!updated) {
    const exists = await Client.findOne({ agencyId, id: clientId }).session(session);
    throw new Error(exists ? 'Balansda nomzod qolmadi' : 'Mijoz topilmadi');
  }

  // Bir element uchun ikkinchi 'reveal' yozuvi — jurnalda unikal indeks
  // (CreditLedger) rad etadi va tranzaksiya balansni ham qaytaradi
  const [entry] = await CreditLedger.create([{
    id: uuidv4(), agencyId, clientId,
    delta, reason, shortlistId, candidateId,
    balanceAfter: updated.credits, note
  }], { session });

  return { balance: updated.credits, entryId: entry.id };
}

function purchase(args) { return move({ ...args, delta: Math.abs(args.amount), reason: 'purchase' }); }
function bonus(args)    { return move({ ...args, delta: Math.abs(args.amount), reason: 'bonus' }); }
function reveal(args)   { return move({ ...args, delta: -1, reason: 'reveal' }); }
function refund(args)   { return move({ ...args, delta: +1, reason: 'refund' }); }

// ── Tanlov elementi hisobi (2026-12-23) ──
// Kelmagan nomzod qayta chaqirilsa kredit YANA yechiladi, olinmasa YANA qaytadi. Jurnalda bitta elementga bitta 'reveal'
// va bitta 'refund' (unikal indeks — xato takrordan himoya), keyingi davrlar 'recharge' / 'recharge_back' bilan yoziladi.
// Takrorni chaqiruvchi to'xtatadi: tanlov elementi holati atomik almashadi (shortlist.reveal / refund / giveBack).
const ITEM_REASONS = ['reveal', 'recharge', 'refund', 'recharge_back'];
async function itemRows({ agencyId, shortlistId, candidateId }) {
  return CreditLedger.find({ agencyId, shortlistId, candidateId, reason: { $in: ITEM_REASONS } }, 'reason delta').lean();
}
/** isPaid — ko'p tanlov uchun birdan: hozir krediti yechilgan juftliklar, 'shortlistId|candidateId' to'plami */
async function paidKeys({ agencyId, shortlistIds }) {
  if (!shortlistIds.length) return new Set();
  const Q = await CreditLedger.aggregate([{ $match: { agencyId, shortlistId: { $in: shortlistIds }, reason: { $in: ITEM_REASONS } } },
    { $group: { _id: { s: '$shortlistId', c: '$candidateId' }, d: { $sum: '$delta' } } }, { $match: { d: { $lt: 0 } } }]);
  return new Set(Q.map(x => x._id.s + '|' + x._id.c));
}
/** Shu element uchun hozir yechilib turgan kredit bormi */
async function isPaid(q) {
  return (await itemRows(q)).reduce((n, r) => n - r.delta, 0) > 0;
}
async function chargeItem(args) {
  const again = (await itemRows(args)).some(r => r.reason === 'reveal');
  return move({ ...args, delta: -1, reason: again ? 'recharge' : 'reveal' });
}
async function returnItem(args) {
  const again = (await itemRows(args)).some(r => r.reason === 'refund');
  return move({ ...args, delta: +1, reason: again ? 'recharge_back' : 'refund' });
}

async function history(agencyId, clientId, limit = 50) {
  return CreditLedger.find({ agencyId, clientId })
    .sort({ createdAt: -1 }).limit(limit).lean();
}

async function balance(agencyId, clientId) {
  const c = await Client.findOne({ agencyId, id: clientId }, 'credits').lean();
  return c ? c.credits : null;
}

module.exports = { move, moveIn, withTxn, purchase, bonus, reveal, refund, isPaid, paidKeys, chargeItem, returnItem, history, balance };
