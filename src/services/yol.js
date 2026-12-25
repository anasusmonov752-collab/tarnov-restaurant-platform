// ── YO'L: SUHBATGA QACHON CHIQISH, KIM YO'LDA (2026-12-25) ──────────
// Jonli raqam: natijasi ma'lum 67 suhbatdan 46 tasiga nomzod kelmagan. Ikki tomonga ham yo'l ko'rinadi:
//   nomzod  — "11:20 da chiqing" (uyi xaritada bo'lsa), "Yo'lga chiqdim", keyin necha daqiqa qolgani;
//   restoran — kim yo'lda va taxminan qachon yetadi.
// MAXFIYLIK: joylashuv nuqtasi HECH QAYERGA YOZILMAYDI. Telefon yuborgan nuqtadan shu zahoti daqiqa hisoblanadi, bazada
// faqat Interview.eta = { at — taxminiy yetish vaqti, on — qachon o'lchandi, src — gps | home } qoladi. Mijozga km ham chiqmaydi.
// Vaqt — TAXMIN: to'g'ri chiziq x 1.35 (ko'cha), yaqin joy — piyoda, uzog'i — transport kutish bilan. Hamma joyda "taxminan".
const distance = require('./distance');
const { inUz } = require('../utils/mapLink');

const MIN = 60e3, H = 3600e3;
const ERTA = 15;              // suhbatdan 15 daqiqa oldin yetib borsin
const YONIDA_KM = .15;        // shundan yaqin — yetib kelgan
const UZOQ_KM = 60;           // bundan uzoq o'lchov — xato yoki boshqa shahar

/** Taxminiy yo'l vaqti, daqiqa — hisob nomzod ilovasi bilan bitta (public/js/th-dunyo.js) */
const minutes = require('../../public/js/th-dunyo').min;
const geoOf = iv => (iv && iv.geo && iv.geo.lat != null ? iv.geo : null);
/** Uydan SUHBAT joyigacha (ish joyi boshqa bo'lishi mumkin): { km, min } | null */
function fromHome(iv, cand) {
  const g = geoOf(iv);
  if (!g || !cand || !distance.has(cand.home)) return null;
  const km = distance.kmBetween(cand.home, g);
  return km > UZOQ_KM ? null : { km: Math.max(.5, Math.round(km * 10) / 10), min: minutes(km) };
}
/** Uydan qachon chiqish kerak — 5 daqiqaga yaxlitlangan (oldinga) */
const leaveAt = (at, min) => (at && min ? new Date(Math.floor((new Date(at).getTime() - (min + ERTA) * MIN) / (5 * MIN)) * 5 * MIN) : null);

/** Nomzod ilovasi uchun: uydan yo'l va chiqish vaqti */
function forCandidate(iv, cand) {
  const h = fromHome(iv, cand);
  return { way: h ? { km: h.km, min: h.min, leave: leaveAt(iv.at, h.min) } : null, eta: etaView(iv) };
}
const etaView = iv => (iv && iv.eta && iv.eta.at ? { at: iv.eta.at, on: iv.eta.on, src: iv.eta.src } : null);

/** "Yo'lga chiqdim" bosildi: uyi ma'lum bo'lsa — taxminiy yetish vaqti (gps o'lchovi keyin aniqlashtiradi) */
function etaFromHome(iv, cand, now) {
  const h = fromHome(iv, cand);
  return h ? { at: new Date(now.getTime() + h.min * MIN), on: now, src: 'home' } : null;
}
/** Telefon joylashuvidan: { eta, near } | null (joy noto'g'ri, suhbat joyi xaritada yo'q). Nuqtaning o'zi qaytmaydi */
function etaFromPoint(iv, p, now) {
  const g = geoOf(iv), lat = Number(p && p.lat), lng = Number(p && p.lng);
  if (!g || !Number.isFinite(lat) || !Number.isFinite(lng) || !inUz(lat, lng)) return null;
  const km = distance.kmBetween({ lat, lng }, g);
  if (km > UZOQ_KM) return null;
  const near = km <= YONIDA_KM;
  return { near, eta: { at: new Date(now.getTime() + (near ? 0 : minutes(km)) * MIN), on: now, src: 'gps' } };
}

// ── Restoran odatda qancha vaqtda javob beradi ──
// Nomzodni eng qiynaydigan savol: "javob bo'ladimi?" Oxirgi 90 kunda ODAM qaror qilgan arizalar mediani; o'zi qaytib olgan,
// vakansiya yopilgan va muddati o'tganlari sanalmaydi. 8 tadan kam yoki 14 kundan uzoq bo'lsa — hech narsa aytilmaydi.
const AVTO = ['withdrawn', 'vac_closed', 'agency'], ESKI = 90 * 24 * H, KESH = 6 * H, kesh = new Map();
async function replyDays(agencyId, clientIds, now = new Date()) {
  const kerak = [...new Set(clientIds)].filter(id => id && !(kesh.get(id) && now - kesh.get(id).t < KESH));
  if (kerak.length) {
    const rows = await require('../models/Application').find({ agencyId, clientId: { $in: kerak }, decidedAt: { $gte: new Date(now - ESKI) },
      state: { $in: ['shortlisted', 'rejected'] }, reason: { $nin: AVTO }, isTest: { $ne: true } }, 'clientId createdAt decidedAt -_id').limit(4000).lean();
    for (const id of kerak) {
      const x = rows.filter(r => r.clientId === id).map(r => r.decidedAt - r.createdAt).filter(v => v >= 0).sort((a, b) => a - b);
      const d = x.length >= 8 ? Math.max(1, Math.ceil(x[x.length >> 1] / (24 * H))) : 0;
      kesh.set(id, { t: +now, d: d <= 14 ? d : 0 });
    }
  }
  return Object.fromEntries(clientIds.map(id => [id, (kesh.get(id) || {}).d || 0]));
}

module.exports = { minutes, fromHome, leaveAt, forCandidate, etaView, etaFromHome, etaFromPoint, replyDays, ERTA, _kesh: kesh };
