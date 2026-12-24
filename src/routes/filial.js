// ── FILIAL RAHBARI SAHIFASI (/filial.html, Telegram ichida) ──
// Kirish — Telegram initData; odam Client.tgBranch da bo'lsa. Qoida — services/hrBranch. HR rahbariga xabar — services/hr.say
const express = require('express');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();
const { asyncHandler } = require('../middleware/errorHandler');
const initData = require('../services/tgInitData');
const hr = require('../services/hr');
const br = require('../services/hrBranch');
const ma = require('./miniapp');
const Client = require('../models/Client');
const HrRequest = require('../models/HrRequest');
const { publicBase } = require('../utils/publicBase');
const I18N = require('../../public/js/th-i18n');

const KUN = 864e5;
router.use(rateLimit({ windowMs: 60e3, max: 90, standardHeaders: true, legacyHeaders: false, message: { error: 'Juda ko\'p so\'rov' } }));
router.use(asyncHandler(async (req, res, next) => {
  const v = initData.verify(req.get('X-Telegram-Init-Data') || '');
  if (!v.ok) return res.status(401).json({ error: I18N.t('uz', 'fil.reopen') });
  const f = await br.find(v.user.id);
  if (!f) return res.status(403).json({ error: I18N.t(I18N.fromTelegram(v.user.language_code), 'fil.out') });
  if (!f.men.joy.length) return res.status(403).json({ error: I18N.t(f.men.lang, 'fil.noPlace') });
  req.client = f.client; req.men = f.men; next();
}));
const bad = (req, res, key, code = 400) => res.status(code).json({ error: I18N.t(req.men.lang, key) });
const send = async (req, res) => res.json(await br.state({ client: req.client, men: req.men, appFilter: ma.visibleApps(req.client) }));

router.get('/state', asyncHandler(send));
router.post('/lang', asyncHandler(async (req, res) => {
  const l = (req.body || {}).til === 'ru' ? 'ru' : 'uz';
  await Client.updateOne({ _id: req.client._id, 'tgBranch.chatId': req.men.chatId }, { $set: { 'tgBranch.$.lang': l } });
  req.men.lang = l; await send(req, res);
}));

const NEGA = ['ketdi', 'yangi', 'kopaydi'];
router.post('/requests', asyncHandler(async (req, res) => {
  const b = req.body || {}, c = req.client, men = req.men, n = parseInt(b.soni, 10), kun = parseInt(b.kun, 10), now = new Date();
  if (!hr.KINDS[b.l] || b.l === 'boshqa') return bad(req, res, 'fil.eLav');
  if (!men.joy.includes(b.f)) return bad(req, res, 'fil.notYours', 403);
  if (!(n >= 1 && n <= 50) || ![7, 14, 30].includes(kun)) return bad(req, res, 'fil.xato');
  const q = { agencyId: c.agencyId, clientId: c.id, placeId: b.f, kind: b.l, status: { $in: ['new', 'busy'] } };
  // Ko'rilmagan xuddi shunday so'rov bor — ikkinchisi ochilmaydi (ikki marta bosish ham shu yerda to'xtaydi)
  if (await HrRequest.exists(q)) return bad(req, res, 'fil.bor2', 409);
  const due = new Date(Math.floor((+now + 5 * 3600e3) / KUN) * KUN - 5 * 3600e3 + kun * KUN + 18 * 3600e3);
  const r = await HrRequest.create({ id: uuidv4(), agencyId: c.agencyId, clientId: c.id, placeId: b.f, kind: b.l, soni: n, salaryFrom: null, salaryTo: null, why: NEGA.includes(b.nega) ? b.nega : '',
    shift: ['kunduzgi', 'kechki', 'ikkalasi'].includes(b.vaqt) ? b.vaqt : 'ikkalasi', due, by: men.id, byName: men.nom });
  for (const m of hr.members(c).filter(x => x.rol === 'hr')) await hr.say(c, m.id, 'hrl.newReq', { t: hr.reqName(c, r), n: men.nom, u: publicBase(req) + '/hr.html' });
  await send(req, res);
}));
router.post('/requests/:id/cancel', asyncHandler(async (req, res) => {
  const r = await HrRequest.updateOne({ agencyId: req.client.agencyId, clientId: req.client.id, id: String(req.params.id).replace(/^r_/, ''), by: req.men.id, status: 'new' }, { $set: { status: 'cancel', decidedAt: new Date() } });
  if (!r.modifiedCount) return bad(req, res, 'fil.seen', 409);
  await send(req, res);
}));
router.post('/odam/:id', asyncHandler(async (req, res) => {
  const amal = String((req.body || {}).amal || ''), q = { client: req.client, men: req.men, id: req.params.id, appBase: publicBase(req) };
  const r = ['keldi', 'kelmadi', 'yoqdi', 'yoqmadi'].includes(amal) ? await br.suhbat({ ...q, amal }) : ['chiqdi', 'chiqmadi'].includes(amal) ? await br.chiqish({ ...q, ha: amal === 'chiqdi' }) : { ok: false };
  if (!r.ok) return res.status(400).json({ error: r.text || I18N.t(req.men.lang, 'fil.xato') });
  await send(req, res);
}));

module.exports = router;
