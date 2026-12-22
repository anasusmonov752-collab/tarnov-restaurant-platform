// ── VAKANSIYA HALI OCHIQMI? (2026-12-17) ────────────────────────
// Nomzodlar ro'yxati 14 kundan eski tasdiqlangan vakansiyani ko'rsatmaydi (vacancy.STALE_DAYS) — soxta/eskirgan e'lon
// qolmasin. Lekin mijozga hech kim aytmasdi: 2026-12-17 Tarnovning 5 vakansiyasi jim yashirindi. Endi yashirinishga
// 2 kun qolganda (yoki allaqachon yashiringan bo'lsa) mijozga BITTA xabar: "Hali odam kerakmi?" — [✅ Ha, ochiq] [❌ Yopish].
// Tashqi manba vakansiyalari (source 'ext') — manbaning o'zi har kuni tekshiriladi (extVacancies.refreshTick), so'ralmaydi.
// Potensial (agentlik boshqaradigan) va sinov mijozlar, botga ulanmagan mijoz — so'ralmaydi (agentlik paneli "staleJobs").
// Tugmalar: vk:y:<id> | vk:n:<id> (routes/telegram SVC jadvali).

const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const Restaurant = require('../models/Restaurant');
const tg = require('./telegram');
const I18N = require('../../public/js/th-i18n');
const vac = require('./vacancy');

const DAY = 864e5, H = 3600e3;
const WARN_DAYS = 2;                       // yashirinishdan necha kun oldin so'raladi
const T = (lang, k, v) => I18N.t(lang, k, v);
const langOf = c => I18N.resolve(c && c.lang, c && c.tgLang);
const daytime = now => { const h = (now.getUTCHours() + 5) % 24; return h >= 10 && h < 19; };

const adminOf = async agencyId => { const a = await Restaurant.findOne({ id: agencyId }, 'telegram').lean(); return String((a && a.telegram && a.telegram.adminChatId) || ''); };

/** Kunduzi: muddati yaqinlashgan / o'tgan, shu tasdiqdan keyin hali so'ralmagan vakansiyalar — mijozga bitta xabar */
async function tick(now = new Date(), { appBase = process.env.APP_URL || '' } = {}) {
  const out = { asked: 0 };
  if (!daytime(now)) return out;
  const edge = new Date(now.getTime() - (vac.STALE_DAYS - WARN_DAYS) * DAY);
  const rows = await Vacancy.find({ status: 'open', listed: { $ne: false }, isTest: { $ne: true }, source: { $ne: 'ext' },
    confirmedAt: { $lte: edge, $gte: new Date(now.getTime() - 60 * DAY) } }, 'id agencyId clientId title role shift ru confirmedAt staleAskAt').limit(100).lean();
  for (const v of rows) {
    if (v.staleAskAt && new Date(v.staleAskAt) > new Date(v.confirmedAt)) continue;        // shu tasdiq davrida so'ralgan
    const c = await Client.findOne({ agencyId: v.agencyId, id: v.clientId }, 'id name tgChatId lang tgLang managed isTest status').lean();
    // Belgini avval qo'yamiz (atomik) — mijoz ulanmagan bo'lsa ham qayta-qayta tekshirilmasin
    const won = await Vacancy.findOneAndUpdate({ _id: v._id, staleAskAt: v.staleAskAt || null }, { $set: { staleAskAt: now } });
    if (!won || !c || c.isTest || c.managed || c.status !== 'active') continue;
    // Mijoz botga ulanmagan (2026-12-22: Tarnov — savol hech kimga bormay, vakansiyalar jim yashirinardi) — agentlik adminidan so'raladi
    const to = c.tgChatId || await adminOf(v.agencyId);
    if (!to) continue;
    const L = langOf(c);
    const hidden = now.getTime() - new Date(v.confirmedAt).getTime() > vac.STALE_DAYS * DAY;
    const left = Math.max(1, Math.ceil((new Date(v.confirmedAt).getTime() + vac.STALE_DAYS * DAY - now.getTime()) / DAY));
    const text = (c.tgChatId ? '' : `${c.name}\n`) + T(L, hidden ? 'vk.hidden' : 'vk.soon', { v: vac.titleFor(v, L), d: left });
    const r = await tg.sendMessage(tg.platformToken(), to, text, { reply_markup: { inline_keyboard: [[
      { text: T(L, 'vk.yes'), callback_data: 'vk:y:' + v.id }, { text: T(L, 'vk.no'), callback_data: 'vk:n:' + v.id }]] } })
      .catch(e => { console.error('[VK] xabar ketmadi:', e.message); return null; });
    if (r) out.asked++;
  }
  return out;
}

const CB_RE = /^vk:([yn]):([0-9a-f-]{36})$/;
/** Bot tugmasi: y — tasdiqlandi (yana 14 kun ko'rinadi), n — yopildi (arizachilarga odatdagi "o'rin yopildi") */
async function handleCallback({ data, chatId, appBase = '' }) {
  const m = CB_RE.exec(String(data || ''));
  if (!m) return { ok: false, text: '' };
  const [, op, id] = m;
  const v = await Vacancy.findOne({ id }).lean();
  const c = v && await Client.findOne({ agencyId: v.agencyId, id: v.clientId }).lean();
  const mine = v && c && (Client.chatsOf(c).includes(String(chatId)) || String(chatId) === await adminOf(v.agencyId));
  if (!mine) return { ok: false, text: 'Topilmadi / Не найдено', alert: true };
  const L = langOf(c), title = vac.titleFor(v, L);
  const now = new Date();
  if (v.status === 'closed') return { ok: true, text: '✓', edit: T(L, 'vk.closedOk', { v: title }) };
  if (op === 'y') {
    await Vacancy.updateOne({ _id: v._id }, { $set: { confirmedAt: now, updatedAt: now } });
    return { ok: true, text: '✓', edit: T(L, 'vk.yesOk', { v: title, d: vac.STALE_DAYS }) };
  }
  await Vacancy.updateOne({ _id: v._id }, { $set: { status: 'closed', closedAt: now, updatedAt: now } });
  await require('./appLife').closeForVacancy(v.agencyId, v, { appBase: appBase || process.env.APP_URL || '' }).catch(e => console.error('[VK] yopish:', e.message));
  return { ok: true, text: '✓', edit: T(L, 'vk.closedOk', { v: title }) };
}

module.exports = { tick, handleCallback, CB_RE, WARN_DAYS };
