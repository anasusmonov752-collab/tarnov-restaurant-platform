// ── Muqova "Qatlam" niqobi ishchisi (2026-12-10) — GitHub Actions'da ishlaydi (.github/workflows/cutouts.yml) ──
// Tarix: v=1 fonsiz rasm (rad: xira rasmda chetlari dog'), v=2 "afisha" (ishlangan butun rasm, Atlas'ga ~70 MB).
// v=3 QATLAM: asl rasm O'ZGARMAYDI — faqat odam shakli (niqob) saqlanadi: kichik oq-shaffof PNG (~3–8 KB).
// Muqova asl rasmni fon qilib qo'yadi, ustiga katta raqam, ustiga shu rasmning niqobli nusxasi — odam raqam oldida.
// Rasm kesilmagani uchun chetlari "dog'" bo'lmaydi: niqob faqat raqam qayerda ko'rinishini hal qiladi.
// Render'ga native modul qo'shilmaydi (bepul tarif, model ~400 MB xotira) — shu yerda. Repo ochiq: logga faqat sonlar.
//   1. GET  /api/cron/cutouts/todo        — kimni ishlash kerak (faqat javob kutayotgan arizachilar)
//   2. GET  /api/cron/cutouts/photo/:r/:i — asl rasm
//   3. odamni ajratish (@imgly/background-removal-node) -> sifat -> niqob PNG
//   4. POST /api/cron/cutouts/:r/:i       — ok (niqob, v=3) | fallback (sabab — raqam rasm ustida) | error
const { removeBackground } = require('@imgly/background-removal-node');
const sharp = require('sharp');

const APP = (process.env.APP_URL || 'https://tarnov-restaurant-platform.onrender.com').replace(/\/$/, '');
const SECRET = process.env.CRON_SECRET || '';
const MAX_MS = (+process.env.MAX_MIN || 45) * 60e3;
const H = { 'X-Cron-Secret': SECRET };
const MASK_V = 3, MASK_W = 240;      // niqob kengligi: muqovada 390–430 px ga cho'ziladi, chegara 1 px yumshatiladi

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

// Niqob ishonchli emasligi sababi ('' — ishonchli). alpha: Uint8 kanal, W x H
function doubt(alpha, W, Hh) {
  const N = W * Hh;
  let on = 0, semi = 0, any = 0;
  for (let i = 0; i < N; i++) {
    const a = alpha[i];
    if (a > 15) any++;
    if (a > 15 && a < 240) semi++;
    if (a > 128) on++;
  }
  const cover = on / N;
  if (cover < 0.05) return 'too_small';          // odam topilmadi yoki juda kichik
  if (cover > 0.88) return 'no_bg';              // fon ajratilmadi (butun rasm "odam")
  if (semi / Math.max(1, any) > 0.45) return 'blurry';   // chegara noaniq — raqam odamni "teshib" o'tadi
  return '';
}

// Asl rasm -> { mask (PNG buffer) } yoki { reason }
async function maskOf(buf) {
  // Rasm o'z yo'nalishida (EXIF) — brauzer ham shunday ko'rsatadi, niqob ustma-ust tushadi
  const src = await sharp(buf).rotate().resize({ width: 900, height: 1200, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer();
  const out = await removeBackground(new Blob([src], { type: 'image/jpeg' }), { model: 'medium', output: { format: 'image/png' } });
  const png = Buffer.from(await out.arrayBuffer());
  const meta = await sharp(png).metadata();
  const h = Math.max(1, Math.round(MASK_W * meta.height / meta.width));
  // Faqat alfa kanal, kichraytirilgan
  const { data, info } = await sharp(png).ensureAlpha().extractChannel(3).resize(MASK_W, h, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  const why = doubt(data, info.width, info.height);
  if (why) return { reason: why };
  // Qat'iy chegara (xira "tuman" yo'q) — keyin 1 px yumshatish
  const hard = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) hard[i] = data[i] > 140 ? 255 : 0;
  const soft = await sharp(hard, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(0.8).raw().toBuffer();
  // Oq rang + shu alfa -> PNG (CSS mask-image alfa kanalni o'qiydi)
  const rgba = Buffer.alloc(info.width * info.height * 4, 255);
  for (let i = 0; i < soft.length; i++) rgba[i * 4 + 3] = soft[i];
  const mask = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9, palette: true, colours: 16 }).toBuffer();
  return { mask, w: info.width, h: info.height };
}

async function one(t, stats) {
  const r = await http(`/api/cron/cutouts/photo/${encodeURIComponent(t.rid)}/${encodeURIComponent(t.id)}`);
  let body;
  if (!r.ok) body = { ver: t.ver, v: MASK_V, state: 'error', reason: 'no_photo' };
  else {
    try {
      const m = await maskOf(Buffer.from(await r.arrayBuffer()));
      body = m.mask
        ? { ver: t.ver, v: MASK_V, state: 'ok', data: 'data:image/png;base64,' + m.mask.toString('base64'), w: m.w, h: m.h }
        : { ver: t.ver, v: MASK_V, state: 'fallback', reason: m.reason };
    } catch (e) { body = { ver: t.ver, v: MASK_V, state: 'error', reason: 'cut_failed' }; }
  }
  const p = await http(`/api/cron/cutouts/${encodeURIComponent(t.rid)}/${encodeURIComponent(t.id)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!p.ok) { stats.postFail++; return; }
  stats[body.state]++;
  if (body.reason) stats.why[body.reason] = (stats.why[body.reason] || 0) + 1;
  if (body.data) stats.kb += body.data.length * 0.75 / 1024;
}

module.exports = { maskOf, doubt };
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
  const t0 = Date.now(), stats = { ok: 0, fallback: 0, error: 0, postFail: 0, kb: 0, why: {} };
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
  console.log(JSON.stringify({ total: j.total, left: j.left, ok: stats.ok, fallback: stats.fallback, error: stats.error,
    why: stats.why, postFail: stats.postFail, avgKb: stats.ok ? Math.round(stats.kb / stats.ok * 10) / 10 : 0,
    min: Math.round((Date.now() - t0) / 6e4) }));
})().catch(e => { console.error('XATO:', e.message); process.exit(1); });
