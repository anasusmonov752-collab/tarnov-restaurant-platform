// ── Panel "Muqova" (2026-12-09, Anas): nomzodlarni bittadan, katta muqova ko'rinishida ko'rib chiqish ──
// Har karta = bitta ariza (vakansiya ichida). Uch amal:
//   Rad etish        -> applications.agencyRejectMany (nomzodga BITTA xabar, appLife.notifyRejected) — sahifa 6 s kutadi
//   Tanlash (yurak)  -> Application.starredAt (xabar yo'q, holat o'zgarmaydi)
//   Suhbatga chaqirish -> arizani tanlovga qo'shadi (shortlistOne) + interviews.agencySchedule
//                        (kontakt ochiladi — mijoz balansidan 1 nomzod, nomzodga botda aniq vaqt, mijozga xabar)
// Rasm ("Qatlam", 2026-12-10): asl rasm 'raw' (yo'q — 'none') + odam niqobi bor bo'lsa mask:true (Cutout v>=3) —
// sahifa raqamni odam ORQASIGA qo'yadi; niqob yo'q yoki ishonchsiz — raqam rasm ustida.
const Application = require('../models/Application');
const Candidate = require('../models/Candidate');
const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const Shortlist = require('../models/Shortlist');
const Cutout = require('../models/Cutout');
const matchScore = require('./matchScore');
const I18N = require('../../public/js/th-i18n');

const OPEN = ['new', 'seen'];
const MIN = 60e3;

const fail = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e; };
const mln = n => (Math.round(n / 1e5) / 10).toString().replace('.', ',');
const roleLabel = k => { const l = I18N.t('uz', 'role.' + k); return /^role\./.test(l) ? '' : l; };

// Ta'lim: anketa "Talabamisiz?" javobi (survey.toFields: "O'qiydi (Kunduzgi ta'lim)") yoki rezyumedagi erkin matn
function eduOf(c = {}) {
  const e = String(c.education || '').trim();
  if (/kunduzgi/i.test(e)) return { label: 'Kunduzgi talaba', study: 'day' };
  if (/kechki/i.test(e)) return { label: 'Kechki ta‘lim', study: 'evening' };
  if (/sirtqi|masofaviy|заоч|дистан/i.test(e)) return { label: 'Sirtqi talaba', study: 'distance' };
  if (/o.?qimaydi|^yo.?q$|не учусь/i.test(e)) return { label: 'O‘qimaydi', study: 'no' };
  if (e && e !== '.') return { label: e.length > 26 ? e.slice(0, 25) + '…' : e, study: '' };
  return { label: 'Ko‘rsatilmagan', study: '' };
}

// O'qish va ish vaqti bir-biriga to'g'ri keladimi (matchScore.compare "Ish vaqti" qatori bilan bir xil mantiq)
function shiftNote(c = {}, v = {}, study = '') {
  const V = matchScore.vacParts(v);
  const start = /(\d{1,2})[:.]\d\d/.exec(V.hours);
  const dayJob = V.shift === 'kunduzgi' || !!(start && +start[1] < 13);
  const pref = { kunduzgi: 'kunduzgi smena', kechki: 'kechki smena', ikkalasi: 'istalgan smena' }[c.shift] || '';
  const clash = V.shift && V.shift !== 'ikkalasi' && c.shift && c.shift !== 'ikkalasi' && c.shift !== V.shift;
  if (study === 'day' && dayJob) return { t: 'kunduzi o‘qiydi — ish kunduzi', warn: true };
  if (clash) return { t: pref + ' — vakansiyada boshqa', warn: true };
  if (study === 'day') return { t: 'kechki smenaga mos', warn: false };
  return { t: pref, warn: false };
}

// Vakansiya maoshi oylikda (kunlik x 26 — matchScore.vacParts)
function vacSalary(v = {}) {
  const V = matchScore.vacParts(v);
  if (!V.monthHi) return v.salaryNego ? 'kelishiladi' : '';
  const t = V.monthLo && V.monthLo !== V.monthHi ? mln(V.monthLo) + '–' + mln(V.monthHi) + ' mln' : mln(V.monthHi) + ' mln';
  return V.usd ? '' : t;
}

// Ish joyi nomi aniq emas ("Restaran", "Boshqa") — kartada sariq, "telefonda so'rang"
const VAGUE = /^(boshqa|restoran|restaran|restarant|restorant|kafe|cafe|ресторан|кафе|компания|kompaniya|firma|магазин|do.?kon|\.|-)$/i;

// "Qachondan ishga chiqa oladi": anketadagi javob (startWhen) yoki aniq sana (availableFrom kelajakda bo'lsa)
const START = { now: 'Darhol', w1: '1 hafta ichida', w2: '2 hafta ichida', m1: '1 oydan keyin' };
function startOf(c = {}) {
  const d = c.availableFrom && new Date(c.availableFrom);
  if (d && d > new Date() && c.startWhen !== 'now') return d.getDate() + '-' + ['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'][d.getMonth()] + 'dan';
  return START[c.startWhen] || '';
}

function card(a, c, v, cut) {
  const ed = eduOf(c);
  const sn = shiftNote(c, v, ed.study);
  const jobs = matchScore.jobsOf(c).map(j => ({
    role: j.role || roleLabel(j.key) || 'Lavozim yozilmagan', place: String(j.place || '').trim(), dur: j.dur || '',
    mo: j.months || 0, same: !!(v.role && j.key === v.role), vague: !String(j.place || '').trim() || VAGUE.test(String(j.place || '').trim())
  })).sort((x, y) => y.same - x.same);     // shu lavozimdagi ishlar birinchi; kartada HAMMASI ko'rinadi (Anas, 2026-12-10)
  const vs = vacSalary(v);
  const want = String(c.salaryExpectation || '').replace(/\s*so.?m\b/i, '').trim();
  return {
    appId: a.id, candId: c.id, vacancyId: a.vacancyId,
    name: c.fullName || 'Ismi yozilmagan', age: c.age || null,
    district: String(c.location || '').replace(/^(Toshkent|Ташкент)\s*(shahri|sh\.)?\s*,?\s*/i, '').trim(),
    at: a.createdAt, starred: !!a.starredAt,
    edu: ed.label, eduNote: sn.t, eduWarn: sn.warn,
    sal: want || 'Aytmagan',
    // "Kelishamiz"/"Aytmagan" — raqam emas, "so'm" qo'shilmaydi
    salUnit: [/\d/.test(want) ? 'so‘m' : '', vs ? 'vakansiyada ' + vs : ''].filter(Boolean).join(' · '),
    jobs, workNone: !!c.workNone,
    photo: c.hasPhoto ? 'raw' : 'none',
    mask: !!(c.hasPhoto && cut && cut.state === 'ok' && (cut.v || 1) >= Cutout.MASK_V),
    tg: !!(c.tgChatId && c.tgState !== 'blocked'),
    // Pasport kartasi (2026-12-10): nomzod kodi va "qachondan ishga chiqa oladi" (anketa startWhen)
    code: c.publicCode || '', start: startOf(c)
  };
}

// Vakansiyalar va ulardagi javob kutayotgan arizalar soni (muqova birinchi ekrani)
async function vacancies(agencyId) {
  const rows = await Application.aggregate([
    { $match: { agencyId, state: { $in: OPEN }, isTest: { $ne: true } } },
    { $group: { _id: '$vacancyId', n: { $sum: 1 }, fav: { $sum: { $cond: [{ $ifNull: ['$starredAt', false] }, 1, 0] } }, last: { $max: '$createdAt' } } }
  ]);
  const vs = await Vacancy.find({ agencyId, id: { $in: rows.map(r => r._id) }, status: { $in: ['open', 'paused'] } }, 'id title clientId role').lean();
  const cl = await Client.find({ agencyId, id: { $in: [...new Set(vs.map(v => v.clientId))] } }, 'id name').lean();
  const CN = Object.fromEntries(cl.map(x => [x.id, x.name]));
  const R = Object.fromEntries(rows.map(r => [r._id, r]));
  return vs.map(v => ({ id: v.id, title: v.title, client: CN[v.clientId] || '', n: R[v.id].n, fav: R[v.id].fav, last: R[v.id].last }))
    .sort((x, y) => y.n - x.n || new Date(y.last) - new Date(x.last));
}

async function deck(agencyId, vacancyId) {
  const v = await Vacancy.findOne({ agencyId, id: vacancyId }).lean();
  if (!v) throw fail('Vakansiya topilmadi', 404);
  const apps = await Application.find({ agencyId, vacancyId, state: { $in: OPEN }, isTest: { $ne: true } },
    'id candidateId vacancyId clientId createdAt starredAt').sort({ createdAt: -1 }).limit(500).lean();
  const ids = [...new Set(apps.map(a => a.candidateId))];
  const [cands, cuts, client] = await Promise.all([
    Candidate.find({ restaurantId: agencyId, id: { $in: ids } },
      'id fullName age location education shift salaryExpectation workRaw workHistory workNone hasPhoto tgChatId tgState publicCode startWhen availableFrom').lean(),
    Cutout.find({ restaurantId: agencyId, candidateId: { $in: ids } }, 'candidateId state v').lean(),
    Client.findOne({ agencyId, id: v.clientId }, 'id name credits').lean()
  ]);
  const C = Object.fromEntries(cands.map(x => [x.id, x])), K = Object.fromEntries(cuts.map(x => [x.candidateId, x]));
  return {
    vacancy: { id: v.id, title: v.title, client: (client && client.name) || '', role: v.role || '', roleLabel: roleLabel(v.role) || v.title,
      address: v.landmark || v.location || '', credits: (client && client.credits) || 0 },
    cards: apps.filter(a => C[a.candidateId]).map(a => card(a, C[a.candidateId], v, K[a.candidateId]))
  };
}

async function star(agencyId, appIds, on) {
  const ids = (Array.isArray(appIds) ? appIds : []).map(String).slice(0, 50);
  if (!ids.length) throw fail('Ariza tanlanmagan');
  const r = await Application.updateMany({ agencyId, id: { $in: ids }, state: { $in: OPEN } }, { $set: { starredAt: on ? new Date() : null } });
  return { ok: true, changed: r.modifiedCount };
}

// Suhbatga chaqirish. Vaqt va ariza holati AVVAL tekshiriladi — hech narsa o'zgarmasdan xato qaytadi.
// agencySchedule yiqilsa (masalan mijoz balansida nomzod qolmagan) — ariza va tanlov oldingi holatiga qaytariladi.
async function invite({ agencyId, appId, at, address = '', appBase = '', now = new Date() }) {
  const d = at ? new Date(at) : null;
  if (!d || isNaN(d.getTime())) throw fail('Suhbat sanasi noto‘g‘ri');
  if (d.getTime() < now.getTime() + 30 * MIN) throw fail('Suhbat vaqti kamida 30 daqiqadan keyin bo‘lsin');
  if (d.getTime() > now.getTime() + 30 * 864e5) throw fail('Suhbat vaqti 30 kun ichida bo‘lsin');
  const a = await Application.findOne({ agencyId, id: String(appId || '') });
  if (!a) throw fail('Ariza topilmadi', 404);
  if (!OPEN.includes(a.state)) throw fail('Bu ariza bo‘yicha qaror qabul qilingan');

  const prev = { state: a.state, shortlistId: a.shortlistId || '', decidedAt: a.decidedAt || null };
  const had = await Shortlist.findOne({ agencyId, clientId: a.clientId, vacancyId: a.vacancyId, status: { $ne: 'done' },
    'items.candidateId': a.candidateId }, 'id').lean();
  const { sl } = await require('../routes/vacancies').shortlistOne(agencyId, a);
  try {
    const iv = await require('./interviews').agencySchedule({ agencyId, shortlistId: sl.id, candidateId: a.candidateId, at: d, address, appBase, now });
    return { ok: true, interview: iv };
  } catch (e) {
    if (!had) await Shortlist.updateOne({ agencyId, id: sl.id }, { $pull: { items: { candidateId: a.candidateId } } });
    await Application.updateOne({ agencyId, id: a.id }, { $set: { state: prev.state, shortlistId: prev.shortlistId, decidedAt: prev.decidedAt } });
    throw fail(e.message);
  }
}

module.exports = { vacancies, deck, star, invite, card, eduOf, shiftNote, vacSalary, OPEN };
