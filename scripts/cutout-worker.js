// ── Fonsiz rasm ishchisi (panel "Muqova", 2026-12-09) — GitHub Actions'da ishlaydi (.github/workflows/cutouts.yml) ──
// Render bepul tarifida model sig'maydi (~400 MB xotira), Actions mashinasida 7 GB. Repo ochiq: logga faqat sonlar.
//   1. GET  /api/cron/cutouts/todo        — kimni kesish kerak (rasm almashsa — qayta)
//   2. GET  /api/cron/cutouts/photo/:r/:i — asl rasm
//   3. kesish (@imgly/background-removal-node) + sifat tekshiruvi
//   4. POST /api/cron/cutouts/:r/:i       — ok (fonsiz webp) | fallback (sabab) | error
// Sifat yomon bo'lsa (bosh kesilgan, bir nechta odam, odam juda kichik, fon olinmagan, cheti xira) — 'fallback':
// muqovada odam raqam oldida emas, oddiy portret ramkada ko'rinadi.
const { removeBackground } = require('@imgly/background-removal-node');
const sharp = require('sharp');

const APP = (process.env.APP_URL || 'https://tarnov-restaurant-platform.onrender.com').replace(/\/$/, '');
const SECRET = process.env.CRON_SECRET || '';
const MAX_MS = (+process.env.MAX_MIN || 45) * 60e3;
const H = { 'X-Cron-Secret': SECRET };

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

// Alfa niqobi bo'yicha sifat: { ok, reason, box }
async function quality(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, Hh = info.height, N = W * Hh;
  let on = 0, semi = 0, any = 0, x0 = W, y0 = Hh, x1 = -1, y1 = -1, top = 0;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const a = data[(y * W + x) * 4 + 3];
    if (a > 15) any++;
    if (a > 15 && a < 240) semi++;
    if (a > 128) { on++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (y < 3) top++; }
  }
  const cover = on / N;
  if (on === 0 || cover < 0.06) return { ok: false, reason: 'too_small' };
  if (cover > 0.85) return { ok: false, reason: 'no_bg' };
  if (top / (W * 3) > 0.15) return { ok: false, reason: 'head_cut' };
  if (semi / Math.max(1, any) > 0.35) return { ok: false, reason: 'blurry' };
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  if (bw / bh > 1.6) return { ok: false, reason: 'wide' };
  // Bir nechta odam: kichraytirilgan to'rda bog'langan bo'laklar
  const G = 80, gw = G, gh = Math.max(1, Math.round(G * Hh / W)), grid = new Uint8Array(gw * gh);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    if (data[(y * W + x) * 4 + 3] > 128) grid[Math.min(gh - 1, Math.floor(y * gh / Hh)) * gw + Math.min(gw - 1, Math.floor(x * gw / W))] = 1;
  }
  const seen = new Uint8Array(gw * gh), sizes = [];
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i] || seen[i]) continue;
    let n = 0; const st = [i]; seen[i] = 1;
    while (st.length) {
      const p = st.pop(); n++;
      const px = p % gw, py = (p - px) / gw;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const qx = px + dx, qy = py + dy, q = qy * gw + qx;
        if (qx >= 0 && qx < gw && qy >= 0 && qy < gh && grid[q] && !seen[q]) { seen[q] = 1; st.push(q); }
      }
    }
    sizes.push(n);
  }
  sizes.sort((a, b) => b - a);
  if (sizes.length > 1 && sizes[1] >= sizes[0] * 0.3 && sizes[1] > grid.length * 0.02) return { ok: false, reason: 'many_people' };
  return { ok: true, box: { left: x0, top: y0, width: bw, height: bh } };
}

async function one(t, stats) {
  const r = await http(`/api/cron/cutouts/photo/${encodeURIComponent(t.rid)}/${encodeURIComponent(t.id)}`);
  let body;
  if (!r.ok) body = { ver: t.ver, state: 'error', reason: 'no_photo' };
  else {
    try {
      const buf = Buffer.from(await r.arrayBuffer());
      const jpg = await sharp(buf).rotate().resize({ width: 900, height: 1200, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer();
      const out = await removeBackground(new Blob([jpg], { type: 'image/jpeg' }), { model: 'medium', output: { format: 'image/png' } });
      const png = Buffer.from(await out.arrayBuffer());
      const q = await quality(png);
      if (!q.ok) body = { ver: t.ver, state: 'fallback', reason: q.reason };
      else {
        const webp = await sharp(png).extract(q.box).resize({ width: 420, withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 85 }).toBuffer();
        const m = await sharp(webp).metadata();
        body = { ver: t.ver, state: 'ok', data: 'data:image/webp;base64,' + webp.toString('base64'), w: m.width, h: m.height };
      }
    } catch (e) { body = { ver: t.ver, state: 'error', reason: 'cut_failed' }; }
  }
  const p = await http(`/api/cron/cutouts/${encodeURIComponent(t.rid)}/${encodeURIComponent(t.id)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!p.ok) { stats.postFail++; return; }
  stats[body.state]++;
  if (body.reason) stats.reasons[body.reason] = (stats.reasons[body.reason] || 0) + 1;
}

module.exports = { quality };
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
  const t0 = Date.now(), stats = { ok: 0, fallback: 0, error: 0, postFail: 0, reasons: {} };
  let left = 0, total = 0, guard = 0;
  while (Date.now() - t0 < MAX_MS && guard++ < 200) {
    const r = await http('/api/cron/cutouts/todo?limit=40');
    if (!r.ok) throw new Error('todo HTTP ' + r.status);
    const j = await r.json();
    left = j.left; total = j.total;
    if (!j.todo.length) break;
    for (const t of j.todo) {
      if (Date.now() - t0 > MAX_MS) break;
      await one(t, stats);
    }
    if (stats.postFail > 20) throw new Error('Natija saqlanmayapti (' + stats.postFail + ')');
  }
  const r = await http('/api/cron/cutouts/todo?limit=1');
  const j = r.ok ? await r.json() : { left, total };
  console.log(JSON.stringify({ total: j.total, left: j.left, ok: stats.ok, fallback: stats.fallback, error: stats.error,
    postFail: stats.postFail, reasons: stats.reasons, min: Math.round((Date.now() - t0) / 6e4) }));
})().catch(e => { console.error('XATO:', e.message); process.exit(1); });
