// ── VAKANSIYA KANALGA O'ZI CHIQADI + MOS NOMZODLARGA XABAR ──
// Anas e'lonni qo'lda tashlamasin. Vakansiya e'lon qilinsa (ochiq, listed,
// sinov emas) bot uni agentlik kanaliga (Restaurant.telegram.jobChannel)
// anketa havolasi bilan joylaydi — havola v_<uuid>_vakuz: nomzod anketani
// to'ldirsa, ariza shu vakansiyaga tushadi (services/survey). Shu bilan birga
// bazadagi mos nomzodlarga (Telegramdagi, ish qidirayotgan, shu lavozim)
// bot o'zi "sizga mos ish" deb yozadi.
//
// Qoidalar:
//   - Restoran nomi postda YO'Q (forCandidate kabi) — vositachilik saqlanadi.
//   - Avtomatik faqat kanal sozlangandan keyingi vakansiyalar (jobChannelSince):
//     eski 33 ta import bir zumda kanalni to'ldirmasin. Eskilari — paneldan qo'lda.
//   - Kunduzi (09-21), bir tick'da 3 tagacha (kanal "spam" bo'lmasin).
//   - Vakansiya yopilsa / e'londan olinsa — postga "Yopildi", tugma olinadi.
//   - Nomzodga 20 soatda ko'pi bilan bitta xabar, "🔕 kerak emas" tugmasi.
// Rejali qism — tick() (server.js taymeri). Takror xavfsiz: atomik bayroqlar.

const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const Application = require('../models/Application');
const Restaurant = require('../models/Restaurant');
const tg = require('./telegram');
const vac = require('./vacancy');
const matchScore = require('./matchScore');
const { guessRole } = require('../data/roles');
const I18N = require('../../public/js/th-i18n');

const H = 3600e3;
const PER_TICK = 3;
const ALERT_MAX = 40, ALERT_GAP = 20 * H, ALERT_MIN_SCORE = 55;
const T = (lang, k, v) => I18N.t(lang, k, v);
const html = s => String(s == null ? '' : s).replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
const daytime = now => { const h = (now.getUTCHours() + 5) % 24; return h >= 9 && h < 21; };

/** Kanal: panel sozlamasi, bo'lmasa JOB_CHANNEL muhit o'zgaruvchisi */
const channelOf = ag => String((ag && ag.telegram && ag.telegram.jobChannel) || process.env.JOB_CHANNEL || '').trim();

/** "@kanal", "t.me/kanal", "https://t.me/kanal", "-100…" -> chat_id */
function normChannel(s) {
  const t = String(s || '').trim();
  if (/^-100\d{6,}$/.test(t)) return t;
  const m = /^(?:https?:\/\/)?(?:t\.me\/|@)?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(t);
  return m ? '@' + m[1] : '';
}

/** Bot kanalda post qila oladimi? @returns {ok, chatId, title, username, error} */
async function checkChannel(input) {
  const chat = normChannel(input);
  if (!chat) return { ok: false, error: 'Kanal manzili noto\'g\'ri: @kanal yoki t.me/kanal' };
  const token = tg.platformToken();
  try {
    const [c, me] = await Promise.all([tg.getChat(token, chat), tg.getMe(token)]);
    const m = await tg.getChatMember(token, c.id, me.id);
    const canPost = m && (m.status === 'creator' || (m.status === 'administrator' && (c.type !== 'channel' || m.can_post_messages)));
    return { ok: !!canPost, chatId: c.username ? '@' + c.username : String(c.id), title: c.title || '', username: c.username || '',
      error: canPost ? '' : 'Bot kanalda "Xabar joylash" huquqli admin emas' };
  } catch (e) {
    return { ok: false, error: 'Kanal topilmadi yoki bot unga qo\'shilmagan' };
  }
}

/** Post matni (HTML) — o'zbekcha, restoran nomisiz */
function postText(v, client, { closed = false, employerOk = false } = {}) {
  const c = vac.forCandidate(v, client, 'uz');
  const where = [c.where || 'Toshkent', c.landmark].filter(Boolean).join(' · ');
  const head = [closed ? '❌ <b>YOPILDI</b>' : '', `<b>${html(c.title)}</b>`,
    [c.employer, c.venue].filter(Boolean).map(html).join(' · ')];
  // Tartib — nomzod savoli tartibida (docs/auditoriya.md): avval qancha to'laydi, keyin qayerda
  const facts = [
    `💰 ${html(c.salaryText || T('uz', 'cb.noSal'))}${c.payoutText ? ' · ' + html(c.payoutText) : ''}`,
    `📍 ${html(where)}`,
    c.schedule || c.shift ? `🕒 ${html([c.schedule, c.shift ? T('uz', 'shift.' + c.shift) : ''].filter(Boolean).join(' · '))}` : '',
    (c.perkLabels || []).length ? `✅ ${html(c.perkLabels.join(' · '))}` : '',
    // Ish beruvchi reytingi (services/employerRating)
    employerOk ? T('uz', 'er.badgePost') : ''
  ];
  const list = (title, xs) => (xs || []).length ? `<b>${title}:</b>\n` + xs.slice(0, 3).map(d => '• ' + html(d)).join('\n') : '';
  return [
    head.filter(Boolean).join('\n'),
    facts.filter(Boolean).join('\n'),
    c.hook ? html(c.hook) : '',
    list('Vazifalar', c.duties),
    list('Talablar', c.requirements),
    closed ? T('uz', 'jp.closedNote') : T('uz', 'jp.howTo')
  ].filter(Boolean).join('\n\n');
}

async function botLink(v) {
  const bot = (await tg.platformUsername().catch(() => '')) || 'TalentHubUzBot';
  return `https://t.me/${bot}?start=v_${v.id}_vakuz`;
}

/**
 * Kanalga joylash (tick yoki paneldagi "Kanalga joylash" — u vaqt/sozlamaga qaramaydi).
 * @returns {{ ok, url?, already?, alerted?, error? }}
 */
async function post(v, { appBase = process.env.APP_URL || '', now = new Date() } = {}) {
  const ag = await Restaurant.findOne({ id: v.agencyId }, 'telegram').lean();
  const chat = normChannel(channelOf(ag));
  if (!chat) return { ok: false, error: 'Kanal sozlanmagan' };
  if (v.status !== 'open' || v.listed === false) return { ok: false, error: 'Vakansiya ochiq va e\'lon qilingan bo\'lishi kerak' };
  if (v.isTest) return { ok: false, error: 'Sinov vakansiyasi kanalga chiqmaydi' };

  // Band qilamiz — ikki tick bir vakansiyani ikki marta joylamasin
  const claimed = await Vacancy.findOneAndUpdate(
    { agencyId: v.agencyId, id: v.id, 'channelPost.postedAt': null },
    { $set: { 'channelPost.postedAt': now, 'channelPost.chatId': chat } }, { new: true }).lean();
  if (!claimed) return { ok: true, already: true, url: (v.channelPost || {}).url || '' };

  const client = await Client.findOne({ agencyId: v.agencyId, id: v.clientId }).lean();
  const rating = (await require('./employerRating').forClients(v.agencyId, [v.clientId]))[v.clientId];
  let msg;
  try {
    msg = await tg.sendMessage(tg.platformToken(), chat, postText(claimed, client, { employerOk: !!(rating && rating.ok) }), {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{ text: T('uz', 'jp.btn'), url: await botLink(claimed) }]] }
    });
  } catch (e) {
    // Joylanmadi — bayroq qaytadi, lekin avtomatik qayta urinish 6 soatdan keyin (tick):
    // bot kanal admini bo'lmasa har 2 daqiqada bir xil 3 ta vakansiya urinib, qolganlarini
    // to'sib qo'yardi. Agentlikka bir marta xabar.
    const first = !(v.channelPost && v.channelPost.failedAt);
    await Vacancy.updateOne({ agencyId: v.agencyId, id: v.id },
      { $set: { 'channelPost.postedAt': null, 'channelPost.failedAt': now, 'channelPost.error': String(e.message || '').slice(0, 200) } });
    console.error('[JP] kanalga chiqmadi:', e.message);
    if (first && e.fatal) {
      const ag = await Restaurant.findOne({ id: v.agencyId }, 'telegram').lean();
      const adm = ag && ag.telegram && ag.telegram.adminChatId;
      if (adm) await tg.sendMessage(tg.platformToken(), adm,
        `⚠️ Kanalga e'lon chiqmadi: ${v.title}\n${e.message}\n\nBot kanalda admin ekanini tekshiring (panel → Vakansiyalar → Kanal).`).catch(() => {});
    }
    return { ok: false, error: 'Kanalga joylab bo\'lmadi: ' + e.message };
  }
  // Post KANALDA — bundan keyingi xato bayroqni qaytarmaydi (aks holda e'lon ikki marta chiqardi)
  try {
    const username = msg && msg.chat && msg.chat.username;
    const url = username ? `https://t.me/${username}/${msg.message_id}` : '';
    await Vacancy.updateOne({ agencyId: v.agencyId, id: v.id },
      { $set: { 'channelPost.messageId': msg.message_id, 'channelPost.url': url, 'channelPost.chatId': String((msg.chat && msg.chat.id) || chat),
                'channelPost.failedAt': null, 'channelPost.error': '' } });

    const alerted = await alertCandidates(claimed, { appBase, now });
    // Mijozga — vakansiyasi kanalga chiqdi va nechta nomzodga yozildi
    if (client && client.tgChatId && client.status === 'active' && !client.isTest) {
      const L = I18N.resolve(client.lang, client.tgLang);
      await tg.sendMessage(tg.platformToken(), client.tgChatId,
        T(L, 'jp.clientPosted', { v: vac.titleFor(claimed, L), n: alerted }),
        url ? { reply_markup: { inline_keyboard: [[{ text: T(L, 'jp.clientSee'), url }]] } } : {}).catch(() => {});
    }
    return { ok: true, url, alerted };
  } catch (e) {
    console.error('[JP] e\'londan keyingi qadam:', e.message);
    return { ok: true, url: '', alerted: 0 };
  }
}

/** Yopilgan / e'londan olingan vakansiya posti — "Yopildi", tugmasiz */
async function markClosed(v) {
  const cp = v.channelPost || {};
  if (!cp.messageId || cp.closedAt) return false;
  const up = await Vacancy.findOneAndUpdate({ agencyId: v.agencyId, id: v.id, 'channelPost.closedAt': null },
    { $set: { 'channelPost.closedAt': new Date() } }, { new: true }).lean();
  if (!up) return false;
  const client = await Client.findOne({ agencyId: v.agencyId, id: v.clientId }).lean();
  await tg.editMessageText(tg.platformToken(), cp.chatId, cp.messageId, postText(up, client, { closed: true }), { parse_mode: 'HTML' })
    .catch(e => console.error('[JP] postni yopib bo\'lmadi:', e.message));
  return true;
}

/**
 * Bazadagi mos nomzodlarga "sizga mos ish" xabari.
 * Faqat: Telegramda, ish qidirayotgan (not_looking emas), xabarni o'chirmagan,
 * sinov emas, shu lavozim, shu vakansiyaga ariza bermagan, 20 soatda
 * xabar olmagan, moslik bali >= 55. Ko'pi bilan 40 ta, eng moslari.
 */
async function alertCandidates(v, { appBase = process.env.APP_URL || '', now = new Date() } = {}) {
  if (!v.role) return 0;
  const base = String(appBase || '').replace(/\/+$/, '');
  const rows = await Candidate.find({
    restaurantId: v.agencyId, tgChatId: { $nin: ['', null] }, tgState: { $nin: ['blocked', 'stopped'] },
    jobAlertsOff: { $ne: true }, jobStatus: { $ne: 'not_looking' }, isTest: { $ne: true },
    $and: [{ $or: [{ jobAlertAt: null }, { jobAlertAt: { $lt: new Date(now.getTime() - ALERT_GAP) } }] }]
  }, 'id role desiredPosition experienceYears experienceMonths salaryExpectation shift location tgChatId lang tgLang').lean();
  const applied = new Set((await Application.find({ vacancyId: v.id }, 'candidateId').lean()).map(a => a.candidateId));
  const ranked = rows
    .filter(c => !applied.has(c.id) && ((c.role && c.role !== 'boshqa' ? c.role : guessRole(c.desiredPosition || '')) === v.role))
    .map(c => ({ c, s: matchScore.score(c, v).score }))
    .filter(x => x.s >= ALERT_MIN_SCORE)
    .sort((a, b) => b.s - a.s)
    .slice(0, ALERT_MAX);

  const client = await Client.findOne({ agencyId: v.agencyId, id: v.clientId }, 'id name location status showName').lean();
  let n = 0;
  for (const { c } of ranked) {
    // Atomik: shu oraliqda boshqa vakansiya xabari ketgan bo'lsa — o'tkazamiz
    const ok = await Candidate.updateOne({ _id: c._id, $or: [{ jobAlertAt: null }, { jobAlertAt: { $lt: new Date(now.getTime() - ALERT_GAP) } }] },
      { $set: { jobAlertAt: now } });
    if (!ok.modifiedCount) continue;
    const L = I18N.resolve(c.lang, c.tgLang);
    const fc = vac.forCandidate(v, client, L);
    const line = [fc.title, [fc.where, fc.landmark].filter(Boolean).join(' · '), fc.salaryText].filter(Boolean).join('\n');
    const rows = [];
    if (base) rows.push([{ text: T(L, 'jp.aOpen'), web_app: { url: `${base}/profil.html#v=${v.id}` } }]);
    rows.push([{ text: T(L, 'jp.aOff'), callback_data: 'ja:off' }]);
    const sent = await tg.sendMessage(tg.platformToken(), c.tgChatId, T(L, 'jp.alert', { x: line }), { reply_markup: { inline_keyboard: rows } })
      .catch(e => { console.error('[JP] nomzodga ketmadi:', e.message); return null; });
    if (sent) n++;
  }
  if (n) await Vacancy.updateOne({ agencyId: v.agencyId, id: v.id }, { $set: { alertedAt: now }, $inc: { alertedN: n } });
  return n;
}

/** "🔕 Bunday xabarlar kerak emas" */
async function alertsOff(chatId) {
  const r = await Candidate.updateMany({ tgChatId: String(chatId) }, { $set: { jobAlertsOff: true } });
  return r.modifiedCount > 0 || r.matchedCount > 0;
}

// ── "Lavozimingiz bo'yicha yangi ishlar" — bitta xabar har nomzodga (2026-11-29, Anas) ──
// alertCandidates — bitta vakansiya kanalga chiqqanda; bu esa yig'ma: oxirgi `days` kunda qo'shilgan ishlar nomzodning
// lavozimi bo'yicha (eng mosi birinchi, 3 tasi matnda), tugma — kabinetdagi lavozim ro'yxati (profil.html#r=<lavozim>).
// Qoidalar alertCandidates bilan bir xil: bot bloklagan/to'xtatgan, "kerak emas" degan, ish qidirmayotgan, sinov — yo'q;
// 20 soatda bittadan ko'p emas (jobAlertAt); ariza bergan ishi ro'yxatga kirmaydi. apply:false — faqat son va namuna.
const DIGEST = { running: false, sent: 0, failed: 0, total: 0, finishedAt: null };
// news — xabar oxirida platforma yangiliklari (story, videotanishuv) va videosi yo'qlarga "Videotanishuv yozish" tugmasi
// "Shu bot orqali ish topganlar allaqachon ishlayapti" (jp.dgHired) — SONSIZ (Anas, 2026-12-03): bazada ishga olish
// hali to'liq qayd qilinmaydi (Tarnov bot nomzodlarini o'zi oladi), son yozilsa — taxmin bo'lardi.
// Ism: bazada odatda "Familiya Ism Otasining ismi" — familiya (-ov/-ova/-yev...) va otasining ismi (-ovna/-qizi...)
// tashlanadi; ism topilmasa — ismsiz murojaat ("Ergasheva, siz uchun..." — jonli ko'rinishda topilgan, 2026-12-03)
const SURNAME = /(ov|ev|yev|ova|eva|yeva|ов|ев|ёв|ова|ева|ёва|skiy|skaya|ский|ская|enko|енко)$/i;
const PATRON = /(ovna|evna|ovich|evich|qizi|o['ʻ‘’]?g['ʻ‘’]?li|овна|евна|ович|евич|кизи|қизи|угли|ўғли)$/i;
const firstName = s => {
  const w = String(s || '').trim().split(/\s+/)
    .find(x => /^[\p{L}'ʼʻ‘’-]{2,20}$/u.test(x) && !SURNAME.test(x) && !PATRON.test(x)) || '';
  return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : '';
};
async function digest(agencyId, { days = 3, apply = false, appBase = process.env.APP_URL || '', now = new Date(), gapMs = 60, news = false } = {}) {
  const base = String(appBase || '').replace(/\/+$/, '');
  const fresh = new Date(now.getTime() - vac.STALE_DAYS * 864e5);
  const since = new Date(now.getTime() - Math.max(1, Math.min(+days || 3, 14)) * 864e5);
  const vacs = await Vacancy.find({ agencyId, status: 'open', listed: { $ne: false }, isTest: { $ne: true },
    confirmedAt: { $gte: fresh }, createdAt: { $gte: since } }).lean();
  const byRole = {};
  vacs.forEach(v => { if (v.role && v.role !== 'boshqa') (byRole[v.role] = byRole[v.role] || []).push(v); });
  const cands = await Candidate.find({
    restaurantId: agencyId, tgChatId: { $nin: ['', null] }, tgState: { $nin: ['blocked', 'stopped'] },
    jobAlertsOff: { $ne: true }, jobStatus: { $ne: 'not_looking' }, isTest: { $ne: true },
    $or: [{ jobAlertAt: null }, { jobAlertAt: { $lt: new Date(now.getTime() - ALERT_GAP) } }]
  }, 'id fullName role desiredPosition experienceYears experienceMonths salaryExpectation shift location tgChatId lang tgLang videoIntro.fileId').lean();
  const apps = await Application.find({ agencyId, vacancyId: { $in: vacs.map(v => v.id) } }, 'candidateId vacancyId').lean();
  const appSet = new Set(apps.map(a => a.candidateId + ':' + a.vacancyId));
  const clients = Object.fromEntries((await Client.find({ agencyId, id: { $in: [...new Set(vacs.map(v => v.clientId))] } },
    'id name location status showName').lean()).map(c => [c.id, c]));

  const plan = [];
  for (const c of cands) {
    const role = c.role && c.role !== 'boshqa' ? c.role : guessRole(c.desiredPosition || '');
    const jobs = (byRole[role] || []).filter(v => !appSet.has(c.id + ':' + v.id))
      .map(v => ({ v, s: matchScore.score(c, v).score })).sort((a, b) => b.s - a.s).map(x => x.v);
    if (!jobs.length) continue;
    const L = I18N.resolve(c.lang, c.tgLang);
    const lines = jobs.slice(0, 3).map(v => {
      const fc = vac.forCandidate(v, clients[v.clientId], L);
      return '• ' + [fc.title, fc.where].filter(Boolean).join(' · ') + (fc.salaryText ? ' — ' + fc.salaryText : '');
    });
    if (jobs.length > 3) lines.push(T(L, 'jp.dgMore', { n: jobs.length - 3 }));
    const hasVideo = !!(c.videoIntro && c.videoIntro.fileId);
    const name = firstName(c.fullName);
    const text = T(L, name ? 'jp.dgHi' : 'jp.dgH0', { name, role: T(L, 'role.' + role), n: jobs.length, x: lines.join('\n') })
      + '\n\n' + T(L, 'jp.dgHired') + '\n' + T(L, 'jp.dgSoon')
      + (news ? '\n\n' + T(L, hasVideo ? 'jp.dgNewsV' : 'jp.dgNews') : '');
    const kb = [];
    if (base) kb.push([{ text: T(L, 'jp.dgOpen'), web_app: { url: `${base}/profil.html#r=${role}` } }]);
    if (news && !hasVideo) kb.push([{ text: T(L, 'vi2.bStart'), callback_data: 'vid:redo' }]);
    kb.push([{ text: T(L, 'jp.aOff'), callback_data: 'ja:off' }]);
    plan.push({ c, role, n: jobs.length, text, kb });
  }
  const summary = {
    newJobs: vacs.length, eligible: cands.length, recipients: plan.length,
    byRole: plan.reduce((m, p) => { m[p.role] = m[p.role] || { candidates: 0, jobs: (byRole[p.role] || []).length }; m[p.role].candidates++; return m; }, {}),
    samples: plan.slice(0, 3).map(p => ({ role: p.role, text: p.text, button: p.kb[0][0].text }))
  };
  if (!apply) return Object.assign({ apply: false }, summary);
  if (DIGEST.running) return Object.assign({ apply: true, already: true }, summary);

  Object.assign(DIGEST, { running: true, sent: 0, failed: 0, total: plan.length, finishedAt: null });
  (async () => {
    try {
      for (const p of plan) {
        // Atomik: shu orada boshqa xabar ketgan bo'lsa — o'tkazamiz
        const ok = await Candidate.updateOne({ _id: p.c._id, $or: [{ jobAlertAt: null }, { jobAlertAt: { $lt: new Date(Date.now() - ALERT_GAP) } }] },
          { $set: { jobAlertAt: new Date() } });
        if (!ok.modifiedCount) continue;
        const sent = await tg.sendMessage(tg.platformToken(), p.c.tgChatId, p.text, { reply_markup: { inline_keyboard: p.kb } })
          .catch(async e => {
            // Botni bloklagan — keyingi safar urinmaymiz
            if (e.code === 403) await Candidate.updateOne({ _id: p.c._id }, { $set: { tgState: 'blocked' } }).catch(() => {});
            return null;
          });
        if (sent) DIGEST.sent++; else DIGEST.failed++;
        if (gapMs) await new Promise(r => setTimeout(r, gapMs));     // Telegram: ~30 xabar/soniya chegarasi
      }
    } finally { DIGEST.running = false; DIGEST.finishedAt = new Date(); }
  })();
  return Object.assign({ apply: true, started: true }, summary);
}

/** Rejali: yangi e'lonlarni joylash va yopilganlarni belgilash */
async function tick(now = new Date(), { appBase = process.env.APP_URL || '' } = {}) {
  const out = { posted: 0, closed: 0, alerted: 0 };
  // Yopilganlar — kechasi ham (eskirgan e'lon osilib turmasin)
  const toClose = await Vacancy.find({ 'channelPost.messageId': { $gt: 0 }, 'channelPost.closedAt': null,
    $or: [{ status: { $ne: 'open' } }, { listed: false }] }).limit(20).lean();
  for (const v of toClose) if (await markClosed(v)) out.closed++;

  if (!daytime(now)) return out;
  const ags = await Restaurant.find({ 'telegram.jobChannel': { $nin: ['', null] }, 'telegram.jobChannelAuto': { $ne: false },
    'telegram.jobChannelSince': { $ne: null } }, 'id telegram').lean();
  for (const ag of ags) {
    const since = ag.telegram.jobChannelSince;
    const rows = await Vacancy.find({ agencyId: ag.id, status: 'open', listed: { $ne: false }, isTest: { $ne: true },
      'channelPost.postedAt': null,
      $and: [
        { $or: [{ createdAt: { $gte: since } }, { confirmedAt: { $gte: since } }] },
        { $or: [{ 'channelPost.failedAt': null }, { 'channelPost.failedAt': { $lte: new Date(now.getTime() - 6 * 36e5) } }] }
      ] })
      .sort({ createdAt: 1 }).limit(PER_TICK - out.posted).lean();
    for (const v of rows) {
      const r = await post(v, { appBase, now });
      if (r.ok && !r.already) { out.posted++; out.alerted += r.alerted || 0; }
    }
    if (out.posted >= PER_TICK) break;
  }
  return out;
}

module.exports = { post, markClosed, alertCandidates, alertsOff, digest, firstName, DIGEST, tick, checkChannel, normChannel, postText, channelOf };
