// ── MEDIA OQIMI: videotanishuv (services/videoIntro) ─────────────
// <video src="/api/media/cv/<nomzod>?t=<token>"> — token (utils/mediaToken) faqat shu nomzodga, 3 soat.
// Fayl Telegram'da: getFile -> file_path (keshda ~50 daqiqa) -> Range sarlavhasi bilan uzatiladi
// (iOS Safari videoni faqat Range javoblari bilan o'ynatadi). Atlas'ga hech narsa yozilmaydi.
const express = require('express');
const { Readable } = require('stream');
const { asyncHandler } = require('../middleware/errorHandler');
const Candidate = require('../models/Candidate');
const tg = require('../services/telegram');
const mediaToken = require('../utils/mediaToken');

const router = express.Router();
const PATHS = new Map();     // fileId -> { path, at }
const PATH_TTL = 50 * 60e3;

async function filePath(fileId) {
  const c = PATHS.get(fileId);
  if (c && Date.now() - c.at < PATH_TTL) return c.path;
  const info = await tg.call(tg.platformToken(), 'getFile', { file_id: fileId });
  if (!info || !info.file_path) throw new Error('Fayl topilmadi');
  PATHS.set(fileId, { path: info.file_path, at: Date.now() });
  if (PATHS.size > 500) PATHS.delete(PATHS.keys().next().value);
  return info.file_path;
}

router.get('/cv/:id', asyncHandler(async (req, res) => {
  const id = req.params.id;
  if (!mediaToken.verify(id, req.query.t)) return res.status(401).end();
  const c = await Candidate.findOne({ id }, 'videoIntro').lean();
  const v = c && c.videoIntro;
  if (!v || !v.fileId) return res.status(404).end();
  let path;
  try { path = await filePath(v.fileId); } catch (e) { return res.status(502).end(); }
  const url = `https://api.telegram.org/file/bot${tg.platformToken()}/${path}`;
  const headers = req.headers.range ? { Range: req.headers.range } : {};
  const up = await fetch(url, { headers });
  if (!up.ok && up.status !== 206) { PATHS.delete(v.fileId); return res.status(502).end(); }
  res.status(up.status);
  res.set('Content-Type', 'video/mp4');
  res.set('Accept-Ranges', 'bytes');
  res.set('Cache-Control', 'private, max-age=3600');
  for (const h of ['content-length', 'content-range']) { const x = up.headers.get(h); if (x) res.set(h, x); }
  Readable.fromWeb(up.body).on('error', () => res.end()).pipe(res);
}));

module.exports = router;
