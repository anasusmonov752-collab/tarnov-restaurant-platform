// ── SUHBATNI AVTOMATIK KELISHISH ─────────────────────────────
// Hook: "Suhbatga kelmagan nomzod uchun pul to'lamaysiz". Menejer hech
// kimga qo'ng'iroq qilmaydi:
//   1. Mijoz Mini App'da "Suhbatga chaqirish" — kredit shu payt yechiladi, ism ochiladi, telefon yopiq (2026-12-23).
//   2. Nomzodga botda bo'sh vaqtlar (mijozning ivPrefs oralig'idan) —
//      o'zi tanlaydi; yoki mijoz aniq vaqt beradi.
//   3. Bir kun va 2 soat oldin "Borasizmi?" (✅ / ❌), "🚶 Yo'ldaman".
//   4. Suhbatdan 1 soat keyin ikki tomondan "keldimi?".
//   5. Kelmasa / bormasligini aytsa / vaqt tanlamasa — kredit qaytadi
//      (shortlist.refund, sabab 'no_show'). Mijoz "kelmadi", nomzod
//      "bordim" desa — conflict: kredit qaytmaydi, agentlik hal qiladi.
// Rejali qism — tick(): server ichida har 2 daqiqada (server.js) va
// soatlik cron'da zaxira sifatida. Har xabar oldidan bayroq atomik
// qo'yiladi (claim) — ikki tick bir xabarni ikki marta yubormaydi.
// Vaqt — Toshkent (UTC+5, yozgi vaqt yo'q).

const crypto = require('crypto');
const Interview = require('../models/Interview');
const yol = require('./yol');
const Shortlist = require('../models/Shortlist');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const Restaurant = require('../models/Restaurant');
const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');
const workPlace = require('./workPlace');
const contactView = require('./contactView');

const TZ = 5 * 3600e3;
const H = 3600e3, MIN = 60e3;
const ACTIVE = ['offered', 'scheduled', 'confirmed'];
const DEFAULT_PREFS = { days: [1, 2, 3, 4, 5, 6], from: '11:00', to: '17:00', dur: 20 };
// Bitta suhbat davomiyligi, daqiqa (2026-12-03, Anas: "ommaviy suhbat — soat qolmadi"). Butun soat o'rniga
// 09:00, 09:20, 09:40...: har nomzodga o'z vaqti, bir vaqtga bitta odam. Bandlik oynasi ham shu davomiylik.
const DURS = [15, 20, 30];
const LEAD = 3 * H;              // eng yaqin vaqt — hozirdan 3 soat keyin
const PER_DAY = 4, DAYS = 3;     // botda 3 kun x 4 vaqtgacha
const ESC_AFTER = 3 * H;
const ESC_SOON = 1.5 * H;        // suhbat 24 soatdan yaqin — tezroq (2026-12-06)         // javobsiz taklif — jamoaga va qo'ng'iroq navbatiga (2026-12-04)

const newId = () => crypto.randomBytes(5).toString('hex');     // 10 belgi

// ── Vaqt (Toshkent) ──
const local = d => { const x = new Date(new Date(d).getTime() + TZ);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), wd: x.getUTCDay() || 7,
    hh: x.getUTCHours(), mm: x.getUTCMinutes() }; };
const fromLocal = (y, m, d, hh, mm) => new Date(Date.UTC(y, m, d, hh, mm) - TZ);
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? [+m[1], +m[2]] : null; };
const pad = n => String(n).padStart(2, '0');

/** Sozlamani tozalash: kunlar 1..7, vaqt HH:MM, from < to. */
function cleanPrefs(p = {}) {
  const days = [...new Set((Array.isArray(p.days) ? p.days : []).map(Number).filter(n => n >= 1 && n <= 7))].sort();
  const f = hm(p.from), t = hm(p.to);
  const ok = f && t && f[0] < 24 && t[0] < 24 && (f[0] * 60 + f[1]) + 60 <= (t[0] * 60 + t[1]);
  return {
    days: days.length ? days : DEFAULT_PREFS.days,
    from: ok ? `${pad(f[0])}:${pad(f[1])}` : DEFAULT_PREFS.from,
    to: ok ? `${pad(t[0])}:${pad(t[1])}` : DEFAULT_PREFS.to,
    address: String(p.address || '').trim().slice(0, 200),
    dur: DURS.includes(+p.dur) ? +p.dur : DEFAULT_PREFS.dur
  };
}
const prefsOf = client => {
  const p = (client && client.ivPrefs) || {};
  const c = cleanPrefs(p.days && p.days.length ? p : DEFAULT_PREFS);
  if (DURS.includes(+p.dur)) c.dur = +p.dur;              // davomiylik kunlar saqlanmagan bo'lsa ham qoladi
  c.address = (p.address || (client && client.address) || '').trim();
  return c;
};

/**
 * Bo'sh vaqtlar: keyingi 3 ish kuni (7 kun ichida), har kuni 4 tagacha
 * soatlik vaqt, band vaqtlar (shu mijozning faol suhbatlari ±30 daq) chiqariladi.
 */
function makeSlots(prefs, now = new Date(), busy = [], perDay = PER_DAY) {
  const p = cleanPrefs(prefs);
  const [fh, fm] = hm(p.from), [th, tm] = hm(p.to);
  const start = fh * 60 + fm, end = th * 60 + tm;
  const out = [];
  let days = 0;
  for (let i = 0; i < 8 && days < DAYS; i++) {
    const L = local(now.getTime() + i * 864e5);
    if (!p.days.includes(L.wd)) continue;
    const all = [];
    // Har soatdan bittadan — soatning birinchi bo'sh vaqti (:00 band bo'lsa :20, :40 ...); bandlik — davomiylik oynasi
    const d = p.dur;
    for (let h0 = start; h0 + d <= end; h0 += 60) {
      for (let t = h0; t < h0 + 60 && t + d <= end; t += d) {
        const at = fromLocal(L.y, L.m, L.d, Math.floor(t / 60), t % 60);
        if (at.getTime() < now.getTime() + LEAD) continue;
        if (busy.some(b => Math.abs(new Date(b).getTime() - at.getTime()) < d * MIN)) continue;
        all.push(at); break;
      }
    }
    if (!all.length) continue;
    // 4 tadan ko'p bo'lsa — kun bo'ylab teng tarqatamiz
    const pick = all.length <= perDay ? all
      : Array.from({ length: perDay }, (_, k) => all[Math.round(k * (all.length - 1) / (perDay - 1))]);
    out.push(...pick);
    days++;
  }
  return out;
}

// ── Matn ──
const langCl = c => I18N.resolve(c && c.lang, c && c.tgLang);
const langCa = c => I18N.resolve(c && c.lang, c && c.tgLang);
const T = (lang, k, v) => I18N.t(lang, k, v);
const dayName = (d, lang) => T(lang, 'ivx.wd').split(',')[local(d).wd - 1];
const timeOf = d => { const L = local(d); return `${pad(L.hh)}:${pad(L.mm)}`; };
function dateOf(d, lang) {
  const L = local(d);
  const m = T(lang, 'cb.months').split(',')[L.m];
  return T(lang, 'cb.dateFmt', { d: L.d, m });
}
// To'liq kun nomi (2026-12-06, Anas: "Se, Sh — ko'pchilik bilmaydi"): "Seshanba, 8-dekabr, 12:00"
const whenOf = (d, lang) => `${T(lang, 'ivx.wdFull').split(',')[local(d).wd - 1]}, ${dateOf(d, lang)}, ${timeOf(d)}`;
const mapUrl = a => 'https://yandex.uz/maps/?text=' + encodeURIComponent(a);
// Xarita pini (filial lokatsiyasi saqlangan bo'lsa): matndan KEYIN alohida xabar — Telegram xaritasi, bosilsa yo'l
async function pin(cand, iv, client) {
  const g = iv && iv.geo, chatId = cand && cand.tgChatId;
  if (!chatId || !g || g.lat == null || g.lng == null) return null;
  return tg.sendVenue(tg.platformToken(), chatId, { lat: g.lat, lng: g.lng,
    // Ish boshqa joyda bo'lsa pin nomining o'zi aytadi: bu — SUHBAT joyi (workPlace)
    title: [client && client.name, iv.workKind && iv.workKind !== 'same' ? T(langCa(cand), 'ivx.kPinIv') : iv.placeName].filter(Boolean).join(' — ') || 'Suhbat joyi', address: iv.address || iv.placeName || '' })
    .catch(e => { console.error('[IV] pin ketmadi:', e.message); return null; });
}
const placeLines = (iv, client, lang) => [
  `🏢 ${client.name}`,
  ...workPlace.lines(iv, lang, T, I18N.place),
  // Suhbat bo'yicha telefon (Client.ivPhone, 2026-12-07) — nomzod savol bo'lsa qo'ng'iroq qiladi
  client.ivPhone ? T(lang, 'ivx.kPhone', { p: client.ivPhone }) : '',
].filter(Boolean).join('\n');
// Xarita: nuqta bo'lsa — pin (alohida xabar); bo'lmasa — matnda havola emas, tugma (2026-12-06)
const mapRow = (iv, lang) => iv && iv.address && !(iv.geo && iv.geo.lat != null) ? [[{ text: T(lang, 'ivx.kMap'), url: mapUrl(iv.address) }]] : [];
// Ish beruvchiga yozish (2026-12-06): kabinet chat'i (web_app). Manzil — APP_URL yoki cron so'rovidan eslab qolingan
let LAST_BASE = '';
const baseUrl = () => String(process.env.APP_URL || LAST_BASE || '').replace(/\/+$/, '');
const askRow = (iv, lang) => baseUrl() && iv && iv.clientId
  ? [[{ text: T(lang, 'ivx.kWrite'), web_app: { url: `${baseUrl()}/profil.html#chat=${encodeURIComponent(iv.clientId)}` } }]] : [];
const withMap = (rows, iv, lang) => [...(rows || []), ...askRow(iv, lang), ...mapRow(iv, lang)];

const cb = (op, iv, arg) => `iv:${op}:${iv.id}` + (arg != null ? ':' + arg : '');
const kb = rows => (rows && rows.length ? { reply_markup: { inline_keyboard: rows } } : {});
const send = (chatId, text, opts) => chatId
  ? tg.sendMessage(tg.platformToken(), chatId, text, opts || {}).catch(e => { console.error('[IV] xabar ketmadi:', e.message); return null; })
  : Promise.resolve(null);

async function adminSay(agencyId, text) {
  try {
    const ag = await Restaurant.findOne({ id: agencyId }, 'telegram').lean();
    const chat = ag && ag.telegram && ag.telegram.adminChatId;
    if (chat) await send(chat, text);
  } catch (e) { /* jim */ }
}

async function partiesOf(iv) {
  const [client, cand] = await Promise.all([
    Client.findOne({ agencyId: iv.agencyId, id: iv.clientId }).lean(),
    Candidate.findOne({ restaurantId: iv.agencyId, id: iv.candidateId }, 'id fullName publicCode tgChatId tgState lang tgLang home').lean()
  ]);
  return { client: client || {}, cand: cand || {} };
}
const reachable = c => !!(c && c.tgChatId && !['blocked', 'stopped'].includes(c.tgState));
const candName = c => c.fullName || c.publicCode || '—';
// Mijozga yoziladigan nom: kechiktirilgan chaqiruvda kredit hali yechilmagan bo'lsa kontakt YOPIQ — ism ham, telefon ham chiqmaydi
const locked = iv => !!(iv && iv.deferred && !iv.chargedAt);
const clientNm = (iv, c, L) => locked(iv) ? [T(L, 'role.candidate'), c.publicCode].filter(Boolean).join(' ') : candName(c);

// Tanlovdagi holat: kontakt ochilgan yoki suhbat belgilangan bo'lishi kerak
async function itemOf(agencyId, shortlistId, candidateId, clientId) {
  const sl = await Shortlist.findOne({ agencyId, id: shortlistId, ...(clientId ? { clientId } : {}) }).lean();
  const it = sl && (sl.items || []).find(i => i.candidateId === candidateId);
  return { sl, it };
}

/** Tanlov elementini "suhbat" ga o'tkazadi (vaqt bilan). Yakuniy holatga tegmaydi. */
async function markItem(iv, at) {
  const now = new Date();
  const r = await Shortlist.updateOne(
    { agencyId: iv.agencyId, id: iv.shortlistId,
      items: { $elemMatch: { candidateId: iv.candidateId, $or: [{ state: { $in: ['revealed', 'interview'] } }, { state: 'refunded', reason: 'no_show' }] } } },
    { $set: { 'items.$.state': 'interview', 'items.$.interviewAt': at, updatedAt: now } });
  if (r.modifiedCount) {
    // Kanban oldinga (pipeline.STATE_TO_KANBAN: interview)
    try {
      const pipeline = require('../data/pipeline');
      const c = await Candidate.findOne({ restaurantId: iv.agencyId, id: iv.candidateId }, 'status').lean();
      if (c && pipeline.isForward(c.status, 'interview')) {
        await Candidate.updateOne({ restaurantId: iv.agencyId, id: iv.candidateId }, { $set: { status: 'interview', updatedAt: now } });
      }
    } catch (e) { /* kanban — ikkinchi darajali */ }
  }
}

// ── Nomzodga vaqtlar ──
// 2026-12-04 (Anas: "Sh 11:00, Sh 12:00 — Sh nima ekanini ko'pchilik bilmaydi; orqaga tugmasi yo'q"): avval KUN
// (to'liq nomi va sanasi bilan: "Ertaga · Shanba, 5-dekabr"), keyin shu kunning SOATLARI ("11:00"); har ekranda
// "‹ Orqaga". Bitta kun bo'lsa — kun ekrani o'tkazib yuboriladi. Hammasi bitta xabarda (edit), yangi xabar yo'q.
const dayKey = d => { const L = local(d); return L.y * 10000 + L.m * 100 + L.d; };
const wdFull = (d, lang) => T(lang, 'ivx.wdFull').split(',')[local(d).wd - 1];
function dayLabel(d, lang, now = new Date()) {
  const k = dayKey(d);
  const rel = k === dayKey(now) ? T(lang, 'ivx.kToday') : k === dayKey(new Date(now.getTime() + 864e5)) ? T(lang, 'ivx.kTom') : '';
  return (rel ? rel + ' · ' : '') + `${wdFull(d, lang)}, ${dateOf(d, lang)}`;
}
// Kunlar tartib bilan: [{ key, first: Date, idx: [slot indekslari] }]
function slotDays(iv) {
  const out = [];
  (iv.slots || []).forEach((s, i) => {
    const k = dayKey(s);
    let g = out.find(x => x.key === k);
    if (!g) { g = { key: k, first: s, idx: [] }; out.push(g); }
    g.idx.push(i);
  });
  return out;
}
// day — kun indeksi (null: kun tanlanmagan). Bitta kun bo'lsa — darhol soatlar.
function slotsView(iv, client, lang, { day = null, again = false, now = new Date() } = {}) {
  const all = slotDays(iv), okAt = i => new Date(iv.slots[i]).getTime() >= now.getTime() + 30 * MIN;
  // O'tib ketgan vaqt ko'rsatilmaydi; kun va vaqt indekslari (tugma) o'zgarmaydi. Hammasi o'tgan bo'lsa — borini ko'rsatadi
  const live = all.map(g => Object.assign({}, g, { idx: g.idx.filter(okAt) }));
  const days = live.some(g => g.idx.length) ? live : all;
  const open = days.map((g, i) => i).filter(i => days[i].idx.length);
  const di = open.length === 1 ? open[0] : day != null && days[day] && !days[day].idx.length ? null : day;
  const head = [T(lang, again ? 'ivx.kOfferAgain' : 'ivx.kOffer', { c: client.name }), '', placeLines(iv, client, lang), ''];
  if (di == null || !days[di]) {
    return { text: [...head, T(lang, 'ivx.kPickDay')].join('\n'),
      keyboard: withMap([...open.map(i => [{ text: dayLabel(days[i].first, lang, now), callback_data: cb('d', iv, i) }]),
        [{ text: T(lang, 'ivx.kNone'), callback_data: cb('n', iv) }]], iv, lang) };
  }
  const g = days[di], rows = [];
  for (let k = 0; k < g.idx.length; k += 4) rows.push(g.idx.slice(k, k + 4).map(i => ({ text: timeOf(iv.slots[i]), callback_data: cb('p', iv, i) })));
  return { text: [...head, T(lang, 'ivx.kPickTime', { d: dayLabel(g.first, lang, now) })].join('\n'),
    keyboard: withMap([...rows, open.length > 1 ? [{ text: T(lang, 'ivx.kBack'), callback_data: cb('b', iv) }] : [],
      [{ text: T(lang, 'ivx.kNone'), callback_data: cb('n', iv) }]].filter(r => r.length), iv, lang) };
}

// ── Birinchi xabar qisqa, to'liq taklif "Ko'rish" bosilganda (2026-12-04) ──
// Holatga qarab to'liq ko'rinish: offered — vaqtlar; scheduled — aniq vaqt va ✅/❌; confirmed — tasdiqlangan vaqt
function fullView(iv, client, lang, now = new Date()) {
  if (iv.status === 'offered') return slotsView(iv, client, lang, { now });
  if (iv.status === 'scheduled') return {
    text: [T(lang, 'ivx.kFixed', { c: client.name, w: whenOf(iv.at, lang) }), '', placeLines(iv, client, lang), '', T(lang, 'ivx.kFixedQ')].join('\n'),
    keyboard: withMap([[{ text: T(lang, 'ivx.kYes'), callback_data: cb('y', iv) }, { text: T(lang, 'ivx.kNo'), callback_data: cb('n', iv) }]], iv, lang) };
  if (iv.status === 'confirmed') return { text: [T(lang, 'ivx.kConfirmed', { w: whenOf(iv.at, lang) }), '', placeLines(iv, client, lang)].join('\n'),
    keyboard: withMap(okRows(iv, lang, now), iv, lang) };
  return null;
}
// Tasdiqlagan nomzod tugmalari (2026-12-22): "Yo'ldaman" faqat suhbat yaqinida, "Bora olmayman" doim qo'l ostida —
// ilgari reja o'zgarsa keyingi eslatmagacha aytadigan joy yo'q edi, odam shunchaki kelmasdi
const WAY = 4 * H;
// Uyi xaritada bo'lsa — qachon chiqish kerakligi (taxminan, services/yol); o'tib ketgan vaqt aytilmaydi
const chiqish = (iv, cand, lang) => { const w = yol.forCandidate(iv, cand).way; return w && w.leave > new Date() ? '\n' + T(lang, 'ivx.kLeave', { t: timeOf(w.leave), n: w.min }) : ''; };
const nearIv = (iv, now) => iv.at && new Date(iv.at).getTime() - now.getTime() <= WAY;
const okRows = (iv, lang, now = new Date()) => [
  ...(nearIv(iv, now) ? [[{ text: T(lang, 'ivx.kOnWay'), callback_data: cb('w', iv) }]] : []),
  [{ text: T(lang, 'ivx.kNo'), callback_data: cb('n', iv) }]];
// Darhol TO'LIQ taklif (2026-12-06): vaqt, manzil va ✅/❌ birinchi xabarda — bildirishnomada vaqt ko'rinadi, qo'shimcha
// bosish yo'q (teaser davrida javob ulushi 55% -> 27% tushdi). Yetmasa — jamoaga darhol xabar (teaser bilan bir xil).
// 2026-12-22 (Anas): birinchi xabar yana QISQA — to'liq taklif Mini App sahifasida (inviteView, profil.html?iv=). 4-dekabrdagi
// "teaser" xatosi takrorlanmaydi: vaqt, lavozim, maosh va ish joyi xabarning o'zida; ochmagan nomzodga 2 soatdan keyin
// "Boraman / Bora olmayman" tugmali to'liq xabar boradi (tick 2, 2b). APP_URL https bo'lmasa — eskicha to'liq xabar.
const appRow = (iv, lang) => /^https:/.test(baseUrl()) ? [[{ text: T(lang, 'ivx.kInvOpen'), web_app: { url: `${baseUrl()}/profil.html?iv=${encodeURIComponent(iv.id)}` } }]] : [];
async function inviteView(iv, client, lang, now = new Date()) {
  const rows = appRow(iv, lang);
  if (!rows.length) return null;
  const V = require('./vacancy');
  const v = iv.vacancyId ? await require('../models/Vacancy').findOne({ agencyId: iv.agencyId, id: iv.vacancyId }).lean() : null;
  const j = v ? V.forCandidate(v, client, lang) : null;
  const day = d => { const k = dayKey(d); return k === dayKey(now) ? T(lang, 'ivx.kToday').toLowerCase()
    : k === dayKey(new Date(now.getTime() + 864e5)) ? T(lang, 'ivx.kTom').toLowerCase() : `${wdFull(d, lang)}, ${dateOf(d, lang)}`; };
  const w = ['other', 'same'].includes(iv.workKind) ? I18N.place(iv.workName, lang) : '';
  return { text: [
    iv.at ? T(lang, 'ivx.kInv', { c: client.name, w: `${day(iv.at)}, ${timeOf(iv.at)}` }) : T(lang, 'ivx.kInvPick', { c: client.name }), '',
    j ? '💼 ' + [j.title, j.salaryText].filter(Boolean).join(' · ') : '',
    w ? T(lang, 'ivx.kInvWork', { p: w }) : '', j || w ? '' : null,
    T(lang, iv.at ? 'ivx.kInvMore' : 'ivx.kInvMorePick')
  ].filter((x, i, a) => x != null && !(x === '' && a[i - 1] === '')).join('\n').replace(/\n{3,}/g, '\n\n'), keyboard: rows };
}
async function sendFull(cand, iv, client, lang, now = new Date()) {
  const short = await inviteView(iv, client, lang, now);
  const fv = short || fullView(iv, client, lang, now);
  const r = fv ? await send(cand.tgChatId, fv.text, kb(fv.keyboard)) : null;
  if (!r) {
    await Interview.updateOne({ _id: iv._id }, { $set: { deliverFail: true, escalatedAt: now, updatedAt: now } });
    await adminSay(iv.agencyId, `⚠️ ${client.name}: ${candName(cand)} — suhbat taklifi YETMADI (botni bloklagan bo'lishi mumkin). Qo'ng'iroq qiling${cand.phone ? ': ' + cand.phone : ''}`);
    return false;
  }
  await Interview.updateOne({ _id: iv._id }, { $set: { deliveredAt: now, msgId: r.message_id || null, viaApp: !!short } });
  if (!short) await pin(cand, iv, client);      // qisqa xabarda pin yo'q — qabul qilganda boradi (accepted)
  return true;
}
// Nomzod qabul qildi: ilovada bossa — manzil va vaqt botda ham qolsin (suhbat kuni chatdan qaraydi); pin hali bormagan bo'lsa boradi
async function accepted(cand, iv, client, res, fromApp, first) {
  if (!first) return res;
  if (fromApp) await send(cand.tgChatId, res.edit, kb(res.keyboard));
  if (iv.viaApp) await pin(cand, iv, client);
  return res;
}
// Eski (2026-12-04) — endi chaqirilmaydi; eski xabarlardagi [Ko'rish] tugmasi ('v') ishlashda davom etadi
async function teaser(cand, iv, client, lang, now = new Date()) {
  const r = await send(cand.tgChatId, T(lang, 'ivx.kTeaser', { c: client.name }), kb([[{ text: T(lang, 'ivx.kOpen'), callback_data: cb('v', iv) }]]));
  if (!r) {
    await Interview.updateOne({ _id: iv._id }, { $set: { deliverFail: true, escalatedAt: now, updatedAt: now } });
    await adminSay(iv.agencyId, `⚠️ ${client.name}: ${candName(cand)} — suhbat taklifi YETMADI (botni bloklagan bo'lishi mumkin). Qo'ng'iroq qiling${cand.phone ? ': ' + cand.phone : ''}`);
    return false;
  }
  await Interview.updateOne({ _id: iv._id }, { $set: { deliveredAt: now, msgId: r.message_id || null } });
  if (r.message_id) await tg.call(tg.platformToken(), 'pinChatMessage', { chat_id: cand.tgChatId, message_id: r.message_id, disable_notification: false })
    .catch(e => console.error('[IV] qadab bo\'lmadi:', e.message));
  return true;
}

// Ish joyi (suhbat joyidan alohida): mijoz tanlagani yoki vakansiyadan — qoida services/workPlace.js
async function workFor({ agencyId, sl, work, at }) {
  const vacancy = sl.vacancyId ? await require('../models/Vacancy').findOne({ agencyId, id: sl.vacancyId }, 'location').lean() : null;
  return workPlace.resolve({ work, vacancy, at });
}
// Jamoaga: qo'ng'iroq qilgan HR ham ish qayerda ekanini aytsin
const workNote = iv => iv.workName && iv.workKind !== 'same' ? `\nIsh joyi: ${iv.workName}` + (iv.address ? ` · suhbat: ${iv.address}` : '') : '';

/**
 * Mijoz suhbatga chaqiradi.
 * @param mode 'pick' — nomzod botda tanlaydi | 'fixed' — aniq vaqt (at)
 * @param jim jamoaga yozilmaydi: ko'pchilik birdan chaqirilganda bitta umumiy xabar ketadi (routes/hr bulk)
 */
const bookedView = (iv, client, L) => ({ edit: [T(L, 'ivx.kBooked', { w: whenOf(iv.at, L) }), '', placeLines(iv, client, L), '', T(L, 'ivx.kWillRemind')].join('\n'),
  keyboard: withMap([[{ text: T(L, 'ivx.kNo'), callback_data: cb('n', iv) }]], iv, L) });

async function offer({ agencyId, clientId, shortlistId, candidateId, mode = 'pick', at = null, prefs = null, address = '', place = '', work, slots: picked = null, now = new Date(), direct = false, jim = false, kelishgan = false }) {
  const client = await Client.findOne({ agencyId, id: clientId });
  if (!client) throw new Error('Mijoz topilmadi');
  const { sl, it } = await itemOf(agencyId, shortlistId, candidateId, clientId);
  if (!sl || !it) throw new Error('Tanlov yoki nomzod topilmadi');
  // Suhbatga kelmagan (kredit qaytgan, reason no_show) — qayta chaqirish mumkin: boshqa kuni kelishi mumkin (2026-12-04)
  const again = it.state === 'refunded' && contactView.REINVITE.includes(it.reason);
  // Kredit CHAQIRGANDA yechiladi (2026-12-23, Anas): ism ochiladi, raqam yopiq; rozi bo'lmasa, kelmasa yoki olinmasa qaytadi.
  // Qayta chaqirish (kredit qaytgan) — yana yechiladi. Kredit band turgan nomzodga yangi vaqt — yechilmaydi.
  const pay = again || require('../data/pipeline').REVEALABLE_STATES.includes(it.state);
  if (!['revealed', 'interview'].includes(it.state) && !pay) throw new Error('Bu nomzod uchun qaror qabul qilingan');
  const cand = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, 'id fullName publicCode tgChatId tgState lang tgLang').lean();
  if (!reachable(cand)) throw Object.assign(new Error('Nomzod Telegramda emas — vaqtni telefonda kelishing'), { code: 'no_tg' });
  if (pay && !(await contactView.ownIds({ agencyId, clientId, candidateIds: [candidateId] })).has(candidateId)) {
    // Eski tartibda (23-dekabrgacha) chaqirilgan, hali yechilmagan takliflar balansni band qilib turadi
    const vs = await require('./vip').state(client.toObject ? client.toObject() : client);
    if (!vs.free) {
      const held = await Interview.countDocuments({ agencyId, clientId, deferred: true, chargedAt: null, status: { $in: ACTIVE },
        $nor: [{ shortlistId, candidateId }] });
      if ((client.credits || 0) - held < 1) throw Object.assign(new Error('Balansda nomzod qolmadi'), { code: 'no_credits', noCredits: true });
    }
  }

  // Sozlama saqlanadi — keyingi safar so'ralmaydi
  if (prefs) {
    const p = cleanPrefs(Object.assign({}, prefs, { address: address || prefs.address || '' }));
    client.ivPrefs = p;
    await client.save();
  }
  const P = prefsOf(client.toObject());
  // Filial tanlangan bo'lsa — uning manzili va xarita nuqtasi
  const pl = place ? (client.places || []).find(p => p.id === place) : null;
  const addr = String(pl ? (pl.address || pl.name) : (address || P.address || client.address || '')).trim().slice(0, 200);

  // Band vaqtlar — shu nomzodning almashtiriladigan suhbatisiz (u bo'shaydi)
  const busy = (await Interview.find({ clientId, status: { $in: ['scheduled', 'confirmed'] }, at: { $gte: now },
    $nor: [{ shortlistId, candidateId }] }, 'at').lean()).map(x => x.at);
  const wk = await workFor({ agencyId, sl, work, at: { name: pl ? pl.name : '', address: addr } });
  const doc = { id: newId(), agencyId, clientId, candidateId, shortlistId, vacancyId: sl.vacancyId || '', ...wk,
    mode, address: addr, offeredAt: now, createdAt: now, updatedAt: now, deferred: pay,
    placeName: pl ? pl.name : '', geo: pl && pl.lat != null ? { lat: pl.lat, lng: pl.lng } : { lat: null, lng: null } };

  // Yangi vaqt AVVAL tekshiriladi, eski suhbat KEYIN bekor qilinadi: aks holda noto'g'ri vaqt
  // (10 daqiqadan keyin) xato bersa ham belgilangan suhbat jimgina bekor bo'lib qolardi
  let d = null, slots = null;
  if (mode === 'fixed') {
    d = at ? new Date(at) : null;
    if (!d || isNaN(d.getTime())) throw new Error('Suhbat sanasi noto\'g\'ri');
    if (d.getTime() < now.getTime() + 30 * MIN) throw new Error('Suhbat vaqti kamida 30 daqiqadan keyin bo\'lsin');
  } else if (Array.isArray(picked) && picked.length) {
    // Mijoz Mini App'da aniq soatlarni o'zi belgiladi (2026-11-28): kamida 30 daqiqadan keyin, 14 kun ichida,
    // band vaqt (±30 daq) va takrorlar chiqariladi, 8 tagacha
    const seen = new Set();
    slots = picked.map(s => new Date(s)).filter(d => !isNaN(d.getTime())
      && d.getTime() >= now.getTime() + 30 * MIN && d.getTime() <= now.getTime() + 14 * 864e5
      && !busy.some(b => Math.abs(new Date(b).getTime() - d.getTime()) < P.dur * MIN)
      && !seen.has(d.getTime()) && seen.add(d.getTime()))
      .sort((a, b) => a - b).slice(0, 8);
    if (!slots.length) throw new Error('Tanlangan vaqtlar o\'tib ketgan yoki band — boshqa soat tanlang');
  } else {
    slots = makeSlots(P, now, busy);
    if (!slots.length) throw new Error('Yaqin 7 kunda bo\'sh vaqt yo\'q — suhbat kunlari yoki soatlarini kengaytiring');
  }

  // Shu nomzod bilan oldingi faol taklif bekor (yangi vaqt bilan almashtiriladi)
  await Interview.updateMany({ agencyId, shortlistId, candidateId, status: { $in: ACTIVE } },
    { $set: { status: 'cancelled', updatedAt: now } });

  const lang = langCa(cand);
  if (mode === 'fixed') {
    Object.assign(doc, { status: 'scheduled', at: d, scheduledAt: now, ...(kelishgan ? { confirmedAt: now } : {}) });
    const iv = await Interview.create(doc);
    if (pay) await chargeNow(iv, again);
    await markItem(iv, d);
    // direct — agentlik belgilagan (agencySchedule: telefonda kelishilgan) — to'liq xabar darhol, ilovani ochish shart emas
    if (kelishgan) {      // nomzod vaqtni AI rekruterga o'zi aytgan — «javob bering» emas, «belgilandi» ketadi
      const b = bookedView(iv, client, lang), r = await send(cand.tgChatId, b.edit, kb(b.keyboard));
      if (r) await Interview.updateOne({ _id: iv._id }, { $set: { deliveredAt: now, seenAt: now } });
      await pin(cand, iv, client);
      await send(client.tgChatId, T(langCl(client), 'ivx.cPicked', { n: candName(cand), w: whenOf(d, langCl(client)) }), kb(cabBtn(langCl(client), baseUrl())));
    } else if (direct) {
      const fv = fullView(iv, client, lang);
      const r = await send(cand.tgChatId, fv.text, kb(fv.keyboard));
      if (r) await Interview.updateOne({ _id: iv._id }, { $set: { deliveredAt: now, seenAt: now } });
      await pin(cand, iv, client);
    } else await sendFull(cand, iv, client, lang, now);
    if (!jim) await adminSay(agencyId, `📅 ${client.name}: ${candName(cand)} — suhbat ${whenOf(d, 'uz')}${workNote(iv)}`);
    return view(iv);
  }

  Object.assign(doc, { status: 'offered', slots });
  const iv = await Interview.create(doc);
  if (pay) await chargeNow(iv, again);
  await sendFull(cand, iv, client, lang, now);
  // Mijozga "TalentHub nomzod bilan bog'lanadi" deyiladi (2026-12-03) — jamoa ham bilsin: javob bo'lmasa qo'ng'iroq
  if (!jim) await adminSay(agencyId, `📅 ${client.name}: ${candName(cand)} suhbatga chaqirildi — vaqtlar: ` +
    slots.slice(0, 4).map(s => whenOf(s, 'uz')).join('; ') + (slots.length > 4 ? ` (+${slots.length - 4})` : '') + workNote(iv) +
    `\nBot nomzodga yubordi. Javob bermasa — qo'ng'iroq qiling.`);
  return view(iv);
}

// Chaqiruv krediti — nomzodga xabar ketishidan OLDIN. Yechilmasa (parallel so'rov oxirgi kreditni olgan) chaqiruv
// umuman bo'lmagan: yozuv o'chadi, nomzod hech narsa olmaydi, mijozga "balans tugadi".
async function chargeNow(iv, again) {
  try {
    const r = await require('./shortlist').reveal({ agencyId: iv.agencyId, shortlistId: iv.shortlistId, candidateId: iv.candidateId, quiet: true, again });
    iv.chargedAt = new Date();
    await Interview.updateOne({ _id: iv._id }, { $set: { chargedAt: iv.chargedAt } });
    if (!r.already) await require('./billing').lowBalance({ agencyId: iv.agencyId, clientId: iv.clientId, balance: r.balance, appBase: baseUrl() })
      .catch(e => console.error('[IV] kam balans:', e.message));
  } catch (e) {
    await Interview.deleteOne({ _id: iv._id });
    if (/nomzod qolmadi/.test(e.message || '')) throw Object.assign(new Error('Balansda nomzod qolmadi'), { code: 'no_credits', noCredits: true });
    throw e;
  }
}

/**
 * Agentlik suhbatni o'zi belgilaydi (2026-11-29, potensial mijozlar): mijoz faqat "Suhbatga chaqirish"
 * ni bosadi, HR nomzod bilan gaplashib vaqtni kelishadi va panelda kiritadi. Tartib:
 *   1. vaqt tekshiriladi — kontakt ochilishidan OLDIN (noto'g'ri vaqt nomzodni bekorga yechmasin)
 *   2. kontakt ochilmagan bo'lsa ochiladi (-1 nomzod) — alohida "kontakt ochildi" xabarlarisiz
 *   3. nomzod Telegramda — "aniq vaqt" taklifi (✅/❌, eslatmalar, keldimi?);
 *      Telegramda yo'q — darhol 'confirmed' (HR telefonda kelishdi)
 *   4. mijozga BITTA xabar: kim, telefon, qachon, qayerda
 */
async function agencySchedule({ agencyId, shortlistId, candidateId, at, address = '', work, appBase = '', now = new Date() }) {
  const d = at ? new Date(at) : null;
  if (!d || isNaN(d.getTime())) throw new Error('Suhbat sanasi noto\'g\'ri');
  if (d.getTime() < now.getTime() + 30 * MIN) throw new Error('Suhbat vaqti kamida 30 daqiqadan keyin bo\'lsin');
  if (d.getTime() > now.getTime() + 30 * 864e5) throw new Error('Suhbat vaqti 30 kun ichida bo\'lsin');
  const { sl, it } = await itemOf(agencyId, shortlistId, candidateId);
  if (!sl || !it) throw new Error('Tanlov yoki nomzod topilmadi');
  const client = await Client.findOne({ agencyId, id: sl.clientId }).lean();
  if (!client) throw new Error('Mijoz topilmadi');

  const pipeline = require('../data/pipeline');
  let balance = client.credits || 0;
  const again = it.state === 'refunded' && contactView.REINVITE.includes(it.reason);
  if (again || pipeline.REVEALABLE_STATES.includes(it.state)) {
    const r = await require('./shortlist').reveal({ agencyId, shortlistId, candidateId, appBase, quiet: true, again });
    if (!r.already) balance = r.balance;
  } else if (!['revealed', 'interview'].includes(it.state)) {
    throw new Error('Bu nomzod bo\'yicha qaror qabul qilingan');
  }

  const cand = await Candidate.findOne({ restaurantId: agencyId, id: candidateId },
    'id fullName publicCode phone role desiredPosition tgChatId tgState lang tgLang').lean();
  const addr = String(address || prefsOf(client).address || '').trim().slice(0, 200);
  let iv;
  if (reachable(cand)) {
    iv = await offer({ agencyId, clientId: client.id, shortlistId, candidateId, mode: 'fixed', at: d, address: addr, work, now, direct: true });
  } else {
    await Interview.updateMany({ agencyId, shortlistId, candidateId, status: { $in: ACTIVE } },
      { $set: { status: 'cancelled', updatedAt: now } });
    const doc = (await Interview.create({ id: newId(), agencyId, clientId: client.id, candidateId, shortlistId,
      vacancyId: sl.vacancyId || '', ...await workFor({ agencyId, sl, work, at: { address: addr } }), mode: 'fixed', address: addr, status: 'confirmed', at: d,
      offeredAt: now, scheduledAt: now, confirmedAt: now, createdAt: now, updatedAt: now })).toObject();
    await markItem(doc, d);
    iv = view(doc);
  }

  // Mijozga — kontakt va vaqt bitta xabarda
  if (client.tgChatId) {
    const Lc = langCl(client);
    const { isValidRole } = require('../data/roles');
    const pos = cand && isValidRole(cand.role) ? T(Lc, 'role.' + cand.role) : ((cand && cand.desiredPosition) || '');
    const lines = [T(Lc, 'ivx.cAgHead'), '', (cand && cand.fullName) || T(Lc, 'nc.noName')];
    if (pos) lines.push(pos);
    lines.push(`🕐 ${whenOf(d, Lc)}`);                       // telefon — ishga olinganda (contactView.phoneOpen)
    if (addr) lines.push(`📍 ${addr}`);
    lines.push('', T(Lc, 'ivx.cAgBody'), T(Lc, 'nc.balance', { n: balance }));
    await send(client.tgChatId, lines.join('\n'), kb(cabBtn(Lc, appBase)));
  }
  return Object.assign({}, iv, { viaBot: reachable(cand), clientNotified: !!client.tgChatId, balance });
}

/**
 * HR nomzodga qo'ng'iroq qildi va javobni yozadi (2026-12-06): yes — tasdiqlandi (bot "Boraman" bilan bir xil: mijozga xabar,
 * nomzodga manzil va [Yo'ldaman]); no — bormaydi (bot "umuman bormayman" bilan bir xil: mijozga xabar, kredit qaytadi).
 */
async function agencyAnswer({ agencyId, id, went, appBase = '', now = new Date() }) {
  const iv = await Interview.findOne({ agencyId, id }).lean();
  if (!iv) throw new Error('Suhbat topilmadi');
  const { client, cand } = await partiesOf(iv);
  const Lc = langCl(client), Lk = langCa(cand), nm = candName(cand);
  if (went) {
    if (!['scheduled', 'confirmed'].includes(iv.status) || !iv.at) throw new Error('Bu suhbatda aniq vaqt yo\'q yoki u yopilgan');
    await Interview.updateOne({ _id: iv._id }, { $set: { status: 'confirmed', confirmedAt: iv.confirmedAt || now, agencyAnswer: 'yes', updatedAt: now } });
    const ch = await chargeDeferred(iv, appBase);            // HR telefonda tasdiqladi — qabul
    if (ch.charged) await markItem(iv, iv.at);
    if (iv.status !== 'confirmed' || ch.charged) await send(client.tgChatId, T(Lc, 'ivx.cConfirmed', { n: ch.ok ? nm : clientNm(iv, cand, Lc), w: whenOf(iv.at, Lc) }));
    if (reachable(cand)) await send(cand.tgChatId, [T(Lk, 'ivx.kConfirmed', { w: whenOf(iv.at, Lk) }), '', placeLines(iv, client, Lk)].join('\n'),
      kb(withMap([[{ text: T(Lk, 'ivx.kOnWay'), callback_data: cb('w', iv) }]], iv, Lk)));
    return { ok: true, status: 'confirmed' };
  }
  const up = await Interview.findOneAndUpdate({ _id: iv._id, status: { $in: ACTIVE } },
    { $set: { status: 'declined', declinedAt: now, agencyAnswer: 'no', updatedAt: now } }, { new: true }).lean();
  if (!up) throw new Error('Suhbat allaqachon yopilgan');
  await send(client.tgChatId, T(Lc, 'ivx.cDeclined', { n: clientNm(iv, cand, Lc) }), kb(cabBtn(Lc, appBase)));
  await refundNoShow(up, 'HR telefonda so\'radi — nomzod bormaydi');
  return { ok: true, status: 'declined' };
}

/**
 * Qayta eslatish (2026-12-07, Anas: "tasdiqlanmaganlarga qayta xabar yoz") — agentlik paneli. Aniq vaqt (scheduled):
 * "⏰ Javobingizni kutyapmiz" + manzil/telefon + ✅/❌; vaqt tanlanmagan (offered): vaqtlar qayta. Yetmasa — deliverFail.
 * @returns {{ ok:boolean, delivered:boolean }}
 */
async function remindNow({ agencyId, id, now = new Date() }) {
  const iv = await Interview.findOne({ agencyId, id }).lean();
  if (!iv) throw new Error('Suhbat topilmadi');
  if (!['scheduled', 'offered'].includes(iv.status) || iv.confirmedAt) throw new Error('Bu suhbat tasdiqlangan yoki yopilgan');
  if (iv.at && new Date(iv.at) <= now) throw new Error('Suhbat vaqti o\'tib ketgan');
  const { client, cand } = await partiesOf(iv);
  if (!reachable(cand)) throw new Error('Nomzod botda emas — telefon qiling');
  const L = langCa(cand);
  const r = iv.status === 'scheduled'
    ? await send(cand.tgChatId, [T(L, 'ivx.kNudge', { c: client.name, w: whenOf(iv.at, L) }), '', placeLines(iv, client, L), '', T(L, 'ivx.kFixedQ')].join('\n'),
        kb(withMap([[{ text: T(L, 'ivx.kYes'), callback_data: cb('y', iv) }, { text: T(L, 'ivx.kNo'), callback_data: cb('n', iv) }]], iv, L)))
    : await (sv => send(cand.tgChatId, sv.text, kb(sv.keyboard)))(slotsView(iv, client, L, { again: true }));
  await Interview.updateOne({ _id: iv._id }, { $set: r
    ? { nudgeAt: now, deliveredAt: iv.deliveredAt || now, deliverFail: false, updatedAt: now }
    : { deliverFail: true, updatedAt: now } });
  if (r) await pin(cand, iv, client);
  return { ok: true, delivered: !!r };
}

/** Nomzodga suhbat bo'yicha oxirgi xabar qachon ketgan. r24At yaqinda belgilangan suhbatda xabarsiz ham qo'yiladi (tick 3) — u sanalmaydi */
const lastMsg = iv => Math.max(0, ...[iv.offeredAt, iv.nudgeAt, iv.offerRemindAt, iv.r2At,
  iv.at && iv.scheduledAt && new Date(iv.at) - new Date(iv.scheduledAt) >= 25 * H ? iv.r24At : null].filter(Boolean).map(d => new Date(d).getTime()));
const REASK = 3 * H;             // bitta nomzodga ikki xabar orasi: bot eslatmasi ham, rekruter bosgani ham sanaladi

/**
 * HR paneli: javob bermagan nomzoddan yana so'rash (2026-12-25). Matni — remindNow bilan bitta; farqi — kompaniyaning o'z suhbati,
 * faqat kunduzi, oxirgi xabardan kamida 3 soat keyin. nudgeAt atomik olinadi: ikki rekruter birga bossa, bitta xabar ketadi.
 */
async function reask({ agencyId, clientId, id, now = new Date() }) {
  const no = m => { throw Object.assign(new Error(m), { status: 400 }); };
  if (!daytime(now)) no('Tunda xabar yuborilmaydi. 9:00 dan keyin so\'rang');
  const iv = await Interview.findOne({ agencyId, clientId, id }).lean();
  if (!iv || !['scheduled', 'offered'].includes(iv.status) || iv.confirmedAt) no('Nomzod javob berib bo\'lgan');
  if (iv.at && new Date(iv.at).getTime() < now.getTime() + 30 * MIN) no('Suhbatga oz qoldi, endi so\'rab bo\'lmaydi');
  if (now.getTime() - lastMsg(iv) < REASK) no('Yaqinda so\'ralgan, javobini kuting');
  const up = await claim({ _id: iv._id, status: iv.status, confirmedAt: null, nudgeAt: iv.nudgeAt || null }, { nudgeAt: now, ...(iv.status === 'offered' ? { offerRemindAt: now } : {}) });
  if (!up) no('Yaqinda so\'ralgan, javobini kuting');
  // Taklif qilingan vaqtlar o'tib ketgan bo'lsa — yangilari (tick 2 bilan bir xil), 24 soatlik muddat cho'zilmaydi
  if (up.status === 'offered' && !up.slots.some(s => new Date(s).getTime() >= now.getTime() + H)) {
    const { client, cand } = await partiesOf(up);
    if (!reachable(cand) || !await reoffer(up, client, cand, now, true)) no('Xabar yetib bormadi');
    await Interview.updateOne({ _id: up._id }, { $set: { offerRemindAt: now, nudgeAt: now, offeredAt: up.offeredAt } });
    return { ok: true };
  }
  let r; try { r = await remindNow({ agencyId, id, now }); } catch (e) { no('Xabar yetib bormadi'); }
  if (!r.delivered) no('Xabar yetib bormadi');
  return { ok: true };
}

/**
 * Suhbatga kelish ulushi — kompaniyaning o'z tarixidan: [kelgan, jami]. ha — «Boraman» degan yoki vaqtni o'zi tanlagan,
 * yol — «Yo'ldaman» bosgan (ular ha ichida ham bor), yoq — javob bermagan. Ziddiyatli va bekor bo'lgani kirmaydi.
 */
async function kelish(agencyId, clientId, now = new Date()) {
  const R = await Interview.find({ agencyId, clientId, status: { $in: ['done', 'noshow'] }, at: { $gte: new Date(now - 180 * 24 * H) } }, 'status mode confirmedAt onWayAt').lean();
  const k = Q => [Q.filter(x => x.status === 'done').length, Q.length];
  return { ha: k(R.filter(x => x.confirmedAt)), yol: k(R.filter(x => x.onWayAt)), yoq: k(R.filter(x => !x.confirmedAt)),
    // Vaqtni kim tanlagan: nomzodning o'zi (oz) yoki kompaniya (siz)
    oz: k(R.filter(x => x.mode === 'pick')), siz: k(R.filter(x => x.mode === 'fixed')) };
}

/** Mijoz bekor qiladi */
async function cancel({ agencyId, clientId, id, now = new Date() }) {
  const iv = await Interview.findOneAndUpdate({ agencyId, clientId, id, status: { $in: ACTIVE } },
    { $set: { status: 'cancelled', updatedAt: now } }, { new: true }).lean();
  if (!iv) throw new Error('Faol suhbat topilmadi');
  const { client, cand } = await partiesOf(iv);
  if (reachable(cand)) await send(cand.tgChatId, T(langCa(cand), 'ivx.kCancelled', { c: client.name }), kb(jobsBtn(langCa(cand), baseUrl())));
  // Oldindan bekor qilindi (suhbatga 2 soatdan ko'p) — yechilgan kredit qaytadi (2026-12-15, 0-bosqich qoidasi).
  // Yechilmagan (nomzod hali qabul qilmagan) — qaytaradigan narsa yo'q. Kech bekor qilish — kredit qoladi.
  // Vaqt hali tanlanmagan (offered) — kredit chaqirganda yechilgan, qaytadi.
  const early = !iv.at || new Date(iv.at).getTime() - now.getTime() > 2 * H;
  const charged = !iv.deferred || !!iv.chargedAt;
  // Eski tartibda ochilgan (telefoni ko'rilgan) kontaktda vaqt tanlanmagan taklif bekor qilinsa — qaytmaydi.
  const { it: item } = await itemOf(agencyId, iv.shortlistId, iv.candidateId);
  if (early && charged && (iv.at || (item && (item.phoneClosed || item.own)))) {
    // Eski tartibdagi nomzod ham «Qayta ishlash»da qoladi, arxivga tushib ketmaydi: telefoni yopiladi, qayta chaqirsa bo'ladi
    if (item && !item.own && !item.phoneClosed) await require('../models/Shortlist').updateOne({ agencyId, id: iv.shortlistId, 'items.candidateId': iv.candidateId }, { $set: { 'items.$.phoneClosed': true } });
    await require('./shortlist').refund({ agencyId, shortlistId: iv.shortlistId, candidateId: iv.candidateId, reason: 'client_cancel' })
      .catch(e => console.error('[IV] bekor — kredit qaytmadi:', e.message));
  }
  return view(iv);
}

// ── Kechiktirilgan yechish (2026-12-15): kredit nomzod suhbatni QABUL QILGANDA ──
// Chaqiriladi: vaqt tanladi ('p'), "Boraman" ('y'), "Yo'ldaman" ('w'), HR "boradi" dedi, suhbatga keldi (settle/markCame).
// Takror xavfsiz (chargedAt atomik). Balans yetmasa — chaqiruv saqlanadi, mijoz va jamoaga xabar, tick 9-qadam qayta urinadi.
// @returns {{ok:boolean, charged?:boolean, already?:boolean, balance?:number, candidate?:object, error?:string}}
async function chargeDeferred(iv, appBase = '') {
  if (!iv || !iv.deferred) return { ok: true, already: true };
  const now = new Date();
  const claimed = await Interview.findOneAndUpdate({ _id: iv._id, chargedAt: null }, { $set: { chargedAt: now } }, { new: true }).lean();
  if (!claimed) return { ok: true, already: true };
  try {
    const r = await require('./shortlist').reveal({ agencyId: iv.agencyId, shortlistId: iv.shortlistId,
      candidateId: iv.candidateId, appBase, quiet: true });
    if (claimed.chargeError) await Interview.updateOne({ _id: iv._id }, { $set: { chargeError: '' } });
    if (!r.already) await require('./billing').lowBalance({ agencyId: iv.agencyId, clientId: iv.clientId, balance: r.balance, appBase })
      .catch(e => console.error('[IV] kam balans:', e.message));
    return { ok: true, charged: !r.already, balance: r.balance, candidate: r.candidate || null };
  } catch (e) {
    const msg = String(e.message || e).slice(0, 200);
    await Interview.updateOne({ _id: iv._id }, { $set: { chargedAt: null, chargeError: msg }, $inc: { chargeTries: 1 } });
    if (!claimed.chargeTries) {                         // birinchi marta — mijozga va jamoaga bir xabar
      const { client, cand } = await partiesOf(iv);
      const Lc = langCl(client);
      await send(client.tgChatId, T(Lc, 'ivx.cNoCredit', { n: clientNm({ deferred: true }, cand, Lc) }), appBase ? kb([[{ text: T(Lc, 'bill.lowBtn'),
        web_app: { url: `${appBase}/miniapp.html?open=plans` } }]]) : undefined);
      await adminSay(iv.agencyId, `⚠️ ${client.name}: ${candName(cand)} suhbatni qabul qildi, lekin kredit yechilmadi (${msg}). Kontakt yopiq.`);
    }
    console.error('[IV] kechiktirilgan kredit yechilmadi:', msg);
    return { ok: false, error: msg };
  }
}

// ── Kredit qaytishi ("kelmagan nomzod uchun to'lamaysiz") ──
async function refundNoShow(iv, why) {
  // Kechiktirilgan chaqiruv, kredit hali yechilmagan — qaytaradigan narsa yo'q (nomzod qabul qilmagan)
  const cur = iv.deferred ? await Interview.findOne({ _id: iv._id }, 'deferred chargedAt').lean() : null;
  if (cur && cur.deferred && !cur.chargedAt) {
    await Interview.updateOne({ _id: iv._id, refundedAt: null }, { $set: { refundedAt: new Date(), refundError: 'yechilmagan' } });
    return { credited: false, deferred: true };
  }
  const claimed = await Interview.findOneAndUpdate({ _id: iv._id, refundedAt: null },
    { $set: { refundedAt: new Date() } }, { new: true }).lean();
  if (!claimed) return null;
  try {
    const r = await require('./shortlist').refund({ agencyId: iv.agencyId, shortlistId: iv.shortlistId,
      candidateId: iv.candidateId, reason: 'no_show' });
    const { client, cand } = await partiesOf(iv);
    await adminSay(iv.agencyId, `↩️ ${client.name}: ${candName(cand)} — ${why}. Kredit qaytdi${r.credited ? '' : ' (yechilmagan edi)'}.`);
    return r;
  } catch (e) {
    // Qaytarib bo'lmadi — bayroqni tushiramiz. Doimiy sabab (ishga olingan, kontakt ochilmagan) —
    // qayta urinilmaydi; vaqtinchalik xato — tick 8-qadami 3 martagacha qayta urinadi
    const permanent = /ishga olingan|ochilmagan|topilmadi/i.test(e.message || '');
    await Interview.updateOne({ _id: iv._id }, { $set: { refundedAt: null, refundError: String(e.message || '').slice(0, 200) },
      $inc: { refundTries: permanent ? 9 : 1 } });
    console.error('[IV] kredit qaytmadi:', e.message);
    return null;
  }
}

// Mijozga "keyingi qadam" tugmasi — Mini App (Tanlovlar)
const cabBtn = (lang, appBase) => appBase
  ? [[{ text: T(lang, 'ivx.cOpen'), web_app: { url: `${appBase}/miniapp.html` } }]] : [];

// Boshi berk xabar bo'lmasin: bekor / bora olmadi — keyingi qadam ochiq ishlar
const jobsBtn = (lang, appBase) => (appBase || LAST_BASE)
  ? [[{ text: T(lang, 'al.bJobs'), web_app: { url: `${appBase || LAST_BASE}/profil.html#jobs` } }]] : [];

// ── Bot tugmalari: iv:<op>:<id>[:<arg>] ──
const CB_RE = /^iv:([a-z0-9]{1,2}):([A-Za-z0-9]{6,16})(?::([a-z0-9_]{1,20}))?$/;

/**
 * @returns {Promise<{ok:boolean, text:string, alert?:boolean, edit?:string}>}
 *   text — callback javobi, edit — xabar matni o'rniga (tugmalar olinadi)
 */
async function handleCallback({ data, chatId, appBase = '', now = new Date(), fromApp = false }) {
  const m = CB_RE.exec(String(data || ''));
  if (!m) return { ok: false, text: '' };
  const [, op, id, arg] = m;
  const iv = await Interview.findOne({ id }).lean();
  if (!iv) return { ok: false, text: 'Topilmadi / Не найдено', alert: true };
  const { client, cand } = await partiesOf(iv);
  const isCand = String(cand.tgChatId || '') === String(chatId);
  const isClient = Client.chatsOf(client).includes(String(chatId));   // jamoa a'zosi ham
  const Lk = langCa(cand), Lc = langCl(client);
  const nm = candName(cand), nmC = clientNm(iv, cand, Lc);

  // ── Nomzod ──
  if (['v', 'b', 'd', 'p', 'y', 'n', 'r', 'x', 'w', 'ar', 'kg', 'km', 'hy', 'hz'].includes(op)) {
    if (!isCand) return { ok: false, text: T(Lk, 'ivx.notYours'), alert: true };
    // "Yetib keldim" degan nomzod eski xabardagi "Bora olmayman"ni bosib suhbatni bekor qilib yubormasin
    if (iv.candSaid && ['n', 'r', 'x', 'w', 'y'].includes(op)) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };

    // "Sizni ishga olishdimi?" (mijoz 3 kun qaror bermadi): ha — ishga olingan deb belgilanadi (kafolat, kuzatuv); yo'q — yozib qo'yiladi
    if (op === 'hy' || op === 'hz') {
      if (iv.candHire) return { ok: true, text: '✓' };
      const up = await Interview.findOneAndUpdate({ _id: iv._id, candHire: '' }, { $set: { candHire: op === 'hy' ? 'yes' : 'no', updatedAt: now } }, { new: true }).lean();
      if (!up) return { ok: true, text: '✓' };
      // Mijoz "olmadim" degan (kredit qaytgan), nomzod esa "ishga olishdi" deyapti — pulni avtomatik yechmaymiz: agentlik aniqlaydi
      const { it: itH } = op === 'hy' ? await itemOf(iv.agencyId, iv.shortlistId, iv.candidateId) : {};
      if (itH && itH.state === 'not_fit') {
        await adminSay(iv.agencyId, `🚩 ${client.name}: ${nm} «ishga olishdi» dedi, mijoz esa «olmadim» degan va kredit qaytgan. TEKSHIRING: ikkalasi bilan gaplashing.`);
      } else if (op === 'hy') {
        try {
          await require('./shortlist').setClientState({ agencyId: iv.agencyId, shortlistId: iv.shortlistId, candidateId: iv.candidateId, state: 'hired' });
          await send(client.tgChatId, T(Lc, 'ivx.cCandHired', { n: nm }), kb(cabBtn(Lc, appBase)));
          await adminSay(iv.agencyId, `✅ ${client.name}: ${nm} «ishga olishdi» dedi (mijoz 3 kun qaror bermagan edi) — ishga olingan deb belgilandi.`);
        } catch (e) { console.error('[IV] nomzod "ishga olishdi":', e.message); }
      }
      return { ok: true, text: '✓', edit: T(Lk, op === 'hy' ? 'ivx.kHiredOk' : 'ivx.kNotHiredOk') };
    }

    if (op === 'v') {                                   // "Ko'rish" — to'liq taklif, ko'rdi vaqti, xarita pini
      if (!iv.seenAt) await Interview.updateOne({ _id: iv._id }, { $set: { seenAt: now } });
      const fv = fullView(iv, client, Lk, now);
      if (!fv) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      await pin(cand, iv, client);
      return { ok: true, text: '', edit: fv.text, keyboard: fv.keyboard };
    }

    // Kun tanlandi -> shu kun soatlari; "Orqaga" -> to'liq taklif (pin qayta yuborilmaydi)
    if (op === 'd') {
      if (iv.status !== 'offered') return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      const sv = slotsView(iv, client, Lk, { day: +arg, now });
      return { ok: true, text: '', edit: sv.text, keyboard: sv.keyboard };
    }
    if (op === 'b') {
      const fv = fullView(iv, client, Lk, now);
      if (!fv) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      return { ok: true, text: '', edit: fv.text, keyboard: fv.keyboard };
    }

    if (op === 'p') {                                   // vaqt tanladi
      const at = iv.slots[+arg];
      if (iv.status !== 'offered' || !at) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      if (new Date(at).getTime() < now.getTime() + 30 * MIN) {
        // Vaqt o'tib ketgan — yangi vaqtlar shu xabarning o'zida
        const nv = await reoffer(iv, client, cand, now, true, { quiet: true });
        return nv ? { ok: true, text: T(Lk, 'ivx.kPast'), alert: true, edit: nv.text, keyboard: nv.keyboard } : { ok: true, text: T(Lk, 'ivx.kNoSlots'), alert: true };
      }
      const dur = prefsOf(client).dur * MIN;
      const taken = await Interview.exists({ clientId: iv.clientId, status: { $in: ['scheduled', 'confirmed'] },
        at: { $gt: new Date(new Date(at).getTime() - dur), $lt: new Date(new Date(at).getTime() + dur) }, id: { $ne: iv.id } });
      if (taken) {
        const nv = await reoffer(iv, client, cand, now, true, { quiet: true });
        return nv ? { ok: true, text: T(Lk, 'ivx.kTaken'), alert: true, edit: nv.text, keyboard: nv.keyboard } : { ok: true, text: T(Lk, 'ivx.kNoSlots'), alert: true };
      }
      const up = await Interview.findOneAndUpdate({ _id: iv._id, status: 'offered' },
        // Vaqtni o'zi tanladi — bu tasdiq (2026-12-22): ilgari 2 soatdan keyin "javobingizni kutyapmiz", mijozga esa
        // "hali tasdiqlamadi" ketardi. 2 soat qolganda baribir "Boraman / Bora olmayman" so'raladi (status 'scheduled').
        { $set: { status: 'scheduled', at, scheduledAt: now, confirmedAt: now, updatedAt: now } }, { new: true }).lean();
      if (!up) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      // Nomzod vaqtni QABUL QILDI — kechiktirilgan kredit shu yerda yechiladi, kontakt mijozga ochiladi
      const ch = await chargeDeferred(up, appBase);
      await markItem(up, at);
      await send(client.tgChatId, T(Lc, 'ivx.cPicked', { n: ch.ok ? nm : nmC, w: whenOf(at, Lc) }), kb(cabBtn(Lc, appBase)));
      await adminSay(iv.agencyId, `📅 ${client.name}: ${nm} — suhbat ${whenOf(at, 'uz')}`);
      return accepted(cand, up, client, { ok: true, text: '✅', ...bookedView(up, client, Lk) }, fromApp, true);
    }

    if (op === 'y') {                                   // boraman
      if (!['scheduled', 'confirmed'].includes(iv.status)) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      await Interview.updateOne({ _id: iv._id }, { $set: { status: 'confirmed', confirmedAt: iv.confirmedAt || now, updatedAt: now } });
      const ch = await chargeDeferred(iv, appBase);          // aniq vaqt (mijoz belgilagan) — "Boraman" = qabul
      if (ch.charged) await markItem(iv, iv.at);
      if (iv.status !== 'confirmed' || ch.charged) await send(client.tgChatId, T(Lc, 'ivx.cConfirmed', { n: ch.ok ? nm : clientNm(iv, cand, Lc), w: whenOf(iv.at, Lc) }));
      return accepted(cand, iv, client, { ok: true, text: '✅', edit: [T(Lk, 'ivx.kConfirmed', { w: whenOf(iv.at, Lk) }), '', placeLines(iv, client, Lk)].join('\n'),
        keyboard: withMap(okRows(iv, Lk, now), iv, Lk) }, fromApp, !iv.confirmedAt);
    }

    if (op === 'n') {                                   // bora olmayman -> boshqa vaqt yoki umuman yo'q
      if (!ACTIVE.includes(iv.status)) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      return { ok: true, text: '', edit: T(Lk, 'ivx.kWhyNo'),
        keyboard: [[{ text: T(Lk, 'ivx.kOther'), callback_data: cb('r', iv) }], [{ text: T(Lk, 'ivx.kNone2'), callback_data: cb('x', iv) }],
          [{ text: T(Lk, 'ivx.kBack'), callback_data: cb('b', iv) }]] };
    }

    if (op === 'r') {                                   // boshqa vaqt
      if (!ACTIVE.includes(iv.status)) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      const nv = await reoffer(iv, client, cand, now, true, { quiet: true });
      if (nv && iv.status !== 'offered') await send(client.tgChatId, T(Lc, 'ivx.cResched', { n: nmC }));
      return nv ? { ok: true, text: '🕒', edit: nv.text, keyboard: nv.keyboard } : { ok: true, text: T(Lk, 'ivx.kNoSlots'), alert: true };
    }

    if (op === 'x') {                                   // umuman bormayman
      const up = await Interview.findOneAndUpdate({ _id: iv._id, status: { $in: ACTIVE } },
        { $set: { status: 'declined', declinedAt: now, updatedAt: now } }, { new: true }).lean();
      if (!up) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      await send(client.tgChatId, T(Lc, 'ivx.cDeclined', { n: clientNm(iv, cand, Lc) }), kb(cabBtn(Lc, appBase)));
      await refundNoShow(up, 'nomzod bormasligini aytdi');
      return { ok: true, text: '', edit: T(Lk, 'ivx.kDeclinedOk'), keyboard: jobsBtn(Lk, appBase) };
    }

    if (op === 'w') {                                   // yo'ldaman
      if (!['scheduled', 'confirmed'].includes(iv.status)) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      if (!nearIv(iv, now)) return { ok: false, text: T(Lk, 'ivx.kWayEarly'), alert: true };
      const first = !iv.onWayAt, eta = first ? yol.etaFromHome(iv, cand, now) : null;
      await Interview.updateOne({ _id: iv._id }, { $set: { onWayAt: iv.onWayAt || now, ...(eta ? { eta } : {}), status: 'confirmed', confirmedAt: iv.confirmedAt || now, updatedAt: now } });
      const ch = await chargeDeferred(iv, appBase);          // "Yo'ldaman" — "Boraman"siz ham qabul
      if (ch.charged) await markItem(iv, iv.at);
      if (first) await send(client.tgChatId, T(Lc, 'ivx.cOnWay', { n: ch.ok ? nm : nmC }));
      return { ok: true, text: T(Lk, 'ivx.kOnWayOk'), edit: T(Lk, 'ivx.kOnWayOk') + '\n\n' + placeLines(iv, client, Lk),
        keyboard: withMap([[{ text: T(Lk, 'ivx.kArrived'), callback_data: cb('ar', iv) }]], iv, Lk) };
    }

    // Yetib keldim (2026-12-22): "bordim" belgisi suhbat joyida, bir soat keyin emas. Mijozga darhol [Keldi] tugmasi;
    // keyin mijoz "kelmadi" desa — ziddiyat (settle), kredit jimgina qaytmaydi
    if (op === 'ar') {
      if (iv.candSaid === 'went') return { ok: true, text: '✓' };
      if (iv.candSaid || !['scheduled', 'confirmed'].includes(iv.status) || !iv.at) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      const left = new Date(iv.at).getTime() - now.getTime();
      if (left > H) return { ok: false, text: T(Lk, 'ivx.kArrEarly'), alert: true };
      if (left < -6 * H) return { ok: false, text: T(Lk, 'ivx.kStale'), alert: true };
      const up = await Interview.findOneAndUpdate({ _id: iv._id, candSaid: '', status: { $in: ['scheduled', 'confirmed'] } },
        { $set: { candSaid: 'went', arrivedAt: now, status: 'confirmed', confirmedAt: iv.confirmedAt || now, updatedAt: now } }, { new: true }).lean();
      if (!up) return { ok: true, text: '✓' };
      const ch = await chargeDeferred(up, appBase);          // kelgan — qabul qilgan (tasdiqlamagan bo'lsa ham)
      if (ch.charged) await markItem(up, up.at);
      // Filial rahbari bo'lsa — undan so'raladi (hrBranch): suhbat uning oldida o'tadi. Yo'q bo'lsa — kompaniya rahbaridan
      if (!up.clientSaid && !await require('./hrBranch').askCame(client, up, ch.ok ? nm : nmC, { arrived: true, now })) await send(client.tgChatId, T(Lc, 'ivx.cArrived', { n: ch.ok ? nm : nmC, t: timeOf(up.at) }),
        kb([[{ text: T(Lc, 'ivx.cCame'), callback_data: cb('cc', up) }]]));
      return { ok: true, text: T(Lk, 'ivx.kArrivedOk'), edit: T(Lk, 'ivx.kArrivedOk') + '\n\n' + placeLines(up, client, Lk), keyboard: withMap([], up, Lk) };
    }

    if (op === 'kg' || op === 'km') {                   // bordim / bormadim
      if (iv.candSaid) return { ok: true, text: '✓' };
      const said = op === 'kg' ? 'went' : 'missed';
      const up = await Interview.findOneAndUpdate({ _id: iv._id, candSaid: '' }, { $set: { candSaid: said, updatedAt: now } }, { new: true }).lean();
      if (!up) return { ok: true, text: '✓' };
      await settle(up, appBase);
      return { ok: true, text: '✓', edit: T(Lk, said === 'went' ? 'ivx.kWentOk' : 'ivx.kMissedOk'), ...(said === 'went' ? {} : { keyboard: jobsBtn(Lk, appBase) }) };
    }
  }

  // ── Mijoz ──
  if (['cc', 'cn', 'h1', 'h0', 'hn', 'hs'].includes(op)) {
    if (!isClient) return { ok: false, text: T(Lc, 'ivx.notYours'), alert: true };
    if (op === 'cc' || op === 'cn') return clientSays(iv, op === 'cc', { appBase, now, fromBot: true });
    if (op === 'h1') {
      try {
        await require('./shortlist').setClientState({ agencyId: iv.agencyId, shortlistId: iv.shortlistId,
          clientId: iv.clientId, candidateId: iv.candidateId, state: 'hired' });
        await adminSay(iv.agencyId, `✅ ${client.name}: ${nm} ISHGA OLINDI`);
        // Qachon ishga chiqadi — 3 kunlik kafolat va 1/3-kun savollari shu kundan (2026-12-15)
        return { ok: true, text: '🎉', edit: T(Lc, 'ivx.cHiredOk', { n: nm }) + '\n\n' + T(Lc, 'ivx.cStartQ'), keyboard: [[
          { text: T(Lc, 'ivx.cStart0'), callback_data: cb('hs', iv, '0') }, { text: T(Lc, 'ivx.cStart1'), callback_data: cb('hs', iv, '1') },
          { text: T(Lc, 'ivx.cStart2'), callback_data: cb('hs', iv, '2') }]] };
      } catch (e) { return { ok: false, text: I18N.errText(Lc, e.message), alert: true }; }
    }
    if (op === 'hs') {                                  // ishga chiqish kuni: 0 — bugun, 1 — ertaga, 2 — indinga
      // Yagona qoida — placements.setStart (Mini App ham shuni chaqiradi)
      const start = await require('./placements').setStart({ agencyId: iv.agencyId, shortlistId: iv.shortlistId,
        candidateId: iv.candidateId, d: arg, now });
      if (!start) return { ok: true, text: '✓' };
      return { ok: true, text: '✓', edit: T(Lc, 'ivx.cStartOk', { n: nm, d: dateOf(start, Lc) }) };
    }
    if (op === 'h0') return { ok: true, text: '', edit: T(Lc, 'ivx.cThinkOk') };
    if (op === 'hn') {
      const reason = ['experience', 'language', 'salary_ask', 'misrepresented', 'cand_refused', 'other'].includes(arg) ? arg : 'other';
      try {
        await require('./shortlist').setClientState({ agencyId: iv.agencyId, shortlistId: iv.shortlistId,
          clientId: iv.clientId, candidateId: iv.candidateId, state: 'not_fit', reason, appBase: appBase || undefined });
        return { ok: true, text: '✓', edit: T(Lc, 'ivx.cNotFitOk') };
      } catch (e) { return { ok: false, text: I18N.errText(Lc, e.message), alert: true }; }
    }
  }
  return { ok: false, text: '' };
}

/** Yangi vaqtlar (boshqa vaqt / o'tib ketgan / band) */
async function reoffer(iv, client, cand, now, again, { quiet = false } = {}) {
  const busy = (await Interview.find({ clientId: iv.clientId, status: { $in: ['scheduled', 'confirmed'] }, at: { $gte: now }, id: { $ne: iv.id } }, 'at').lean()).map(x => x.at);
  const slots = makeSlots(prefsOf(client), now, busy);
  if (!slots.length) return false;
  const up = await Interview.findOneAndUpdate({ _id: iv._id, status: { $in: ACTIVE } },
    { $set: { status: 'offered', slots, at: null, scheduledAt: null, confirmedAt: null, offeredAt: now,
      offerRemindAt: null, r24At: null, r2At: null, warnAt: null, dayAt: null, nudgeAt: null, escalatedAt: null, onWayAt: null, 'eta.at': null, updatedAt: now } }, { new: true }).lean();
  if (!up) return false;
  const lang = langCa(cand);
  const sv = slotsView(up, client, lang, { again, now });
  if (quiet) return sv;
  await send(cand.tgChatId, sv.text, kb(sv.keyboard));
  return true;
}

/**
 * Mijoz "keldi"/"kelmadi" (botdan yoki Mini App'dan).
 * Kelmadi + nomzod "bordim" demagan — kredit qaytadi; "bordim" degan — conflict.
 */
async function clientSays(iv, came, { appBase = '', now = new Date(), fromBot = false } = {}) {
  const { client, cand } = await partiesOf(iv);
  const Lc = langCl(client);
  if (iv.clientSaid) return { ok: true, text: '✓' };             // allaqachon javob bergan
  if (!['scheduled', 'confirmed'].includes(iv.status) || !iv.at
    || (new Date(iv.at).getTime() > now.getTime() + 15 * MIN && !(came && iv.candSaid === 'went'))) {
    return { ok: false, text: T(Lc, 'ivx.cTooEarly'), alert: true };
  }
  const up = await Interview.findOneAndUpdate({ _id: iv._id, clientSaid: '' },
    { $set: { clientSaid: came ? 'came' : 'noshow', updatedAt: now } }, { new: true }).lean();
  if (!up) return { ok: true, text: '✓' };
  const res = await settle(up, appBase);
  const nm = clientNm(locked(up) ? await Interview.findById(up._id).lean() : up, cand, Lc);     // settle kreditni yechgan bo'lishi mumkin
  if (came) {
    await require('./vip').countCame({ agencyId: iv.agencyId, clientId: iv.clientId, shortlistId: iv.shortlistId, candidateId: iv.candidateId });
    return { ok: true, text: '✓', edit: T(Lc, 'ivx.cHireQ', { n: nm }), keyboard: [
      [{ text: T(Lc, 'ivx.cHireYes'), callback_data: cb('h1', up) }, { text: T(Lc, 'ivx.cHireThink'), callback_data: cb('h0', up) }],
      [{ text: T(Lc, 'ivx.cNoExp'), callback_data: cb('hn', up, 'experience') }, { text: T(Lc, 'ivx.cNoSalary'), callback_data: cb('hn', up, 'salary_ask') }],
      [{ text: T(Lc, 'ivx.cNoFake'), callback_data: cb('hn', up, 'misrepresented') }, { text: T(Lc, 'ivx.cNoRefused'), callback_data: cb('hn', up, 'cand_refused') }],
      [{ text: T(Lc, 'ivx.cNoOther'), callback_data: cb('hn', up, 'other') }]
    ], status: 'done' };
  }
  return { ok: true, text: '✓', edit: T(Lc, res === 'conflict' ? 'ivx.cConflict' : 'ivx.cNoShowOk', { n: nm }), status: res };
}

/**
 * Mijoz holat menyusidan "Suhbatga keldi" (2026-12-04, Anas: "tasdiq bosmasdan kelib olgan — o'zim belgilay olay").
 * clientSays dan farqi: vaqt tanlanmagan (offered), javobsiz, muddati o'tgan, "kelmadi" deb belgilangan suhbat
 * ham "keldi" bo'ladi; suhbat yozuvi bo'lmasa (telefonda kelishilgan) — tanlov elementi "suhbat"ga o'tadi.
 * Kredit "kelmadi" uchun qaytgan bo'lsa — qayta yechilmaydi, agentlikka xabar (ziddiyat qoidasi bilan bir xil).
 */
async function markCame({ agencyId, clientId, shortlistId, candidateId, now = new Date() }) {
  const { sl: sl0, it } = await itemOf(agencyId, shortlistId, candidateId, clientId);
  if (!it) throw new Error('Nomzod topilmadi');
  if (it.state === 'hired' || it.state === 'not_fit') throw new Error('Qaror allaqachon qabul qilingan');
  let opened = ['revealed', 'interview'].includes(it.state) || (it.state === 'refunded' && contactView.REINVITE.includes(it.reason));
  if (!opened) {
    // Kechiktirilgan chaqiruv (kontakt hali yopiq): "keldi" = qabul — kredit yechiladi, keyin odatdagidek
    const div = await Interview.findOne({ agencyId, clientId, shortlistId, candidateId, deferred: true, chargedAt: null,
      status: { $ne: 'cancelled' } }).sort({ createdAt: -1 }).lean();
    if (div) {
      const ch = await chargeDeferred(div);
      if (!ch.ok) throw Object.assign(new Error('Balansda nomzod qolmadi — tarifni to\'ldiring'), { noCredits: true });
      opened = true;
    }
  }
  if (!opened) throw new Error('Bu nomzod uchun hali kontakt ochilmagan');
  const iv = await Interview.findOne({ agencyId, clientId, shortlistId, candidateId, status: { $ne: 'cancelled' } })
    .sort({ createdAt: -1 }).lean();
  let at = now;
  if (iv && iv.status !== 'done') {
    at = iv.at && new Date(iv.at) < now ? iv.at : now;
    await Interview.updateOne({ _id: iv._id }, { $set: { status: 'done', clientSaid: 'came', at, updatedAt: now } });
    if (iv.refundedAt) {
      const { client, cand } = await partiesOf(iv);
      await adminSay(agencyId, `⚠️ ${client.name}: ${candName(cand)} — avval «kelmadi» (kredit qaytgan), endi «suhbatga keldi» deb belgiladi. Ishga olsa — kredit yana yechiladi.`);
    }
  } else if (iv) at = iv.at || now;
  await markItem({ agencyId, shortlistId, candidateId }, at);
  await require('./vip').countCame({ agencyId, clientId: clientId || (sl0 && sl0.clientId), shortlistId, candidateId });
  return { ok: true, at };
}

/**
 * Agentlik suhbat natijasini yozadi (2026-12-22, panel "Suhbatlar" -> "Natija kerak"): mijoz javob bermagan yoki ikki tomon
 * ikki xil aytgan (conflict). Keldi — mijoz "keldi" degandek; kelmadi — suhbat yopiladi, kredit qaytadi (qaytmagan bo'lsa).
 */
async function agencyResult({ agencyId, id, came, appBase = '', now = new Date() }) {
  const iv = await Interview.findOne({ agencyId, id }).lean();
  if (!iv) throw new Error('Suhbat topilmadi');
  if (!iv.at || new Date(iv.at) > now) throw new Error('Suhbat vaqti hali kelmagan');
  if (iv.status !== 'conflict' && !(['scheduled', 'confirmed'].includes(iv.status) && !iv.clientSaid)) throw new Error('Bu suhbat natijasi allaqachon yozilgan');
  if (iv.status === 'conflict' && !came) {
    const up = await Interview.findOneAndUpdate({ _id: iv._id, status: 'conflict' }, { $set: { status: 'noshow', updatedAt: now } }, { new: true }).lean();
    if (!up) throw new Error('Bu suhbat natijasi allaqachon yozilgan');
    if (!iv.refundedAt) await refundNoShow(up, 'agentlik tekshirdi — suhbatga kelmagan');
    return { ok: true, status: 'noshow', refunded: true };
  }
  if (came) {
    await markCame({ agencyId, clientId: iv.clientId, shortlistId: iv.shortlistId, candidateId: iv.candidateId, now });
    return { ok: true, status: 'done', refunded: !!iv.refundedAt };
  }
  const r = await clientSays(iv, false, { appBase, now });
  if (!r.ok) throw new Error(r.text);
  return { ok: true, status: r.status || 'noshow', refunded: r.status === 'noshow' };
}

/** Ikki tomon javobidan natija. Takror xavfsiz. */
async function settle(iv, appBase = '') {
  const { client, cand } = await partiesOf(iv);
  if (iv.clientSaid === 'came' || (iv.candSaid === 'went' && !iv.clientSaid)) {
    if (iv.clientSaid === 'came') await Interview.updateOne({ _id: iv._id, status: { $in: ['scheduled', 'confirmed', 'noshow'] } }, { $set: { status: 'done', updatedAt: new Date() } });
    // Tasdiqlamasdan kelgan (kechiktirilgan, hali yechilmagan) — keldi = qabul qildi, kredit shu yerda
    const ch = await chargeDeferred(iv, appBase);
    if (ch.charged) await markItem(iv, iv.at || new Date());
    return 'done';
  }
  if (iv.clientSaid === 'noshow' && iv.candSaid === 'went') {
    const up = await Interview.findOneAndUpdate({ _id: iv._id, status: { $ne: 'conflict' } }, { $set: { status: 'conflict', updatedAt: new Date() } });
    // Kredit mijoz «kelmadi» deganda qaytgan bo'lishi mumkin — xabar HAQIQIY holatni aytadi
    if (up) await adminSay(iv.agencyId, `⚠️ ${client.name}: «${candName(cand)} kelmadi» dedi, nomzod esa «bordim» dedi. ` +
      (iv.refundedAt ? 'Kredit mijozga QAYTARILGAN — nomzod rost aytgan bo\'lsa, panelda kreditni qayta yeching.' : 'Kredit qaytmadi — tekshiring.'));
    return 'conflict';
  }
  if (iv.clientSaid === 'noshow' || iv.candSaid === 'missed') {
    await Interview.updateOne({ _id: iv._id }, { $set: { status: 'noshow', updatedAt: new Date() } });
    if (iv.refundedAt) return 'noshow';
    const r = await refundNoShow(iv, iv.candSaid === 'missed' ? 'nomzod bormaganini aytdi' : 'suhbatga kelmadi');
    if (r && iv.candSaid === 'missed' && !iv.clientSaid) {
      const Lc = langCl(client);
      await send(client.tgChatId, T(Lc, 'ivx.cNoShowCand', { n: clientNm(iv, cand, Lc) }), kb(cabBtn(Lc, appBase)));
    }
    return 'noshow';
  }
  return '';
}

// ── Rejali qism ──
async function claim(filter, set) {
  return Interview.findOneAndUpdate(filter, { $set: Object.assign({ updatedAt: new Date() }, set) }, { new: true }).lean();
}
const daytime = now => { const h = local(now).hh; return h >= 9 && h < 21; };

async function tick(now = new Date(), { appBase = process.env.APP_URL || '' } = {}) {
  const base = String(appBase || '').replace(/\/+$/, '');
  if (base) LAST_BASE = base;
  const out = { offerRemind: 0, expired: 0, nudge: 0, r24: 0, r2: 0, warn: 0, asked: 0, reasked: 0, escalated: 0 };
  const t = now.getTime();

  // 0. 3 soatda javob yo'q (vaqt tanlamadi / tasdiqlamadi) — jamoaga xabar (ko'rdi-ko'rmadi bilan), nomzod qo'ng'iroq
  //    navbatiga tushadi (callQueue.build). Bir marta.
  // Suhbat 24 soatdan yaqin bo'lsa — 1.5 soatda (kechki taklif ertalabki suhbatga qolmasin)
  for (const iv of await Interview.find({ status: { $in: ['offered', 'scheduled'] }, escalatedAt: null, confirmedAt: null,
    offeredAt: { $lte: new Date(t - ESC_SOON) }, $or: [{ at: null }, { at: { $gt: now } }] }).limit(50).lean()) {
    const soon = iv.at && new Date(iv.at).getTime() - t < 24 * H;
    if (!soon && new Date(iv.offeredAt).getTime() > t - ESC_AFTER) continue;
    const up = await claim({ _id: iv._id, escalatedAt: null }, { escalatedAt: now });
    if (!up) continue;
    const { client, cand } = await partiesOf(up);
    const ph = await Candidate.findOne({ restaurantId: up.agencyId, id: up.candidateId }, 'phone').lean();
    await adminSay(up.agencyId, `⏰ ${client.name}: ${candName(cand)} suhbat taklifiga 3 soatdan beri javob bermadi — ` +
      `${up.seenAt ? 'xabarni ko\'rgan' : 'tugmani bosmagan'}${up.at ? ' (suhbat: ' + whenOf(up.at, 'uz') + ')' : ''}. Qo'ng'iroq qiling${ph && ph.phone ? ': ' + ph.phone : ''}` +
      `\nPanel → Suhbatlar → Tasdiqlamagan: «Boradi / Bormaydi» deb belgilang.`);
    out.escalated++;
  }

  // 1. 24 soatda tanlamadi — yopiladi, kredit qaytadi. Eslatmadan OLDIN:
  //    aks holda eslatma eskirgan taklifni "yangilab" muddatni cho'zardi.
  for (const iv of await Interview.find({ status: 'offered', offeredAt: { $lte: new Date(t - 24 * H) } }).limit(50).lean()) {
    const up = await claim({ _id: iv._id, status: 'offered', offeredAt: { $lte: new Date(t - 24 * H) } }, { status: 'expired' });
    if (!up) continue;
    const { client, cand } = await partiesOf(up);
    const Lc = langCl(client);
    await send(client.tgChatId, T(Lc, 'ivx.cExpired', { n: clientNm(up, cand, Lc) }), kb(cabBtn(Lc, base)));
    await refundNoShow(up, 'vaqt tanlamadi (24 soat)');
    out.expired++;
  }

  // 2. Vaqt tanlamagan nomzodga bitta eslatma (4 soatdan keyin, qisqa taklifda — 2 soat; kunduzi).
  //    Muddat (offeredAt) o'zgarmaydi — 24 soat birinchi taklifdan sanaladi.
  if (daytime(now)) {
    for (const iv of await Interview.find({ status: 'offered', offerRemindAt: null,
      $or: [{ offeredAt: { $lte: new Date(t - 4 * H) } }, { viaApp: true, offeredAt: { $lte: new Date(t - 2 * H) } }] }).limit(50).lean()) {
      const up = await claim({ _id: iv._id, status: 'offered', offerRemindAt: null }, { offerRemindAt: now });
      if (!up) continue;
      const { client, cand } = await partiesOf(up);
      // Eskirgan vaqtlar bo'lsa — yangilari
      // Mijoz bergan vaqtlardan hali yaroqlisi bor — o'shalar (2026-12-22: bittasi o'tsa ham hammasi avtomat vaqtga almashardi)
      if (!up.slots.some(s => new Date(s).getTime() >= t + H)) await reoffer(up, client, cand, now, true);
      else if (reachable(cand)) { const sv = slotsView(up, client, langCa(cand), { again: true, now }); await send(cand.tgChatId, sv.text, kb(sv.keyboard)); }
      await Interview.updateOne({ _id: up._id }, { $set: { offerRemindAt: now, offeredAt: up.offeredAt } });
      out.offerRemind++;
    }
  }

  // 2b. Aniq vaqtga javob yo'q (2026-12-06): kunduzi, taklifdan 2 soat o'tib, suhbatga 3 soatdan ko'p qolgan bo'lsa — BITTA
  //     eslatma (ko'p taklif 17–22 soat oldin keladi — r24 ishlamaydi, aks holda keyingi xabar faqat 2 soat oldin edi)
  if (daytime(now)) {
    for (const iv of await Interview.find({ status: 'scheduled', confirmedAt: null, nudgeAt: null, deliverFail: { $ne: true },
      offeredAt: { $lte: new Date(t - 2 * H) }, at: { $gt: new Date(t + 3 * H) } }).limit(50).lean()) {
      const up = await claim({ _id: iv._id, nudgeAt: null, status: 'scheduled' }, { nudgeAt: now });
      if (!up) continue;
      const { client, cand } = await partiesOf(up);
      if (!reachable(cand)) continue;
      const L = langCa(cand);
      await send(cand.tgChatId, [T(L, 'ivx.kNudge', { c: client.name, w: whenOf(up.at, L) }), '', placeLines(up, client, L), '', T(L, 'ivx.kFixedQ')].join('\n'),
        kb(withMap([[{ text: T(L, 'ivx.kYes'), callback_data: cb('y', up) }, { text: T(L, 'ivx.kNo'), callback_data: cb('n', up) }]], up, L)));
      out.nudge++;
    }
  }

  // 3. Bir kun oldin (oldindan, kamida 25 soat avval belgilangan bo'lsa)
  for (const iv of await Interview.find({ status: { $in: ['scheduled', 'confirmed'] }, r24At: null,
    at: { $gt: new Date(t + 3 * H), $lte: new Date(t + 24 * H) } }).limit(50).lean()) {
    if (iv.scheduledAt && new Date(iv.at).getTime() - new Date(iv.scheduledAt).getTime() < 25 * H) {
      await Interview.updateOne({ _id: iv._id }, { $set: { r24At: now } });     // yaqinda belgilangan — kerak emas
      continue;
    }
    // Hozirgina "Javobingizni kutyapmiz" ketgan (2b) — shu daqiqada ikkinchi bir xil savol yuborilmaydi
    const fresh = !iv.confirmedAt && iv.nudgeAt && t - new Date(iv.nudgeAt).getTime() < 3 * H;
    const up = await claim({ _id: iv._id, r24At: null }, iv.confirmedAt || iv.nudgeAt ? { r24At: now } : { r24At: now, nudgeAt: now });
    if (!up || fresh) continue;
    const { client, cand } = await partiesOf(up);
    const L = langCa(cand);
    // Tasdiqlagan — qayta "Borasizmi?" so'ralmaydi (2026-12-06): eslatma va [Bora olmayman]
    const ok = up.status === 'confirmed';
    if (reachable(cand)) await send(cand.tgChatId, [T(L, ok ? 'ivx.kR24ok' : 'ivx.kR24', { w: whenOf(up.at, L) }), '', placeLines(up, client, L)].join('\n'),
      kb(withMap(ok ? [[{ text: T(L, 'ivx.kNo'), callback_data: cb('n', up) }]] : [[{ text: T(L, 'ivx.kYes'), callback_data: cb('y', up) }, { text: T(L, 'ivx.kNo'), callback_data: cb('n', up) }]], up, L)));
    if (reachable(cand)) await pin(cand, up, client);
    out.r24++;
  }

  // 3b. Ertalabki / kechki xabar (2026-12-22). Ko'p suhbat 17–22 soat oldin kelishiladi: bir kunlik eslatma o'tkazib
  //     yuboriladi va "Boraman" degan nomzod 2 soat qolguncha hech narsa eshitmasdi (tasdiqlagan 26 tadan 11 tasi kelmagan).
  //     Kunduzi, suhbatga 3–15 soat qolganda va oxirgi xabarga 5 soatdan oshganda — bitta savol, ikkita tugma.
  if (daytime(now)) {
    for (const iv of await Interview.find({ status: { $in: ['scheduled', 'confirmed'] }, dayAt: null, onWayAt: null, confirmedAt: { $ne: null },
      at: { $gt: new Date(t + 3 * H), $lte: new Date(t + 15 * H) } }).limit(50).lean()) {
      const lastAt = Math.max(...[iv.confirmedAt, iv.scheduledAt, iv.nudgeAt, iv.r24At].filter(Boolean).map(x => new Date(x).getTime()));
      if (t - lastAt < 5 * H) continue;
      const up = await claim({ _id: iv._id, dayAt: null, status: { $in: ['scheduled', 'confirmed'] } }, { dayAt: now });
      if (!up) continue;
      const { client, cand } = await partiesOf(up);
      if (!reachable(cand)) continue;
      const L = langCa(cand);
      await send(cand.tgChatId, [T(L, 'ivx.kDay', { w: whenOf(up.at, L) }), '', placeLines(up, client, L)].join('\n'),
        kb(withMap([[{ text: T(L, 'ivx.kYes'), callback_data: cb('y', up) }, { text: T(L, 'ivx.kNo'), callback_data: cb('n', up) }]], up, L)));
      out.day = (out.day || 0) + 1;
    }
  }

  // 4. 2 soat oldin
  for (const iv of await Interview.find({ status: { $in: ['scheduled', 'confirmed'] }, r2At: null,
    at: { $gt: now, $lte: new Date(t + 2 * H) } }).limit(50).lean()) {
    const up = await claim({ _id: iv._id, r2At: null }, { r2At: now });
    if (!up) continue;
    const { client, cand } = await partiesOf(up);
    const L = langCa(cand);
    const rows = up.status === 'confirmed'
      ? [[{ text: T(L, 'ivx.kOnWay'), callback_data: cb('w', up) }], [{ text: T(L, 'ivx.kNo'), callback_data: cb('n', up) }]]
      : [[{ text: T(L, 'ivx.kYes'), callback_data: cb('y', up) }, { text: T(L, 'ivx.kNo'), callback_data: cb('n', up) }]];
    if (reachable(cand)) await send(cand.tgChatId, [T(L, 'ivx.kR2', { t: timeOf(up.at) }) + chiqish(up, cand, L), '', placeLines(up, client, L)].join('\n'), kb(withMap(rows, up, L)));
    if (reachable(cand)) await pin(cand, up, client);
    out.r2++;
  }

  // 5. Nomzod tasdiqlamagan — mijozga ERTA ogohlantirish (2026-12-07; boshqasini chaqirishga vaqt qolsin). Qo'ng'iroqni jamoa
  //    qiladi: telefon mijozga ishga olingandagina ochiladi (2026-12-23). O'lchov (30 kun): "Boraman" bosmaganlarning 75% kelmagan.
  //    Kunduzi, suhbatga ≤15 soat qolganda (kechki taklif -> o'sha kechqurun, tushdan keyingi suhbat -> ertalab), taklifdan 2 soat o'tib
  for (const iv of daytime(now) ? await Interview.find({ status: 'scheduled', confirmedAt: null, warnAt: null,
    offeredAt: { $lte: new Date(t - 2 * H) }, at: { $gt: now, $lte: new Date(t + 15 * H) } }).limit(50).lean() : []) {
    const up = await claim({ _id: iv._id, status: 'scheduled', warnAt: null }, { warnAt: now });
    if (!up) continue;
    const { client, cand } = await partiesOf(up);
    const ph = await Candidate.findOne({ restaurantId: up.agencyId, id: up.candidateId }, 'phone').lean();
    const phone = (ph && ph.phone) || '';
    const Lc = langCl(client);
    await send(client.tgChatId, T(Lc, 'ivx.cWarn2b', { n: clientNm(up, cand, Lc), w: whenOf(up.at, Lc) }));   // telefonsiz: qo'ng'iroqni jamoa qiladi
    await adminSay(up.agencyId, `⚠️ ${client.name}: ${candName(cand)} — suhbat ${whenOf(up.at, 'uz')}, hali TASDIQLAMADI. Qo'ng'iroq qiling${phone ? ': ' + phone : ''}`);
    out.warn++;
  }

  // 6. Suhbatdan 1 soat keyin — ikki tomondan "keldimi?" (kunduzi: kechki suhbat — ertalab so'raladi)
  for (const iv of daytime(now) ? await Interview.find({ status: { $in: ['scheduled', 'confirmed'] }, askedAt: null,
    at: { $lte: new Date(t - H) } }).limit(50).lean() : []) {
    const up = await claim({ _id: iv._id, askedAt: null }, { askedAt: now });
    if (!up) continue;
    const { client, cand } = await partiesOf(up);
    const Lc = langCl(client), Lk = langCa(cand), nm = clientNm(up, cand, Lc);
    // Avval filial rahbari; u javob bermasa, ertasi kuni (7-qadam) kompaniya rahbaridan so'raladi
    if (!up.clientSaid && !await require('./hrBranch').askCame(client, up, nm, { now })) await send(client.tgChatId, T(Lc, 'ivx.cAsk', { n: nm, w: whenOf(up.at, Lc) }),
      kb([[{ text: T(Lc, 'ivx.cCame'), callback_data: cb('cc', up) }, { text: T(Lc, 'ivx.cNoShow'), callback_data: cb('cn', up) }]]));
    if (reachable(cand) && !up.candSaid) await send(cand.tgChatId, T(Lk, 'ivx.kAsk', { c: client.name }),
      kb([[{ text: T(Lk, 'ivx.kWent'), callback_data: cb('kg', up) }, { text: T(Lk, 'ivx.kMissed'), callback_data: cb('km', up) }]]));
    out.asked++;
  }

  // 7. Mijoz javob bermadi — ertasi kuni bir marta qayta (kunduzi)
  if (daytime(now)) {
    for (const iv of await Interview.find({ status: { $in: ['scheduled', 'confirmed'] }, clientSaid: '', reaskAt: null,
      askedAt: { $lte: new Date(t - 20 * H) } }).limit(50).lean()) {
      const up = await claim({ _id: iv._id, clientSaid: '', reaskAt: null }, { reaskAt: now });
      if (!up) continue;
      const { client, cand } = await partiesOf(up);
      const Lc = langCl(client);
      await send(client.tgChatId, T(Lc, 'ivx.cAsk', { n: clientNm(up, cand, Lc), w: whenOf(up.at, Lc) }),
        kb([[{ text: T(Lc, 'ivx.cCame'), callback_data: cb('cc', up) }, { text: T(Lc, 'ivx.cNoShow'), callback_data: cb('cn', up) }]]));
      out.reasked++;
    }
  }

  // 8. Yiqilgan kredit qaytarish (tarmoq, tranzaksiya to'qnashuvi) — qayta urinish, ko'pi bilan 3 marta.
  //    "Kelmagan nomzod uchun to'lamaysiz" va'dasi bir martalik xato bilan buzilmasin.
  for (const iv of await Interview.find({ status: { $in: ['expired', 'noshow', 'declined'] }, refundedAt: null,
    refundTries: { $gt: 0, $lt: 3 }, updatedAt: { $gte: new Date(t - 7 * 24 * H) } }).limit(20).lean()) {
    await refundNoShow(iv, 'qayta urinish');
  }

  // 10. Keldi, mijoz 3 kun qaror bermadi (tanlovda hali "suhbat") yoki "olmadim" dedi — nomzoddan bir marta "ishga olishdimi?" (kunduzi)
  if (daytime(now)) {
    for (const iv of await Interview.find({ status: 'done', hireAskAt: null, at: { $lte: new Date(t - 3 * 24 * H), $gte: new Date(t - 14 * 24 * H) } }).limit(30).lean()) {
      const { it } = await itemOf(iv.agencyId, iv.shortlistId, iv.candidateId);
      const up = await claim({ _id: iv._id, hireAskAt: null }, { hireAskAt: now });
      // "Olmadim" degan, krediti qaytgan (phoneClosed) — nomzoddan ham so'raladi: yashirib olish shu bilan bilinadi
      if (!up || !it || !(it.state === 'interview' || (it.state === 'not_fit' && it.phoneClosed && it.reason !== 'no_show'))) continue;
      const { client, cand } = await partiesOf(up);
      if (!reachable(cand)) continue;
      const L = langCa(cand);
      await send(cand.tgChatId, T(L, 'ivx.kHireQ', { c: client.name }),
        kb([[{ text: T(L, 'ivx.kHireYes'), callback_data: cb('hy', up) }, { text: T(L, 'ivx.kHireNo'), callback_data: cb('hz', up) }]]));
      out.hireAsk = (out.hireAsk || 0) + 1;
    }
  }

  // 9. Nomzod qabul qildi, lekin balans yetmay kredit yechilmagan (chargeDeferred) — mijoz to'ldirgan bo'lsa yechiladi.
  //    Soatiga bir urinish, ko'pi bilan 48 marta (2 kun); kontakt shungacha yopiq.
  out.charged = 0;
  for (const iv of await Interview.find({ deferred: true, chargedAt: null, chargeTries: { $gt: 0, $lt: 48 },
    status: { $in: ['scheduled', 'confirmed', 'done'] }, $or: [{ chargeTryAt: null }, { chargeTryAt: { $lte: new Date(t - H) } }] }).limit(20).lean()) {
    if (iv.status === 'scheduled' && !iv.confirmedAt && iv.mode === 'fixed') continue;   // hali qabul qilinmagan
    const won = await claim({ _id: iv._id, chargedAt: null, chargeTryAt: iv.chargeTryAt || null }, { chargeTryAt: now });
    if (!won) continue;
    const ch = await chargeDeferred(won, base);
    if (ch.charged) {
      await markItem(iv, iv.at || now);
      const { client, cand } = await partiesOf(iv);
      const Lc = langCl(client);
      await send(client.tgChatId, T(Lc, 'ivx.cCharged', { n: candName(cand) }),
        kb(cabBtn(Lc, base)));
      out.charged++;
    }
  }
  return out;
}

// ── Mini App uchun ko'rinish ──
function view(iv) {
  if (!iv) return null;
  return { id: iv.id, status: iv.status, mode: iv.mode, at: iv.at, offeredAt: iv.offeredAt || iv.createdAt || null, slots: (iv.slots || []).length,
    deliveredAt: iv.deliveredAt || null, deliverFail: !!iv.deliverFail, seenAt: iv.seenAt || null, escalatedAt: iv.escalatedAt || null,
    confirmed: !!iv.confirmedAt, onWay: !!iv.onWayAt, clientSaid: iv.clientSaid || '', candSaid: iv.candSaid || '',
    // Kim yo'lda (services/yol): mijozga faqat taxminiy yetish vaqti va suhbat joyi (o'z filiali) — nomzodning joyi emas
    eta: iv.eta && iv.eta.at ? { at: iv.eta.at } : null, placeName: iv.placeName || '', geo: iv.geo && iv.geo.lat != null ? { lat: iv.geo.lat, lng: iv.geo.lng } : null,
    refunded: !!iv.refundedAt, address: iv.address || '', workName: iv.workName || '', workKind: iv.workKind || '',
    // Kechiktirilgan, hali yechilmagan: nomzod qabul qilmagan (kontakt yopiq, kredit band) — Mini App "javob kutilmoqda"
    pendingCharge: !!iv.deferred && !iv.chargedAt, chargeError: iv.deferred && !iv.chargedAt ? (iv.chargeError || '') : '',
    canAnswer: ['scheduled', 'confirmed'].includes(iv.status) && !iv.clientSaid && !!iv.at && (iv.candSaid === 'went' || new Date(iv.at).getTime() <= Date.now() + 15 * MIN) };
}

/** Tanlov elementlari uchun oxirgi suhbatlar: { "<shortlistId>:<candidateId>": view } */
async function latestFor(agencyId, clientId, pairs) {
  if (!pairs.length) return {};
  const rows = await Interview.find({ agencyId, clientId, shortlistId: { $in: [...new Set(pairs.map(p => p[0]))] },
    status: { $ne: 'cancelled' } }).sort({ createdAt: -1 }).lean();
  const out = {};
  for (const r of rows) { const k = r.shortlistId + ':' + r.candidateId; if (!out[k]) out[k] = view(r); }
  return out;
}

/** Nomzod botga yozdi: "bora olmayman", "vaqtni o'zgartiray" — hozirgi suhbat to'liq ko'rinishi (tugmalari bilan) */
async function showCurrent({ agencyId, candidateId, now = new Date() }) {
  const iv = await currentOf(agencyId, candidateId, now);
  if (!iv) return false;
  const { client, cand } = await partiesOf(iv);
  if (!reachable(cand)) return false;
  const fv = fullView(iv, client, langCa(cand), now);
  if (!fv) return false;
  await send(cand.tgChatId, fv.text, kb(fv.keyboard));
  return true;
}
const currentOf = (agencyId, candidateId, now = new Date()) => Interview.findOne({ agencyId, candidateId, status: { $in: ACTIVE }, candSaid: '',
  $or: [{ at: null }, { at: { $gt: new Date(now.getTime() - H) } }] }).sort({ at: 1, createdAt: -1 }).lean();

module.exports = { timeOf, adminSay, showCurrent, currentOf, whenOf, pin, offer, agencySchedule, agencyAnswer, agencyResult, remindNow, reask, lastMsg, kelish, cancel, handleCallback, clientSays, markCame, tick, makeSlots, cleanPrefs, prefsOf, latestFor, view,
  chargeDeferred,
  reachable, mapUrl, CB_RE, DEFAULT_PREFS, DURS, ACTIVE };
