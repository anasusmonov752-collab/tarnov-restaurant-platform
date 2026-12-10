// ── Panel "Muqova" API (services/muqova). Rad etish — /api/vacancies/applications/bulk (bitta qoida) ──
const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const guard = require('../middleware/agency').agencyAuth;
const muqova = require('../services/muqova');
const Cutout = require('../models/Cutout');
const { publicBase } = require('../utils/publicBase');

const router = express.Router();
const send = (res, e) => res.status(e.status || 400).json({ error: e.message });

router.get('/vacancies', guard, asyncHandler(async (req, res) => {
  res.json({ items: await muqova.vacancies(req.user.restaurantId) });
}));

router.get('/deck/:vacancyId', guard, asyncHandler(async (req, res) => {
  try { res.json(await muqova.deck(req.user.restaurantId, req.params.vacancyId)); }
  catch (e) { if (e.status) return send(res, e); throw e; }
}));

router.post('/star', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  try { res.json(await muqova.star(req.user.restaurantId, b.appIds, b.on !== false)); }
  catch (e) { if (e.status) return send(res, e); throw e; }
}));

router.post('/invite', guard, asyncHandler(async (req, res) => {
  const b = req.body || {};
  try {
    res.json(await muqova.invite({ agencyId: req.user.restaurantId, appId: b.appId, at: b.at,
      address: String(b.address || '').slice(0, 200), appBase: publicBase(req) }));
  } catch (e) { if (e.status) return send(res, e); throw e; }
}));

// Qatlam niqobi (Cutout v>=3, state=ok) — odam shakli, oq-shaffof PNG. Yo'q bo'lsa 404 — raqam rasm ustida qoladi
router.get('/mask/:candId', guard, asyncHandler(async (req, res) => {
  const c = await Cutout.findOne({ restaurantId: req.user.restaurantId, candidateId: req.params.candId, state: 'ok',
    v: { $gte: Cutout.MASK_V } }, 'data').lean();
  const m = c && /^data:(image\/png);base64,(.+)$/.exec(c.data || '');
  if (!m) return res.status(404).end();
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', m[1]);
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.send(Buffer.from(m[2], 'base64'));
}));

module.exports = router;
