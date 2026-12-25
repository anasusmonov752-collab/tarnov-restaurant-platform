// ── UYIDAN ISH JOYIGACHA NECHA KM (2026-12-22, Anas: "juda uzoq, juda yaqin degan savolga aniq raqam bilan javob") ──
// Nomzod xaritada yashaydigan HUDUDINI belgilaydi (doira, Candidate.home — markazi, ~100 m aniqlikda), ish beruvchi —
// ish joyini (Vacancy.geo yoki Client.places). Masofa — TO'G'RI CHIZIQDA: yo'l vaqti emas (taxminiy yo'l vaqti faqat suhbat kunida — services/yol).
// MAXFIYLIK: ish beruvchiga faqat butun km chiqadi, nuqta hech qachon (anonymize oq ro'yxatida 'home' yo'q).
const { inUz } = require('../utils/mapLink');

const NEAR_KM = 7;      // shu masofagacha — "yaqin" (✓)
const FAR_KM = 15;      // bundan uzog'i — "uzoq" (✕); orada — faqat raqam ko'rsatiladi

const has = p => !!(p && p.lat != null && p.lng != null);

/** Nomzod belgilagan hudud -> { lat, lng, at } | null (O'zbekistondan tashqari, noto'g'ri son) */
function cleanHome(b, now = new Date()) {
  if (!b || b.lat == null || b.lng == null || b.lat === '' || b.lng === '') return null;
  const lat = Number(b.lat), lng = Number(b.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inUz(lat, lng)) return null;
  return { lat: Math.round(lat * 1e3) / 1e3, lng: Math.round(lng * 1e3) / 1e3, at: now };     // 3 xona — ~100 m
}

function kmBetween(a, b) {
  const R = 6371, r = x => x * Math.PI / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// "Toshkent" — shahar nomi, filial emas
const CITY = /^(toshkent|tashkent|ташкент|тошкент)( (shahri|sh|city|шаҳри|город))?$/;
/** Vakansiya joyida yozilgan filiallar: "Sebzor, Drujba" -> ['Sebzor', 'Drujba'] ("Toshkent" — hech qaysi) */
const placesIn = v => String((v && v.location) || '').split(/[,;/]/).map(s => s.trim()).filter(s => norm(s) && !CITY.test(norm(s)));
/** Ikki yozuv bitta joymi: "Tarnov (Sebzor)" va "Sebzor" */
const samePlace = (x, y) => { const a = norm(x), b = norm(y); return !!a && !!b && (a.includes(b) || b.includes(a)); };
const same = (place, part) => samePlace(place.name, part);

/**
 * Ish joyi nuqtalari: vakansiyaning o'z nuqtasi; bo'lmasa joyida yozilgan filial(lar); joy yozilmagan bo'lsa — hamma filial.
 * Yozilgan filiallardan BITTASI ham xaritada bo'lmasa — bo'sh: "Chorsu" dagi ishga Sebzordan o'lchangan km YOLG'ON raqam
 * bo'lardi (Tarnov: 5 filial, xaritada 1 tasi, 2026-12-22). Qaysi biri yetishmasligini missingOf aytadi.
 */
function pointsOf(v, client) {
  if (v && has(v.geo)) return [{ lat: v.geo.lat, lng: v.geo.lng, name: '' }];
  const all = ((client && client.places) || []).filter(has).map(p => ({ lat: p.lat, lng: p.lng, name: p.name || '' }));
  const parts = placesIn(v);
  if (!parts.length) return all;
  if (!parts.every(x => all.some(p => same(p, x)))) return [];
  return all.filter(p => parts.some(x => same(p, x)));
}
/** Xaritada yo'q birinchi filial nomi ("Ish joyini belgilang" oynasi shu nom bilan ochiladi) */
function missingOf(v, client) {
  const all = ((client && client.places) || []).filter(has);
  return placesIn(v).find(x => !all.some(p => same(p, x))) || '';
}

/** Eng yaqin nuqtagacha: { km, name } | null. km — butun son, kamida 1. name — qaysi filialdan o'lchangani (vakansiya nuqtasi bo'lsa — bo'sh) */
function nearest(cand, points) {
  if (!cand || !has(cand.home) || !points || !points.length) return null;
  let best = null;
  for (const p of points) { const d = kmBetween(cand.home, p); if (!best || d < best.d) best = { d, name: p.name }; }
  return { km: Math.max(1, Math.round(best.d)), name: best.name || '' };
}

module.exports = { NEAR_KM, FAR_KM, has, cleanHome, kmBetween, pointsOf, missingOf, nearest, placesIn, samePlace };
