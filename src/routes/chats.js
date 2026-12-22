// ── SUHBATLAR (AGENTLIK TOMONI) ──────────────────────────────
// Siz BARCHA suhbatlarni ko'rasiz:
//   'ca' — mijoz sizga yozgan (javob berishingiz kerak)
//   'cc' — mijoz va nomzod o'rtasida (nazorat: reklama, nomaqbul
//          kontent, kelishuvlar)
//   'nb' — nomzod sizga yozgan (bot yoki kabinetdagi "TalentHub" chati). Yozuv BotMessage'da qoladi
//          (Telegram plumbing'i — tgMessageId, adminMsgId), bu yerda faqat ko'rsatiladi va javob shu yerdan
//          ketadi (botRelay.sendToCandidate — nomzodlar bazasidagi chat oynasi bilan bir xil yo'l).
//          2026-12-03 (Anas): "nomzodlar yozgan, panelda ko'rmaganman" — 7 kunda 20 kishi, 19 tasi javobsiz edi.
//          Suhbat id'si: 'nb:<candidateId>'.

const express = require('express');
const { auth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { publicBase } = require('../utils/publicBase');
const ChatThread = require('../models/ChatThread');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const BotMessage = require('../models/BotMessage');
const Restaurant = require('../models/Restaurant');
const relay = require('../services/botRelay');
const chat = require('../services/chat');

const router = express.Router();
// Faqat TalentHub agentligi (middleware/agency — o'tish rejimi bilan)
const guard = require('../middleware/agency').agencyAuth;

const NB = 'nb:';
// Brauzer id'ni kodlaydi (encodeURIComponent: 'nb%3A...'); Express yo'lni dekodlamasdan solishtiradi
const NB_RX = /^\/nb(?::|%3A)([^/]+)\/messages$/i;
// Nomzod <-> agentlik suhbatlari: kamida bitta xabar bo'lgan nomzodlar (tgLastMsgAt)
async function botThreads(agencyId, { unread = false } = {}) {
  const q = { restaurantId: agencyId, tgLastMsgAt: { $ne: null } };
  if (unread) q.tgUnread = { $gt: 0 };
  const cands = await Candidate.find(q, 'id publicCode fullName desiredPosition role tgUnread tgLastMsgAt tgState')
    .sort({ tgLastMsgAt: -1 }).limit(200).lean();
  if (!cands.length) return [];
  const last = await BotMessage.aggregate([
    { $match: { restaurantId: agencyId, candidateId: { $in: cands.map(c => c.id) } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$candidateId', text: { $first: '$text' }, dir: { $first: '$direction' }, at: { $first: '$createdAt' } } }
  ]);
  const L = Object.fromEntries(last.map(x => [x._id, x]));
  return cands.filter(c => L[c.id]).map(c => ({
    id: NB + c.id, kind: 'nb', state: 'open', candidateId: c.id,
    clientName: '', candidateName: relay.displayName(c), candidateCode: c.publicCode || '',
    position: c.desiredPosition || '', tgState: c.tgState || '',
    lastMsgAt: L[c.id].at, lastMsgText: L[c.id].text || '',
    lastMsgFrom: L[c.id].dir === 'in' ? 'candidate' : 'agency',
    unread: c.tgUnread || 0
  }));
}

// ── Barcha suhbatlar ──
router.get('/', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const kind = req.query.kind, unread = req.query.unread === '1';
  const bots = (!kind || kind === 'nb') ? await botThreads(agencyId, { unread }) : [];
  if (kind === 'nb') return res.json(bots);

  // Eski ochilgan kontaktlarga ham suhbat bo'lsin. Mijoz va nomzod
  // inboxlarida bu avtomatik, lekin siz ularni ochmaysiz — shuning
  // uchun bu yerda ham chaqiramiz, aks holda ro'yxat bo'sh ko'rinadi.
  await chat.backfill({ agencyId });

  const q = { agencyId };
  if (kind === 'cc' || kind === 'ca') q.kind = kind;
  // Faqat javobsiz qolganlar — ish ro'yxati sifatida
  // Mijoz ↔ nomzod suhbatini agentlik faqat kuzatadi — ish ro'yxatiga kirmaydi (todo.chatsWaiting bilan bir qoida)
  if (unread) { q.unreadAgency = { $gt: 0 }; q.kind = 'ca'; }

  const rows = await ChatThread.find(q).sort({ lastMsgAt: -1 }).limit(200).lean();
  if (!rows.length) return res.json(bots);

  const [cls, cds] = await Promise.all([
    Client.find({ agencyId, id: { $in: [...new Set(rows.map(r => r.clientId))] } },
      'id name').lean(),
    Candidate.find({ restaurantId: agencyId,
      id: { $in: [...new Set(rows.filter(r => r.candidateId).map(r => r.candidateId))] } },
      'id publicCode fullName desiredPosition').lean()
  ]);
  const cl = Object.fromEntries(cls.map(c => [c.id, c]));
  const cd = Object.fromEntries(cds.map(c => [c.id, c]));

  const threads = rows.map(t => {
    const c = cl[t.clientId] || {};
    const k = cd[t.candidateId] || {};
    return {
      id: t.id, kind: t.kind, state: t.state,
      clientName: c.name || 'Mijoz',
      // Siz ismni ko'rasiz — anonimlik mijoz uchun, siz uchun emas
      candidateName: t.candidateId ? (k.fullName || k.publicCode || 'Nomzod') : '',
      candidateCode: k.publicCode || '',
      position: k.desiredPosition || '',
      lastMsgAt: t.lastMsgAt, lastMsgText: t.lastMsgText, lastMsgFrom: t.lastMsgFrom,
      unread: t.unreadAgency
    };
  });
  // Javob kutayotganlar tepada, keyin oxirgi xabar vaqti bo'yicha
  res.json(threads.concat(bots).sort((a, b) => (!!b.unread - !!a.unread) || (new Date(b.lastMsgAt) - new Date(a.lastMsgAt))));
}));

// ── Nomzod <-> agentlik suhbati (nb:<candidateId>) ──
router.get(NB_RX, guard, asyncHandler(async (req, res) => {
  req.params.cid = req.params[0];
  const agencyId = req.user.restaurantId;
  const c = await Candidate.findOne({ restaurantId: agencyId, id: req.params.cid }, 'id tgUnread tgState').lean();
  if (!c) return res.status(404).json({ error: 'Nomzod topilmadi' });
  const msgs = await BotMessage.find({ restaurantId: agencyId, candidateId: c.id }).sort({ createdAt: -1 }).limit(300).lean();
  if (c.tgUnread) await Candidate.updateOne({ restaurantId: agencyId, id: c.id }, { $set: { tgUnread: 0 } });
  res.json({ id: NB + c.id, kind: 'nb', state: 'open', tgState: c.tgState || '',
    messages: msgs.reverse().map(m => ({
      id: m.id, from: m.direction === 'in' ? 'candidate' : 'agency',
      // 'system' chiqish — avtomatik xabar (taklif, eslatma), odam yozmagan
      kind: m.direction === 'out' && m.kind === 'system' ? 'system' : 'text',
      text: m.text, error: m.error || '', createdAt: m.createdAt
    })) });
}));

router.post(NB_RX, guard, asyncHandler(async (req, res) => {
  req.params.cid = req.params[0];
  const agencyId = req.user.restaurantId;
  const text = String((req.body && req.body.text) || '').trim().slice(0, 2000);
  if (!text) return res.status(400).json({ error: 'Xabar matni bo\'sh' });
  const [ag, c] = await Promise.all([
    Restaurant.findOne({ id: agencyId }),
    Candidate.findOne({ restaurantId: agencyId, id: req.params.cid })
  ]);
  if (!ag || !c) return res.status(404).json({ error: 'Nomzod topilmadi' });
  try {
    await relay.sendToCandidate(ag, c, text, 'panel');
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}));

// ── Bitta suhbat ──
router.get('/:id/messages', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const th = await ChatThread.findOne({ agencyId, id: req.params.id }).lean();
  if (!th) return res.status(404).json({ error: 'Suhbat topilmadi' });

  const msgs = await chat.messages({ agencyId, threadId: th.id });
  await chat.markRead({ agencyId, threadId: th.id, side: 'agency' });
  res.json({ id: th.id, kind: th.kind, state: th.state, messages: msgs });
}));

// ── Yozish ──
// Siz 'cc' suhbatga ham yoza olasiz: muzokara to'xtab qolsa
// o'rtaga tushish kerak bo'ladi.
router.post('/:id/messages', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const th = await ChatThread.findOne({ agencyId, id: req.params.id }).lean();
  if (!th) return res.status(404).json({ error: 'Suhbat topilmadi' });

  try {
    const m = await chat.post({
      agencyId, threadId: th.id, from: 'agency',
      text: (req.body || {}).text, appBase: publicBase(req)
    });
    res.json({ ok: true, id: m.id, createdAt: m.createdAt });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}));

// ── Botga yozilgan javoblarni mijoz chatiga qaytarish (2026-12-07) ──
// Nomzod mijozning xabariga botda javob bergan (chat.routeCandidateReply'dan oldin) — mijoz ko'rmagan.
// Qoida: 'cc' suhbatdagi mijoz xabaridan keyin 72 soat ichida nomzod botga yozgan matn; suhbatda shu matn yo'q.
// body: { days: 7 (≤14), apply: false }. apply:true — ChatMessage (asl vaqti bilan) + suhbat oxirgi xabari va unreadClient.
router.post('/relink-bot', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId, b = req.body || {};
  const days = Math.max(1, Math.min(+b.days || 7, 14)), apply = b.apply === true;
  const ChatMessage = require('../models/ChatMessage');
  const W = 72 * 3600e3, since = new Date(Date.now() - days * 864e5);
  const clientMsgs = await ChatMessage.find({ agencyId, from: 'client', createdAt: { $gte: since } }, 'threadId createdAt').lean();
  const ths = await ChatThread.find({ agencyId, kind: 'cc', id: { $in: [...new Set(clientMsgs.map(m => m.threadId))] } }).lean();
  const byTh = Object.fromEntries(ths.map(t => [t.id, t]));
  const out = [];
  for (const th of ths) {
    const firstClient = clientMsgs.filter(m => m.threadId === th.id).sort((x, y) => x.createdAt - y.createdAt)[0];
    const lastClient = clientMsgs.filter(m => m.threadId === th.id).sort((x, y) => y.createdAt - x.createdAt)[0];
    const bots = await BotMessage.find({ restaurantId: agencyId, candidateId: th.candidateId, direction: 'in', kind: 'text',
      createdAt: { $gt: firstClient.createdAt, $lte: new Date(new Date(lastClient.createdAt).getTime() + W) } }).sort({ createdAt: 1 }).lean();
    if (!bots.length) continue;
    const have = new Set((await ChatMessage.find({ agencyId, threadId: th.id, from: 'candidate' }, 'text').lean()).map(m => String(m.text).trim()));
    const miss = bots.filter(m => String(m.text || '').trim() && !have.has(String(m.text).trim()));
    if (!miss.length) continue;
    out.push({ threadId: th.id, clientId: th.clientId, candidateId: th.candidateId, n: miss.length,
      msgs: miss.map(m => ({ at: m.createdAt, text: String(m.text).slice(0, 120) })) });
    if (apply) {
      const { v4: uuidv4 } = require('uuid');
      await ChatMessage.insertMany(miss.map(m => ({ id: uuidv4(), agencyId, threadId: th.id, from: 'candidate', kind: 'text',
        text: String(m.text).trim().slice(0, 4000), createdAt: m.createdAt })));
      const last = miss[miss.length - 1];
      const set = { updatedAt: new Date() };
      if (!byTh[th.id].lastMsgAt || new Date(last.createdAt) > new Date(byTh[th.id].lastMsgAt)) {
        Object.assign(set, { lastMsgAt: last.createdAt, lastMsgText: String(last.text).slice(0, chat.PREVIEW), lastMsgFrom: 'candidate' });
      }
      await ChatThread.updateOne({ agencyId, id: th.id }, { $set: set, $inc: { unreadClient: miss.length } });
    }
  }
  const [cls, cds] = await Promise.all([
    Client.find({ agencyId, id: { $in: out.map(x => x.clientId) } }, 'id name').lean(),
    Candidate.find({ restaurantId: agencyId, id: { $in: out.map(x => x.candidateId) } }, 'id fullName publicCode').lean()
  ]);
  const C = Object.fromEntries(cls.map(c => [c.id, c.name])), K = Object.fromEntries(cds.map(c => [c.id, c.fullName || c.publicCode]));
  res.json({ apply, days, threads: out.length, messages: out.reduce((a, x) => a + x.n, 0),
    rows: out.map(x => Object.assign(x, { client: C[x.clientId] || '', candidate: K[x.candidateId] || '' })) });
}));

module.exports = router;
