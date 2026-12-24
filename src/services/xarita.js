// ── TALENTHUB HR: XARITA PLITKALARI ──────────────────────────
// Panel xaritasi rasm emas, chizma: ko'cha, suv va uylar chiziqlari OpenStreetMap'dan (OpenFreeMap plitkalari — bepul, kalitsiz;
// ekranda «OpenStreetMap» yozuvi SHART). Brauzer tashqi xizmatga emas, bizga murojaat qiladi: kompaniyaning filiallari qayerda ekani
// begonaga ketmaydi. Plitka shu yerda ochiladi va keraksizi tashlanadi (~5 marta yengil).
const zlib = require('zlib');
const { inUz } = require('../utils/mapLink');

const META = 'https://tiles.openfreemap.org/planet', O = 1024, MAX = 500, Z = [6, 14];
const YOL = { motorway: 1, trunk: 1, primary: 2, secondary: 3, tertiary: 4, minor: 5, service: 6 };
const kesh = new Map();                                     // 'z/x/y' -> gzip qilingan JSON (Promise)
let meta = { url: '', at: 0 };

// ── MVT (protobuf) o'quvchi ──
function oqi(b) {
  let p = 0;
  const v = () => { let r = 0, s = 1, c; do { c = b[p++]; r += (c & 127) * s; s *= 128; } while (c & 128); return r; };
  return { v, tugadi: () => p >= b.length, bay: () => { const n = v(), s = b.subarray(p, p + n); p += n; return s; },
    tash: t => { if (t === 0) v(); else if (t === 2) { const n = v(); p += n; } else p += t === 5 ? 4 : 8; } };
}
const zz = n => (n % 2 ? -(n + 1) / 2 : n / 2);
function qatlamlar(buf, kerak) {
  const out = {}, t = oqi(buf);
  while (!t.tugadi()) {
    const k = t.v(); if (k >> 3 !== 3) { t.tash(k & 7); continue; }
    const l = oqi(t.bay()), F = [], keys = [], vals = []; let nom = '', ext = 4096;
    while (!l.tugadi()) {
      const q = l.v(), n = q >> 3;
      if (n === 1) nom = Buffer.from(l.bay()).toString(); else if (n === 2) F.push(l.bay()); else if (n === 3) keys.push(Buffer.from(l.bay()).toString());
      else if (n === 4) { const w = oqi(l.bay()); let x = null; while (!w.tugadi()) { const c = w.v(); if (c >> 3 === 1) x = Buffer.from(w.bay()).toString(); else w.tash(c & 7); } vals.push(x); }
      else if (n === 5) ext = l.v(); else l.tash(q & 7);
    }
    if (kerak.includes(nom)) out[nom] = F.map(f => shakl(f, keys, vals, ext));
  }
  return out;
}
function shakl(f, keys, vals, ext) {
  const q = oqi(f), a = {}, g = []; let tur = 0;
  while (!q.tugadi()) {
    const k = q.v(), n = k >> 3;
    if (n === 2) { const w = oqi(q.bay()); while (!w.tugadi()) { const i = w.v(); a[keys[i]] = vals[w.v()]; } } else if (n === 3) tur = q.v();
    else if (n === 4) { const w = oqi(q.bay()); let x = 0, y = 0, c = null; while (!w.tugadi()) { const h = w.v(), id = h & 7; if (id === 7) continue; for (let i = 0; i < h >> 3; i++) { x += zz(w.v()); y += zz(w.v()); if (id === 1) g.push(c = []); c.push([x * O / ext, y * O / ext]); } } }
    else q.tash(k & 7);
  }
  return { sinf: a.class, tur, g };
}
/** Nuqtalar -> [x0, y0, dx, dy, ...] butun sonlarda; e dan yaqin nuqtalar tashlanadi */
function yig(P, e) {
  const o = []; let a = 0, b = 0;
  P.forEach(([x, y], i) => { x = Math.round(x); y = Math.round(y); if (i && i < P.length - 1 && Math.hypot(x - a, y - b) < e) return; if (i && x === a && y === b) return; o.push(i ? x - a : x, i ? y - b : y); a = x; b = y; });
  return o;
}
/** Plitka -> { y: { 1: [...] }, a: anhor, s: suv, b: bog', u: uylar } */
function chizma(buf, z) {
  const L = qatlamlar(buf, ['transportation', 'water', 'waterway', 'park', 'landcover', 'building']), r = { y: {}, a: [], s: [], b: [], u: [] };
  const uz = z >= 14 ? 6 : z >= 12 ? 5 : 4, e = z >= 14 ? 1 : 3;
  const qosh = (T, f, k, n) => { for (const g of f.g) { const q = yig(g, k); if (q.length >= n) T.push(q); } };
  for (const f of L.transportation || []) { const c = YOL[f.sinf]; if (f.tur === 2 && c && c <= uz) qosh(r.y[c] ||= [], f, e, 4); }
  for (const f of L.waterway || []) if (f.tur === 2 && (f.sinf === 'river' || f.sinf === 'canal')) qosh(r.a, f, e, 4);
  for (const f of L.water || []) if (f.tur === 3) qosh(r.s, f, e, 6);
  for (const f of L.park || []) if (f.tur === 3) qosh(r.b, f, e, 6);
  for (const f of L.landcover || []) if (f.tur === 3 && (f.sinf === 'wood' || f.sinf === 'grass')) qosh(r.b, f, e, 6);
  if (z >= 14) for (const f of L.building || []) if (f.tur === 3) qosh(r.u, f, e, 6);
  return r;
}

/** Plitka manzili to'g'ri va O'zbekiston ichidami (aks holda server begona yuklovchiga aylanardi) */
function togri(z, x, y) {
  const n = 2 ** z; if (![z, x, y].every(Number.isInteger) || z < Z[0] || z > Z[1] || x < 0 || y < 0 || x >= n || y >= n) return false;
  const lng = (x + .5) / n * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / n))) * 180 / Math.PI;
  return z < 8 || inUz(lat, lng);
}
async function ol(url) { const r = await fetch(url, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('xarita ' + r.status); return r; }
async function manzil() {
  if (!meta.url || Date.now() - meta.at > 864e5) { try { meta = { url: (await (await ol(META)).json()).tiles[0], at: Date.now() }; } catch (e) { if (!meta.url) throw e; meta.at = Date.now() - 828e5; } }   // eskisi bir soat yana ishlaydi
  return meta.url;
}
/** @returns {Promise<Buffer>} gzip qilingan JSON */
function plitka(z, x, y) {
  const k = `${z}/${x}/${y}`; let p = kesh.get(k);
  if (p) { kesh.delete(k); kesh.set(k, p); return p; }      // oxirgi ishlatilgani oxirida: eng eskisi chiqib ketadi
  p = (async () => { const u = await manzil(), r = await ol(u.replace('{z}', z).replace('{x}', x).replace('{y}', y)); return zlib.gzipSync(JSON.stringify(chizma(Buffer.from(await r.arrayBuffer()), z))); })();
  kesh.set(k, p); p.catch(() => kesh.delete(k)); if (kesh.size > MAX) kesh.delete(kesh.keys().next().value);
  return p;
}

module.exports = { plitka, togri, chizma, yig };
