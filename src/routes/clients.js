// ── MIJOZ BOSHQARUVI (agentlik tomoni) ───────────────────────
// Siz mijoz restoranlarni shu yerdan yaratasiz, tasdiqlaysiz va
// kredit berasiz. Mijozning o'zi bu endpointlarni ko'rmaydi — u
// faqat bot va Mini App bilan ishlaydi.

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { auth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const Client = require('../models/Client');
const Shortlist = require('../models/Shortlist');
const tg = require('../services/telegram');
const relay = require('../services/botRelay');
const credits = require('../services/credits');
const { publicBase } = require('../utils/publicBase');

const router = express.Router();
// Faqat TalentHub agentligi (middleware/agency — o'tish rejimi bilan)
const guard = require('../middleware/agency').agencyAuth;

const VALID_STATUS = ['pending', 'active', 'blocked'];

// tgLinkToken javobda qaytmasligi kerak — kim uni bilsa, o'sha
// mijoz sifatida botga ulanib oladi.
function publicClient(c) {
  return {
    id: c.id, name: c.name, contactName: c.contactName, phone: c.phone,
    location: c.location, address: c.address, about: c.about,
    note: c.note, status: c.status, credits: c.credits, showName: !!c.showName,
    linked: !!c.tgChatId, tgUsername: c.tgUsername,
    team: (c.tgTeam || []).map(m => ({ chatId: m.chatId, username: m.username || '', name: m.name || '', addedAt: m.addedAt })),
    hasLogo: !!c.logo, logoAt: c.logoAt,    // logotipning o'zi alohida endpoint'da (GET /:id/logo)
    createdAt: c.createdAt, lastSeenAt: c.lastSeenAt, isTest: !!c.isTest, ivPhone: c.ivPhone || '',
    hrOn: !!(c.hr && c.hr.on),
    vip: c.vip && c.vip.on ? { on: true, cap: c.vip.cap || 35 } : { on: false }
  };
}
// Logotip: faqat rasm, 200 KB gacha (brauzer oldindan kichraytiradi)
const LOGO_RX = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

router.get('/', guard, asyncHandler(async (req, res) => {
  const list = await Client.find({ agencyId: req.user.restaurantId })
    .sort({ createdAt: -1 }).limit(500).lean();

  // Har mijoz bo'yicha ochiq tanlovlar soni — paneldagi ro'yxat uchun
  const open = await Shortlist.aggregate([
    { $match: { agencyId: req.user.restaurantId, status: { $ne: 'done' } } },
    { $group: { _id: '$clientId', n: { $sum: 1 } } }
  ]);
  const openMap = {};
  for (const r of open) openMap[r._id] = r.n;

  // Mijozlar sahifasi (2026-12-06): har mijozda ochiq vakansiya va arizalar — kim tayyor nomzod kutayotganini ko'rish uchun.
  // Kutayotgan = qaror qilinmagan (new/seen) va vakansiyasi ochiq; yuborilgan = agentlik ish beruvchiga yuborgan
  const Vacancy = require('../models/Vacancy'), Application = require('../models/Application');
  const [vacs, appAgg] = await Promise.all([
    Vacancy.find({ agencyId: req.user.restaurantId }, 'id clientId status').lean(),
    Application.aggregate([{ $match: { agencyId: req.user.restaurantId, isTest: { $ne: true } } },
      { $group: { _id: { c: '$clientId', v: '$vacancyId', s: '$state' }, n: { $sum: 1 } } }])
  ]);
  const openV = new Set(vacs.filter(v => ['open', 'paused'].includes(v.status)).map(v => v.id));
  const stat = {};
  const S = id => stat[id] || (stat[id] = { vacOpen: 0, vacAll: 0, appsWaiting: 0, appsAll: 0, appsSent: 0 });
  vacs.forEach(v => { const x = S(v.clientId); x.vacAll++; if (openV.has(v.id)) x.vacOpen++; });
  appAgg.forEach(r => { const x = S(r._id.c); x.appsAll += r.n;
    if (r._id.s === 'shortlisted') x.appsSent += r.n;
    else if (['new', 'seen'].includes(r._id.s) && openV.has(r._id.v)) x.appsWaiting += r.n; });
  res.json(list.map(c => Object.assign(publicClient(c), { openShortlists: openMap[c.id] || 0 }, S(c.id))));
}));

router.post('/', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Mijoz nomi kiritilmadi' });

  const c = await Client.create({
    id: uuidv4(),
    agencyId: req.user.restaurantId,
    name,
    contactName: String(b.contactName || '').slice(0, 80),
    phone:       String(b.phone || '').slice(0, 40),
    location:    String(b.location || '').slice(0, 80),
    address:     String(b.address || '').slice(0, 200),
    about:       String(b.about || '').slice(0, 300),
    note:        String(b.note || '').slice(0, 500),
    status: 'pending'
  });

  // Boshlang'ich kredit (sinov uchun) — ko'rsatilgan bo'lsa
  const start = parseInt(b.startCredits, 10);
  if (Number.isFinite(start) && start > 0) {
    await credits.bonus({ agencyId: req.user.restaurantId, clientId: c.id, amount: start, note: 'Boshlang\'ich' });
    c.credits = start;
  }
  res.json(publicClient(c));
}));

router.patch('/:id', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const c = await Client.findOne({ agencyId: req.user.restaurantId, id: req.params.id });
  if (!c) return res.status(404).json({ error: 'Mijoz topilmadi' });

  if (b.name !== undefined)        c.name = String(b.name).trim().slice(0, 120);
  if (b.contactName !== undefined) c.contactName = String(b.contactName).slice(0, 80);
  if (b.phone !== undefined)       c.phone = String(b.phone).slice(0, 40);
  if (b.location !== undefined)    c.location = String(b.location).slice(0, 80);
  if (b.address !== undefined)     c.address = String(b.address).slice(0, 200);
  if (b.about !== undefined)       c.about = String(b.about).slice(0, 300);
  if (b.note !== undefined)        c.note = String(b.note).slice(0, 500);
  if (b.showName !== undefined)    c.showName = !!b.showName;
  // Suhbat bo'yicha telefon (nomzodga suhbat xabarlarida) — faqat raqam belgilari
  if (b.ivPhone !== undefined)     c.ivPhone = String(b.ivPhone || '').replace(/[^\d+ ()-]/g, '').trim().slice(0, 30);
  // VIP (services/vip): kontakt bepul, suhbatga kelganlar oyiga cap tagacha
  if (b.vip !== undefined && b.vip && typeof b.vip === 'object') {
    const cap = Math.max(1, Math.min(1000, parseInt(b.vip.cap, 10) || (c.vip && c.vip.cap) || 35));
    c.vip = { on: !!b.vip.on, cap, since: b.vip.on ? ((c.vip && c.vip.since) || new Date()) : null };
  }
  // TalentHub HR (kompyuterdagi panel) — faqat agentlik yoqadi. Kirish bot orqali: ulanmagan kompaniya kira olmaydi, shuning uchun yoqilmaydi ham
  const hrOn = b.hrOn === undefined ? null : !!b.hrOn, faol = b.status !== undefined && VALID_STATUS.includes(b.status) ? b.status : c.status;
  if (hrOn && (!c.tgChatId || faol !== 'active')) return res.status(400).json({ error: 'Avval mijozni Telegramga ulang: TalentHub HR\'ga bot orqali kiriladi' });
  if (b.status !== undefined && VALID_STATUS.includes(b.status)) c.status = b.status;
  if (b.logo !== undefined) {
    const v = String(b.logo || '');
    if (v && (!LOGO_RX.test(v) || v.length > 200000)) return res.status(400).json({ error: 'Logotip rasm bo\'lishi va 200 KB dan oshmasligi kerak' });
    c.logo = v; c.logoAt = v ? new Date() : null;
  }
  await c.save();
  // Atomik: ikki marta bosilsa ham kompaniyaga bitta xabar boradi
  let hrTold;
  if (hrOn !== null) {
    const r = await Client.updateOne({ _id: c._id, 'hr.on': hrOn ? { $ne: true } : true }, { $set: { 'hr.on': hrOn, ...(hrOn && !(c.hr && c.hr.since) ? { 'hr.since': new Date() } : {}) } });
    c.set('hr.on', hrOn);
    if (hrOn && r.modifiedCount) hrTold = await require('../services/hr').welcome(c, publicBase(req) + '/hr.html');
  }
  res.json(Object.assign(publicClient(c), hrTold === undefined ? {} : { hrTold }));
}));

// Logotip rasmi (panel)
router.get('/:id/logo', guard, asyncHandler(async (req, res) => {
  const c = await Client.findOne({ agencyId: req.user.restaurantId, id: req.params.id }, 'logo').lean();
  const m = c && /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(c.logo || '');
  if (!m) return res.status(404).end();
  res.set('Content-Type', m[1]);
  res.set('Cache-Control', 'private, max-age=86400');
  res.send(Buffer.from(m[2], 'base64'));
}));

// Botga ulash havolasi. Mijoz menejeri shuni bosadi.
router.get('/:id/link', guard, asyncHandler(async (req, res) => {
  if (!tg.isPlatformReady()) return res.status(400).json({ error: 'Bot sozlanmagan' });

  const c = await Client.findOne({ agencyId: req.user.restaurantId, id: req.params.id });
  if (!c) return res.status(404).json({ error: 'Mijoz topilmadi' });

  // Oldin yuborilgan havola ishlayversin (2026-12-22): har ochilganda yangi token yozilardi va ish beruvchiga ketgan
  // taklifdagi havola o'lardi. Yangisi kerak bo'lsa — ?new=1
  if (!c.tgLinkToken || req.query.new === '1') { c.tgLinkToken = relay.makeToken(); await c.save(); }
  res.json({ link: tg.deepLink(await tg.platformUsername(), 'client_' + c.tgLinkToken) });
}));

// Ikkinchi odam (jamoa a'zosi) havolasi — asosiy ulanishni UZMAYDI (telegram.js team_). Bir martalik.
router.get('/:id/team-link', guard, asyncHandler(async (req, res) => {
  if (!tg.isPlatformReady()) return res.status(400).json({ error: 'Bot sozlanmagan' });
  const c = await Client.findOne({ agencyId: req.user.restaurantId, id: req.params.id });
  if (!c) return res.status(404).json({ error: 'Mijoz topilmadi' });
  if (c.status !== 'active') return res.status(400).json({ error: 'Mijoz faol emas' });
  c.tgTeamToken = relay.makeToken(); c.tgTeamRole = '';
  await c.save();
  res.json({ link: tg.deepLink(await tg.platformUsername(), 'team_' + c.tgTeamToken) });
}));

// Jamoa a'zosini olib tashlash — u Mini App'ga kira olmaydi, xabar olmaydi
router.post('/:id/team/remove', guard, asyncHandler(async (req, res) => {
  const chatId = String((req.body || {}).chatId || '');
  const r = await Client.updateOne({ agencyId: req.user.restaurantId, id: req.params.id },
    { $pull: { tgTeam: { chatId } } });
  if (!r.matchedCount) return res.status(404).json({ error: 'Mijoz topilmadi' });
  res.json({ ok: true, removed: r.modifiedCount });
}));

// Kredit qo'shish / ayirish (qo'lda — to'lov tizimi hali yo'q)
router.post('/:id/credits', guard, asyncHandler(async (req, res) => {
  const amount = parseInt((req.body || {}).amount, 10);
  if (!Number.isFinite(amount) || amount === 0) {
    return res.status(400).json({ error: 'Miqdor noto\'g\'ri' });
  }
  try {
    const r = await credits.move({
      agencyId: req.user.restaurantId,
      clientId: req.params.id,
      delta: amount,
      // Qo'lda ayirish — 'adjust'. Ilgari 'refund' yozilardi va tarixda
      // yechish "Qaytarildi" bo'lib ko'rinardi
      reason: amount > 0 ? 'purchase' : 'adjust',
      note: String((req.body || {}).note || '').slice(0, 200)
    });
    res.json({ ok: true, balance: r.balance });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}));

router.get('/:id/credits', guard, asyncHandler(async (req, res) => {
  const rows = await credits.history(req.user.restaurantId, req.params.id);
  res.json(rows.map(r => ({
    delta: r.delta, reason: r.reason, balanceAfter: r.balanceAfter,
    note: r.note, createdAt: r.createdAt
  })));
}));

// ── Sinov mijozlarini tozalash (2026-11-20) ──
// Nomi "sinov/test" bo'lgan, lekin isTest belgilanmagan mijozlar haqiqiy sanoqlarga,
// qidiruvga va SLA nazoratiga kirib ketgan ("Sinov 2", "SINOV Chaykhana Navruz").
// O'CHIRILMAYDI — isTest qo'yiladi (testMode qoidasi: sinov yozuvlari hamma joyda chetda),
// ularning vakansiyalari va arizalari ham. { apply:false } — ro'yxat (hech narsa yozilmaydi),
// { apply:true, ids:[...] } — faqat ko'rsatilgan id'lar (Anas tasdig'i bilan).
router.post('/cleanup-test', guard, asyncHandler(async (req, res) => {
  const agencyId = req.user.restaurantId;
  const Vacancy = require('../models/Vacancy');
  const Application = require('../models/Application');
  const rows = await Client.find({ agencyId, isTest: { $ne: true }, name: /(^|\s)(sinov|test|тест)/i },
    'id name status credits createdAt tgChatId').lean();
  const ids = rows.map(c => c.id);
  const [vacs, apps] = await Promise.all([
    Vacancy.aggregate([{ $match: { agencyId, clientId: { $in: ids } } }, { $group: { _id: '$clientId', n: { $sum: 1 } } }]),
    Application.aggregate([{ $match: { agencyId, clientId: { $in: ids } } }, { $group: { _id: '$clientId', n: { $sum: 1 } } }])
  ]);
  const vBy = Object.fromEntries(vacs.map(x => [x._id, x.n])), aBy = Object.fromEntries(apps.map(x => [x._id, x.n]));
  const list = rows.map(c => ({ id: c.id, name: c.name, status: c.status, credits: c.credits,
    linked: !!c.tgChatId, vacancies: vBy[c.id] || 0, applications: aBy[c.id] || 0, createdAt: c.createdAt }));
  const b = req.body || {};
  if (b.apply !== true) return res.json({ apply: false, found: list.length, clients: list });

  const pick = (Array.isArray(b.ids) ? b.ids.map(String) : []).filter(id => ids.includes(id));
  if (!pick.length) return res.status(400).json({ error: 'ids — tasdiqlangan mijozlar ro\'yxati kerak' });
  const [c, v, a] = await Promise.all([
    Client.updateMany({ agencyId, id: { $in: pick } }, { $set: { isTest: true } }),
    Vacancy.updateMany({ agencyId, clientId: { $in: pick } }, { $set: { isTest: true } }),
    Application.updateMany({ agencyId, clientId: { $in: pick } }, { $set: { isTest: true } })
  ]);
  res.json({ apply: true, clients: c.modifiedCount, vacancies: v.modifiedCount, applications: a.modifiedCount });
}));

router.post('/:id/unlink', guard, asyncHandler(async (req, res) => {
  const c = await Client.findOne({ agencyId: req.user.restaurantId, id: req.params.id });
  if (!c) return res.status(404).json({ error: 'Mijoz topilmadi' });
  c.tgChatId = ''; c.tgUsername = ''; c.tgLinkToken = '';
  await c.save();
  res.json({ ok: true });
}));

module.exports = router;
