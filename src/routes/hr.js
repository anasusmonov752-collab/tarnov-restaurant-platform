// ── TALENTHUB HR (/hr.html) — kompyuterdagi panel ────────────
// Nomzod bilan amallar (chaqirish, natija, ishga olish, rad etish, savol) Mini App endpointlaridan o'tadi: /api/ma/*, kirish —
// cookie (services/hrLogin). Bu yerda faqat telefonda yo'q narsalar: kirish, umumiy holat, filial so'rovlari, mas'ul rekruter,
// muddat, jamoa va maqsadlar.
const zlib = require('zlib');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();
const { asyncHandler } = require('../middleware/errorHandler');
const ma = require('./miniapp');
const hr = require('../services/hr');
const login = require('../services/hrLogin');
const tg = require('../services/telegram');
const vac = require('../services/vacancy');
const xarita = require('../services/xarita');
const credits = require('../services/credits');
const Shortlist = require('../models/Shortlist');
const Client = require('../models/Client');
const Vacancy = require('../models/Vacancy');
const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Interview = require('../models/Interview');
const interviews = require('../services/interviews');
const appLife = require('../services/appLife');
const HrRequest = require('../models/HrRequest');
const HrSave = require('../models/HrSave');
const hrCv = require('../services/hrCv');
const blobs = require('../services/blobs');
const relay = require('../services/botRelay');
const br = require('../services/hrBranch');
const rekruter = require('../services/rekruter');
const konsol = require('../services/rekKonsol');
const topshiriq = require('../services/topshiriq');
const askSvc = require('../services/ask');
const { publicBase } = require('../utils/publicBase');
const I18N = require('../../public/js/th-i18n');

const KUN = 864e5;
const lim = (max, windowMs = 60e3) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { error: 'Juda ko\'p so\'rov. Bir daqiqadan keyin urinib ko\'ring' } });
const bad = (res, error, code = 400) => res.status(code).json({ error });
const one = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// ══ Kirish ══
router.post('/login', lim(10), asyncHandler(async (req, res) => {
  if (!tg.isPlatformReady()) return bad(res, 'Bot sozlanmagan', 503);
  res.json(await login.begin());
}));
router.get('/login/:key', lim(120), asyncHandler(async (req, res) => {
  const r = await login.poll(String(req.params.key || ''));
  if (r.cookie) res.cookie(login.COOKIE, r.cookie, login.cookieOpts(req));
  res.json({ state: r.state });
}));

// Quyidagi hamma so'rov faqat panel cookie'si bilan: boshqa saytdagi forma sarlavha qo'sha olmaydi (CSRF)
// Xarita bo'laklari alohida hisobda: bitta ochilishda 24–35 tasi so'raladi, ish so'rovlarini siqib qo'ymasin
const limIsh = lim(240), limXar = lim(3000);      // 3D shahar birinchi ochilishda ~200 bo'lak so'raydi (keyin brauzerda), bitta ofisda bir necha rekruter bo'ladi
router.use((req, res, next) => (req.path.startsWith('/map/') ? limXar : limIsh)(req, res, next));
router.use((req, res, next) => (req.get(login.HEADER) ? next() : bad(res, 'Qaytadan kiring', 401)));
router.use(ma.clientGuard);
router.use((req, res, next) => {
  if (!req.hrWeb) return bad(res, 'Qaytadan kiring', 401);
  req.men = hr.memberOf(req.client, req.tgUid);
  return req.men ? next() : bad(res, 'Qaytadan kiring', 401);
});
const boss = (req, res, next) => (req.men.rol === 'hr' ? next() : bad(res, 'Buni faqat HR rahbari qila oladi', 403));

router.post('/logout', asyncHandler(async (req, res) => {
  await login.end((req.cookies || {})[login.COOKIE]);
  res.clearCookie(login.COOKIE, { path: '/' }); res.json({ ok: true });
}));

// ══ Holat ══
router.get('/state', asyncHandler(async (req, res) => {
  const iz = await require('../services/iz').belgi(req.client);      // holatdan OLDIN: orada o'zgargani keyingi tekshiruvda seziladi
  const s = await hr.snapshot(req.client, req.tgUid, { appFilter: ma.visibleApps(req.client) });
  s.bot = await tg.platformUsername();
  s.iz = iz; res.json(s);
}));

// Biror narsa o'zgardimi (services/iz): panel shuni tez-tez so'raydi, to'liq holatni faqat o'zgarganda oladi
router.get('/iz', asyncHandler(async (req, res) => res.json({ iz: await require('../services/iz').belgi(req.client) })));

// Xarita plitkasi (services/xarita): o'zgarmaydi hisob, brauzer bir oy saqlaydi. Ulanmasa — panel xaritasiz ham ishlaydi
router.get('/map/:z/:x/:y', asyncHandler(async (req, res) => {
  const [z, x, y] = [req.params.z, req.params.x, req.params.y].map(Number);
  if (!xarita.togri(z, x, y)) return bad(res, 'Bunday joy yo\'q', 404);
  let b; try { b = await xarita.plitka(z, x, y); } catch (e) { console.error('[HR] xarita:', e.message); return bad(res, 'Xarita ochilmadi', 502); }
  res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, max-age=2592000, immutable', Vary: 'Accept-Encoding' });
  if (!/\bgzip\b/.test(req.get('accept-encoding') || '')) return res.send(zlib.gunzipSync(b));
  res.set('Content-Encoding', 'gzip').send(b);
}));

/** So'rov (vakansiya): kompaniyaniki va shu odamga ruxsat etilgan bo'lsin */
async function mine(req, res, id) {
  const v = await Vacancy.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, id: String(id || '') });
  if (!v) { bad(res, 'So\'rov topilmadi', 404); return null; }
  if (req.men.rol === 'rek' && hr.ownerOf(req.client, v) !== req.men.id) { bad(res, 'Bu so\'rov boshqa rekruterda', 403); return null; }
  return v;
}

router.get('/pool/:id', asyncHandler(async (req, res) => {
  const v = await mine(req, res, req.params.id); if (!v) return;
  if (v.status !== 'open') return res.json({ key: '', th: [], baza: [], nomzod: {} });
  res.json(await hr.pool(req.client, v.toObject(), { criteriaOf: ma.vacancyCriteria, appFilter: ma.visibleApps(req.client) }));
}));
router.post('/pool/:id/hide', asyncHandler(async (req, res) => {
  const v = await mine(req, res, req.params.id); if (!v) return;
  const id = one((req.body || {}).candidateId, 60); if (!id) return bad(res, 'Nomzod topilmadi');
  await Vacancy.updateOne({ _id: v._id }, { $addToSet: { 'hr.hidden': id } });
  res.json({ ok: true });
}));

// ══ Saqlanganlar, rezyume PDF ══
// Ko'rish huquqi — Mini App bilan bitta qoida (clientKnows): arizasi, tanlovi, savoli yoki qidiruvda ko'rilgani bo'lsin
router.post('/saved', asyncHandler(async (req, res) => {
  const b = req.body || {}, c = req.client, candidateId = one(b.candidateId, 60), q = { clientId: c.id, by: req.men.id, candidateId };
  if (!candidateId) return bad(res, 'Nomzod topilmadi');
  if (!b.on) { await HrSave.deleteOne(q); return res.json({ ok: true }); }
  if (!await ma.clientKnows(c.agencyId, c.id, candidateId)) return bad(res, 'Nomzod topilmadi', 404);
  if (await HrSave.countDocuments({ clientId: c.id, by: req.men.id }) >= 500) return bad(res, 'Saqlanganlar 500 taga yetdi. Eskilarini olib tashlang');
  await HrSave.updateOne(q, { $setOnInsert: { agencyId: c.agencyId, vacancyId: one(b.vacancyId, 60), at: new Date() } }, { upsert: true });
  res.json({ ok: true });
}));
router.post('/pool/:id/key', asyncHandler(async (req, res) => {
  const v = await mine(req, res, req.params.id); if (!v) return;
  const c = req.client, id = one((req.body || {}).candidateId, 60);
  if (v.status !== 'open') return bad(res, 'Bu so\'rov ochiq emas');
  if (!id || !await HrSave.exists({ clientId: c.id, by: req.men.id, candidateId: id })) return bad(res, 'Nomzod topilmadi', 404);
  res.json({ key: await hr.keyFor(c, v, id) });
}));
router.get('/cv/:id', asyncHandler(async (req, res) => {
  const c = req.client, id = String(req.params.id);
  // Saqlangan odamning qidiruv seansi 24 soatda o'chadi, saqlangani esa qoladi
  if (!await ma.clientKnows(c.agencyId, c.id, id) && !await HrSave.exists({ clientId: c.id, by: req.men.id, candidateId: id })) return bad(res, 'Nomzod topilmadi', 404);
  const x = await hr.cvOf(c, id); if (!x) return bad(res, 'Nomzod topilmadi', 404);
  const b = await hrCv.bufer({ ...x, photo: await blobs.photo(c.agencyId, id) });
  res.set({ 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store', 'Content-Length': String(b.length) }).end(b);
}));

// ══ Ko'pchilikka birdan ══
// items — [[vakansiya, nomzod], ...]. Har biri telefondagi bilan BIR XIL qoidadan o'tadi (inviteApp/inviteBase): kimdadir yiqilsa,
// qolganlari to'xtamaydi, sababi qaytadi. Sahifa yopilsa ham oxirigacha bajariladi.
const RJ = ['exp', 'req', 'sched', 'salary', 'other'], KOP = { chaqir: 30, rad: 300, yashir: 300 };
router.post('/bulk', asyncHandler(async (req, res) => {
  const b = req.body || {}, c = req.client, agencyId = c.agencyId, max = KOP[b.act], T = (Array.isArray(b.items) ? b.items : []).map(x => [String((x || [])[0] || ''), String((x || [])[1] || '')]);
  if (!max) return bad(res, 'Amal noto\'g\'ri');
  if (!T.length || T.some(([z, n]) => !z || !n) || new Set(T.map(x => x.join('~'))).size !== T.length) return bad(res, 'Nomzodlarni belgilang');
  if (b.act === 'chaqir' && new Set(T.map(x => x[1])).size !== T.length) return bad(res, 'Bir odam ikki marta belgilangan');
  if (T.length > max) return bad(res, `Bir martada ${max} kishigacha`);
  const V = {}; for (const z of new Set(T.map(x => x[0]))) { V[z] = await mine(req, res, z); if (!V[z]) return; }
  if (b.act === 'yashir') {
    for (const z in V) await Vacancy.updateOne({ _id: V[z]._id }, { $addToSet: { 'hr.hidden': { $each: T.filter(x => x[0] === z).map(x => x[1]) } } });
    return res.json({ ok: T.length, xato: [] });
  }
  const A = new Map((await Application.find({ agencyId, clientId: c.id, vacancyId: { $in: Object.keys(V) }, candidateId: { $in: T.map(x => x[1]) }, ...ma.visibleApps(c) }).sort({ createdAt: 1 }).lean()).map(a => [a.vacancyId + '~' + a.candidateId, a]));
  const xato = []; let ok = 0;
  if (b.act === 'rad') {
    const why = String(b.reason || ''), now = new Date(), yop = {}; if (!RJ.includes(why)) return bad(res, 'Sababini tanlang');
    for (const [z, n] of T) {
      const a = A.get(z + '~' + n), r = a && await Application.updateOne({ _id: a._id, state: { $nin: ['shortlisted', 'rejected'] } }, { $set: { state: 'rejected', reason: why, decidedAt: now, updatedAt: now } });
      if (r && r.modifiedCount) { ok++; (yop[n] ||= []).push(V[z].toObject()); } else xato.push({ n, m: 'Bu ariza bo\'yicha qaror qabul qilingan' });
    }
    res.json({ ok, xato });
    // Nomzodga BITTA xabar, nechta ishi yopilsa ham; panel Telegram'ni kutmaydi
    const cand = await Candidate.find({ restaurantId: agencyId, id: { $in: Object.keys(yop) } }, 'id tgChatId tgState lang tgLang').lean().catch(() => []);
    for (const k of cand) await appLife.notifyClientReject(k, { vacancies: yop[k.id], client: c, why, appBase: publicBase(req) });
    return;
  }
  const at = Array.isArray(b.at) ? b.at : [];
  if (at.length !== T.length || at.some(x => isNaN(new Date(x)))) return bad(res, 'Suhbat vaqtini tanlang');
  for (const [i, [z, n]] of T.entries()) {
    const a = A.get(z + '~' + n), body = { mode: 'fixed', at: at[i], place: String(b.place || '') };
    try { await (a ? ma.inviteApp(req, a.id, body, true) : ma.inviteBase(req, b.key, n, body, true)); ok++; }
    catch (e) { if (!e.status) console.error('[HR] birdan chaqirish:', e.message); xato.push({ n, m: e.status ? e.message : 'Chaqirilmadi', kr: !!e.noCredits }); }
  }
  res.json({ ok, xato });
  if (ok) await interviews.adminSay(agencyId, `📅 ${c.name}: ${ok} kishi birdan suhbatga chaqirildi — ${[...new Set(Object.values(V).map(v => v.title))].join(', ')}`).catch(() => {});
}));

// ══ AI rekruter (services/rekruter) ══
// Yoqish faqat rahbarda. Nomzod savoliga javob — bir marta yoziladi, keyingilarga AI aytadi. start — eski arizachilar bilan suhbatni boshlash
router.post('/rek/mode', boss, asyncHandler(async (req, res) => {
  const m = String((req.body || {}).mode || ''); if (!['', 'ask', 'auto'].includes(m)) return bad(res, 'Noto\'g\'ri tanlov');
  // z: null — hamma vakansiyada, ro'yxat — faqat shularda
  let z = (req.body || {}).z; z = Array.isArray(z) ? (await Vacancy.find({ agencyId: req.client.agencyId, clientId: req.client.id, id: { $in: z.slice(0, 200).map(String) } }, 'id').lean()).map(v => v.id) : null;
  if (m && z && !z.length) return bad(res, 'Kamida bitta vakansiya tanlang');
  await Client.updateOne({ _id: req.client._id }, { $set: { 'hr.ai': m, ...(z ? { 'hr.aiZ': z } : {}) }, ...(z ? {} : { $unset: { 'hr.aiZ': 1 } }) }); res.json({ ok: true, mode: m, z });
}));
router.post('/rek/:id/answer', asyncHandler(async (req, res) => {
  const [vacancyId, candidateId] = req.params.id.split('~');       // panelda ariza: vakansiya~nomzod
  const a = await Application.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, vacancyId, candidateId: candidateId || '', 'rek.ask.0': { $exists: true } }, 'id vacancyId').lean(); if (!a) return bad(res, 'Ariza topilmadi', 404);
  if (!await mine(req, res, a.vacancyId)) return;
  try { res.json(await rekruter.hrJavob({ client: req.client, appId: a.id, i: Math.trunc(+(req.body || {}).i) || 0, text: (req.body || {}).text })); }
  catch (e) { if (!e.status) throw e; bad(res, e.message, e.status); }
}));
router.post('/rek/start', lim(6), asyncHandler(async (req, res) => {
  const ids = [...new Set((Array.isArray((req.body || {}).ids) ? req.body.ids : []).map(String))]; if (!ids.length || ids.length > 20) return bad(res, 'Bir martada 20 kishigacha');
  if (rekruter.yoq(req.client)) return bad(res, 'AI rekruter yoqilmagan');
  const as = await Application.find({ agencyId: req.client.agencyId, clientId: req.client.id, $and: [ma.visibleApps(req.client), { $or: ids.map(x => x.split('~')).map(([vacancyId, candidateId]) => ({ vacancyId, candidateId: candidateId || '' })) }] }, 'id vacancyId').lean();
  for (const z of new Set(as.map(a => a.vacancyId))) if (!await mine(req, res, z)) return;
  const n = Math.min(20, Math.max(1, Math.trunc(+req.body.n) || 20)); let ok = 0, hr_ = 0, kor = 0;      // «5 tasiga yoz»: mos kelmagani hisobga kirmaydi, keyingisiga o'tiladi
  for (const a of as) { if (ok >= n) break; kor++; const r = await rekruter.boshla(a.id, { qol: true }).catch(e => { console.error('[REK] start:', e.message); return null; }); if (r) r.state === 'hr' ? hr_++ : ok++; }
  res.json({ ok, hr: hr_, qolgan: (kor < as.length ? kor : ids.length) - ok - hr_ });
}));

// ── AI bo'limi (panel: ai.js). Suhbatni qo'lga olish, bilim, qoida, sinov, buyruq ──
const rekAriza = async (req, res) => {
  const [vacancyId, candidateId] = String(req.params.id).split('~'), a = await Application.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, vacancyId, candidateId: candidateId || '', 'rek.state': { $nin: ['', null] } }).lean();
  if (!a) { bad(res, 'Suhbat topilmadi', 404); return null; }
  return await mine(req, res, a.vacancyId) ? a : null;
};
const rekYoq = res => rekruter.yoqKalit() ? (bad(res, 'AI hozir ulanmagan', 503), true) : false;
const xatoK = (m, status) => Object.assign(new Error(m), { status });
const rekYoz = async (client, a, text) => {
  if (a.src !== 'own' && askSvc.clean(text) !== text.replace(/\s+/g, ' ')) throw xatoK('Bu nomzodga telefon va havola yuborib bo\'lmaydi', 400);
  await rekruter.navbat(a.candidateId, async () => {
    const { c } = await rekruter.yukla(a); if (!interviews.reachable(c)) throw xatoK('Nomzod Telegramda emas', 400);
    const m = await rekruter.yubor(c, client.name + ' HR:\n\n' + text).catch(() => null); if (!m) throw xatoK('Xabar yetib bormadi', 502);
    await rekruter.saqla(a, { state: 'hr', why: 'Siz yozishyapsiz', odam: new Date(), need: '', prop: null, ...(topshiriq.faol(await Application.findOne({ _id: a._id }, 'rek.vaz').lean()) ? { 'vaz.h': 'toxta', 'vaz.t': new Date() } : {}) }, [['h', text]]);
  });
};
// HR o'zi yozadi: suhbat uning qo'liga o'tadi, AI jim turadi. Kontakt yopiq nomzodga telefon va havola ketmaydi
router.post('/rek/:id/yoz', lim(30), asyncHandler(async (req, res) => {
  const a = await rekAriza(req, res); if (!a) return;
  const text = String((req.body || {}).text || '').trim().slice(0, 1000); if (text.length < 2) return bad(res, 'Xabar bo\'sh');
  await rekYoz(req.client, a, text).then(() => res.json({ ok: true }), e => { if (!e.status) throw e; bad(res, e.message, e.status); });
}));
// on: true — men yozaman; false — AI davom ettirsin (yetishmagan narsa qolgan bo'lsa, o'shani so'raydi)
router.post('/rek/:id/odam', lim(30), asyncHandler(async (req, res) => {
  const a0 = await rekAriza(req, res); if (!a0) return;
  if ((req.body || {}).on) { await Application.updateOne({ _id: a0._id }, { $set: { 'rek.odam': new Date(), 'rek.state': 'hr', 'rek.why': 'Siz yozishyapsiz', ...(topshiriq.faol(a0) ? { 'rek.vaz.h': 'toxta', 'rek.vaz.t': new Date() } : {}) } }); return res.json({ ok: true }); }
  if (rekruter.yoq(req.client, a0.vacancyId)) return bad(res, 'AI bu vakansiyada yoqilmagan');
  res.json(await rekruter.davom(a0.id));
}));
router.post('/rek/:id/mos', asyncHandler(async (req, res) => {
  const a = await rekAriza(req, res); if (!a) return; if (!['new', 'seen'].includes(a.state)) return bad(res, 'Bu ariza bo\'yicha qaror qilingan');
  // Talab qayta to'siq bo'lmaydi: AI darrov suhbat vaqtini taklif qiladi. AI o'chiq bo'lsa, chaqirishni HR bosadi
  if (rekruter.yoq(req.client, a.vacancyId)) { await Application.updateOne({ _id: a._id }, { $set: { 'rek.mos': new Date(), 'rek.state': 'ready', 'rek.why': 'Siz mos deb belgiladingiz' } }); return res.json({ ok: true, h: 'ready' }); }
  res.json(await rekruter.davom(a.id, { mos: true }));
}));
// Vazifa: bitta vakansiya, bir marta. Nechta odam, qaysi kun va soatlarda, o'z savollari, zaxira. toxta — AI shu ishda to'xtaydi
router.post('/rek/topshir', lim(30), asyncHandler(async (req, res) => {
  const b = req.body || {}, v = await mine(req, res, b.z); if (!v) return; const c = req.client, bor = (c.hr && c.hr.ai) ? (Array.isArray(c.hr.aiZ) ? [...c.hr.aiZ] : (await Vacancy.find({ agencyId: c.agencyId, clientId: c.id, status: 'open' }, 'id').lean()).map(x => x.id)) : [];
  if (b.toxta) { const Z = bor.filter(x => x !== v.id); await Client.updateOne({ _id: c._id }, { $set: { 'hr.aiZ': Z } }); await Vacancy.updateOne({ _id: v._id }, { $push: jurnal(v, req, 'AI to\'xtatildi') }); return res.json({ ok: true }); }
  if (rekYoq(res)) return; if (v.status !== 'open') return bad(res, 'Vakansiya ochiq emas');
  const son = Math.trunc(+b.son); if (!(son >= 1 && son <= 200)) return bad(res, 'Nechta odam kerakligini yozing');
  const T = b.vaqt || {}, kun = [...new Set((Array.isArray(T.kun) ? T.kun : []).map(Number).filter(n => n >= 1 && n <= 7))].sort(), hm = x => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x || '')) ? +x.slice(0, 2) * 60 + +x.slice(3) : -1;
  if (!kun.length) return bad(res, 'Suhbat kunlarini tanlang'); if (hm(T.dan) < 0 || hm(T.gacha) < 0 || hm(T.gacha) - hm(T.dan) < 60) return bad(res, 'Suhbat soatlari kamida bir soat bo\'lsin');
  const eski = ((v.hr || {}).savol || []), L = []; for (const x of [...new Set((Array.isArray(b.savol) ? b.savol : []).map(s => one(s, 200)))].filter(Boolean).slice(0, 3)) { if (x.length < 5) return bad(res, 'Savolni to\'liq yozing'); const e = eski.find(s => s.q === x); L.push(e ? { id: e.id, q: e.q, ru: e.ru || '' } : { id: uuidv4().slice(0, 6), q: x, ru: await konsol.ruscha(x, c.agencyId) }); }
  await Vacancy.updateOne({ _id: v._id }, { $set: { 'hr.aiLim': son, 'hr.vaqt': { days: kun, from: T.dan, to: T.gacha }, 'hr.savol': L, 'hr.zaxira': !!b.zaxira, 'hr.aiAt': (v.hr && v.hr.aiAt) || new Date() }, $push: jurnal(v, req, bor.includes(v.id) ? 'AI vazifasi o\'zgardi' : 'AI\'ga topshirildi') });
  await Client.updateOne({ _id: c._id }, { $set: { 'hr.ai': 'auto', 'hr.aiZ': [...new Set([...bor, v.id])] } }); res.json({ ok: true });
}));
// Bitta javob — bir xil savol bergan hammaga. bilim: false — faqat shu odamlarga, AI eslab qolmaydi
router.post('/rek/javob', lim(30), asyncHandler(async (req, res) => {
  const b = req.body || {}, Q = (Array.isArray(b.items) ? b.items : []).slice(0, 40), text = one(b.text, 500); if (!Q.length || text.length < 2) return bad(res, 'Javob bo\'sh');
  let yetdi = 0, n = 0; const bor = new Set();
  for (const x of Q) {
    const [vacancyId, candidateId] = String((x || {}).id).split('~'), a = await Application.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, vacancyId, candidateId: candidateId || '', 'rek.ask.0': { $exists: true } }, 'id vacancyId').lean(); if (!a) continue;
    if (!await mine(req, res, a.vacancyId)) return;
    try { const r = await rekruter.hrJavob({ client: req.client, appId: a.id, i: Math.trunc(+x.i) || 0, text, bilim: b.bilim !== false && !bor.has(vacancyId) }); n++; bor.add(vacancyId); if (r.yetdi) yetdi++; } catch (e) { if (e.kontakt) return bad(res, e.message); if (!e.status) throw e; }
  }
  if (!n) return bad(res, 'Bu savolga javob berilgan'); res.json({ ok: true, n, yetdi });
}));
const jurnal = (v, req, m) => ({ 'hr.log': { $each: [{ t: new Date(), by: req.men.nom, m }], $slice: -60 } });
// Bilim: z — bir nechta vakansiyaga birdan qo'shish; eski — tahrirlash yoki (a bo'sh bo'lsa) o'chirish
router.post('/rek/bilim', asyncHandler(async (req, res) => {
  const b = req.body || {}, q = one(b.q, 200), a = one(b.a, 500), eski = b.eski ? one(b.eski, 300) : '', Z = [...new Set((Array.isArray(b.z) ? b.z : []).map(String))].slice(0, 100); if (!Z.length) return bad(res, 'Vakansiya tanlanmagan'); if (!eski && !(q && a)) return bad(res, 'Savol va javobni yozing');
  const V = []; for (const id of Z) { const v = await mine(req, res, id); if (!v) return; V.push(v); }
  for (const v of V) { const L = ((v.hr && v.hr.qa) || []).map(x => ({ q: x.q, a: x.a })), i = L.findIndex(x => one(x.q, 300) === (eski || q)); if (i >= 0) a ? L[i] = { q: q || L[i].q, a } : L.splice(i, 1); else if (a && q) L.push({ q, a }); await Vacancy.updateOne({ _id: v._id }, { $set: { 'hr.qa': L.slice(-30) } }); }
  res.json({ ok: true });
}));
// Qoida: nice — «bo'lsa yaxshi» talablar, savol — o'z savollari (3 tagacha), lim — nechta mos odamda to'xtash
router.post('/rek/qoida', lim(30), asyncHandler(async (req, res) => {
  const b = req.body || {}, Z = [...new Set((Array.isArray(b.z) ? b.z : []).map(String))].slice(0, 100), set = {}; if (!Z.length) return bad(res, 'Vakansiya tanlanmagan');
  const V = []; for (const id of Z) { const v = await mine(req, res, id); if (!v) return; V.push(v); }
  if (b.lim !== undefined) { const n = Math.trunc(+b.lim); if (!(n >= 0 && n <= 500)) return bad(res, 'Son noto\'g\'ri'); set['hr.aiLim'] = n; }
  const ru = new Map();
  for (const v of V) {
    const h = v.hr || {}, S = { ...set }, M = [];
    if (b.tur) { if (!['exp', 'lang', 'time'].includes(b.tur)) return bad(res, 'Noto\'g\'ri talab'); const N = new Set(h.nice || []); b.qattiq ? N.delete(b.tur) : N.add(b.tur); S['hr.nice'] = [...N]; M.push('AI talabi o\'zgardi'); }
    if (b.yangi) { const q = one(b.yangi, 200), L = (h.savol || []).map(x => ({ id: x.id, q: x.q, ru: x.ru || '' })); if (q.length < 5) return bad(res, 'Savolni to\'liq yozing'); if (L.length >= 3) return bad(res, 'Ko\'pi bilan 3 ta savol: nomzod uzun so\'roqdan qochadi'); if (!L.some(x => x.q === q)) { if (!ru.has(q)) ru.set(q, await konsol.ruscha(q, req.client.agencyId)); L.push({ id: uuidv4().slice(0, 6), q, ru: ru.get(q) }); } S['hr.savol'] = L; M.push('AI yangi savol so\'raydi'); }
    if (b.ochir) S['hr.savol'] = (h.savol || []).filter(x => x.id !== String(b.ochir)).map(x => ({ id: x.id, q: x.q, ru: x.ru || '' }));
    if (Object.keys(S).length) await Vacancy.updateOne({ _id: v._id }, { $set: S, ...(M.length ? { $push: jurnal(v, req, M.join(', ')) } : {}) });
  }
  res.json({ ok: true });
}));
router.post('/rek/sinov', lim(20), asyncHandler(async (req, res) => { const b = req.body || {}, v = await mine(req, res, b.z); if (!v) return; if (rekYoq(res)) return; res.json(await konsol.sinov({ client: req.client, v: v.toObject(), kim: b.kim || {}, holat: b.holat, text: String(b.text || '').trim() })); }));
router.post('/rek/tekshir', boss, lim(2), asyncHandler(async (req, res) => {
  const v = await mine(req, res, (req.body || {}).z); if (!v) return; if (rekYoq(res)) return;
  const R = await konsol.tekshir({ client: req.client, v: v.toObject() }); await Vacancy.updateOne({ _id: v._id }, { $set: { 'hr.aiTek': { at: new Date(), ok: R.filter(x => x.ok).length, n: R.length } } }); res.json({ ok: true, natija: R });
}));
router.post('/rek/buyruq', lim(12), asyncHandler(async (req, res) => {
  const b = req.body || {}, text = one(b.text, 800); if (text.length < 4) return bad(res, 'Buyruqni yozing'); if (rekYoq(res)) return;
  const V = (await Vacancy.find({ agencyId: req.client.agencyId, clientId: req.client.id, status: 'open' }).sort({ createdAt: -1 }).limit(60).lean()).filter(v => req.men.rol !== 'rek' || hr.ownerOf(req.client, v) === req.men.id);
  res.json(await konsol.buyruq({ text, ochiq: !!b.ochiq, oldin: String(b.oldin || '').slice(0, 900), vaks: V.map(v => ({ id: v.id, nom: vac.titleFor(v, 'uz'), savol: ((v.hr || {}).savol || []).map(s => s.q), joy: ((req.client.places || []).find(p => p.id === hr.placeOf(req.client, v)) || {}).name || '' })), agencyId: req.client.agencyId }));
}));

// ── Laylo bilan suhbat (services/laylo): HR oddiy gap yozadi, Laylo javob beradi yoki reja tuzadi. Rejani panel shu fayldagi oddiy yo'llar bilan bajaradi ──
const laylo = require('../services/laylo'), layK = req => ({ client: req.client, m: hr.memberOf(req.client, req.tgUid) }), layQ = f => asyncHandler(async (req, res) => { if (!layK(req).m) return bad(res, 'Qaytadan kiring', 403); try { res.json(await f(req, req.body || {})); } catch (e) { if (!e.status) throw e; bad(res, e.message, e.status); } });
router.get('/laylo', layQ(req => laylo.ol({ ...layK(req), n: Math.trunc(+req.query.n) || 40 })));
router.get('/laylo/ish', layQ(req => laylo.kutIsh(req.client, req.men.id, req.query)));
router.post('/laylo', lim(20), layQ((req, b) => laylo.yoz({ ...layK(req), text: b.text, ek: String(b.ek || '').slice(0, 120), ovoz: b.ovoz === true })));
const lOvoz = require('../services/layloOvoz');      // HR gapiradi, Laylo ovozda javob beradi
router.post('/laylo/eshit', lim(60), express.raw({ type: ['audio/*', 'video/*'], limit: '4mb' }), layQ(req => { laylo.tayyorla(req.client, layK(req).m); return lOvoz.eshit(req.body, req.headers['content-type'], req.client); }));
const layAyt = async (req, res, text) => {
  let o; try { o = await lOvoz.ayt({ client: req.client, text }); } catch (e) { if (!e.status) throw e; return bad(res, e.message, e.status); }
  res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' }); const s = require('stream').Readable.fromWeb(o); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res);
};
router.post('/laylo/ayt', lim(40), asyncHandler(async (req, res) => (layK(req).m ? layAyt(req, res, (req.body || {}).t) : bad(res, 'Qaytadan kiring', 403))));
// Ovozli savolning javobi: panel savolni yuborgan zahoti ochib qo'yadi, matn tayyor bo'lishi bilan ovoz oqib keladi
router.post('/laylo/ovoz', lim(40), asyncHandler(async (req, res) => {
  const { m } = layK(req); if (!m) return bad(res, 'Qaytadan kiring', 403); const t = lOvoz.bor() ? await laylo.gapi(req.client, m.id) : ''; if (res.destroyed) return; if (!t) return res.status(204).end();
  res.set('X-Gap', String(t.length)); await layAyt(req, res, t);
}));
router.post('/laylo/toxta', layQ(async req => laylo.toxta(req.client, req.men.id)));
router.post('/laylo/korildi', layQ(req => laylo.korildi(layK(req))));
router.post('/laylo/:id/bosh', lim(30), layQ(req => laylo.bosh({ ...layK(req), id: req.params.id })));
router.post('/laylo/:id/natija', lim(30), layQ((req, b) => laylo.natija({ ...layK(req), id: req.params.id, nat: b.nat })));
router.post('/laylo/:id/bekor', lim(30), layQ(req => laylo.bekor({ ...layK(req), id: req.params.id })));

// ── Topshiriq: Laylo nomzoddan bilib oladi (services/topshiriq). Avval savollar tuziladi, HR tasdiqlagach suhbat boshlanadi ──
const topAr = async (req, res, max) => {
  const ids = [...new Set((Array.isArray((req.body || {}).ids) ? req.body.ids : []).map(String))]; if (!ids.length || ids.length > max) { bad(res, ids.length ? `Bir martada ${max} kishigacha` : 'Nomzodni tanlang'); return null; }
  const as = await Application.find({ agencyId: req.client.agencyId, clientId: req.client.id, $and: [ma.visibleApps(req.client), { $or: ids.map(x => x.split('~')).map(([vacancyId, candidateId]) => ({ vacancyId, candidateId: candidateId || '' })) }] }).lean();
  if (!as.length) { bad(res, 'Nomzod topilmadi', 404); return null; }
  for (const z of new Set(as.map(a => a.vacancyId))) if (!await mine(req, res, z)) return null; return as;
};
router.post('/topshiriq/reja', lim(12), asyncHandler(async (req, res) => {
  const b = req.body || {}, text = one(b.text, 800); if (text.length < 4) return bad(res, 'Topshiriqni yozing'); if (rekYoq(res)) return;
  const as = await topAr(req, res, 20); if (!as) return; const { c, v } = await rekruter.yukla(as[0]); if (!v) return bad(res, 'Vakansiya topilmadi', 404); if (b.baho && as.some(a => a.vacancyId !== v.id)) return bad(res, 'Bir martada bitta vakansiya nomzodlari baholanadi');
  const r = await topshiriq.reja({ client: req.client, v, text, oldin: topshiriq.tozaQ(b.oldin), baho: !!b.baho, ...(as.length === 1 ? { a: as[0], c } : {}) });
  if (!r.Q.length) return bad(res, r.izoh || 'Savol tuzib bo\'lmadi. Nimani bilish kerakligini aniqroq yozing'); res.json(r);
}));
router.post('/topshiriq', lim(12), asyncHandler(async (req, res) => {
  const b = req.body || {}, Q = topshiriq.tozaQ(b.Q); if (!Q.length) return bad(res, 'Savollarni yozing'); if (rekYoq(res)) return;
  const as = await topAr(req, res, 20); if (!as) return; const xato = []; let ok = 0, kech = 0, tp = null;
  if (b.baho) { if (as.some(a => a.vacancyId !== as[0].vacancyId)) return bad(res, 'Bir martada bitta vakansiya nomzodlari baholanadi'); const { v } = await rekruter.yukla(as[0]); try { tp = await topshiriq.toplam({ v, Q, taj: b.taj, kim: req.men.id }); } catch (e) { if (!e.status) throw e; return bad(res, e.message, e.status); } }
  for (const a of as) try { const r = await topshiriq.ber({ client: req.client, appId: a.id, kim: req.men.id, matn: one(b.text, 800), nom: b.nom, Q: tp ? tp.Q : Q, hozir: !!b.hozir, ...(tp ? { tp: tp.id, taj: tp.taj } : {}) }); ok++; if (r.kech) kech++; } catch (e) { if (!e.status) console.error('[HR] topshiriq:', e.message); xato.push({ n: a.candidateId, m: e.status ? e.message : 'Boshlanmadi' }); }
  res.json({ ok, xato, kech });
}));
router.post('/topshiriq/:id', lim(60), asyncHandler(async (req, res) => { const a = await rekAriza(req, res); if (!a) return; const b = req.body || {}; if (['ball', 'baho', 'hozir'].includes(b.h)) { try { return res.json(await (b.h === 'hozir' ? topshiriq.hoziroq(a) : b.h === 'baho' ? topshiriq.qaytaBaho(a) : topshiriq.qoyBall(a, Math.trunc(+b.i), b.b))); } catch (e) { if (!e.status) throw e; return bad(res, e.message, e.status); } } res.json(await topshiriq.holat(a, (req.body || {}).h === 'kor' ? 'kor' : 'toxta')); }));

// HR xabari: matnni AI tayyorlagan, odam ko'rib tasdiqlagan. AI suhbati ketayotgan bo'lsa, xabar o'sha suhbatga tushadi (AI jim turadi),
// aks holda oddiy yozishmaga: nomzod «Javob berish» bilan qaytaradi. Birida bo'lmasa, qolganiga baribir boradi
router.post('/xabar', lim(20), asyncHandler(async (req, res) => {
  const c = req.client, Q = (Array.isArray((req.body || {}).items) ? req.body.items : []).map(x => ({ z: String((x || {}).z || ''), n: String((x || {}).n || ''), m: String((x || {}).m || '').trim().slice(0, 900) }));
  if (!Q.length || Q.length > 30) return bad(res, Q.length ? 'Bir martada 30 kishigacha' : 'Kimga yuborishni tanlang');
  if (Q.some(x => x.m.length < 3 || /\{(ism|ish|vaqt|manzil)\}/.test(x.m))) return bad(res, 'Xabar matni to\'liq emas'); if (new Set(Q.map(x => x.n)).size !== Q.length) return bad(res, 'Bir odam ikki marta belgilangan');
  for (const z of new Set(Q.map(x => x.z))) if (!await mine(req, res, z)) return;
  const xato = []; let ok = 0;
  for (const x of Q) try {
    const a = await Application.findOne({ agencyId: c.agencyId, clientId: c.id, vacancyId: x.z, candidateId: x.n, ...ma.visibleApps(c) }).lean();
    if (!a && !await Shortlist.exists({ agencyId: c.agencyId, clientId: c.id, vacancyId: x.z, 'items.candidateId': x.n })) { xato.push({ n: x.n, m: 'Nomzod topilmadi' }); continue; }
    if (a && a.rek && a.rek.state && ['new', 'seen'].includes(a.state)) await rekYoz(c, a, x.m); else await askSvc.create({ client: c, candidateId: x.n, vacancyId: x.z, text: x.m, xabar: true });
    ok++;
  } catch (e) { if (!e.status) console.error('[HR] xabar:', e.message); xato.push({ n: x.n, m: e.status ? e.message : 'Yuborilmadi' }); }
  res.json({ ok, xato });
}));

// Javob bermagan nomzodlardan yana so'rash. Qoidasi — interviews.reask; birida bo'lmasa, qolganiga ketadi
router.post('/interviews/ask', asyncHandler(async (req, res) => {
  const c = req.client, ids = [...new Set((Array.isArray((req.body || {}).ids) ? req.body.ids : []).map(String))];
  if (!ids.length || ids.length > 30) return bad(res, 'Bir martada 30 kishigacha');
  const R = await Interview.find({ agencyId: c.agencyId, clientId: c.id, id: { $in: ids } }, 'id vacancyId candidateId').lean();
  if (R.length !== ids.length) return bad(res, 'Suhbat topilmadi', 404);
  for (const z of new Set(R.map(x => x.vacancyId))) if (!await mine(req, res, z)) return;
  const xato = []; let ok = 0;
  for (const x of R) try { await interviews.reask({ agencyId: c.agencyId, clientId: c.id, id: x.id }); ok++; } catch (e) { if (!e.status) console.error('[HR] qayta so\'rash:', e.message); xato.push({ n: x.candidateId, m: e.status ? e.message : 'Yuborilmadi' }); }
  res.json({ ok, xato });
}));

// ══ Filial so'rovlari ══
const { say, reqName } = hr;
const placeName = (client, id) => hr.placeNames(client, [id]);
const maoshOk = (from, to) => from >= 5e5 && to >= from && to <= 1e8;
const sana = d => { const t = new Date(+d + 5 * 3600e3); return `${t.getUTCDate()}-${I18N.t('uz', 'cb.months').split(',')[t.getUTCMonth()]}`; };
const dueOf = x => { const d = x ? new Date(x) : null; return d && !isNaN(d) && d > new Date() && d < new Date(Date.now() + 366 * KUN) ? d : null; };

router.post('/requests', asyncHandler(async (req, res) => {
  const b = req.body || {}, c = req.client, n = parseInt(b.soni, 10), from = Number(b.from) || 0, to = Number(b.to) || 0;
  if (!hr.KINDS[b.kind] || b.kind === 'boshqa') return bad(res, 'Lavozimni tanlang');
  if ((c.places || []).length && !(c.places || []).some(p => p.id === b.placeId)) return bad(res, 'Filialni tanlang');
  if (!(n >= 1 && n <= 50)) return bad(res, 'Odam soni 1 dan 50 gacha bo\'lsin');
  if (!maoshOk(from, to)) return bad(res, 'Maoshni to\'g\'ri kiriting');
  if (b.due && !dueOf(b.due)) return bad(res, 'Muddat bugundan keyin bo\'lsin');
  const r = await HrRequest.create({ id: uuidv4(), agencyId: c.agencyId, clientId: c.id, placeId: placeName(c, b.placeId) ? b.placeId : '', kind: b.kind, soni: n, salaryFrom: from, salaryTo: to,
    minExp: Math.min(10, Math.max(0, parseInt(b.minExp, 10) || 0)), shift: ['kunduzgi', 'kechki', 'ikkalasi'].includes(b.shift) ? b.shift : '', due: dueOf(b.due), by: req.men.id, byName: req.men.nom });
  if (req.men.rol === 'rek') for (const m of hr.members(c).filter(x => x.rol === 'hr')) await say(c, m.id, 'hrl.newReq', { t: reqName(c, r), n: req.men.nom, u: publicBase(req) + '/hr.html' });
  res.json({ ok: true, id: 'r_' + r.id });
}));

const reqId = s => String(s || '').replace(/^r_/, '');
router.post('/requests/:id/approve', boss, asyncHandler(async (req, res) => {
  const c = req.client, now = new Date(), owner = String((req.body || {}).owner || '');
  if (!hr.members(c).some(m => m.id === owner)) return bad(res, 'Rekruterni tanlang');
  // Maoshni HR rahbari shu yerda o'zgartira oladi; filial rahbari yuborgan so'rovda u umuman yo'q — qo'yish shart
  const b = req.body || {}, q = { agencyId: c.agencyId, clientId: c.id, id: reqId(req.params.id), status: 'new' }, pul = {};
  if (b.from !== undefined || b.to !== undefined) { pul.salaryFrom = Number(b.from) || 0; pul.salaryTo = Number(b.to) || 0; if (!maoshOk(pul.salaryFrom, pul.salaryTo)) return bad(res, 'Maoshni to\'g\'ri kiriting'); }
  else if (await HrRequest.exists({ ...q, salaryFrom: null })) return bad(res, 'Maoshni kiriting');
  // Atomik: ikki rahbar bir vaqtda bossa, ikkita vakansiya ochilmaydi
  const r = await HrRequest.findOneAndUpdate(q, { $set: { status: 'busy', ...pul } }, { new: true }).lean();
  if (!r) return bad(res, 'Bu so\'rov allaqachon ko\'rib chiqilgan');
  let v;
  try {
    const p = (c.places || []).find(x => x.id === r.placeId);
    v = await ma.createVacancyFor(c, { title: hr.KINDS[r.kind], role: hr.roleOfKind(r.kind), headcount: r.soni, salaryFrom: r.salaryFrom, salaryTo: r.salaryTo, minExp: r.minExp, shift: r.shift || undefined,
      ...(p ? { location: p.name, ...(p.lat != null ? { geo: { lat: p.lat, lng: p.lng, address: p.address || '' } } : {}) } : {}) });
    const log = [{ t: r.createdAt, by: r.byName, m: `So'rov yubordi: ${r.soni} ta ${hr.KINDS[r.kind].toLowerCase()}` }, { t: now, by: req.men.nom, m: 'Tasdiqladi' }];
    await Vacancy.updateOne({ _id: v._id }, { $set: { placeId: r.placeId, 'hr.owner': owner, 'hr.due': r.due && r.due > now ? r.due : null, 'hr.at': now, 'hr.log': log } });
  } catch (e) {
    await HrRequest.updateOne({ id: r.id }, { $set: { status: 'new' } });
    if (e.status) return bad(res, e.message, e.status); throw e;
  }
  await HrRequest.updateOne({ id: r.id }, { $set: { status: 'ok', vacancyId: v.id, decidedAt: now } });
  const nom = hr.members(c).find(m => m.id === owner).nom;
  if (r.by && r.by !== req.men.id) await say(c, r.by, 'hrl.reqOk', { t: reqName(c, r), n: nom });
  if (owner !== req.men.id && owner !== r.by) await say(c, owner, 'hrl.reqYou', { t: reqName(c, r), u: publicBase(req) + '/hr.html' });
  res.json({ ok: true, id: v.id });
}));
router.post('/requests/:id/return', boss, asyncHandler(async (req, res) => {
  const c = req.client, reason = one((req.body || {}).reason, 200);
  if (!reason) return bad(res, 'Sababini yozing');
  const r = await HrRequest.findOneAndUpdate({ agencyId: c.agencyId, clientId: c.id, id: reqId(req.params.id), status: 'new' }, { $set: { status: 'back', reason, decidedAt: new Date() } }, { new: true }).lean();
  if (!r) return bad(res, 'Bu so\'rov allaqachon ko\'rib chiqilgan');
  if (r.by !== req.men.id) await say(c, r.by, 'hrl.reqBack', { t: reqName(c, r), r: reason });
  res.json({ ok: true });
}));

// Ochiq so'rov: bitta so'rovda bitta amal { soni | due | owner | place | state }
router.patch('/vacancies/:id', asyncHandler(async (req, res) => {
  const v = await mine(req, res, req.params.id); if (!v) return;
  const b = req.body || {}, c = req.client, now = new Date(), set = {}; let m = '', body = null, owner = '';
  if (v.status === 'closed') return bad(res, 'So\'rov yopilgan');
  if (b.soni !== undefined) {
    const n = parseInt(b.soni, 10); if (!(n >= 1 && n <= 50)) return bad(res, 'Odam soni 1 dan 50 gacha bo\'lsin');
    if (n === v.headcount) return res.json({ ok: true });
    m = `O'rin soni ${v.headcount || 1} edi, ${n} bo'ldi`; body = { headcount: n };
  } else if (b.due !== undefined) {
    const d = dueOf(b.due); if (!d) return bad(res, 'Muddat bugundan keyin bo\'lsin');
    set['hr.due'] = d; m = `Muddat ${sana(d)} qilib belgilandi`;
  } else if (b.owner !== undefined) {
    if (req.men.rol !== 'hr') return bad(res, 'Rekruterni faqat HR rahbari almashtiradi', 403);
    const o = hr.members(c).find(x => x.id === b.owner); if (!o) return bad(res, 'Rekruterni tanlang');
    set['hr.owner'] = o.id; m = `Endi ${o.nom} qidiradi`; owner = o.id;
  } else if (b.place !== undefined) {
    const nom = placeName(c, b.place); if (!nom) return bad(res, 'Filialni tanlang');
    set.placeId = b.place; m = `Filial: ${nom}`;
  } else if (b.state === 'paused' && v.status === 'open') { body = { status: 'paused' }; set['hr.pausedAt'] = now; m = 'Qidiruv to\'xtatildi'; }
  else if (b.state === 'open' && v.status === 'paused') {
    body = { status: 'open' }; m = 'Qidiruv davom etdi'; set['hr.pausedAt'] = null;
    // To'xtagan kunlar muddatdan yeyilmaydi
    if (v.hr && v.hr.due && v.hr.pausedAt) set['hr.due'] = new Date(+v.hr.due + (now - v.hr.pausedAt));
  } else if (b.state === 'closed') { body = { status: 'closed' }; m = 'So\'rov yopildi'; }
  else return bad(res, 'Amal noto\'g\'ri');
  if (body) { try { await ma.updateVacancyFor(c, v.id, body, publicBase(req)); } catch (e) { if (e.status) return bad(res, e.message, e.status); throw e; } }
  await Vacancy.updateOne({ _id: v._id }, { $set: set, $push: { 'hr.log': { $each: [{ t: now, by: req.men.nom, m }], $slice: -60 } } });
  if (owner && owner !== req.men.id) await say(c, owner, 'hrl.reqYou', { t: `${v.headcount || 1} ta ${hr.KINDS[hr.kindOf(v.role, v.title)].toLowerCase()}${placeName(c, v.placeId) ? ', ' + placeName(c, v.placeId) : ''}`, u: publicBase(req) + '/hr.html' });
  res.json({ ok: true });
}));

// ══ Nomzod: telefonda yo'q ikkita amal ══
// Ishga olingandan keyin nima bo'ldi. Bitta amal:
//   { ha: true } — ishga chiqdi | { ha: false, reason } — aslida olinmadi yoki chiqmadi («ishga olindi» bekor: o'rin bo'shaydi,
//   kredit qoidasi shortlist.undoHire da) | { ketdi: true } — ishlab, ketdi | { d: 0|1|2 } — chiqish kuni o'zgardi
router.post('/hires/:sl/:cid', asyncHandler(async (req, res) => {
  const q = { agencyId: req.client.agencyId, clientId: req.client.id, shortlistId: String(req.params.sl), candidateId: String(req.params.cid) }, b = req.body || {}, yoq = () => bad(res, 'Ishga olingan yozuv topilmadi', 404);
  const sl = await Shortlist.findOne({ agencyId: q.agencyId, clientId: q.clientId, id: q.shortlistId, 'items.candidateId': q.candidateId }, 'vacancyId').lean(); if (!sl) return yoq();
  if (sl.vacancyId && !await mine(req, res, sl.vacancyId)) return;
  const r = await require('../services/ishgaOldi').ayt(q, b, publicBase(req));      // mini app bilan bitta qoida
  if (r.err) return r.yoq ? yoq() : bad(res, r.err);
  res.json({ ok: true });
}));
// Xato rad etilgan ariza ro'yxatga qaytadi. Faqat kompaniyaning o'zi rad etgani: nomzod qaytarib olgan arizani tiriltirib bo'lmaydi
router.post('/applications/:id/restore', asyncHandler(async (req, res) => {
  const a = await Application.findOne({ agencyId: req.client.agencyId, clientId: req.client.id, id: String(req.params.id), ...ma.visibleApps(req.client) });
  if (!a) return bad(res, 'Ariza topilmadi', 404);
  const v = await mine(req, res, a.vacancyId); if (!v) return;
  if (v.status !== 'open') return bad(res, 'So\'rov ochiq emas');
  const r = await Application.updateOne({ _id: a._id, state: 'rejected', reason: { $in: ['exp', 'req', 'sched', 'salary', 'filled', 'other'] } }, { $set: { state: 'seen', reason: '', decidedAt: null, updatedAt: new Date() } });
  if (!r.modifiedCount) return bad(res, 'Bu arizani qaytarib bo\'lmaydi');
  res.json({ ok: true });
}));

// ══ Maqsadlar va jamoa ══
// ══ Kredit: olish /api/ma/orders orqali (bitta qoida), bu yerda tarix va rekruterning so'rovi ══
const KRK = { purchase: 'olindi', reveal: 'chaq', recharge: 'chaq', refund: 'qaytdi', recharge_back: 'qaytdi', expire: 'muddat', bonus: 'sovga', payrefund: 'pulqaytdi' };
router.get('/credits', boss, asyncHandler(async (req, res) => {
  const c = req.client, R = (await credits.history(c.agencyId, c.id, 100)).filter(r => r.delta);
  const sl = await Shortlist.find({ agencyId: c.agencyId, clientId: c.id, id: { $in: R.map(r => r.shortlistId).filter(Boolean) } }, 'id vacancyId').lean();
  const vs = await Vacancy.find({ agencyId: c.agencyId, id: { $in: sl.map(s => s.vacancyId).filter(Boolean) } }, 'id title').lean();
  const vt = Object.fromEntries(vs.map(v => [v.id, v.title])), st = Object.fromEntries(sl.map(s => [s.id, vt[s.vacancyId] || '']));
  // Nomzod ismi yuborilmaydi: ochiq bo'lsa, panelda bor
  res.json(R.map(r => ({ t: +new Date(r.createdAt), d: r.delta, k: KRK[r.reason] || (r.delta > 0 ? 'qosh' : 'ayir'), n: r.candidateId || '', lav: st[r.shortlistId] || '', bal: r.balanceAfter })));
}));
router.post('/credits/ask', asyncHandler(async (req, res) => {
  const c = req.client, now = new Date();
  const won = await Client.updateOne({ agencyId: c.agencyId, id: c.id, $or: [{ 'hr.creditAskAt': null }, { 'hr.creditAskAt': { $lt: new Date(now - KUN) } }] }, { $set: { 'hr.creditAskAt': now } });
  if (!won.modifiedCount) return res.json({ ok: true, oldin: true });
  let yetdi = false;
  for (const m of hr.members(c).filter(m => m.rol === 'hr')) yetdi = await hr.say(c, m.id, 'hrl.creditAsk', { k: req.men.nom, n: c.credits || 0, u: publicBase(req) + '/hr.html' }) || yetdi;
  if (!yetdi) { await Client.updateOne({ agencyId: c.agencyId, id: c.id }, { $set: { 'hr.creditAskAt': null } }); return bad(res, 'Xabar yetmadi. Rahbaringizga o\'zingiz ayting'); }
  res.json({ ok: true });
}));
router.put('/goals', boss, asyncHandler(async (req, res) => {
  const b = req.body || {}, g = {};
  for (const [k, hi] of [['muddat', 100], ['tez', 180], ['kelish', 100], ['javob', 99]]) { const n = Number(b[k]); if (!(n >= 1 && n <= hi)) return bad(res, 'Maqsadni to\'g\'ri kiriting'); g[k] = Math.round(n); }
  await Client.updateOne({ agencyId: req.client.agencyId, id: req.client.id }, { $set: { 'hr.goals': g } });
  res.json({ ok: true });
}));
router.post('/team/link', boss, asyncHandler(async (req, res) => {
  const b = req.body || {};
  // Filial rahbari: havola filialga bog'langan, bir nechtasi bir vaqtda amal qiladi (services/hrBranch)
  if (b.rol === 'fil') return placeName(req.client, b.joy) ? res.json({ link: await br.invite(req.client, b.joy) }) : bad(res, 'Filialni tanlang');
  const token = relay.makeToken();
  await Client.updateOne({ agencyId: req.client.agencyId, id: req.client.id }, { $set: { tgTeamToken: token, tgTeamRole: (req.body || {}).rol === 'hr' ? '' : 'rek' } });
  res.json({ link: tg.deepLink(await tg.platformUsername(), 'team_' + token) });
}));
const filialOf = req => hr.branch(req.client).find(x => x.id === req.params.id);
const teammate = (req, res) => { const m = hr.members(req.client).find(x => x.id === req.params.id); if (!m || m.bosh) { bad(res, m ? 'Asosiy hisobni o\'zgartirib bo\'lmaydi' : 'Bu odam jamoada yo\'q'); return null; } return m; };
router.patch('/team/:id', boss, asyncHandler(async (req, res) => {
  const f = filialOf(req), joy = (req.body || {}).joy;
  if (f) {
    if (!placeName(req.client, joy)) return bad(res, 'Filialni tanlang');
    await Client.updateOne({ agencyId: req.client.agencyId, id: req.client.id, 'tgBranch.chatId': f.chatId }, { $set: { 'tgBranch.$.places': [joy] } });
    return res.json({ ok: true });
  }
  const m = teammate(req, res); if (!m) return;
  if (m.id === req.men.id) return bad(res, 'O\'z vazifangizni o\'zgartirib bo\'lmaydi');
  await Client.updateOne({ agencyId: req.client.agencyId, id: req.client.id, 'tgTeam.chatId': m.chatId }, { $set: { 'tgTeam.$.role': (req.body || {}).rol === 'hr' ? '' : 'rek' } });
  res.json({ ok: true });
}));
// Chiqarilgan odam darhol chiqib ketadi; uning ochiq so'rovlari HR rahbariga o'tadi (egasiz qolmaydi: hr.ownerOf)
router.delete('/team/:id', boss, asyncHandler(async (req, res) => {
  const f = filialOf(req);
  if (f) { await Client.updateOne({ agencyId: req.client.agencyId, id: req.client.id }, { $pull: { tgBranch: { chatId: f.chatId } } }); return res.json({ ok: true }); }
  const m = teammate(req, res); if (!m) return;
  if (m.id === req.men.id) return bad(res, 'O\'zingizni chiqarib bo\'lmaydi');
  await Client.updateOne({ agencyId: req.client.agencyId, id: req.client.id }, { $pull: { tgTeam: { chatId: m.chatId } } });
  await login.endFor(req.client.id, m.chatId);
  res.json({ ok: true });
}));

module.exports = router;
