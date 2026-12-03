// ── Xarita havolasi -> koordinata (2026-12-03, filial lokatsiyasi: suhbatga chaqirilgan nomzodga pin) ──
// Google: ".../@41.31,69.24,17z", "?q=41.31,69.24", "?query=", "destination=" (lat,lng).
// Yandex: "?ll=69.24,41.31", "pt=69.24,41.31", "whatshere[point]=69.24,41.31" (lng,lat — teskari!).
// Oddiy matn: "41.311, 69.240". Qisqa havolalar (maps.app.goo.gl, goo.gl/maps, yandex.*/maps/-/...) — yo'naltirish
// orqali to'liq havola olinadi (faqat shu xostlar; 3 qadamgacha).
// Natija O'zbekiston chegarasida bo'lishi shart (vacancy.cleanGeo bilan bir xil): lat 37..46, lng 55..74.

const NUM = '(-?\\d{1,3}\\.\\d{3,})';
const inUz = (lat, lng) => lat >= 37 && lat <= 46 && lng >= 55 && lng <= 74;

function fix(a, b, lngFirst) {
  // Tartib manbaga qarab (Yandex — lng,lat); taxminiy almashtirish yo'q: Moskva (55.75, 37.61) teskari o'qilsa
  // O'zbekiston chegarasiga tushib qolardi
  const lat = lngFirst ? b : a, lng = lngFirst ? a : b;
  return inUz(lat, lng) ? { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 } : null;
}

function parse(text) {
  let s = String(text || '').trim();
  if (!s) return null;
  try { s = decodeURIComponent(s); } catch (e) { /* xom */ }
  const yandex = /yandex\./i.test(s);
  let m;
  if ((m = new RegExp('@' + NUM + ',' + NUM).exec(s))) return fix(+m[1], +m[2], false);
  if ((m = new RegExp('[?&](?:q|query|destination|daddr|center)=' + NUM + '\\s*,\\s*' + NUM).exec(s))) return fix(+m[1], +m[2], false);
  // Belgilangan nuqta (whatshere / pt) xarita markazidan (ll) aniqroq — avval shu
  if ((m = new RegExp('(?:whatshere\\[point\\]|[?&]pt)=' + NUM + ',' + NUM).exec(s))) return fix(+m[1], +m[2], yandex);
  if ((m = new RegExp('[?&]ll=' + NUM + ',' + NUM).exec(s))) return fix(+m[1], +m[2], yandex);
  if ((m = new RegExp('^' + NUM + '\\s*[,; ]\\s*' + NUM + '$').exec(s))) return fix(+m[1], +m[2], false);
  return null;
}

const SHORT = /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|yandex\.(uz|ru|com|kz)\/maps|maps\.yandex\.(uz|ru|com))\//i;
async function resolve(text, { fetchImpl = globalThis.fetch, hops = 3 } = {}) {
  const direct = parse(text);
  if (direct) return direct;
  let url = String(text || '').trim();
  for (let i = 0; i < hops && SHORT.test(url); i++) {
    let r;
    try { r = await fetchImpl(url, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0' } }); } catch (e) { return null; }
    const loc = r.headers && (r.headers.get ? r.headers.get('location') : r.headers.location);
    if (!loc) {
      // Ba'zi xostlar yo'naltirmaydi, koordinatani sahifa ichida beradi
      const body = r.text ? await r.text().catch(() => '') : '';
      return parse((body.match(/https?:\/\/[^"'\s]*(?:@|ll=|pt=|q=)[^"'\s]*/) || [''])[0]);
    }
    url = new URL(loc, url).toString();
    const p = parse(url);
    if (p) return p;
  }
  return null;
}

module.exports = { parse, resolve, inUz };
