// ── UYIDAN ISH JOYIGACHA NECHA KM (2026-12-22, Anas: "juda uzoq, juda yaqin degan savolga aniq raqam bilan javob") ──
// Nomzod xaritada yashaydigan HUDUDINI belgilaydi (doira, Candidate.home — markazi, ~100 m aniqlikda), ish beruvchi —
// ish joyini (Vacancy.geo yoki Client.places). Masofa — TO'G'RI CHIZIQDA: yo'l vaqti emas, uni taxmin qilmaymiz.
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

/** Ish joyi nuqtalari: vakansiyaning o'z nuqtasi; bo'lmasa vakansiya joyi yozilgan filial; bo'lmasa hamma filial */
function pointsOf(v, client) {
  if (v && has(v.geo)) return [{ lat: v.geo.lat, lng: v.geo.lng, name: '' }];
  const all = ((client && client.places) || []).filter(has).map(p => ({ lat: p.lat, lng: p.lng, name: p.name || '' }));
  const loc = norm(v && v.location);
  const named = loc ? all.filter(p => norm(p.name) && loc.includes(norm(p.name))) : [];
  return named.length ? named : all;
}

/** Eng yaqin nuqtagacha: { km, name } | null. km — butun son, kamida 1. name — bir nechta filialdan qaysi biri */
function nearest(cand, points) {
  if (!cand || !has(cand.home) || !points || !points.length) return null;
  let best = null;
  for (const p of points) { const d = kmBetween(cand.home, p); if (!best || d < best.d) best = { d, name: p.name }; }
  return { km: Math.max(1, Math.round(best.d)), name: points.length > 1 ? best.name : '' };
}

module.exports = { NEAR_KM, FAR_KM, has, cleanHome, kmBetween, pointsOf, nearest };
