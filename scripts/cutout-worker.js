// ── Muqova "afisha" rasmi ishchisi (2026-12-09) — GitHub Actions'da ishlaydi (.github/workflows/cutouts.yml) ──
// Birinchi urinish — fonni kesish (v=1) rad etildi: xira/qorong'i rasmda chetlari loyqa dog' bo'lardi. Endi AFISHA (v=2):
// butun rasm, hamma rasmga BIR XIL ishlov — har xil sifatdagi rasmlar muqovada bir xil ko'rinadi:
//   yuzga qarab 3:4 kesish (sharp attention) -> yorug'likni tekislash (normalise 1–99%) -> yengil tiniqlash -> 540x720 webp.
// Render'ga native modul qo'shilmaydi (bepul tarif): ishlov shu yerda. Repo ochiq — logga faqat sonlar.
//   1. GET  /api/cron/cutouts/todo        — kimni ishlash kerak (yangi, rasm almashgan yoki eski v=1)
//   2. GET  /api/cron/cutouts/photo/:r/:i — asl rasm
//   3. POST /api/cron/cutouts/:r/:i       — ok (webp, v=2) | error
const sharp = require('sharp');

const APP = (process.env.APP_URL || 'https://tarnov-restaurant-platform.onrender.com').replace(/\/$/, '');
const SECRET = process.env.CRON_SECRET || '';
const MAX_MS = (+process.env.MAX_MIN || 45) * 60e3;
const H = { 'X-Cron-Secret': SECRET };
const POSTER_V = 2, W = 540, HH = 720;

async function http(path, opts = {}, tries = 4) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(APP + path, Object.assign({ signal: AbortSignal.timeout(120e3) }, opts, { headers: Object.assign({}, H, opts.headers || {}) }));
      if (r.status >= 500 && i < tries) throw new Error('HTTP ' + r.status);
      return r;
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise(s => setTimeout(s, 15e3 * (i + 1)));     // Render uyg'onishi ~50 s
    }
  }
}

// Afisha: asl rasm -> webp buffer (o'lchami bilan)
async function poster(buf) {
  const out = await sharp(buf).rotate()
    .resize(W, HH, { fit: 'cover', position: sharp.strategy.attention })
    .normalise({ lower: 1, upper: 99 })
    .modulate({ saturation: 1.05 })
    .sharpen({ sigma: 0.7 })
    .webp({ quality: 70 })
    .toBuffer();
  return { buf: out, w: W, h: HH };
}

async function one(t, stats) {
  const r = await http(`/api/cron/cutouts/photo/${encodeURIComponent(t.rid)}/${encodeURIComponent(t.id)}`);
  let body;
  if (!r.ok) body = { ver: t.ver, v: POSTER_V, state: 'error', reason: 'no_photo' };
  else {
    try {
      const p = await poster(Buffer.from(await r.arrayBuffer()));
      body = { ver: t.ver, v: POSTER_V, state: 'ok', data: 'data:image/webp;base64,' + p.buf.toString('base64'), w: p.w, h: p.h };
    } catch (e) { body = { ver: t.ver, v: POSTER_V, state: 'error', reason: 'bad_image' }; }
  }
  const p = await http(`/api/cron/cutouts/${encodeURIComponent(t.rid)}/${encodeURIComponent(t.id)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!p.ok) { stats.postFail++; return; }
  stats[body.state]++;
  if (body.data) stats.kb += Math.round(body.data.length * 0.75 / 1024);
}

module.exports = { poster };
if (require.main === module) (async () => {
  if (!SECRET) { console.log('CRON_SECRET yo\'q — o\'tkazib yuborildi'); return; }
  // Yangi chiqish: Render yangi kodni ko'targuncha /todo 404 qaytaradi — kutamiz
  const waitUntil = Date.now() + (+process.env.WAIT_MIN || 2) * 60e3;
  for (;;) {
    const p = await fetch(APP + '/api/cron/cutouts/todo?limit=1', { headers: H, signal: AbortSignal.timeout(120e3) }).catch(() => null);
    if (p && p.status !== 404 && p.status < 500) break;
    if (Date.now() > waitUntil) throw new Error('server tayyor emas (' + (p ? p.status : 'tarmoq') + ')');
    await new Promise(s => setTimeout(s, 20e3));
  }
  const t0 = Date.now(), stats = { ok: 0, error: 0, postFail: 0, kb: 0 };
  let guard = 0;
  while (Date.now() - t0 < MAX_MS && guard++ < 300) {
    const r = await http('/api/cron/cutouts/todo?limit=40');
    if (!r.ok) throw new Error('todo HTTP ' + r.status);
    const j = await r.json();
    if (!j.todo.length) break;
    for (const t of j.todo) {
      if (Date.now() - t0 > MAX_MS) break;
      await one(t, stats);
    }
    if (stats.postFail > 20) throw new Error('Natija saqlanmayapti (' + stats.postFail + ')');
  }
  const r = await http('/api/cron/cutouts/todo?limit=1');
  const j = r.ok ? await r.json() : {};
  console.log(JSON.stringify({ total: j.total, left: j.left, ok: stats.ok, error: stats.error, postFail: stats.postFail,
    avgKb: stats.ok ? Math.round(stats.kb / stats.ok) : 0, min: Math.round((Date.now() - t0) / 6e4) }));
})().catch(e => { console.error('XATO:', e.message); process.exit(1); });
