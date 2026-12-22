// ── ISH JOYI va SUHBAT JOYI — ikki boshqa narsa (2026-12-22) ──
// Anas: "Suhbat ofisda (Sebzor), xodim esa Sergeli uchun: u ish joyi ham Sebzorda deb o'ylab, uzoq ekan deb kelmayapti".
// Taklifda bitta "📍 manzil" turardi, ish qayerda ekani aytilmasdi. Endi nomzodga ikkalasi alohida qatorda boradi.
// Interview.workKind:
//   other — ish boshqa filialda (workName): "bu manzilga faqat suhbatga kelasiz"
//   same  — ish ham suhbat joyida
//   many  — vakansiya bir nechta filialga, hali tanlanmagan (workName — ro'yxat)
//   area  — vakansiyada faqat tuman yozilgan: qator chiqadi, "boshqa joy" deb DA'VO qilinmaydi (tuman suhbat joyining o'zi bo'lishi mumkin)
//   ''    — ma'lum emas, hech narsa aytilmaydi
const { placesIn, samePlace } = require('./distance');

const clean = s => String(s == null ? '' : s).replace(/[<>\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
const isDistrict = s => !!require('./matchScore').districtOf(s);

/**
 * Taklifga yoziladigan ish joyi.
 * @param work mijoz tanlagani; bo'sh/undefined — vakansiyadan
 * @param at { name, address } — suhbat joyi (filial nomi va manzili)
 */
function resolve({ work, vacancy, at = {} }) {
  const here = x => [at.name, at.address].some(p => p && samePlace(p, x));
  const w = clean(work);
  if (w) return here(w) ? { workKind: 'same', workName: w } : { workKind: 'other', workName: w };
  const parts = placesIn(vacancy).map(clean).filter(Boolean);
  if (!parts.length) return { workKind: '', workName: '' };
  if (parts.length > 1) return { workKind: 'many', workName: parts.join(', ').slice(0, 200) };
  const p = parts[0], dist = isDistrict(p);
  if (here(p)) return dist ? { workKind: '', workName: '' } : { workKind: 'same', workName: p };
  return { workKind: dist ? 'area' : 'other', workName: p };
}

/** Mijoz oynasidagi "Qayerda ishlaydi?" tanlovi: vakansiyada yozilgan joylar + saqlangan filiallar (takrorsiz) */
function options(vacancy, client) {
  const parts = placesIn(vacancy).map(clean).filter(Boolean);
  const extra = ((client && client.places) || []).map(p => clean(p.name)).filter(n => n && !parts.some(x => samePlace(n, x)));
  const list = [...parts, ...extra].slice(0, 14);
  // Vakansiya aniq bitta filialga — u oldindan belgilanadi; tuman yoki bir nechta filial bo'lsa mijoz tanlaydi
  const def = parts.length === 1 && !isDistrict(parts[0]) ? parts[0] : '', many = parts.length > 1;
  // Bitta joyi bor mijozdan so'ralmaydi (vakansiyada tuman, filial bitta) — tanlaydigan narsa yo'q
  return { list, def, many, ask: list.length > 1 && (many || !!def || extra.length > 1) };
}

/** Nomzodga: ish joyi va suhbat joyi qatorlari. T — (lang, kalit, qiymatlar) */
function lines(iv, lang, T, place = x => x) {
  const a = iv.address || '', k = iv.workKind || '', w = place(iv.workName || '', lang);
  if (k === 'same' && a) return [T(lang, 'ivx.kSame', { p: a })];
  const top = !w ? '' : k === 'many' ? T(lang, 'ivx.kWorkMany', { p: w }) : k ? T(lang, 'ivx.kWork', { p: w }) : '';
  if (!top) return a ? [`📍 ${a}`] : [];
  return [top, a ? T(lang, k === 'other' ? 'ivx.kIvOnly' : 'ivx.kIvAt', { p: a }) : ''].filter(Boolean);
}

module.exports = { resolve, options, lines, clean };
