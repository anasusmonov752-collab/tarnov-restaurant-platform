// ── HR YORDAMCHI AMALLARI (2026-11-29) ───────────────────────
// Anas: "AI'ga buyruq bersa, Mini App ichida bajarsin — vakansiya ochish, o'zgartirish, to'liq yozish".
//
// Bu fayl FAQAT QORALAMA tuzadi: AI gapdan vakansiya maydonlarini ajratadi (yangi yoki mavjud vakansiyani
// o'zgartirish), server ularni vac.clean bilan tekshiradi. SAQLAMAYDI — mijoz chatdagi kartada "Joylash" /
// "Saqlash" bosgandagina routes/miniapp.js (createVacancyFor / updateVacancyFor — forma bilan BITTA yo'l) yozadi.
// AI faqat shu mijozning vakansiyalarini ko'radi; mavjud bo'lmagan id — qabul qilinmaydi.

const Vacancy = require('../models/Vacancy');
const ai = require('./ai');
const vac = require('./vacancy');
const I18N = require('../../public/js/th-i18n');
const { ROLES, isValidRole } = require('../data/roles');

const ROLE_HINT = ROLES.map(r => `${r.key} (${r.label})`).join(', ');

const DRAFT_SCHEMA = {
  type: 'object',
  properties: {
    op:           { type: 'string' },                 // create | update | none
    target:       { type: 'string' },                 // update: ro'yxatdagi vakansiya id, aks holda ""
    reply:        { type: 'string' },                 // mijozga 1 jumla (javob tilida)
    role:         { type: 'string',  nullable: true },
    title:        { type: 'string',  nullable: true },
    shift:        { type: 'string',  nullable: true },
    minExp:       { type: 'integer', nullable: true },
    headcount:    { type: 'integer', nullable: true },
    salaryFrom:   { type: 'integer', nullable: true },
    salaryTo:     { type: 'integer', nullable: true },
    salaryPeriod: { type: 'string',  nullable: true },
    payout:       { type: 'string',  nullable: true },
    schedule:     { type: 'string',  nullable: true },
    venue:        { type: 'string',  nullable: true },
    landmark:     { type: 'string',  nullable: true },
    hook:         { type: 'string',  nullable: true },
    conditions:   { type: 'string',  nullable: true },
    status:       { type: 'string',  nullable: true },
    perks:        { type: 'array', items: { type: 'string' } },
    duties:       { type: 'array', items: { type: 'string' } },
    requirements: { type: 'array', items: { type: 'string' } }
  },
  required: ['op', 'target', 'reply', 'role', 'title', 'shift', 'minExp', 'headcount', 'salaryFrom', 'salaryTo',
    'salaryPeriod', 'payout', 'schedule', 'venue', 'landmark', 'hook', 'conditions', 'status', 'perks', 'duties', 'requirements']
};

const SYSTEM = (lang) => `Sen TalentHub HR yordamchisining vakansiya bo'limisan. Biznes rahbarining gapidan vakansiya
QORALAMASINI tuzasan. Saqlamaysan — rahbar kartani ko'rib, o'zi tasdiqlaydi.

op:
- "create" — yangi vakansiya ochmoqchi ("ofitsiant vakansiyasini och", "kassir kerak, e'lon qil").
- "update" — MAVJUD vakansiyani o'zgartirmoqchi, yopmoqchi, qayta ochmoqchi yoki vazifa/talablarini yozdirmoqchi.
  target — quyidagi RO'YXATDAGI id (lavozim yoki sarlavha bo'yicha topasan). Topa olmasang — op="none".
- "none" — vakansiya bilan bog'liq aniq buyruq yo'q.

MAYDONLAR (update'da — FAQAT aytilgan yoki so'ralgan maydon; qolgani null, massivlar []):
- role: lavozim kaliti (${ROLE_HINT}); ro'yxatda yo'q bo'lsa "boshqa" va title'ga nomini yoz.
- title: qisqa sarlavha o'zbekcha ("Ofitsiant, kechki smena"); oddiy holatda null — tizim o'zi yozadi.
- shift: "kunduzgi" | "kechki" | "ikkalasi" | null.
- salaryFrom/salaryTo: butun so'm. "5 mln" -> 5000000; "4-5 mln" -> 4000000 va 5000000; "6 mln gacha" -> salaryTo.
- salaryPeriod: "month" (oylik) | "day" (kunlik) | "shift" (smena uchun) | null. Kunlik 200 ming -> salaryFrom=200000, "day".
- payout: "daily" | "weekly" | "tenday" (har 10 kunda) | "twice" (oyiga 2 marta) | "monthly" | null.
- schedule: "6/1, 10:00–22:00" ko'rinishida yoki null. headcount: nechta odam. minExp: eng kam tajriba yili.
- perks — FAQAT shu kalitlar: ${I18N.PERK_KEYS.join(', ')}.
- venue (joy tavsifi, restoran NOMISIZ: "Milliy taomlar restorani, 3 filial"), landmark (mo'ljal), hook (asosiy afzallik).
- conditions: qo'shimcha muhim shart, qisqa.
- status: "closed" (yop, kerak emas), "open" (qayta och) yoki null.
- duties / requirements: "create" da — lavozimga mos 4-6 ta vazifa va 3-5 ta talabni O'ZING yoz;
  "update" da — faqat so'ralsa ("vazifalarini yozib ber"). Har band o'zbekcha, 3-9 so'z, bosh harf bilan, nuqtasiz,
  oddiy va aniq ("Mehmonlarni kutib olish va joylashtirish"). Kompaniya nomi, maosh, va'da yozma.

QAT'IY: maosh, grafik, afzallikni O'YLAB TOPMA — faqat aytilganini yoz. Vazifa/talab — lavozimdan kelib chiqadigan
odatiy ish, bu o'ylab topish hisoblanmaydi.

reply — ${lang === 'ru' ? 'rus' : "o'zbek"} tilida bitta jonli jumla: "Mana qoralama — tekshirib, joylang" kabi.`;

/** Gapdan qoralama: { op, vacancy (update'da hozirgisi), fields (tozalangan), reply } */
// create — mijoz faqat "kim kerak" dedi (2026-12-23, Anas: "mijoz kim kerakligini yozadi, qolgani o'zi chiqadi"): yangi
// vakansiya qoralamasi buyruqsiz ham tuziladi
async function draft({ client, text, history = '', lang = 'uz', create = false }) {
  const list = await Vacancy.find({ agencyId: client.agencyId, clientId: client.id },
    'id title role status shift salaryFrom salaryTo salaryPeriod').sort({ updatedAt: -1 }).limit(25).lean();
  const r = await ai.complete({
    system: SYSTEM(lang),
    messages: [{ role: 'user', content:
      `VAKANSIYALAR RO'YXATI: ${JSON.stringify(list.map(v => ({ id: v.id, title: v.title, role: v.role, status: v.status })))}\n\n` +
      `OLDINGI SUHBAT:\n${history || '(yo\'q)'}\n\n` + (create ? 'VAZIFA: rahbarga kim kerakligini aytdi — shu lavozimga YANGI vakansiya qoralamasi, op="create".\n\n' : '') +
      `Rahbar: ${String(text).slice(0, 600)}` }],
    json: true, schema: DRAFT_SCHEMA, maxTokens: 900, tier: 'fast', restaurantId: client.agencyId
  });
  if (!r || typeof r !== 'object' || !['create', 'update'].includes(r.op)) return { op: 'none', reply: (r && r.reply) || '' };
  if (create && r.op !== 'create') return { op: 'none', reply: '' };
  const target = r.op === 'update' ? list.find(v => v.id === r.target) : null;
  if (r.op === 'update' && !target) return { op: 'none', reply: '' };

  // Faqat aytilgan maydonlar — vac.clean bilan tekshiriladi (forma bilan bir xil qoida)
  const b = {};
  const put = (k, v) => { if (v != null && v !== '' && !(Array.isArray(v) && !v.length)) b[k] = v; };
  ['title', 'shift', 'minExp', 'headcount', 'salaryFrom', 'salaryTo', 'salaryPeriod', 'payout', 'schedule',
    'venue', 'landmark', 'hook', 'conditions', 'perks'].forEach(k => put(k, r[k]));
  put('duties', (r.duties || []).map(x => String(x).trim()).filter(Boolean).slice(0, 6));
  put('requirements', (r.requirements || []).map(x => String(x).trim()).filter(Boolean).slice(0, 6));
  if (r.role && (isValidRole(r.role) || r.role === 'boshqa')) b.role = r.role;
  if (['open', 'closed'].includes(r.status)) b.status = r.status;
  if (r.op === 'create') {
    if (!b.role && !b.title) return { op: 'none', reply: '' };
    if (!b.title) b.title = I18N.vacTitle(b.role, b.shift || '', 'uz') || '';
    if (!b.title) return { op: 'none', reply: '' };
  }
  if (r.op === 'update' && !Object.keys(b).length) return { op: 'none', reply: '' };
  const fields = vac.clean(b, target || {});
  return { op: r.op, vacancy: target, fields, reply: String(r.reply || '').trim() };
}

// ── Kartadagi qatorlar: [yorliq, yangi qiymat, eski qiymat] (mijoz tilida) ──
function rows(op, fields, prev, lang) {
  const T = k => I18N.t(lang, k);
  const merged = Object.assign({}, prev || {}, fields);
  const sal = o => vac.salaryText(o, lang) || '';
  const show = {
    title:      o => o.title || '',
    salary:     sal,
    shift:      o => o.shift ? I18N.t(lang, o.shift === 'ikkalasi' ? 'form.both' : 'shift.' + o.shift) : '',
    schedule:   o => o.schedule || '',
    payout:     o => o.payout ? I18N.t(lang, 'pay.' + o.payout) : '',
    headcount:  o => o.headcount > 1 ? I18N.t(lang, 'unit.people', { n: o.headcount }) : '',
    minExp:     o => o.minExp ? I18N.t(lang, 'vf.expN', { n: o.minExp }) : '',
    perks:      o => (o.perks || []).map(k => I18N.t(lang, 'perk.' + k)).join(', '),
    venue:      o => [o.venue, o.landmark].filter(Boolean).join(', '),
    hook:       o => o.hook || '',
    duties:     o => (o.duties || []).join('\n'),
    requirements: o => (o.requirements || []).join('\n'),
    conditions: o => o.conditions || '',
    status:     o => o.status ? I18N.t(lang, o.status === 'closed' ? 'hr.stClosed' : 'hr.stOpen') : ''
  };
  const label = { title: 'vf.titleT', salary: 'vf.salT', shift: 'form.shift', schedule: 'vf.sc', payout: 'form.po',
    headcount: 'vf.hc', minExp: 'form.exp', perks: 'form.perks', venue: 'form.venue', hook: 'form.hook',
    duties: 'form.du', requirements: 'form.rq', conditions: 'form.co', status: 'hr.status' };
  const touched = k => k === 'salary' ? ['salaryFrom', 'salaryTo', 'salaryPeriod'].some(f => f in fields)
    : k === 'venue' ? ('venue' in fields || 'landmark' in fields) : (k in fields);
  const out = [];
  for (const k of Object.keys(show)) {
    if (op === 'update' && !touched(k)) continue;
    if (op === 'create' && k === 'title') continue;          // sarlavha kartaning boshida turibdi
    const now = show[k](merged);
    if (!now && op === 'create') continue;
    out.push([T(label[k]), now, op === 'update' ? show[k](prev || {}) : '']);
  }
  return out;
}

module.exports = { draft, rows, DRAFT_SCHEMA };
