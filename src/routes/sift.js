// ── Panel "Saralash" API (/arizalar.html, services/sift) ──
const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const guard = require('../middleware/agency').agencyAuth;
const sift = require('../services/sift');
const { publicBase } = require('../utils/publicBase');

const router = express.Router();
const run = fn => asyncHandler(async (req, res) => {
  try { res.json(await fn(req.user.restaurantId, req)); }
  catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e; }
});

router.get('/', guard, run(ag => sift.overview(ag)));
router.get('/where', guard, run(async (ag, req) => (await sift.whereIs(ag, String(req.query.c || ''))) || {}));
router.get('/:vacancyId', guard, run((ag, req) => sift.board(ag, req.params.vacancyId)));
router.post('/:vacancyId/send', guard, run((ag, req) => sift.send({ agencyId: ag, vacancyId: req.params.vacancyId,
  appIds: (req.body || {}).appIds, on: (req.body || {}).on !== false, appBase: publicBase(req) })));
router.post('/:vacancyId/close', guard, run((ag, req) => sift.close({ agencyId: ag, vacancyId: req.params.vacancyId,
  items: (req.body || {}).items, appBase: publicBase(req) })));

module.exports = router;
