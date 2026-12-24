// ── VIP MIJOZ (2026-12-06) ──
// Oddiy mijoz: kontakt ochilganda 1 kredit yechiladi (credits.reveal). VIP: ochish bepul, sanoq — nomzod SUHBATGA KELGANDA
// ("Suhbatga keldi": bot tugmasi — interviews.clientSays, Mini App holat menyusi — interviews.markCame). Shu oy kelganlar
// soni cap ga yetguncha ochish bepul; yetgach — oddiy kredit yo'li (balans bo'lsa ochiladi). Hisob har oy boshidan (Toshkent).
// Jurnal (CreditLedger): bepul ochish — reason 'reveal', delta 0, note 'VIP' (contactView/refund shu yozuvni ko'radi; refund
// faqat delta < 0 bo'lsa kredit qaytaradi); kelgani — reason 'vip_came', delta 0.
const Client = require('../models/Client');
const CreditLedger = require('../models/CreditLedger');
const { v4: uuidv4 } = require('uuid');

const TZ = 5 * 3600e3;
/** Joriy oy boshi (Toshkent 00:00) — UTC Date */
function monthStart(now = new Date()) {
  const L = new Date(now.getTime() + TZ);
  return new Date(Date.UTC(L.getUTCFullYear(), L.getUTCMonth(), 1) - TZ);
}

async function used(agencyId, clientId, now = new Date()) {
  return CreditLedger.countDocuments({ agencyId, clientId, reason: 'vip_came', createdAt: { $gte: monthStart(now) } });
}

/** { on, cap, used, left, free } — free: shu ochish bepulmi */
async function state(client, now = new Date()) {
  const v = (client && client.vip) || {};
  if (!v.on) return { on: false, cap: 0, used: 0, left: 0, free: false };
  const cap = Math.max(1, v.cap || 35);
  const u = await used(client.agencyId, client.id, now);
  return { on: true, cap, used: u, left: Math.max(0, cap - u), free: u < cap };
}

/** Bepul ochish yozuvi (bir element uchun bitta — unikal indeks). Qaytaradi: { balance } */
async function revealFree({ agencyId, clientId, shortlistId, candidateId, balance, note = 'VIP' }) {
  await CreditLedger.create({ id: uuidv4(), agencyId, clientId, delta: 0, reason: 'reveal', shortlistId, candidateId,
    balanceAfter: balance || 0, note })
    // Qayta chaqirish (kelmagan yoki bekor qilingan): yozuv allaqachon bor, yechiladigan narsa yo'q
    .catch(e => { if (e.code !== 11000) throw e; });
  return { balance: balance || 0 };
}

/** "Suhbatga keldi" — VIP mijozda sanaladi (bir nomzod-tanlovga bir marta). Xato yutiladi. */
async function countCame({ agencyId, clientId, shortlistId, candidateId }) {
  try {
    const c = await Client.findOne({ agencyId, id: clientId }, 'id agencyId credits vip').lean();
    if (!c || !c.vip || !c.vip.on) return false;
    if (await CreditLedger.exists({ agencyId, clientId, reason: 'vip_came', shortlistId, candidateId })) return false;
    await CreditLedger.create({ id: uuidv4(), agencyId, clientId, delta: 0, reason: 'vip_came', shortlistId, candidateId,
      balanceAfter: c.credits || 0, note: 'VIP: suhbatga keldi' });
    return true;
  } catch (e) { console.error('[VIP] sanalmadi:', e.message); return false; }
}

module.exports = { state, used, revealFree, countCame, monthStart };
