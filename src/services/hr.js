// ── TALENTHUB HR: KOMPANIYANING HOLATI BITTA RASMDA ──────────
// Kompyuterdagi panel (/hr.html) uchun: filiallar, so'rovlar, nomzodlar, suhbatlar. Bu yerda YANGI QOIDA YO'Q —
// Application, Shortlist, Interview, Placement va Ask yozuvlari bitta tilga o'giriladi. Amallar Mini App bilan bitta
// endpointlardan o'tadi (routes/miniapp), faqat panelga xoslari routes/hr da.
//
// So'z: so'rov = vakansiya (Vacancy) yoki hali tasdiqlanmagan HrRequest ('r_' bilan). Nomzod shu so'rovda qayerda turibdi:
//   yangi   — yozgan, javob kutyapti            tanlov — tanlangan, hali chaqirilmagan
//   suhbat  — chaqirilgan (iv.h: taklif | belgilandi | keldi)
//   qayta   — kelmadi yoki suhbat bekor bo'ldi, yana chaqirish mumkin
//   olindi  — ishga olindi, hali chiqmagan       chiqdi — ishlayapti       rad — yakunlandi (yop.sabab)
//
// ISM VA TELEFON: ism-familiya panelda HAMMA nomzodda ko'rinadi (Anas, 2026-12-27; telefondagi ilovada qoida o'zgarmagan).
// Telefon: o'z arizachisi (contactView.ownIds) — ochiq; TalentHub nomzodi — contactView qoidasi. Yopiq bo'lsa telefon ham, uning
// matnlaridagi aloqa ham bu yerdan CHIQMAYDI (brauzer kodida ham ko'rinmasin).
const crypto = require('crypto');
const Client = require('../models/Client');
const Vacancy = require('../models/Vacancy');
const Candidate = require('../models/Candidate');
const Application = require('../models/Application');
const Shortlist = require('../models/Shortlist');
const Interview = require('../models/Interview');
const Placement = require('../models/Placement');
const Ask = require('../models/Ask');
const HrRequest = require('../models/HrRequest');
const HrSave = require('../models/HrSave');
const SearchSession = require('../models/SearchSession');
const credits = require('./credits');
const contactView = require('./contactView');
const interviews = require('./interviews');
const shortlistSvc = require('./shortlist');
const matchScore = require('./matchScore');
const candidateSearch = require('./candidateSearch');
const distance = require('./distance');
const askSvc = require('./ask');
const vac = require('./vacancy');
const { isValidRole, cookLevel } = require('../data/roles');
const { eduOf } = require('./muqova');
const telefon = require('./telefon');
const tuzat = require('./tuzat');
const { placeLabel, langsLabel } = require('../utils/labels');
const I18N = require('../../public/js/th-i18n');
const ovoz = require('./ovoz');

const KUN = 864e5;
const DAVR = 180 * KUN;                    // natijalar shu davrdan
const GOALS = { muddat: 80, tez: 14, kelish: 65, javob: 6 };
const ms = d => (d ? new Date(d).getTime() : null);

// ── Lavozimlar: platforma lavozimi + restoranda alohida qidiriladigan ikkitasi (sarlavhadan taniladi) ──
// Prototipsiz: «constructor» kabi so'rov kaliti lavozim deb o'tib ketmasin
const KINDS = Object.assign(Object.create(null), {
  ofitsiant: 'Ofitsiant', oshpaz: 'Oshpaz', salatchi: 'Salatchi', kassir: 'Kassir', barmen: 'Barmen', xostess: 'Xostess',
  yuvuvchi: 'Idish yuvuvchi', menejer: 'Menejer', administrator: 'Administrator', operator: 'Operator', sotuvchi: 'Sotuvchi', boshqa: 'Boshqa ish'
});
const KIND_RE = [['salatchi', /salat|салат/i], ['yuvuvchi', /yuvuvchi|moyshi|posudomoy|мойщи|посудом/i]];
function kindOf(role, title = '') {
  if (!isValidRole(role) || role === 'oshpaz') { const k = KIND_RE.find(([, re]) => re.test(title)); if (k) return k[0]; }
  return isValidRole(role) ? role : 'boshqa';
}
/**
 * Aniq ish: «Ranner» bilan «Ofitsiant», «Konditer» bilan «Oshpaz» platformada bitta lavozim, rekruterga esa boshqa-boshqa odam.
 * Matndan taniladi; tanilmasa — lavozimning o'zi, u ham bo'lmasa — nomining birinchi so'zi (rekruter, kuryer va boshqalar).
 */
const MUT = [['rekruter', /rekru|recrui|рекру|\bhr\b/i], ['ranner', /\bran+er|rayner|runner|раннер/i], ['konditer', /kondit|кондит|qandolat/i], ['shashlikchi', /shashlik(chi| pish)|шашлыч|mangalchi|мангальщ|kabobchi/i],
  ['novvoy', /novvoy|\bpekar|пекар|xamirchi|somsapaz/i], ['sushichi', /sushist|сушист/i], ['barista', /barista|бариста/i]];
// Rezyumedagi tez-tez uchraydigan xato yozuvlar (guessRole tanimaydi)
const XATO = [['ofitsiant', /[oa]f+[ie]?[ts]+[ie]?[ay]?n[td]/i], ['administrator', /admistr/i], ['menejer', /menedj/i], ['kassir', /\bkasir/i], ['oshpaz', /\bpov[ou]r/i]];
function lavOf(role, text) {
  const t = String(text || ''), l0 = kindOf(role, t), l = l0 === 'boshqa' ? (XATO.find(([, re]) => re.test(t)) || [l0])[0] : l0;
  const m = MUT.find(([, re]) => re.test(t)), d = m || l !== 'oshpaz' ? '' : cookLevel('oshpaz', t);
  const w = m || l !== 'boshqa' ? '' : (t.toLowerCase().match(/[\p{L}]{4,}/u) || [''])[0].slice(0, 6);
  return { l, s: m ? m[0] : d === 'shef' || d === 'yordamchi' ? d : w ? 'b:' + w : l };
}
/** So'rov tasdiqlanganda vakansiya qaysi lavozim va nom bilan ochiladi */
const roleOfKind = k => (k === 'salatchi' ? 'oshpaz' : isValidRole(k) ? k : 'boshqa');

// ── Odamlar ──
const memberId = (clientId, chatId) => 'm' + crypto.createHash('sha256').update(clientId + ':' + chatId).digest('hex').slice(0, 10);
/** Paneldagi odamlar: asosiy akkaunt birinchi. rol: 'hr' — hammasini ko'radi va tasdiqlaydi; 'rek' — faqat o'z so'rovlari */
function members(client) {
  const out = [];
  if (client.tgChatId) out.push({ id: memberId(client.id, client.tgChatId), chatId: String(client.tgChatId), nom: client.contactName || 'HR rahbari', rol: 'hr', bosh: true });
  for (const t of client.tgTeam || []) if (t.chatId && String(t.chatId) !== String(client.tgChatId)) {
    out.push({ id: memberId(client.id, t.chatId), chatId: String(t.chatId), nom: t.name || (t.username ? '@' + t.username : 'Xodim'), rol: t.role === 'rek' ? 'rek' : 'hr' });
  }
  return out;
}
/** Filial rahbarlari (Client.tgBranch): panelga kirmaydi. joy — hali mavjud filiallari */
const branch = client => (client.tgBranch || []).filter(b => b.chatId).map(b => ({ id: memberId(client.id, b.chatId), chatId: String(b.chatId), nom: b.name || (b.username ? '@' + b.username : 'Filial rahbari'), rol: 'fil',
  lang: I18N.LANGS.includes(b.lang) ? b.lang : 'uz', joy: (b.places || []).filter(id => (client.places || []).some(p => p.id === id)) }));
const branchOf = (client, chatId) => branch(client).find(m => m.chatId === String(chatId)) || null;
const placeNames = (client, ids) => (client.places || []).filter(p => ids.includes(p.id)).map(p => p.name).join(', ');
/** Jamoadagi yoki filialdagi odamga bot xabari (id bo'yicha). @returns {boolean} yetdimi */
async function say(client, id, key, vars) {
  const m = members(client).concat(branch(client)).find(x => x.id === id); if (!m) return false;
  const tg = require('./telegram');
  return tg.sendMessage(tg.platformToken(), m.chatId, I18N.t(m.lang || I18N.resolve(client.lang, client.tgLang), key, vars)).then(() => true, e => { console.error('[HR] xabar ketmadi:', e.message); return false; });
}
/** Kreditni kim oladi: panel yoqilgan kompaniyada rekruter emas, HR rahbari */
const canPay = (client, chatId) => !(client.hr && client.hr.on) || (memberOf(client, chatId) || {}).rol !== 'rek';
/** Agentlik panelni yoqdi — HR rahbarlariga havola. @returns {boolean} kamida bittasiga yetdimi */
async function welcome(client, url) {
  let ok = false;
  for (const m of members(client).filter(x => x.rol === 'hr')) ok = await say(client, m.id, 'hrl.on', { c: client.name, u: url }) || ok;
  return ok;
}
const reqName = (client, r) => `${r.soni} ta ${KINDS[r.kind].toLowerCase()}${placeNames(client, [r.placeId]) ? ', ' + placeNames(client, [r.placeId]) : ''}`;
const memberOf = (client, chatId) => members(client).find(m => m.chatId === String(chatId)) || null;
const headId = client => (members(client)[0] || { id: '' }).id;
const ownerOf = (client, v) => { const M = members(client), o = v.hr && v.hr.owner; return M.some(m => m.id === o) ? o : (M[0] || { id: '' }).id; };

/** Filial: yozilgan bo'lsa — o'sha; aks holda faqat ANIQ bo'lsa (bitta filial yoki joy nomi bitta filialga mos). '' — aytilmagan */
function placeOf(client, v) {
  const P = client.places || [];
  if (v.placeId && P.some(p => p.id === v.placeId)) return v.placeId;
  const parts = distance.placesIn(v);
  if (parts.length === 1) { const m = P.filter(p => distance.samePlace(p.name, parts[0])); if (m.length === 1) return m[0].id; }
  return P.length === 1 && parts.length <= 1 ? P[0].id : '';
}

/** Suhbat qaysi filialda: chaqirishda tanlangan joy, bo'lmasa — ish joyi */
const ivPlace = (client, v, iv) => { const p = iv && iv.placeName && (client.places || []).find(x => x.name === iv.placeName); return p ? p.id : placeOf(client, v); };

const mlnOf = n => Math.round(n / 1e5) / 10;
function maoshOf(v) {
  const a = v.salaryFrom || v.salaryTo, b = v.salaryTo || v.salaryFrom;
  if (!a || v.salaryCurrency === 'usd' || (v.salaryPeriod && v.salaryPeriod !== 'month') || a < 1e5) return { maosh: null, maoshT: vac.salaryText(v) || 'Kelishiladi' };
  return { maosh: [mlnOf(Math.min(a, b)), mlnOf(Math.max(a, b))] };
}
const SM = { kunduzgi: 'kun', kechki: 'kech', ikkalasi: 'iki' };

function reqOfVacancy(client, v) {
  const h = v.hr || {};
  return {
    id: v.id, f: placeOf(client, v) || 'x', l: kindOf(v.role, v.title), s: lavOf(v.role, v.title).s, nom: v.title || '', joy: placeLabel(v.location) || '', soni: v.headcount || 1, ...maoshOf(v),
    taj: v.minExp || 0, rus: (v.languages || []).some(l => /^(ru|рус)/i.test(String(l).trim())) ? 1 : 0, sm: SM[v.shift] || 'iki', gr: v.schedule || '',
    yub: ms(v.createdAt), holat: v.status === 'closed' ? 'yopiq' : v.status === 'paused' ? 'toxtagan' : 'ochiq',
    rek: ownerOf(client, v), muddat: ms(h.due), tas: ms(h.at) || ms(v.createdAt), tox: ms(h.pausedAt), yopildi: v.status === 'closed' ? ms(v.closedAt) || ms(v.updatedAt) : null,
    iz: (h.log || []).map(x => ({ t: ms(x.t), kim: x.by, nima: x.m })),
    // AI rekruter shu ish uchun nimani biladi va qanday qoidada ishlaydi (panel: ai.js)
    ...(v.status === 'open' ? { ai: { fakt: require('./rekruter').faktlar(v, client), qa: (h.qa || []).map(x => ({ q: x.q, a: x.a })), nice: h.nice || [], savol: (h.savol || []).map(x => ({ id: x.id, q: x.q })), ...(h.baho ? { baho: { id: h.baho.id, Q: h.baho.Q, taj: h.baho.taj ? 1 : 0 } } : {}), lim: h.aiLim || 0, at: ms(h.aiAt), zaxira: h.zaxira ? 1 : 0, vaqt: (p => ({ kun: p.days, dan: p.from, gacha: p.to, oz: h.vaqt && (h.vaqt.days || []).length ? 1 : 0 }))(require('./rekruter').prefsV(client, v)), tek: h.aiTek && h.aiTek.at ? { t: ms(h.aiTek.at), ok: h.aiTek.ok, n: h.aiTek.n } : null } } : {})
  };
}
function reqOfRequest(client, r) {
  const m = r.salaryFrom ? maoshOf({ salaryFrom: r.salaryFrom, salaryTo: r.salaryTo }) : { maosh: null, maoshT: 'Aytilmagan' };
  return { id: 'r_' + r.id, f: (client.places || []).some(p => p.id === r.placeId) ? r.placeId : 'x', l: KINDS[r.kind] ? r.kind : 'boshqa', s: r.kind, nom: '', soni: r.soni, ...m, taj: r.minExp || 0, rus: 0,
    sm: SM[r.shift] || 'iki', gr: '', yub: ms(r.createdAt), holat: r.status === 'back' ? 'rad' : 'yangi', rek: '', kim: r.byName, kimId: r.by, muddat: ms(r.due), tas: null, tox: null,
    nega: r.why || '', qaytS: r.reason || '', yopildi: ms(r.decidedAt), iz: r.reason ? [{ t: ms(r.decidedAt), kim: '', nima: 'Qaytarildi: ' + r.reason }] : [] };
}

// ── Nomzod ──
const CHIQ = { now: 'now', week: 'week', w1: 'week', w2: 'later', m1: 'later', later: 'later', busy: 'later' };
/** @param {{tel:boolean}} open telefoni ochiqmi. Yopiq bo'lsa erkin matndagi telefon, @nom va havola ham olib tashlanadi */
const tuzOf = c => { const e = (c.anketaEdits || []).at(-1); return e && e.keys.length ? { tuz: { t: +new Date(e.at), k: tuzat.names(e.keys) } } : {}; };
function personOf(c, open, lang = 'uz') {
  const red = s => (open.tel ? String(s || '') : askSvc.clean(s)).trim();
  const pay = matchScore.parseMoney(c.salaryExpectation), edu = eduOf(c);
  return {
    id: c.id, ism: red(c.fullName), ...(askSvc.langCa(c) === 'ru' ? { tl: 'ru' } : {}), tel: open.tel ? String(c.phone || '').replace(/\D/g, '').slice(-9) : '', jins: c.gender || '',
    yosh: c.age || null, tuman: placeLabel(c.location, lang) || '', rus: matchScore.rusOf(c), til: (langsLabel(c.languages, lang) || []).map(red).slice(0, 6),
    sm: SM[c.shift] || '', maosh: pay ? mlnOf(pay) : 0, talaba: { day: 'kun', evening: 'kech', distance: 'sirt', no: 'yoq' }[edu.study] || '',
    ish: matchScore.jobsOf(c).slice(0, 6).map(j => ({ ...lavOf(j.key, j.role), lav: red(j.role), joy: red(j.place), oy: j.months || 0, t: j.months ? '' : red(j.dur), ...(j.end ? { end: j.end } : {}), ...(j.desc ? { vaz: red(j.desc).slice(0, 400) } : {}) })),
    // Lavozimga xos ma'lumot: ko'nikma, o'qigan joyi, o'zi haqida, anketadagi qo'shimcha savollar, tibbiy daftarcha
    kon: (c.skills || []).map(red).filter(Boolean).slice(0, 14), oqi: edu.study || !c.education || c.education === '.' ? '' : red(c.education).slice(0, 200), haq: red(c.summary).slice(0, 500),
    qosh: (c.extraAnswers || []).filter(x => x && x.q && x.a).slice(0, 6).map(x => ({ q: red(x.q), a: red(x.a).slice(0, 300) })), san: c.sanitaryBook || '',
    ovoz: (c.voiceIntro && c.voiceIntro.fileId && (c.voiceIntro.dur || 1)) || 0, ovq: ovoz.textOf((c.voiceIntro || {}).q), tts: c.phoneVerifiedAt ? 1 : 0,
    // Telegrami boshqa raqamda bo'lsa — havola o'sha raqamga; anketasini oxirgi marta qachon va nimasini tuzatgani (services/tuzat)
    ...(open.tel && telefon.other(c) ? { tgt: telefon.other(c).replace(/\D/g, '').slice(-9) } : {}), ...tuzOf(c),
    chiq: CHIQ[c.startWhen] || '', rasm: !!c.hasPhoto, tg: askSvc.reachable(c), qid: c.jobStatus !== 'not_looking'
  };
}
const CAND_FIELDS = 'id fullName phone gender age location languages rawText shift salaryExpectation education workHistory workRaw workNone startWhen hasPhoto tgChatId tgState jobStatus jobStatusAt skills summary extraAnswers sanitaryBook voiceIntro phoneVerifiedAt tgPhone tgPhoneAt anketaEdits lang tgLang';

// ── Nomzod shu so'rovda qayerda ──
const RAD_APP = { withdrawn: 'nomzod', vac_closed: 'filled', exp: 'exp', req: 'req', sched: 'sched', salary: 'salary', filled: 'filled', other: 'other' };
const RAD_SL = { experience: 'exp', language: 'req', misrepresented: 'req', salary_ask: 'salary', cand_refused: 'nomzod', no_show: 'kelmadi', not_hired: 'other', declined_after: 'nomzod', already_hired: 'nomzod', client_cancel: 'bekor' };
const FAOL_IV = ['offered', 'scheduled', 'confirmed'];

/**
 * Bitta yozuv. app — ariza (bo'lmasa nomzodni kompaniya o'zi chaqirgan), it — tanlovdagi element, iv — oxirgi suhbat, pl — ishga olingani.
 */
function stageOf({ app, sl, it, iv, pl, asks = [], own, paid }) {
  const t = { ariza: ms(app ? app.createdAt : (iv && iv.offeredAt) || (it && it.revealedAt) || sl.createdAt) };
  const first = [app && app.decidedAt, iv && iv.offeredAt, asks[0] && asks[0].createdAt].map(ms).filter(Boolean);
  if (first.length) t.birinchi = Math.min(...first);
  const a = { t, sl: sl ? sl.id : '', ap: app ? app.id : '' };
  const rad = (sabab, at, oldin = 'suhbat') => Object.assign(a, { b: 'rad', yop: { t: ms(at) || t.birinchi || t.ariza, sabab, oldin } });
  if (!it) {
    if (!app || !['rejected', 'shortlisted'].includes(app.state)) { a.b = 'yangi'; return a; }
    a.qayt = app.state === 'rejected' && ['exp', 'req', 'sched', 'salary', 'filled', 'other'].includes(app.reason);
    return rad(RAD_APP[app.reason] || 'other', app.decidedAt, 'yangi');
  }
  // Qaytadigan kredit bormi — faqat jurnaldan: boshqa so'rovda to'langan yoki VIP bepul ochgan bo'lsa, yo'q
  a.kr = paid && !it.refundedAt && it.phoneClosed ? 1 : 0;
  // Telegramda yo'q odamga vaqt qo'lda qo'yiladi: oldingi suhbati tugagan bo'lsa, yangi vaqti o'shandan muhim
  if (iv && it.state === 'interview' && it.interviewAt && !FAOL_IV.includes(iv.status) && iv.status !== 'done' && new Date(it.interviewAt) > new Date(iv.at || iv.updatedAt)) iv = null;
  if (['revealed', 'interview'].includes(it.state)) a.och = 1;                  // qayta chaqirish yangi kredit yechmaydi
  if (iv) {
    t.chaq = ms(iv.offeredAt);
    a.iv = { id: iv.id, h: iv.status === 'offered' ? 'taklif' : iv.status === 'done' ? 'keldi' : iv.status === 'noshow' || iv.status === 'conflict' ? 'kelmadi' : FAOL_IV.includes(iv.status) ? 'belgilandi' : 'bekor',
      at: ms(iv.at), yub: ms(iv.offeredAt), slot: (iv.slots || []).map(ms), ha: iv.confirmedAt || iv.status === 'confirmed' ? 1 : 0, kor: iv.seenAt ? 1 : 0, yq: iv.deliverFail ? 1 : 0, sor: interviews.lastMsg(iv), yol: iv.arrivedAt ? 2 : iv.onWayAt ? 1 : 0, br: iv.brSay || '', sb: iv.status, esk: iv.escalatedAt ? 1 : 0 };
    if (a.iv.h === 'keldi') t.keldi = ms(iv.at);
  } else if (it.interviewAt) a.iv = { id: '', h: 'belgilandi', at: ms(it.interviewAt), yub: ms(it.revealedAt), ha: 1 };
  if (it.state === 'hired') {
    t.olindi = ms(it.decidedAt); t.keldi = t.keldi || t.olindi; t.chaq = t.chaq || t.olindi;
    a.chiqish = pl ? ms(pl.hiredAt) : t.olindi;
    a.bq = shortlistSvc.canUndo(it, pl) ? 1 : 0; a.kt = pl ? 1 : 0; a.kunO = pl && pl.status === 'active' && !pl.d1At ? 1 : 0;
    if (pl && pl.status === 'left') { t.chiqdi = a.chiqish; return rad('ketdi', pl.leftAt, 'chiqdi'); }
    if (!pl || pl.clientOk || pl.candOk || pl.status === 'done') { a.b = 'chiqdi'; t.chiqdi = a.chiqish; } else a.b = 'olindi';
    return a;
  }
  if (it.state === 'not_fit') return rad(RAD_SL[it.reason] || 'other', it.decidedAt);
  if (it.state === 'refunded') {
    if (!contactView.reinvitable(it)) return rad(RAD_SL[it.reason] || 'other', it.refundedAt);
    a.b = 'qayta'; t.qayta = ms(it.refundedAt); a.iv = Object.assign(a.iv || { id: '' }, { h: it.reason === 'no_show' ? 'kelmadi' : 'bekor' });
    return a;
  }
  if (!a.iv) { a.b = 'tanlov'; return a; }
  if (a.iv.h === 'kelmadi' || a.iv.h === 'bekor') { a.b = 'qayta'; t.qayta = ms(iv.updatedAt); return a; }
  a.b = 'suhbat';
  return a;
}

const botOf = (app, c) => { const s = (app && app.screen) || {}; return { shart: s.fit === 'ok' ? 1 : s.fit === 'no' ? 0 : null, chiq: CHIQ[s.start] || CHIQ[c.startWhen] || '', yol: { 30: '30 daqiqagacha', 60: '1 soatgacha', 90: '1 soatdan ko‘p' }[s.commute] || '' }; };
// Ovozli javob: ochiq (o'z arizachisi yoki chaqirilgan) — eshitiladi; aks holda faqat borligi ko'rinadi (qulf)
const chatOf = (asks, ochiq = false) => asks.flatMap(x => [{ t: ms(x.createdAt), kim: 'biz', m: askSvc.textOf(x, 'uz'), ...(x.voice ? { so: 1 } : {}) }].concat(x.status === 'answered' ? [{ t: ms(x.answeredAt), kim: 'u', m: x.answer, ...(x.voiceFileId ? { dur: x.voiceDur || 1, ...(x.own || ochiq ? { ov: x.id } : { qulf: 1 }) } : {}) }] : []));
const groupBy = (rows, f) => { const m = new Map(); for (const r of rows) { const k = f(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };

/** Panelning to'liq holati. chatId — kim kirgan (rolga qarab so'rovlar kesiladi) */
async function snapshot(client, chatId, { appFilter = {}, now = new Date() } = {}) {
  const agencyId = client.agencyId, clientId = client.id, me = memberOf(client, chatId), rek = !!me && me.rol === 'rek', since = new Date(now - DAVR);
  const [vacsAll, reqs] = await Promise.all([
    Vacancy.find({ agencyId, clientId, $or: [{ status: { $ne: 'closed' } }, { closedAt: { $gte: since } }] }).lean(),
    HrRequest.find({ agencyId, clientId, status: { $in: ['new', 'busy', 'back'] }, createdAt: { $gte: since } }).lean()
  ]);
  const vacs = rek ? vacsAll.filter(v => ownerOf(client, v) === me.id) : vacsAll, vids = vacs.map(v => v.id);
  const [apps, sls, ivs, pls, vip, kelish, saq] = await Promise.all([
    Application.find({ agencyId, clientId, ...appFilter, vacancyId: { $in: vids }, $or: [{ createdAt: { $gte: since } }, { state: { $in: ['new', 'seen'] } }] }).lean(),
    Shortlist.find({ agencyId, clientId, vacancyId: { $in: vids } }).lean(),
    Interview.find({ agencyId, clientId, vacancyId: { $in: vids } }).sort({ createdAt: 1 }).lean(),
    Placement.find({ agencyId, clientId, vacancyId: { $in: vids } }).lean(),
    require('./vip').state(client.toObject ? client.toObject() : client),
    interviews.kelish(agencyId, clientId, now),
    me ? HrSave.find({ clientId, by: me.id }).sort({ at: -1 }).limit(500).lean() : []
  ]);
  const ids = [...new Set(apps.map(a => a.candidateId).concat(sls.flatMap(s => (s.items || []).map(i => i.candidateId)), saq.map(x => x.candidateId)))];
  const [cands, owns, pairs, asks, tolan] = await Promise.all([
    Candidate.find({ restaurantId: agencyId, id: { $in: ids } }, CAND_FIELDS).lean(),
    contactView.ownIds({ agencyId, clientId, candidateIds: ids }),
    contactView.openPairs({ agencyId, clientId, candidateIds: ids }),
    Ask.find({ agencyId, clientId, candidateId: { $in: ids } }).sort({ createdAt: 1 }).lean(),
    credits.paidKeys({ agencyId, shortlistIds: sls.map(s => s.id) })
  ]);
  const cBy = new Map(cands.map(c => [c.id, c])), open = new Set(pairs.map(p => p.candidateId)), tel = new Set(pairs.filter(p => p.phone).map(p => p.candidateId));
  const askBy = groupBy(asks, x => x.candidateId), k2 = x => x.shortlistId + '|' + x.candidateId, ivBy = groupBy(ivs, k2), plBy = new Map(pls.map(p => [k2(p), p]));
  const itBy = new Map();
  for (const s of sls) for (const it of s.items || []) {
    // Bir nomzod bir vakansiyaning ikki tanlovida bo'lsa — yangisi (eski tanlov 'done' bo'lib yopilgan)
    const k = s.vacancyId + '|' + it.candidateId, e = itBy.get(k); if (!e || new Date(s.createdAt) > new Date(e.sl.createdAt)) itBy.set(k, { sl: s, it });
  }
  const hrSince = ms(client.hr && client.hr.since) || 0, S = { ariza: {}, nomzod: {} }, vBy = new Map(vacs.map(v => [v.id, v]));
  const put = (id, vacancyId, c, x) => {
    const own = owns.has(c.id), A = askBy.get(c.id) || [], a = stageOf({ ...x, asks: A, own, paid: !!x.sl && tolan.has(x.sl.id + '|' + c.id) });
    const v = vBy.get(vacancyId);
    Object.assign(a, { id, z: vacancyId, n: c.id, manba: own ? 'havola' : 'th', ochiq: own || open.has(c.id), bot: botOf(x.app, c), chat: chatOf(A.filter(q => !q.vacancyId || q.vacancyId === vacancyId || q.voice), own || open.has(c.id)),
      savol: A.filter(q => q.status === 'sent' && !q.xabar).length, rek: require('./rekruter').korin(x.app, own || open.has(c.id), t => askSvc.clean(t, c.fullName)), ov: (x.app && x.app.screen && x.app.screen.voiceFileId && (x.app.screen.voiceDur || 1)) || 0, ovq: ovoz.textOf(((x.app || {}).screen || {}).voiceQ), kor: !x.app || x.app.state !== 'new' });
    // Chaqirib bo'lmasligi oldindan ko'rinadi (qoidasi — routes/miniapp inviteApp), aks holda rekruter faqat bosgandan keyin bilardi
    if (x.app && a.b === 'yangi') { const q = x.app.src === 'own' ? (c.jobStatus === 'not_looking' ? 'not_looking' : '') : require('./applyReveal').eligibility(x.app, c).code || '', k = q || (askSvc.reachable(c) ? '' : 'no_tg'); if (k) a.chq = k; }
    // Tanlovdagi odam Telegramda bo'lmasa, vaqti qo'lda qo'yiladi (qol), nomzodga TalentHub qo'ng'iroq qilib aytadi
    else if ((['tanlov', 'qayta'].includes(a.b) || a.b === 'suhbat' && a.iv.h !== 'keldi') && !askSvc.reachable(c)) { a.chq = 'no_tg'; a.qol = ['revealed', 'interview'].includes(x.it.state) || contactView.reinvitable(x.it) ? 1 : 0; }
    if (a.iv && x.iv) a.iv.f = ivPlace(client, v, x.iv);
    if (x.pl) a.pl = x.pl.id;
    // Panel yoqilishidan (yoki so'rov tasdiqlanishidan) oldin olingan odam hozirgi bo'sh o'ringa sanalmaydi
    if (['olindi', 'chiqdi'].includes(a.b) && (a.t.olindi || 0) < Math.max(hrSince, ms(v.hr && v.hr.at) || 0)) a.eski = 1;
    S.ariza[id] = a;
    if (!S.nomzod[c.id]) S.nomzod[c.id] = personOf(c, { tel: own || tel.has(c.id) });
  };
  const done = new Set();
  for (const app of apps) {
    const c = cBy.get(app.candidateId); if (!c) continue;
    const k = app.vacancyId + '|' + app.candidateId, x = itBy.get(k) || {}; done.add(k);
    const key = x.sl ? x.sl.id + '|' + c.id : '', iv = key ? (ivBy.get(key) || []).filter(i => i.status !== 'cancelled').pop() || (ivBy.get(key) || []).pop() : null;
    put(app.id, app.vacancyId, c, { app, ...x, iv, pl: key ? plBy.get(key) : null });
  }
  for (const [k, x] of itBy) {
    if (done.has(k)) continue; const c = cBy.get(x.it.candidateId); if (!c) continue;
    const key = x.sl.id + '|' + c.id, iv = (ivBy.get(key) || []).filter(i => i.status !== 'cancelled').pop() || (ivBy.get(key) || []).pop();
    put(`s_${x.sl.id}_${c.id}`, x.sl.vacancyId, c, { ...x, iv, pl: plBy.get(key) });
  }
  // Saqlangan odam hech bir so'rovda bo'lmasligi mumkin (TalentHub bazasidan saqlangan)
  const saqlangan = {};
  for (const x of saq) { const c = cBy.get(x.candidateId); if (!c) continue; const own = owns.has(c.id); saqlangan[c.id] = { t: ms(x.at), z: x.vacancyId, m: own ? 'havola' : 'th', chat: chatOf(askBy.get(c.id) || [], own || open.has(c.id)), savol: (askBy.get(c.id) || []).filter(q => q.status === 'sent' && !q.xabar).length };
    if (!S.nomzod[c.id]) S.nomzod[c.id] = personOf(c, { tel: own || tel.has(c.id) }); }
  const zakaz = {}, filial = {};
  for (const p of client.places || []) filial[p.id] = { id: p.id, nom: p.name, tuman: p.address || p.name, geo: p.lat != null, lat: p.lat ?? null, lng: p.lng ?? null };
  for (const v of vacs) zakaz[v.id] = reqOfVacancy(client, v);
  for (const r of reqs) if (!rek || r.by === me.id) { const z = reqOfRequest(client, r); zakaz[z.id] = z; }
  if (Object.values(zakaz).some(z => z.f === 'x')) filial.x = { id: 'x', nom: 'Umumiy vakansiyalar', tuman: '', geo: false };
  const M = members(client);
  return {
    nom: client.name, hozir: now.getTime(), kim: rek ? me.id : 'hr', men: me ? { id: me.id, nom: me.nom } : { id: '', nom: '' }, kredit: client.credits || 0, bepul: !!vip.free, manzil: interviews.prefsOf(client.toObject ? client.toObject() : client).address, tugaydi: +new Date(require('./billing').planView(client, now).endsAt || 0),
    ovSav: ovoz.list('uz'), rekruter: { h: (client.hr && client.hr.ai) || '', z: (client.hr && client.hr.aiZ) || null, bor: require('./ai').isConfigured('suhbat'), eshit: require('./baho').bor() }, kelish, bot: '', saq: saqlangan, ish: client.ivPrefs && (client.ivPrefs.days || []).length ? (p => ({ kun: [...p.days], dan: p.from, gacha: p.to }))(interviews.prefsOf(client.toObject ? client.toObject() : client)) : null, zakaz, filial, nomzod: S.nomzod, ariza: S.ariza, maqsad: { ...GOALS, ...((client.hr && client.hr.goals) || {}) },
    rek: Object.fromEntries(M.map(m => [m.id, { id: m.id, nom: m.nom, rol: m.rol, bosh: !!m.bosh }])),
    fil: rek ? {} : Object.fromEntries(branch(client).map(m => [m.id, { id: m.id, nom: m.nom, joy: m.joy }]))
  };
}

/**
 * Tayyor nomzodlar: TalentHub bazasidan shu so'rovga moslari va kompaniyaning o'z bazasi (oldin yozgan, o'rin to'lgani uchun qolib ketganlar).
 * Faqat Telegramda javob beradiganlar: boshqasini paneldan chaqirib bo'lmaydi. Yashash joyi, ish vaqti va maosh bo'yicha hech kim olib
 * tashlanmaydi (Anas, 2026-12-24: qatnab ishlashi mumkin) — ular rezyumesida ko'rinadi, faqat talab qilingan tajriba hisobga olinadi.
 */
async function pool(client, v, { criteriaOf, appFilter = {}, now = new Date() }) {
  const agencyId = client.agencyId, clientId = client.id, kind = kindOf(v.role, v.title);
  const [inApp, inSl, own] = await Promise.all([
    Application.distinct('candidateId', { agencyId, clientId, vacancyId: v.id }),
    Shortlist.distinct('items.candidateId', { agencyId, clientId, vacancyId: v.id }),
    contactView.ownIds({ agencyId, clientId })
  ]);
  const skip = new Set([...inApp, ...inSl, ...((v.hr && v.hr.hidden) || [])]);
  // Shu kompaniyada ishlayotgan yoki suhbatdagi odam boshqa so'roviga «tayyor nomzod» bo'lib chiqmaydi
  const band = new Set((await Shortlist.aggregate([{ $match: { agencyId, clientId } }, { $unwind: '$items' }, { $match: { 'items.state': { $in: ['selected', 'revealed', 'interview', 'hired'] } } }, { $group: { _id: '$items.candidateId' } }])).map(x => x._id));
  let th = [];
  if (isValidRole(v.role) && !vac.isManaged(client)) {
    const r = await candidateSearch.search({ ...criteriaOf(v, [...new Set([...skip, ...own, ...band])]), location: null, shift: null, maxSalary: null, languages: [], keywords: [] }, agencyId, { limit: 30 });
    if (!(r.relaxFields || []).includes('minExp') || !v.minExp) th = r.rows.filter(c => askSvc.reachable(c) && c.jobStatus !== 'not_looking').map(c => c.id);
  }
  const mine = [...own].filter(id => !skip.has(id) && !band.has(id));
  let baza = [];
  if (mine.length) {
    const apps = await Application.find({ agencyId, clientId, ...appFilter, src: 'own', candidateId: { $in: mine } }, 'candidateId vacancyId state reason').lean();
    const vs = new Map((await Vacancy.find({ agencyId, id: { $in: [...new Set(apps.map(a => a.vacancyId))] } }, 'id role title status').lean()).map(x => [x.id, x]));
    baza = [...new Set(apps.filter(a => { const x = vs.get(a.vacancyId); return x && kindOf(x.role, x.title) === kind
      && (a.state === 'rejected' ? ['filled', 'vac_closed'].includes(a.reason) : x.status === 'closed'); }).map(a => a.candidateId))];
  }
  const cands = await Candidate.find({ restaurantId: agencyId, id: { $in: th.concat(baza) } }, CAND_FIELDS).lean(), by = new Map(cands.map(c => [c.id, c]));
  baza = baza.filter(id => by.has(id) && askSvc.reachable(by.get(id)) && by.get(id).jobStatus !== 'not_looking').slice(0, 40);
  const all = th.concat(baza);
  let key = '';
  if (all.length) {
    // Kalit — chaqirish, savol va rasm uchun ruxsat (Mini App qidiruvi bilan bir xil seans)
    const old = await SearchSession.findOne({ agencyId, clientId, vacancyId: v.id, summary: 'hr', createdAt: { $gte: new Date(now - 12 * 3600e3) } }).lean();
    key = old ? old.key : crypto.randomBytes(12).toString('hex');
    if (old) await SearchSession.updateOne({ _id: old._id }, { $addToSet: { candidateIds: { $each: all } } });
    else await SearchSession.create({ key, agencyId, clientId, vacancyId: v.id, criteria: { role: v.role }, summary: 'hr', candidateIds: all, includeTest: !!v.isTest });
  }
  return { key, th, baza, nomzod: Object.fromEntries(all.map(id => [id, personOf(by.get(id), { tel: own.has(id) })])), chat: await chats(client, all) };
}

/** Bazadagi (hali so'rovda yo'q) odam bilan yozishma: { nomzod: [xabarlar] } */
async function chats(client, ids) {
  const by = groupBy(await Ask.find({ agencyId: client.agencyId, clientId: client.id, candidateId: { $in: ids } }).sort({ createdAt: 1 }).lean(), x => x.candidateId);
  return Object.fromEntries([...by].map(([id, A]) => [id, { m: chatOf(A), savol: A.filter(q => q.status === 'sent').length }]));
}

/** Saqlangan odamni chaqirish uchun so'rovning qidiruv kaliti: odam o'sha seansga qo'shiladi (inviteBase faqat seansdagini chaqiradi) */
async function keyFor(client, v, candidateId, now = new Date()) {
  const q = { agencyId: client.agencyId, clientId: client.id, vacancyId: v.id, summary: 'hr' };
  const old = await SearchSession.findOneAndUpdate({ ...q, createdAt: { $gte: new Date(now - 12 * 3600e3) } }, { $addToSet: { candidateIds: candidateId } }).lean();
  if (old) return old.key;
  const key = crypto.randomBytes(12).toString('hex');
  await SearchSession.create({ key, ...q, criteria: { role: v.role }, candidateIds: [candidateId], includeTest: !!v.isTest });
  return key;
}

/** PDF uchun: panel ko'radigan odam (telefon qoidasi bilan) va savollarga javoblari */
async function cvOf(client, candidateId) {
  const agencyId = client.agencyId, clientId = client.id, c = await Candidate.findOne({ restaurantId: agencyId, id: candidateId }, CAND_FIELDS + ' role desiredPosition').lean();
  if (!c) return null;
  const [own, pairs, A] = await Promise.all([contactView.ownIds({ agencyId, clientId, candidateIds: [candidateId] }), contactView.openPairs({ agencyId, clientId, candidateIds: [candidateId] }), Ask.find({ agencyId, clientId, candidateId, status: 'answered' }).sort({ createdAt: 1 }).limit(8).lean()]);
  const n = personOf(c, { tel: own.has(candidateId) || pairs.some(p => p.phone) });
  if (!n.chiq) { const x = await Application.findOne({ agencyId, clientId, candidateId, 'screen.start': { $nin: ['', null] } }, 'screen.start').sort({ createdAt: -1 }).lean(); n.chiq = CHIQ[x?.screen?.start] || ''; }
  return { n, lavozim: KINDS[kindOf(c.role, c.desiredPosition)] && c.role !== 'boshqa' ? KINDS[kindOf(c.role, c.desiredPosition)] : c.desiredPosition || '', savollar: A.filter(x => x.answer).map(x => ({ q: askSvc.textOf(x, 'uz'), a: x.answer })) };
}

/** Panel e'loni havolasi: shu havola bilan kelgan odam kompaniyaning o'ziniki (applications.ownFor) */
const applyPayload = vacancyId => `v_${vacancyId}_hr`;

module.exports = { KINDS, GOALS, kindOf, lavOf, roleOfKind, memberId, members, branch, branchOf, placeNames, say, welcome, canPay, reqName, ivPlace, memberOf, headId, ownerOf, placeOf, stageOf, personOf, snapshot, pool, keyFor, cvOf, applyPayload };
