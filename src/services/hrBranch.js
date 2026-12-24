// ── FILIAL RAHBARI (TalentHub HR, Telegramda) ────────────────
// Filial rahbari kompyuterga o'tirmaydi: odam kerakligini, suhbatga kim kelganini va birinchi kuni chiqqanini botda aytadi.
// Client.tgBranch — ALOHIDA ro'yxat, tgTeam emas: Client.chatQ uni tanimaydi, shuning uchun kompaniya ilovasi, kredit va boshqa
// filiallarning nomzodlari unga ochilmaydi. Bu yerdagi har amal o'z filiali ekanini tekshiradi.
//   1. taklif havolasi fil_<token> (panel: Jamoa) — filialga bog'langan, bir martalik, 14 kun
//   2. so'rov — /filial.html (routes/filial), HrRequest; maoshni HR rahbari tasdiqlashda qo'yadi
//   3. suhbat: kim keladi (tick), «keldimi?» (interviews ham shu odamdan so'raydi), yoqdimi, birinchi kuni chiqdimi
// Natija qoidalari shu yerda YOZILMAGAN: interviews.clientSays, placements.clientWorks, shortlist.undoHire.
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const Interview = require('../models/Interview');
const Placement = require('../models/Placement');
const Vacancy = require('../models/Vacancy');
const tg = require('./telegram');
const hr = require('./hr');
const relay = require('./botRelay');
const I18N = require('../../public/js/th-i18n');

const H = 3600e3, KUN = 24 * H, TZ = 5 * H;
const INVITE_LIFE = 14 * KUN;
const T = (l, k, v) => I18N.t(l, k, v);
const kunB = t => Math.floor((+t + TZ) / KUN) * KUN - TZ;
const soat = t => new Date(+t + TZ).getUTCHours();
const daytime = now => soat(now) >= 9 && soat(now) < 21;
const send = (chat, text, kb) => tg.sendMessage(tg.platformToken(), chat, text, kb ? { reply_markup: { inline_keyboard: kb } } : {})
  .catch(e => { console.error('[FIL] xabar ketmadi:', e.message); return null; });
const page = base => `${String(base || process.env.APP_URL || '').replace(/\/+$/, '')}/filial.html`;

/** Bu Telegram filial rahbariniki bo'lsa: { client, men: {id, chatId, nom, lang, joy: [placeId]} } */
async function find(chatId) {
  const id = String(chatId || ''); if (!id) return null;
  const client = await Client.findOne({ 'tgBranch.chatId': id, status: 'active', 'hr.on': true });
  return client ? { client, men: hr.branchOf(client, id) } : null;
}
const kindName = (l, k) => T(l, 'fil.k.' + (hr.KINDS[k] ? k : 'boshqa'));
const kunSoat = (l, t, now) => { const d = Math.round((kunB(t) - kunB(now)) / KUN), x = new Date(+t + TZ), p = n => String(n).padStart(2, '0');
  return `${d === 0 ? T(l, 'fil.bugun') : d === 1 ? T(l, 'fil.ertaga') : `${x.getUTCDate()}-${T(l, 'cb.months').split(',')[x.getUTCMonth()]}`} ${p(x.getUTCHours())}:${p(x.getUTCMinutes())}`; };
const kunNom = (l, t, now) => kunSoat(l, t, now).replace(/ \d\d:\d\d$/, '');

// ── Taklif ──
async function invite(client, placeId, now = new Date()) {
  const token = relay.makeToken();
  await Client.updateOne({ _id: client._id }, { $push: { 'hr.invites': { $each: [{ token, placeId, at: now }], $slice: -100 } } });
  return tg.deepLink(await tg.platformUsername(), 'fil_' + token);
}
async function home(client, men, appBase, chatId = men.chatId) {
  await tg.setChatMenuButton(tg.platformToken(), chatId, T(men.lang, 'fil.menu'), page(appBase)).catch(() => {});
  await send(chatId, T(men.lang, 'fil.hello', { f: hr.placeNames(client, men.joy) }), [[{ text: T(men.lang, 'fil.open'), web_app: { url: page(appBase) } }]]);
}
/** Bot: /start fil_<token> */
async function onStart({ token, chatId, from, appBase, now = new Date() }) {
  const id = String(chatId), tl = I18N.fromTelegram(from && from.language_code);
  const cl = await Client.findOne({ 'hr.invites.token': token, status: 'active', 'hr.on': true });
  const inv = cl && cl.hr.invites.find(x => x.token === token);
  if (!inv || now - inv.at > INVITE_LIFE || !hr.placeNames(cl, [inv.placeId])) return send(id, T(tl, 'fil.oldLink'));
  // Kompaniya ilovasiga kiradigan odam filial rahbari qilinmaydi: huquqi torayib qolardi. Havola kuymaydi
  const ega = await Client.findOne(Client.chatQ(id), 'id').lean();
  if (ega) return send(id, T(tl, ega.id === cl.id ? 'fil.already' : 'bot.teamBusy'));
  const used = await Client.updateOne({ _id: cl._id, 'hr.invites.token': token }, { $pull: { 'hr.invites': { token } } });
  if (!used.modifiedCount) return send(id, T(tl, 'fil.oldLink'));
  // Bitta Telegram — bitta kompaniya; shu kompaniyada bo'lsa — yana bitta filial qo'shiladi
  await Client.updateMany({ 'tgBranch.chatId': id, _id: { $ne: cl._id } }, { $pull: { tgBranch: { chatId: id } } });
  const eski = await Client.updateOne({ _id: cl._id, 'tgBranch.chatId': id }, { $addToSet: { 'tgBranch.$.places': inv.placeId } });
  const nom = [from && from.first_name, from && from.last_name].filter(Boolean).join(' ').slice(0, 80);
  if (!eski.matchedCount) await Client.updateOne({ _id: cl._id, 'tgBranch.chatId': { $ne: id } }, { $push: { tgBranch: { chatId: id, username: (from && from.username) || '', name: nom, places: [inv.placeId], lang: tl, addedAt: now } } });
  const f = await find(id); if (!f) return null;
  await home(f.client, f.men, appBase);
  for (const m of hr.members(f.client).filter(x => x.rol === 'hr')) await hr.say(f.client, m.id, 'hrl.filNew', { n: f.men.nom, f: hr.placeNames(f.client, [inv.placeId]) });
  return f;
}
/** Oddiy /start yoki erkin matn: filial rahbari bo'lsa — uning ekrani. @returns {boolean} */
async function greet(chatId, appBase) {
  const f = await find(chatId); if (!f) return false;
  await home(f.client, f.men, appBase); return true;
}

// ── Suhbat kimdan so'raladi ──
/** Shu suhbat (yoki ish) joyining rahbarlari; yo'q bo'lsa — bo'sh (unda eski yo'l: kompaniya rahbaridan) */
async function askers(client, iv) {
  if (!client || !client.hr || !client.hr.on || !(client.tgBranch || []).length) return [];
  const v = await Vacancy.findOne({ agencyId: iv.agencyId, id: iv.vacancyId }).lean(); if (!v) return [];
  return hr.branch(client).filter(m => m.joy.includes(hr.ivPlace(client, v, iv)));
}
const askKb = (l, iv, faqatKeldi) => [[{ text: T(l, 'fil.bKeldi'), callback_data: `fl:c1:${iv.id}` }, ...(faqatKeldi ? [] : [{ text: T(l, 'fil.bKelmadi'), callback_data: `fl:c0:${iv.id}` }])]];
/** interviews: «keldimi?» (kelish — nomzod yetib keldi). @returns {boolean} filialdan so'raldimi */
async function askCame(client, iv, n, { arrived = false, now = new Date() } = {}) {
  const Q = await askers(client, iv); let ok = false;
  for (const m of Q) ok = !!(await send(m.chatId, T(m.lang, arrived ? 'fil.arrived' : 'fil.came', { n, w: kunSoat(m.lang, iv.at, now) }), askKb(m.lang, iv, arrived))) || ok;
  return ok;
}

// ── Natija: bot tugmasi ham, sahifa ham shu yerdan ──
const tellRek = async (client, v, key, vars) => { const o = hr.ownerOf(client, v); if (o) await hr.say(client, o, key, { ...vars, f: hr.placeNames(client, [hr.placeOf(client, v)]) || client.name }); };
/** @param amal keldi | kelmadi | yoqdi | yoqmadi  @returns {{ok, text}} */
async function suhbat({ client, men, id, amal, appBase = '', now = new Date() }) {
  const l = men.lang, iv = await Interview.findOne({ id: String(id), agencyId: client.agencyId, clientId: client.id }).lean();
  const v = iv && await Vacancy.findOne({ agencyId: client.agencyId, id: iv.vacancyId }).lean();
  if (!v || !men.joy.includes(hr.ivPlace(client, v, iv))) return { ok: false, text: T(l, 'fil.notYours') };
  const c = await Candidate.findOne({ restaurantId: client.agencyId, id: iv.candidateId }, 'fullName publicCode').lean(), n = (c && (c.fullName || c.publicCode)) || '—';
  if (amal === 'keldi' || amal === 'kelmadi') {
    if (iv.clientSaid || iv.status === 'done') return { ok: true, eski: true, came: iv.clientSaid !== 'noshow', n };
    const r = await require('./interviews').clientSays(iv, amal === 'keldi', { appBase, now });
    if (!r.ok) return { ok: false, text: r.text };
    await tellRek(client, v, amal === 'keldi' ? 'hrl.filCame' : 'hrl.filNoShow', { n });
    return { ok: true, came: amal === 'keldi', n };
  }
  if (iv.clientSaid !== 'came' && iv.status !== 'done') return { ok: false, text: T(l, 'fil.first') };
  await Interview.updateOne({ _id: iv._id }, { $set: { brSay: amal === 'yoqdi' ? 'yes' : 'no', updatedAt: now } });
  if (iv.brSay !== (amal === 'yoqdi' ? 'yes' : 'no')) await tellRek(client, v, amal === 'yoqdi' ? 'hrl.filYes' : 'hrl.filNo', { n });
  return { ok: true, n };
}
/** Birinchi kuni chiqdimi. Yo'q — ishga olingani bekor bo'ladi, o'rin bo'shaydi, kredit qoidasi shortlist.undoHire da */
async function chiqish({ client, men, id, ha, appBase = '', now = new Date() }) {
  const l = men.lang, p = await Placement.findOne({ id: String(id), agencyId: client.agencyId, clientId: client.id }).lean();
  const v = p && await Vacancy.findOne({ agencyId: client.agencyId, id: p.vacancyId }).lean();
  if (!v || !men.joy.includes(hr.placeOf(client, v))) return { ok: false, text: T(l, 'fil.notYours') };
  if (kunB(p.hiredAt) > kunB(now)) return { ok: false, text: T(l, 'fil.early') };
  const c = await Candidate.findOne({ restaurantId: client.agencyId, id: p.candidateId }, 'fullName publicCode').lean(), n = (c && (c.fullName || c.publicCode)) || '—';
  if (ha) { if (!p.clientOk) await require('./placements').clientWorks(p, now); return { ok: true, n }; }
  if (p.clientOk) return { ok: false, text: T(l, 'fil.worked') };
  try { await require('./shortlist').undoHire({ agencyId: client.agencyId, clientId: client.id, shortlistId: p.shortlistId, candidateId: p.candidateId, reason: 'no_show', appBase: appBase || undefined }); }
  catch (e) { return { ok: false, text: I18N.errText(l, e.message) }; }
  await tellRek(client, v, 'hrl.filNoStart', { n });
  return { ok: true, n };
}

/** Bot tugmasi fl:<amal>:<id>. c — suhbat (1 keldi, 0 kelmadi), y/n — yoqdimi, w — ish (1 chiqdi, 0 chiqmadi, 2 rostdan chiqmadi) */
const CB_RE = /^fl:(c1|c0|y|n|w1|w0|w2|wb):([\w-]{4,40})$/;
async function handleCallback({ data, chatId, appBase = '', now = new Date() }) {
  const m = CB_RE.exec(String(data || '')); if (!m) return { ok: false, text: '' };
  const f = await find(chatId); if (!f) return { ok: false, text: T('uz', 'fil.out'), alert: true };
  const { client, men } = f, l = men.lang, [, op, id] = m, xato = r => ({ ok: false, text: r.text || T(l, 'bot.stale'), alert: true });
  if (op === 'c1' || op === 'c0') {
    const r = await suhbat({ client, men, id, amal: op === 'c1' ? 'keldi' : 'kelmadi', appBase, now }); if (!r.ok) return xato(r);
    return r.came ? { ok: true, text: '✓', edit: T(l, 'fil.likeQ', { n: r.n }), keyboard: [[{ text: T(l, 'fil.bHa'), callback_data: `fl:y:${id}` }, { text: T(l, 'fil.bYoq'), callback_data: `fl:n:${id}` }]] }
      : { ok: true, text: '✓', edit: T(l, 'fil.noShowOk', { n: r.n }), keyboard: [] };
  }
  if (op === 'y' || op === 'n') {
    const r = await suhbat({ client, men, id, amal: op === 'y' ? 'yoqdi' : 'yoqmadi', appBase, now }); if (!r.ok) return xato(r);
    return { ok: true, text: '✓', edit: T(l, op === 'y' ? 'fil.yesOk' : 'fil.noOk', { n: r.n }), keyboard: [] };
  }
  // «Chiqmadi» ishga olinganini bekor qiladi — adashib bosilmasin
  const ask = (n, sure) => ({ ok: true, text: ' ', edit: T(l, sure ? 'fil.sureQ' : 'fil.startQ', { n }), keyboard: [sure
    ? [{ text: T(l, 'fil.bSure'), callback_data: `fl:w2:${id}` }, { text: T(l, 'fil.bBack'), callback_data: `fl:wb:${id}` }]
    : [{ text: T(l, 'fil.bChiqdi'), callback_data: `fl:w1:${id}` }, { text: T(l, 'fil.bChiqmadi'), callback_data: `fl:w0:${id}` }]] });
  if (op === 'w0' || op === 'wb') {
    const p = await Placement.findOne({ id, clientId: client.id }, 'candidateId').lean(), c = p && await Candidate.findOne({ restaurantId: client.agencyId, id: p.candidateId }, 'fullName publicCode').lean();
    return c ? ask(c.fullName || c.publicCode || '—', op === 'w0') : xato({});
  }
  const r = await chiqish({ client, men, id, ha: op === 'w1', appBase, now }); if (!r.ok) return xato(r);
  return { ok: true, text: '✓', edit: T(l, op === 'w1' ? 'fil.startOk' : 'fil.noStartOk', { n: r.n }), keyboard: [] };
}

/**
 * Har 2 daqiqada (server.js): ertangi va bugungi suhbatlar, bekor bo'lgani, ishga chiqadiganlar va «chiqdimi?». Faqat kunduzi.
 * Bir odamga bir martada BITTA xabar: o'nta suhbat o'nta xabar bo'lib tushmasin. Bayroq xabardan oldin atomik qo'yiladi.
 */
async function tick(now = new Date()) {
  const out = { told: 0, off: 0, start: 0, asked: 0 }; if (!daytime(now)) return out;
  for (const client of await Client.find({ 'hr.on': true, 'tgBranch.0': { $exists: true }, status: 'active' }).lean()) {
    const B = hr.branch(client), box = new Map(), q = { agencyId: client.agencyId, clientId: client.id }, vs = new Map();
    const vac = async id => { if (!vs.has(id)) vs.set(id, await Vacancy.findOne({ agencyId: client.agencyId, id }).lean()); return vs.get(id); };
    const odam = async (cid, l, v, iv) => { const c = await Candidate.findOne({ restaurantId: client.agencyId, id: cid }, 'fullName publicCode age').lean() || {}, yopiq = iv && iv.deferred && !iv.chargedAt;
      return [yopiq ? c.publicCode : c.fullName || c.publicCode, c.age ? T(l, 'fil.yosh', { n: c.age }) : '', kindName(l, hr.kindOf(v.role, v.title)).toLowerCase()].filter(Boolean).join(', '); };
    const put = async (joy, key, cid, v, t, iv) => { for (const m of B.filter(x => x.joy.includes(joy))) { const k = m.chatId; if (!box.has(k)) box.set(k, { m, q: {} }); (box.get(k).q[key] ||= []).push({ t, s: `${key === 'start' ? kunNom(m.lang, t, now) : kunSoat(m.lang, t, now)}: ${await odam(cid, m.lang, v, iv)}` }); } };
    for (const iv of await Interview.find({ ...q, status: { $in: ['scheduled', 'confirmed'] }, brToldAt: null, clientSaid: '', at: { $gt: now, $lte: new Date(+now + KUN) } }).limit(100).lean()) {
      const v = await vac(iv.vacancyId); if (!v || !B.some(m => m.joy.includes(hr.ivPlace(client, v, iv)))) continue;
      if ((await Interview.updateOne({ _id: iv._id, brToldAt: null }, { $set: { brToldAt: now } })).modifiedCount) { await put(hr.ivPlace(client, v, iv), 'told', iv.candidateId, v, iv.at, iv); out.told++; }
    }
    for (const iv of await Interview.find({ ...q, status: { $in: ['cancelled', 'declined'] }, brToldAt: { $ne: null }, brOffAt: null, at: { $gt: now } }).limit(100).lean()) {
      const v = await vac(iv.vacancyId); if (!v) continue;
      if ((await Interview.updateOne({ _id: iv._id, brOffAt: null }, { $set: { brOffAt: now } })).modifiedCount) { await put(hr.ivPlace(client, v, iv), 'off', iv.candidateId, v, iv.at, iv); out.off++; }
    }
    for (const p of await Placement.find({ ...q, status: 'active', clientOk: null, brToldAt: null, createdAt: { $gte: new Date(+now - 2 * KUN) } }).limit(100).lean()) {
      const v = await vac(p.vacancyId); if (!v || !B.some(m => m.joy.includes(hr.placeOf(client, v)))) continue;
      if ((await Placement.updateOne({ _id: p._id, brToldAt: null }, { $set: { brToldAt: now } })).modifiedCount && kunB(p.hiredAt) >= kunB(now)) { await put(hr.placeOf(client, v), 'start', p.candidateId, v, p.hiredAt); out.start++; }
    }
    for (const { m, q: Q } of box.values()) await send(m.chatId, ['told', 'off', 'start'].filter(k => Q[k]).map(k => [T(m.lang, 'fil.h.' + k), ...Q[k].sort((a, b) => a.t - b.t).map(x => x.s)].join('\n')).join('\n\n'));
    // Birinchi ish kuni kechqurun (yoki ertasi ertalab): chiqdimi?
    for (const p of await Placement.find({ ...q, status: 'active', clientOk: null, brToldAt: { $ne: null }, brAskAt: null, hiredAt: { $gte: new Date(+now - 3 * KUN), $lte: now } }).limit(100).lean()) {
      if (+now < kunB(p.hiredAt) + 18 * H) continue; const v = await vac(p.vacancyId), Q = v ? B.filter(m => m.joy.includes(hr.placeOf(client, v))) : []; if (!Q.length) continue;
      if (!(await Placement.updateOne({ _id: p._id, brAskAt: null }, { $set: { brAskAt: now } })).modifiedCount) continue;
      const c = await Candidate.findOne({ restaurantId: client.agencyId, id: p.candidateId }, 'fullName publicCode').lean() || {};
      for (const m of Q) await send(m.chatId, T(m.lang, 'fil.startQ', { n: c.fullName || c.publicCode || '—' }), [[{ text: T(m.lang, 'fil.bChiqdi'), callback_data: `fl:w1:${p.id}` }, { text: T(m.lang, 'fil.bChiqmadi'), callback_data: `fl:w0:${p.id}` }]]);
      out.asked++;
    }
  }
  return out;
}

// ── Sahifa: faqat o'z filiali. Bosqichlar hr.snapshot dan — panel bilan bitta hisob ──
const PAGE_KEYS = ['kim', 'filial', 'nechta', 'nega', 'ketdi', 'yangi', 'kopaydi', 'vaqt', 'iki', 'kun', 'kech', 'qachon', 'w1', 'w2', 'm1', 'yubor', 'yuborildi', 'sorovlar', 'nta', 'yana', 'tasdiqda', 'qaytdi', 'topildi', 'qidir', 'toxta', 'bekor', 'bekorQ', 'bekorOk', 'keldiQ', 'yoqdiQ', 'chiqdiQ', 'sureT', 'suhbat', 'chiqadi', 'saqlandi', 'xato', 'yopish', 'bugun', 'ertaga', 'yosh', 'bKeldi', 'bKelmadi', 'bHa', 'bYoq', 'bChiqdi', 'bChiqmadi', 'bSure', 'bBack'];
async function state({ client, men, appFilter = {}, now = new Date() }) {
  const S = await hr.snapshot(client, '', { appFilter, now }), l = men.lang, mine = f => men.joy.includes(f), olingan = a => ['olindi', 'chiqdi'].includes(a.b) && !a.eski, A = Object.values(S.ariza);
  const sorov = Object.values(S.zakaz).filter(z => mine(z.f) && (['yangi', 'ochiq', 'toxtagan'].includes(z.holat) || z.holat === 'rad' && z.yopildi > now - 14 * KUN)).map(z => ({ id: z.id, f: z.f, l: z.l, soni: z.soni, topildi: A.filter(a => a.z === z.id && olingan(a)).length,
    holat: z.holat, muddat: z.muddat, yub: z.yub, men: z.kimId === men.id, sabab: z.holat === 'rad' ? z.qaytS || '' : '', rek: (S.rek[z.rek] || {}).nom || '' }));
  const odam = [], kop = {}; for (const z of Object.values(S.zakaz)) kop[z.l] = (kop[z.l] || 0) + 1;      // kompaniya ko'p so'raydigan lavozim birinchi
  for (const a of A) {
    const z = S.zakaz[a.z], n = S.nomzod[a.n], x = { nom: n.ism || '', yosh: n.yosh, l: z.l };
    if (a.b === 'suhbat' && a.iv.id && mine(a.iv.f)) {
      if (a.iv.h === 'belgilandi' && a.iv.at > now - 7 * KUN) odam.push({ ...x, id: a.iv.id, t: a.iv.at, k: a.iv.at <= +now || a.iv.yol === 2 ? 'keldi' : 'kutish' });
      else if (a.iv.h === 'keldi' && !a.iv.br && a.iv.at > now - 7 * KUN) odam.push({ ...x, id: a.iv.id, t: a.iv.at, k: 'yoqdi' });
    } else if (a.b === 'olindi' && a.pl && mine(z.f)) odam.push({ ...x, id: a.pl, t: a.chiqish, k: kunB(a.chiqish) <= +now ? 'chiqdi' : 'chiqadi' });
  }
  const navbat = { keldi: 0, chiqdi: 1, yoqdi: 2, kutish: 3, chiqadi: 3 };
  return { nom: client.name, til: l, hozir: +now, filial: men.joy.map(id => ({ id, nom: hr.placeNames(client, [id]) })), lav: Object.keys(hr.KINDS).filter(k => k !== 'boshqa').sort((a, b) => (kop[b] || 0) - (kop[a] || 0)).map(k => [k, kindName(l, k)]),
    sorov: sorov.sort((a, b) => b.yub - a.yub), odam: odam.sort((a, b) => navbat[a.k] - navbat[b.k] || a.t - b.t), oylar: T(l, 'cb.months').split(','), m: Object.fromEntries(PAGE_KEYS.map(k => [k, T(l, 'fil.' + k)])) };
}

module.exports = { find, invite, home, onStart, greet, askers, askCame, suhbat, chiqish, handleCallback, tick, state, CB_RE, page };
