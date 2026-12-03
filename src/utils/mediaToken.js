// ── MEDIA TOKENI (videotanishuv oqimi) ─────────────────────────
// <video src> sarlavha yubora olmaydi — havolada imzolangan qisqa token: nomzod id + muddat.
// Token faqat SHU nomzodning videosiga yaraydi (photoToken'dan alohida kalit, alohida maqsad).
// Kim olishi mumkinligini token BERGAN endpoint tekshiradi (panel — agentlik; Mini App — clientKnows).
const crypto = require('crypto');

const TTL_SEC = 3 * 3600;
const secret = () => 'media:' + (process.env.JWT_SECRET || process.env.TELEGRAM_BOT_TOKEN || 'dev');
const mac = p => crypto.createHmac('sha256', secret()).update(p).digest('base64url').slice(0, 32);

// Muddat soat boshiga yaxlitlanadi — bir soat ichida havola o'zgarmaydi (brauzer keshi)
function sign(candidateId, ttlSec = TTL_SEC) {
  const exp = Math.ceil((Date.now() / 1000 + ttlSec) / 3600) * 3600;
  const p = `${String(candidateId)}.${exp}`;
  return `${exp}.${mac(p)}`;
}

/** @returns {boolean} token shu nomzod uchun va muddati o'tmagan */
function verify(candidateId, token) {
  const m = /^(\d{9,11})\.([\w-]{32})$/.exec(String(token || ''));
  if (!m || +m[1] < Date.now() / 1000) return false;
  const a = Buffer.from(m[2]), b = Buffer.from(mac(`${String(candidateId)}.${m[1]}`));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const url = (candidateId, v = '') => `/api/media/cv/${encodeURIComponent(candidateId)}?t=${sign(candidateId)}${v ? '&v=' + encodeURIComponent(v) : ''}`;

module.exports = { sign, verify, url };
