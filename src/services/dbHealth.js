// ── Baza salomatligi (2026-12-17) ──
// Contabo'da mongo konteyneri 1 GB xotira chegarasida (deploy/contabo/docker-compose.yml). Chegaraga yetsa
// mongod OOM bilan o'ladi — bot va panel birdan to'xtaydi; disk to'lsa yozuv to'xtaydi (2026-12-09 Atlas'da
// shunday bo'lgan, hech kim oldindan bilmagan). Soatiga bir marta o'lchanadi; chegaradan oshsa egasiga
// Telegram (alert) — bir xil turdagi ogohlantirish 6 soatda bir martadan ko'p emas.

const MB = 1024 * 1024;
const LIMIT_MB = 1024;          // compose mem_limit
const MEM_WARN = 0.8;           // rezident xotira chegaraning 80% idan oshsa
const DISK_WARN = 0.85;         // disk 85% dan to'lsa
const EVERY = 3600e3, AGAIN = 6 * 3600e3;
let last = 0;
const warned = {};

async function measure() {
  const db = require('mongoose').connection.db;
  const st = await db.stats();
  let residentMB = null, cacheMB = null, cacheMaxMB = null;
  try {
    const ss = await db.admin().serverStatus();
    residentMB = ss.mem && ss.mem.resident != null ? ss.mem.resident : null;   // MB
    const c = (ss.wiredTiger && ss.wiredTiger.cache) || {};
    if (c['bytes currently in the cache'] != null) cacheMB = Math.round(c['bytes currently in the cache'] / MB);
    if (c['maximum bytes configured'] != null) cacheMaxMB = Math.round(c['maximum bytes configured'] / MB);
  } catch (e) { /* ruxsat yo'q (Atlas) — faqat disk */ }
  const fsUsed = st.fsUsedSize, fsTotal = st.fsTotalSize;
  return {
    residentMB, limitMB: LIMIT_MB, cacheMB, cacheMaxMB,
    dataMB: Math.round((st.dataSize || 0) / MB), indexMB: Math.round((st.indexSize || 0) / MB),
    diskUsedPct: fsTotal ? Math.round(fsUsed / fsTotal * 100) : null,
    diskFreeGB: fsTotal ? Math.round((fsTotal - fsUsed) / MB / 1024 * 10) / 10 : null
  };
}

// Qaytaradi: ogohlantirishlar ro'yxati (bo'sh — hammasi joyida)
function problems(m) {
  const out = [];
  if (m.residentMB != null && m.residentMB > LIMIT_MB * MEM_WARN)
    out.push(['mem', `Baza xotirasi ${m.residentMB} MB / ${LIMIT_MB} MB — chegaraga yaqin (OOM xavfi). Kesh ${m.cacheMB}/${m.cacheMaxMB} MB.`]);
  if (m.diskUsedPct != null && m.diskUsedPct > DISK_WARN * 100)
    out.push(['disk', `Server diski ${m.diskUsedPct}% to'la (bo'sh ${m.diskFreeGB} GB). Baza ${m.dataMB} MB + indeks ${m.indexMB} MB.`]);
  return out;
}

async function tick(now = Date.now()) {
  if (now - last < EVERY) return null;
  last = now;
  const m = await measure();
  const ps = problems(m);
  for (const [k, text] of ps) {
    if (warned[k] && now - warned[k] < AGAIN) continue;
    warned[k] = now;
    console.error('[DB]', text);
    await require('./alert').report('baza:' + k, text);
  }
  return { m, problems: ps.map(p => p[0]) };
}

module.exports = { tick, measure, problems, LIMIT_MB };
