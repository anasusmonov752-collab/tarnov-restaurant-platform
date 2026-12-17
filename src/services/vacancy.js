// ── VAKANSIYA XIZMATI ────────────────────────────────────────
// Tekshiruv va ko'rinishlar bir joyda. Uch xil o'quvchi bor va
// ularning huquqi har xil:
//
//   agentlik — hammasini ko'radi
//   mijoz    — o'z vakansiyasini ko'radi va tahrirlaydi
//   nomzod   — ko'radi, lekin RESTORAN NOMINI KO'RMAYDI
//
// Oxirgisi pul masalasi: nomzod restoran nomini bilsa, to'g'ridan-to'g'ri
// borib ishga kiradi va biz hech narsa olmaymiz. Mijozni ham shunday
// himoya qilamiz — u nomzod ismini faqat kontakt ochilgach ko'radi.

const { isValidRole, guessRole } = require('../data/roles');
const I18N = require('../../public/js/th-i18n');
const { t } = I18N;
const { langsLabel } = require('../utils/labels');

const VALID_STATUS = ['open', 'paused', 'closed'];
const SHIFTS = ['kunduzgi', 'kechki', 'ikkalasi'];
// Maosh nimaga (salaryFrom/To): restoranlarda kunlik va smenalik to'lov
// odatiy — oylikka aylantirib yozsak, ish beruvchi aytmagan raqam chiqardi.
const PERIODS = ['month', 'day', 'shift'];
// tenday — "har 10 kunda" (Tarnov: oyiga 3 marta; ko'k yoqa uchun tez-tez to'lov kuchli jalb)
const PAYOUTS = ['daily', 'weekly', 'tenday', 'twice', 'monthly'];
// Ro'yxat maydonlari: bitta band — bitta qator, ko'pi bilan 6 ta
const lines = x => (Array.isArray(x) ? x : String(x || '').split('\n'))
  .map(s => String(s).replace(/^[\s•\-–—*]+/, '').trim().slice(0, 140)).filter(Boolean).slice(0, 6);

// ── Ruscha matn (Vacancy.ru) ──
// Erkin matnning ruscha nusxasi. O'quvchi rus tilida bo'lsa va nusxa
// to'ldirilgan bo'lsa — o'sha, aks holda asosiy matn. YAGONA qoida: tx().
const RU_TEXT = { title: 120, venue: 80, landmark: 80, hook: 160, schedule: 120, conditions: 400 };
const RU_LIST = ['duties', 'requirements'];
function cleanRu(x) {
  const out = {};
  for (const [k, n] of Object.entries(RU_TEXT)) out[k] = String((x && x[k]) || '').trim().slice(0, n);
  for (const k of RU_LIST) out[k] = lines(x && x[k]);
  return out;
}
function tx(v, f, lang) {
  const ru = lang === 'ru' && v.ru ? v.ru[f] : null;
  if (RU_LIST.includes(f)) return ru && ru.length ? ru : (v[f] || []);
  return ru || v[f] || '';
}
const hasRu = v => !!(v.ru && (Object.keys(RU_TEXT).some(k => v.ru[k]) || RU_LIST.some(k => (v.ru[k] || []).length)));

// Vakansiya necha kundan keyin "eskirgan" hisoblanadi.
// hh'da soxta e'lon muammosi shundan kelib chiqadi: e'lon osilib turadi,
// lekin o'rin allaqachon to'lgan.
const STALE_DAYS = 14;

// ── To'liqlik (2026-11-29, Anas: "to'liq bo'lmagan vakansiyalar juda ko'p — ish soati, maoshi, vazifalari") ──
// Nomzod qaror qilishi uchun minimum: qancha (maosh), qachon (grafik yoki smena), nima qiladi (vazifalar).
// Tashqi vakansiya shularsiz avtomatik chiqmaydi (services/extVacancies). Qaytaradi: yetishmaganlar ro'yxati.
// Vakansiyada bo'lishi SHART (Anas, 2026-11-30: HR nomzodni shular bilan solishtiradi — matchScore.compare):
// kompaniya nomi, vakansiya nomi, maosh, grafik, manzil, talablar (+ vazifalar). company — ish beruvchi nomi
// (qoralamada employer.name, platformada mijoz nomi); berilmasa tekshirilmaydi.
function missing(v, company) {
  if (!v) return ['nomi', 'maosh', 'grafik', 'manzil', 'talablar', 'vazifa'];
  return [
    company !== undefined && !String(company || '').trim() && 'kompaniya',
    !String(v.title || '').trim() && 'nomi',
    !(v.salaryFrom || v.salaryTo || v.salaryNego) && 'maosh',      // "kelishiladi" ham yetarli (Anas, 2026-12-03)
    !(String(v.schedule || '').trim() || v.shift) && 'grafik',
    !String(v.location || '').trim() && 'manzil',
    !((v.requirements || []).filter(x => String(x || '').trim()).length) && 'talablar',
    !((v.duties || []).length) && 'vazifa'
  ].filter(Boolean);
}
const MISSING_TX = { kompaniya: 'kompaniya nomi', nomi: 'vakansiya nomi', maosh: 'maosh', grafik: 'ish grafigi', manzil: 'manzil',
  talablar: 'talablar', vazifa: 'vazifalar' };
const missingText = list => list.map(k => MISSING_TX[k] || k).join(', ');
// 4 asosiy talab (2026-12-06, Anas): HR har restoran talabini nomzod bilan solishtiradi — Arizalar ✓/✗.
// "Farqi yo'q" ham javob hisoblanadi (bo'sh qoldirish — yo'q). Faqat panel formasi; tashqi import bunga bog'lanmaydi
function missingReq(v) {
  return [
    !(v.minAge || v.maxAge || v.ageAny) && 'yosh',
    (v.minExp === null || v.minExp === undefined) && 'tajriba',
    !((v.languages || []).length) && 'til',
    !v.shift && 'smena'
  ].filter(Boolean);
}
Object.assign(MISSING_TX, { yosh: 'yosh talabi', tajriba: 'tajriba talabi', til: 'til talabi', smena: 'smena' });

// ── Asosiy mijoz (2026-11-29): faol va sinov bo'lmagan mijoz — hozir Tarnov. Uning vakansiyalari nomzodga birinchi
// (kabinetda alohida blok, botda ro'yxat boshida): ariza shu yerga yig'ilsin. Tashqi manbalardan olinganlar —
// "Kutilmoqda" mijozlar, ulardan keyin.
const isPrimary = cl => !!(cl && cl.status === 'active' && !cl.isTest && !isManaged(cl));
// Agentlik boshqaradigan (tashqi manbadan kelgan) ish beruvchi — havola bosib faol bo'lsa ham "asosiy mijoz" emas
function isManaged(cl) { return !!(cl && (cl.managed || /^Tashqi manba/.test(String(cl.note || '')))); }
// Mijoz qaysi arizalarni ko'radi (Application so'roviga qo'shiladi). Potensial mijoz — faqat agentlik
// tavsiya qilganlarni (Anas, 2026-11-30: "eng mos nomzodlarni yuboramiz" — 24 ta arizani emas)
const clientAppFilter = cl => (isManaged(cl) ? { recommendedAt: { $ne: null } } : {});
async function primaryIds(agencyId) {
  const rows = await require('../models/Client').find({ agencyId, status: 'active', isTest: { $ne: true } }, 'id managed note').lean();
  return rows.filter(c => !isManaged(c)).map(c => c.id);
}

function isStale(v) {
  if (!v.confirmedAt) return true;
  return (Date.now() - new Date(v.confirmedAt).getTime()) > STALE_DAYS * 864e5;
}

// Sarlavhadan lavozimni aniqlash. Forma lavozim so'ramagan paytda
// yozilgan vakansiyalar hammasi 'boshqa' bo'lib qolgan edi: qidiruv
// ularni "shu lavozimga ochiq vakansiya" deb tanimay, dublikat ochardi.
// Funksiyaning o'zi data/roles.js da — rezyume, vakansiya va qidiruv
// uchun YAGONA jadval (bu yerda eksport qolgan: vac.guessRole chaqiruvlari).

/** Foydalanuvchi yuborgan ma'lumotni tozalaydi. */
// { lat, lng, address } -> toza; O'zbekiston chegarasidan tashqari yoki noto'g'ri — bo'sh (xarita ko'rsatilmaydi)
function cleanGeo(g) {
  const lat = g && Number(g.lat), lng = g && Number(g.lng);
  const ok = Number.isFinite(lat) && Number.isFinite(lng) && lat >= 37 && lat <= 46 && lng >= 55 && lng <= 74;
  return ok ? { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, address: String(g.address || '').trim().slice(0, 120) }
    : { lat: null, lng: null, address: '' };
}
const geoOf = v => (v && v.geo && v.geo.lat != null && v.geo.lng != null ? { lat: v.geo.lat, lng: v.geo.lng, address: v.geo.address || '' } : null);

function clean(b, prev = {}) {
  const num = (x, lo, hi) => {
    const n = parseInt(x, 10);
    return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
  };
  const out = {};

  if (b.title !== undefined)      out.title = String(b.title).trim().slice(0, 120);
  if (b.role !== undefined)       out.role = isValidRole(b.role) ? b.role : 'boshqa';
  // Lavozim tanlanmagan (eski forma, panel) — sarlavhadan aniqlaymiz.
  // Aniq tanlangan lavozimga tegmaymiz.
  const hasRole = isValidRole(out.role !== undefined ? out.role : prev.role);
  if (!hasRole) {
    const g = guessRole(out.title !== undefined ? out.title : prev.title);
    if (g) out.role = g;
  }
  if (b.minExp !== undefined)     out.minExp = num(b.minExp, 0, 50);
  if (b.minAge !== undefined)     out.minAge = num(b.minAge, 14, 80);
  if (b.maxAge !== undefined)     out.maxAge = num(b.maxAge, 14, 80);
  if (b.ageAny !== undefined)     out.ageAny = !!b.ageAny;
  if (b.shift !== undefined)      out.shift = SHIFTS.includes(b.shift) ? b.shift : '';
  if (b.location !== undefined)   out.location = String(b.location).trim().slice(0, 80);
  if (b.salaryFrom !== undefined) out.salaryFrom = num(b.salaryFrom, 0, 1e9);
  if (b.salaryTo !== undefined)   out.salaryTo = num(b.salaryTo, 0, 1e9);
  if (b.salaryCurrency !== undefined) out.salaryCurrency = b.salaryCurrency === 'usd' ? 'usd' : 'uzs';
  if (b.salaryNego !== undefined) out.salaryNego = !!b.salaryNego;
  if (b.schedule !== undefined)   out.schedule = String(b.schedule).trim().slice(0, 120);
  if (b.conditions !== undefined) out.conditions = String(b.conditions).trim().slice(0, 400);
  if (b.notes !== undefined)      out.notes = String(b.notes).trim().slice(0, 600);
  // Nomzod uchun tavsif — joy NOMSIZ yoziladi (forCandidate restoran nomini bermaydi)
  if (b.venue !== undefined)      out.venue = String(b.venue).trim().slice(0, 80);
  if (b.landmark !== undefined)   out.landmark = String(b.landmark).trim().slice(0, 80);
  if (b.hook !== undefined)       out.hook = String(b.hook).trim().slice(0, 160);
  // Xaritadagi nuqta: O'zbekiston chegarasida bo'lmasa (yoki null) — o'chiriladi
  if (b.geo !== undefined) out.geo = cleanGeo(b.geo);
  if (b.salaryPeriod !== undefined) out.salaryPeriod = PERIODS.includes(b.salaryPeriod) ? b.salaryPeriod : 'month';
  if (b.payout !== undefined)     out.payout = PAYOUTS.includes(b.payout) ? b.payout : '';
  if (b.perks !== undefined) {
    out.perks = [...new Set((Array.isArray(b.perks) ? b.perks : []).filter(k => I18N.PERK_KEYS.includes(k)))];
  }
  if (b.duties !== undefined)       out.duties = lines(b.duties);
  if (b.requirements !== undefined) out.requirements = lines(b.requirements);
  if (b.ru !== undefined)           out.ru = cleanRu(b.ru);       // butunlay almashtiriladi
  // Ruschasiz forma (mijoz Mini App'i) o'zbekcha matnni o'zgartirsa — shu maydonning
  // eski ruscha nusxasi o'chadi: rus tilidagi nomzod eskirgan grafik/shartni o'qimasin
  else if (prev.ru && hasRu(prev)) {
    const val = (f, x) => (RU_LIST.includes(f) ? JSON.stringify(x || []) : String(x || '').trim());
    const ru = cleanRu(prev.ru);
    let changed = false;
    for (const f of [...Object.keys(RU_TEXT), ...RU_LIST]) {
      if (out[f] !== undefined && val(f, out[f]) !== val(f, prev[f]) && (RU_LIST.includes(f) ? ru[f].length : ru[f])) {
        ru[f] = RU_LIST.includes(f) ? [] : ''; changed = true;
      }
    }
    if (changed) out.ru = ru;
  }
  if (b.headcount !== undefined)  out.headcount = num(b.headcount, 1, 200) || 1;
  if (b.autoNotify !== undefined) out.autoNotify = !!b.autoNotify;
  // E'lon qilish — "hozir ochiq" degani, shuning uchun tasdiq ham yangilanadi.
  // Aks holda eski avtomatik vakansiya e'lon qilinib, darhol "eskirgan"
  // bo'lib nomzod ro'yxatiga tushmay qolardi.
  if (b.listed !== undefined) {
    out.listed = !!b.listed;
    if (out.listed) out.confirmedAt = new Date();
  }

  if (Array.isArray(b.languages)) {
    out.languages = b.languages.map(x => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 8);
  }
  if (b.startDate !== undefined) {
    const d = b.startDate ? new Date(b.startDate) : null;
    out.startDate = d && !isNaN(d.getTime()) ? d : null;
  }
  if (b.status !== undefined && VALID_STATUS.includes(b.status)) {
    out.status = b.status;
    if (b.status === 'closed') out.closedAt = new Date();
  }

  // Maosh chalkash kiritilsa to'g'rilaymiz — "5 dan 3 gacha" bo'lmaydi
  const from = out.salaryFrom ?? prev.salaryFrom;
  const to   = out.salaryTo   ?? prev.salaryTo;
  if (from && to && from > to) { out.salaryFrom = to; out.salaryTo = from; }

  return out;
}

// Bo'shliqni o'zimiz qo'yamiz: toLocaleString node versiyasiga qarab
// vergul yoki ingichka bo'shliq beradi — natija hamma joyda bir xil bo'lsin
const money = n => n ? String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : '';

/** Maosh satri: "4 000 000 – 5 000 000 so'm" / "... сум". lang — o'quvchining tili. */
function salaryText(v, lang = 'uz') {
  // Bitta summa aytilsa ikkalasi teng bo'ladi — "4 000 000 – 4 000 000" emas
  let s = '';
  const k = v.salaryCurrency === 'usd' ? 'sal.usd.' : 'sal.';      // "1 000 $ dan"
  if (v.salaryFrom && v.salaryTo && v.salaryFrom === v.salaryTo) s = t(lang, k + 'eq', { a: money(v.salaryFrom) });
  else if (v.salaryFrom && v.salaryTo) s = t(lang, k + 'range', { a: money(v.salaryFrom), b: money(v.salaryTo) });
  else if (v.salaryFrom) s = t(lang, k + 'from', { a: money(v.salaryFrom) });
  else if (v.salaryTo)   s = t(lang, k + 'to', { a: money(v.salaryTo) });
  if (!s) return v.salaryNego ? t(lang, 'sal.nego') : '';
  // "250 000 – 300 000 so'm / smena" — oylik (odatiy) bo'lsa qo'shimchasiz
  if (v.salaryPeriod === 'day' || v.salaryPeriod === 'shift') s += ' ' + t(lang, 'sal.per.' + v.salaryPeriod);
  return s;
}
const payoutText = (v, lang = 'uz') => (PAYOUTS.includes(v.payout) ? t(lang, 'pay.' + v.payout) : '');
const perkLabels = (v, lang = 'uz') => (v.perks || []).filter(k => I18N.PERK_KEYS.includes(k)).map(k => t(lang, 'perk.' + k));

// Avtomatik yasalgan sarlavha ("Ofitsiant, kechki smena") — o'quvchi tilida.
// Qo'lda yozilgan sarlavhaga TEGMAYMIZ: u mijozning o'z so'zi.
// Ikkala tildagi shakl tekshiriladi: rus tilli mijoz formada yaratgan
// vakansiya o'zbek tilli o'quvchiga ham o'zbekcha chiqsin.
function titleFor(v, lang) {
  if (!lang) return v.title;
  if (lang === 'ru' && v.ru && v.ru.title) return v.ru.title;
  const auto = I18N.LANGS.some(l => v.title === I18N.vacTitle(v.role, v.shift, l));
  if (auto) return I18N.vacTitle(v.role, v.shift, lang);
  // Sarlavha — lavozimning o'zi ("Xostess") bo'lsa, o'quvchi tilida ("Хостес"). Qo'shimchali
  // nomlar ("Ranner (ovqat tashuvchi)") yozilganicha qoladi (2026-11-18: ruscha kabinetda "Xostess")
  const norm = s => String(s || '').trim().toLowerCase();
  const key = 'role.' + v.role;
  if (v.role && I18N.LANGS.every(l => I18N.t(l, key) !== key)
      && I18N.LANGS.some(l => norm(v.title) === norm(I18N.t(l, key)))) return I18N.t(lang, key);
  return v.title;
}

/**
 * Mijoz va agentlik uchun — hamma narsa ochiq.
 * lang berilsa (Mini App) maosh va avtomatik sarlavha shu tilda;
 * berilmasa (agentlik paneli) — avvalgidek.
 */
function full(v, extra = {}, lang) {
  return Object.assign({
    id: v.id, clientId: v.clientId,
    title: titleFor(v, lang), role: v.role,
    minExp: v.minExp, minAge: v.minAge, maxAge: v.maxAge, ageAny: !!v.ageAny, reqMissing: missingReq(v),
    // Mini App'da tillar o'quvchi tilida ("Rus" -> "Русский"); panelda — kiritilgandek
    languages: lang ? langsLabel(v.languages, lang) : (v.languages || []),
    shift: v.shift, location: v.location,
    salaryFrom: v.salaryFrom, salaryTo: v.salaryTo, salaryCurrency: v.salaryCurrency || 'uzs', salaryText: salaryText(v, lang || 'uz'),
    schedule: v.schedule,
    // "Ovqat · Forma" — ma'lum so'zlar o'quvchi tilida (th-i18n.perksText)
    conditions: lang ? I18N.perksText(v.conditions, lang) : v.conditions,
    venue: v.venue || '', landmark: v.landmark || '', hook: v.hook || '', geo: geoOf(v),
    salaryPeriod: v.salaryPeriod || 'month', payout: v.payout || '', payoutText: payoutText(v, lang || 'uz'),
    perks: v.perks || [], perkLabels: perkLabels(v, lang || 'uz'),
    duties: v.duties || [], requirements: v.requirements || [],
    // Formalar uchun xom holda — full() tahrir manbai, ko'rsatish emas
    ru: cleanRu(v.ru || {}), hasRu: hasRu(v),
    verifiedAt: v.verifiedAt || null,
    topUntil: isTop(v) ? v.topUntil : null, topFree: !!v.topFree,
    startDate: v.startDate, headcount: v.headcount,
    notes: v.notes, status: v.status,
    source: v.source || 'manual', listed: v.listed !== false,
    confirmedAt: v.confirmedAt, stale: isStale(v),
    autoNotify: v.autoNotify,
    createdAt: v.createdAt, closedAt: v.closedAt,
    // Agentlik kanalidagi e'lon (services/jobPost) — yopilgan bo'lsa havola berilmaydi
    channelUrl: v.channelPost && v.channelPost.url && !v.channelPost.closedAt ? v.channelPost.url : '',
    channelPosted: !!(v.channelPost && v.channelPost.postedAt),
    alertedN: v.alertedN || 0
  }, extra);
}

/**
 * Nomzod uchun — restoran nomi YO'Q.
 * `client` faqat hudud uchun kerak: "Chilonzorda restoran".
 * `lang` — nomzod tili (kabinet): sarlavha, maosh, to'lov, afzalliklar shu tilda.
 */
// ── Talabalar (2026-12-03, Anas): ish vaqti aniq va kun bo'yi (masalan 10:00–23:00) bo'lsa — kunduzgi ham, kechki ta'lim
// talabasi ham ishlay olmaydi; talablarga avtomatik qator qo'shiladi (sirtqi va masofaviy — mumkin). Grafikda bir nechta
// variant bo'lsa ("10:00–23:00 yoki 17:00–23:00") — hammasi to'qnashgandagina. Vaqt yozilmagan bo'lsa — qo'shilmaydi.
// Mezon: boshlanishi 13:00 gacha (kunduzgi dars) VA tugashi 19:00 dan keyin yoki yarim tundan o'tadi (kechki dars).
function studyClash(v) {
  const rx = /(\d{1,2})[:.](\d\d)\s*[–—-]\s*(\d{1,2})[:.](\d\d)/g;
  const ranges = [...String((v && v.schedule) || '').matchAll(rx)].map(m => [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]]);
  if (!ranges.length) return false;
  return ranges.every(([s, e]) => s <= 13 * 60 && (e >= 19 * 60 || e < s));
}
// Talablar ro'yxati + talaba qatori (agar ro'yxatda talaba haqida gap bo'lmasa)
function reqsFor(v, lang = 'uz') {
  const list = tx(v, 'requirements', lang) || [];
  if (!studyClash(v) || list.some(r => /talaba|студент/i.test(r))) return list;
  return [...list, t(lang, 'vac.study')];
}

function forCandidate(v, client, lang = 'uz') {
  const where = I18N.place(v.location || (client && client.location) || '', lang);   // ruscha — kirillda
  // Ishonch belgisi faqat haqiqat bo'lsa: agentlik ish beruvchiga qo'ng'iroq
  // qilib tekshirgan (verifiedAt) yoki vakansiyani ish beruvchining o'zi
  // tasdiqlagan (faol mijoz). Aks holda — faqat "qachon joylangan".
  const trust = v.verifiedAt ? 'verified' : (client && client.status === 'active' ? 'client' : 'posted');
  const since = v.verifiedAt || (trust === 'client' ? v.confirmedAt : v.createdAt) || v.createdAt;
  return {
    id: v.id,
    title: titleFor(v, lang),
    role: v.role,
    where,
    place: where ? t(lang, 'cb.placeIn', { w: where }) : t(lang, 'cb.placeTash'),
    // Ish beruvchi nomi — faqat mijoz ochiq ko'rsatishga rozi bo'lsa
    // (Client.showName). Standart: bo'sh — nom kontakt ochilgach ko'rinadi.
    employer: (client && client.showName && client.name) ? String(client.name) : '',
    venue: tx(v, 'venue', lang),
    landmark: tx(v, 'landmark', lang),
    geo: geoOf(v),                                        // aniq nuqta (bo'lsa) — kabinetda xarita
    hook: tx(v, 'hook', lang),
    salaryText: salaryText(v, lang),
    payoutText: payoutText(v, lang),
    perkLabels: perkLabels(v, lang),
    duties: tx(v, 'duties', lang),
    requirements: reqsFor(v, lang),
    trust,
    trustDays: Math.floor((Date.now() - new Date(since).getTime()) / 864e5),
    shift: v.shift,
    schedule: tx(v, 'schedule', lang),
    // Nomzod filtri va saralash uchun (kabinet): tuman kaliti va maosh raqami
    district: v.location || (client && client.location) || '',
    salaryFrom: v.salaryFrom || null, salaryTo: v.salaryTo || null,
    salaryPeriod: v.salaryPeriod || 'month', salaryCurrency: v.salaryCurrency || 'uzs',
    conditions: I18N.perksText(tx(v, 'conditions', lang), lang),
    minExp: v.minExp,
    minAge: v.minAge, maxAge: v.maxAge,
    headcount: v.headcount || 1,
    languages: v.languages || [],
    startDate: v.startDate,
    confirmedAt: v.confirmedAt,
    freshDays: Math.floor((Date.now() - new Date(v.confirmedAt || v.createdAt).getTime()) / 864e5),
    // "Yangi" (2026-12-03, Anas): oxirgi NEW_DAYS kunda QO'SHILGAN (tasdiq yangilanishi emas) — kabinetda tepada, alohida ko'rinish
    isNew: !!v.createdAt && Date.now() - new Date(v.createdAt).getTime() < NEW_DAYS * 864e5
  };
}
const NEW_DAYS = 7;

// ── AI tarjima — faqat TAKLIF ──
// Panelda "Ruschaga tarjima" bosilganda maydonlar to'ldiriladi, agentlik
// ko'rib chiqib o'zi saqlaydi (bazaga AI to'g'ridan-to'g'ri yozmaydi).
// Har maydon alohida: bo'sh maydon bo'sh qaytadi, qo'shimcha so'z yo'q.
const RU_SCHEMA = {
  type: 'object',
  properties: Object.assign(
    Object.fromEntries(Object.keys(RU_TEXT).map(k => [k, { type: 'string' }])),
    Object.fromEntries(RU_LIST.map(k => [k, { type: 'array', items: { type: 'string' } }]))),
  required: [...Object.keys(RU_TEXT), ...RU_LIST]
};
const RU_SYSTEM = `Sen restoran vakansiyasi matnini o'zbek tilidan rus tiliga tarjima qilasan.
O'quvchi — Toshkentdagi ish qidirayotgan oddiy odam (ofitsiant, oshpaz, xostess).
QOIDALAR:
- Har maydonni ALOHIDA tarjima qil. Bo'sh maydon — bo'sh satr (ro'yxat — []).
- Mazmunni o'zgartirma: hech narsa qo'shma, olib tashlama, reklama so'zi qo'shma.
  Raqamlar, summalar, foizlar, vaqt, "6/1" kabi grafik — aynan.
- So'm — "сум". Ro'yxat bandlari soni va tartibi asl bilan bir xil.
- Joy nomlari Toshkentda ruscha qanday aytilsa: Chilonzor — Чиланзар,
  Sebzor — Себзар, Chorsu — Чорсу, Drujba — Дружба, Yunusobod — Юнусабад.
  Restoran nomi va qavs ichidagi brend — o'zgarmaydi.
- Lavozimlar: ofitsiant — официант, xostess — хостес, oshpaz — повар,
  ranner — раннер, salatchi — салатчица/салатник (kontekstga qarab), kassir — кассир.
- Qisqa, sodda, jonli rus tili; rasmiy-byurokratik emas.`;

async function translateRu(src, agencyId) {
  const input = {};
  for (const k of Object.keys(RU_TEXT)) input[k] = String(src[k] || '').trim().slice(0, RU_TEXT[k]);
  for (const k of RU_LIST) input[k] = lines(src[k]);
  const r = await require('./ai').complete({
    system: RU_SYSTEM,
    messages: [{ role: 'user', content: JSON.stringify(input) }],
    json: true, schema: RU_SCHEMA, maxTokens: 1200, tier: 'fast', restaurantId: agencyId
  });
  if (!r || typeof r !== 'object') return null;
  const out = cleanRu(r);
  // Asl matni bo'sh maydonni AI to'ldirib yubormasin
  for (const k of Object.keys(RU_TEXT)) if (!input[k]) out[k] = '';
  for (const k of RU_LIST) if (!input[k].length) out[k] = [];
  return out;
}

/**
 * Ruscha nusxasi bo'sh maydonlarni AI bilan to'ldiradi va SAQLAYDI (mijoz Mini App'i — unda
 * ruscha forma yo'q: menejer ikki tilda yozmaydi, rus tilidagi nomzod esa o'zbekcha o'qimasin).
 * Qo'lda yozilgan ruscha (panel) USTIDAN YOZILMAYDI — faqat bo'sh maydon. AI band/xato — jim
 * (o'zbekcha ko'rinadi, keyingi tahrirda yana urinadi). Fonda chaqiriladi, javobni kutmaydi.
 */
// Asl matni bor, ruschasi bo'sh maydonlar
function needRu(v) {
  const ru = cleanRu(v.ru || {});
  return [...Object.keys(RU_TEXT).filter(k => String(v[k] || '').trim() && !ru[k]),
          ...RU_LIST.filter(k => lines(v[k]).length && !ru[k].length)];
}

async function fillRu(v) {
  try {
    const ru = cleanRu(v.ru || {});
    const need = needRu(v);
    if (!need.length) return false;
    const tr = await translateRu(v, v.agencyId);
    if (!tr) return false;
    for (const k of need) ru[k] = tr[k];
    const Vacancy = require('../models/Vacancy');
    // updatedAt tegilmaydi; shu orada boshqa tahrir bo'lsa — faqat ruscha qism
    await Vacancy.updateOne({ agencyId: v.agencyId, id: v.id }, { $set: { ru } });
    return true;
  } catch (e) {
    console.error("[VAC] ruscha tarjima bo'lmadi:", e.message);
    return false;
  }
}

// ── Ruscha nusxa — qayta urinish (2026-12-17) ──
// fillRu fonda bir marta chaqiriladi; AI kvotasi tugagan bo'lsa ru bo'sh qolardi va rus tilidagi nomzod
// vakansiyani o'zbekcha ko'rardi (2026-12 da 13 ta vakansiya qo'lda yozildi). Soatiga bir marta: nomzodga
// ko'rinadigan (ochiq, ro'yxatda, eskirmagan, sinov emas) vakansiyalardan ruschasi chala 5 tasi. Birinchisi
// yiqilsa — kvota, keyingi soatgacha to'xtaydi. Bir vakansiya 12 soatda bir martadan ko'p urinilmaydi
// (AI biror maydonni bermasa ham — navbatni to'sib qo'ymasin).
const RU_EVERY = 3600e3, RU_BATCH = 5, RU_AGAIN = 12 * 3600e3;
let ruLast = 0;
const ruTried = new Map();
async function ruTick(now = Date.now()) {
  if (now - ruLast < RU_EVERY) return null;
  ruLast = now;
  const Vacancy = require('../models/Vacancy');
  const vs = await Vacancy.find({ status: 'open', listed: { $ne: false }, isTest: { $ne: true },
    confirmedAt: { $gte: new Date(now - STALE_DAYS * 864e5) } }).sort({ confirmedAt: -1 }).limit(500).lean();
  const todo = vs.filter(v => needRu(v).length && !(now - (ruTried.get(v.id) || 0) < RU_AGAIN)).slice(0, RU_BATCH);
  let ok = 0;
  for (const v of todo) {
    ruTried.set(v.id, now);
    if (await fillRu(v)) ok++; else break;
  }
  if (todo.length) console.log(`[VAC] ruscha qayta urinish: ${ok}/${todo.length}`);
  return { todo: todo.length, ok };
}

// Mijoz vakansiyalari tartibi (2026-12-02): birinchi ochilgani — asosiy e'lon — birinchi. Mini App tablari va guruhlari,
// bot salomi, taklif matni — hammasi shu tartibda (ilgari salomda "Xostess", Mini App'da "Ofitsiant" birinchi edi)
const byOpened = vs => vs.slice().sort((a, b) => (new Date(a.createdAt || 0) - new Date(b.createdAt || 0)) || String(a.id).localeCompare(String(b.id)));

// ── TOP status ──
// Faol: topUntil kelajakda. Nomzod ro'yxatida TOP birinchi, lekin bir lavozimda ko'pi bilan TOP_PER_ROLE ta
// (hamma TOP bo'lsa — TOP qadrsizlanadi). Ko'p bo'lsa kun bo'yicha navbatma-navbat (bugun boshqasi birinchi).
const TOP_PER_ROLE = 3;
const isTop = v => !!(v && v.topUntil && new Date(v.topUntil).getTime() > Date.now());
/** Ro'yxatda haqiqatan TOP ko'rinadiganlar id'lari (lavozim bo'yicha cheklov va kunlik navbat bilan) */
function topIds(list, day = Math.floor(Date.now() / 864e5)) {
  const byRole = {};
  list.filter(isTop).forEach(v => { (byRole[v.role || 'boshqa'] = byRole[v.role || 'boshqa'] || []).push(v); });
  const out = new Set();
  for (const vs of Object.values(byRole)) {
    vs.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const k = vs.length;
    for (let i = 0; i < Math.min(TOP_PER_ROLE, k); i++) out.add(vs[(day + i) % k].id);
  }
  return out;
}

module.exports = { isTop, topIds, TOP_PER_ROLE, byOpened, studyClash, reqsFor, clean, cleanGeo, geoOf, full, forCandidate, fillRu, needRu, ruTick, salaryText, payoutText, perkLabels, titleFor, isStale, missing, missingReq, missingText, isPrimary, isManaged, clientAppFilter, primaryIds, guessRole,
  tx, hasRu, cleanRu, translateRu, RU_TEXT, RU_LIST,
  VALID_STATUS, SHIFTS, PERIODS, PAYOUTS, STALE_DAYS };
