// ── So'rov vaqti o'lchovi (2026-12-10, Anas: "Mini App juda sekin ochilyapti, har bo'limda загрузка") ──
// Taxmin qilmaslik uchun: har /api so'rovining vaqti va javob hajmi xotirada (oxirgi 2000 ta) yig'iladi,
// agentlik paneli GET /api/agency/perf bilan ko'radi. Bazaga YOZILMAYDI (Atlas joyi tor), deploy'da tozalanadi.
// Shaxsiy ma'lumot yo'q: yo'ldagi id'lar ':id' bilan almashtiriladi, so'rov parametri (?t=...) olinmaydi.
const { monitorEventLoopDelay } = require('perf_hooks');

const MAX = 2000;
const ring = [];
const loop = monitorEventLoopDelay({ resolution: 20 });
loop.enable();

// /api/ma/applications/ap_k3j2h1/pick -> /api/ma/applications/:id/pick
const keyOf = (method, url) => method + ' ' + String(url || '').split('?')[0]
  .split('/').map(s => (/\d/.test(s) && s.length >= 4) || s.length >= 16 ? ':id' : s).join('/');

function middleware(req, res, next) {
  const t0 = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    const bytes = +res.getHeader('Content-Length') || 0;
    ring.push({ at: Date.now(), k: keyOf(req.method, req.originalUrl), ms: Math.round(ms), b: bytes, s: res.statusCode });
    if (ring.length > MAX) ring.splice(0, ring.length - MAX);
    if (ms > 3000) console.warn(`[perf] sekin: ${keyOf(req.method, req.originalUrl)} ${Math.round(ms)} ms ${bytes} B`);
  });
  next();
}

const pct = (arr, p) => arr.length ? arr[Math.min(arr.length - 1, Math.floor(arr.length * p))] : 0;

/** Oxirgi `minutes` daqiqa: har yo'l uchun soni, median, p90, eng sekin, o'rtacha hajm (KB) */
function report(minutes = 60, prefix = '/api/') {
  const since = Date.now() - minutes * 60000;
  const by = {};
  for (const r of ring) {
    if (r.at < since || r.k.indexOf(prefix) < 0) continue;
    (by[r.k] = by[r.k] || []).push(r);
  }
  const rows = Object.entries(by).map(([k, rs]) => {
    const ms = rs.map(r => r.ms).sort((a, b) => a - b);
    return { k, n: rs.length, p50: pct(ms, .5), p90: pct(ms, .9), max: ms[ms.length - 1],
      kb: Math.round(rs.reduce((s, r) => s + r.b, 0) / rs.length / 102.4) / 10, err: rs.filter(r => r.s >= 500).length };
  }).sort((a, b) => b.p50 * b.n - a.p50 * a.n);
  const mb = n => Math.round(n / 1048576);
  const m = process.memoryUsage();
  return {
    minutes, rows,
    loopMs: { p50: Math.round(loop.percentile(50) / 1e6), p99: Math.round(loop.percentile(99) / 1e6), max: Math.round(loop.max / 1e6) },
    memMB: { rss: mb(m.rss), heap: mb(m.heapUsed) }, upMin: Math.round(process.uptime() / 60),
    steps: STEPS.slice(-8)
  };
}

// Render -> Atlas bitta so'rov qancha (mintaqalar uzoq bo'lsa har so'rov 100+ ms) — 5 marta ping, median
async function dbPing() {
  const db = require('mongoose').connection.db;
  if (!db) return null;
  const ms = [];
  for (let i = 0; i < 5; i++) { const t = process.hrtime.bigint(); await db.admin().ping(); ms.push(Number(process.hrtime.bigint() - t) / 1e6); }
  ms.sort((a, b) => a - b);
  return { p50: Math.round(ms[2]), min: Math.round(ms[0]) };
}

// Og'ir yo'llarning bosqichlari (oxirgi 20 ta): qaysi qadamda vaqt ketayotgani
const STEPS = [];
function steps(key, ms, tm) {
  STEPS.push({ at: Date.now(), k: key, ms, tm: (tm || []).slice(0, 30) });
  if (STEPS.length > 20) STEPS.shift();
}

module.exports = { middleware, report, dbPing, keyOf, steps, lastSteps: () => STEPS.slice() };
