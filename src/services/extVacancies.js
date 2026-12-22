// ── TASHQI VAKANSIYALAR: manbalardan yig'ish -> shablon -> kutish ro'yxati -> agentlik tanlovi (2026-11-29) ──
// Anas: "Nomzodlar ko'payib ketdi, vakansiyalar yetarli emas. Manbalardan top, yig', platformaga shablon
// bo'yicha hamma ma'lumoti bilan kirit. Yuzaki emas — xuddi bizning vakansiyalar kabi."
//
// MODEL (2026-10-22 vakansiya.uz sinovida Anas tasdiqlagan): tashqi ish beruvchi — "Kutilmoqda" (pending)
// mijoz, nomi nomzodga ko'rinmaydi (showName:false). Ariza kelsa agentlik nomzodga qo'ng'iroq qiladi, keyin
// ish beruvchiga "birinchi 3 nomzod bepul" bilan chiqadi. Shuning uchun ish beruvchisi NOMA'LUM ("Anonim")
// e'lon olinmaydi — unga bog'lanib bo'lmaydi.
//
// MANBALAR (o'lchangan 2026-11-29; ikkalasi schema.org JobPosting beradi, robots.txt ruxsat etadi):
//   cloz.uz    — Toshkent shahri bo'limlari (restoran, savdo/call, ma'muriy, HR). Ish beruvchi nomi bor,
//                telefoni sayt tugmasi ortida (kirish talab qiladi — AYLANIB O'TILMAYDI; agentlik ish beruvchini
//                nomi bo'yicha topadi yoki cloz'dagi tugma orqali bog'lanadi).
//   tozaish.uz — Toshkent; telefon @toza_ish kanalidagi postda ochiq (t.me/s/ ommaviy sahifa).
//
// QOIDALAR: maosh/grafik/afzallik — faqat manbada bori (AI o'ylab topmaydi). Vazifa/talab manbada bo'lmasa —
// lavozimdan odatiy bandlar (hrActions bilan bir xil qoida). Nomzodlarimiz bor lavozimlar (data/roles) va
// restoran bo'limi. Firibgarlik belgisi, Toshkentdan tashqari, jins bo'yicha cheklov — "rejected" (sababi bilan,
// agentlik baribir qo'sha oladi). Nomzodga hech narsa avtomatik chiqmaydi: kutish ro'yxati -> agentlik "Qo'shish".
// Har kuni manba qayta tekshiriladi (refreshTick): yopilgan bo'lsa bizda ham yopiladi, ochiq bo'lsa
// confirmedAt yangilanadi — 22.10 importi 14 kunda "eskirib", nomzodga ko'rinmay qolgan edi.

const crypto = require('crypto');
const ExtVacancy = require('../models/ExtVacancy');
const Vacancy = require('../models/Vacancy');
const Client = require('../models/Client');
const ai = require('./ai');
const vac = require('./vacancy');
const I18N = require('../../public/js/th-i18n');
const { ROLES, isValidRole, guessRole } = require('../data/roles');

const UA = 'Mozilla/5.0 (compatible; TalentHub/1.0; +https://tarnov-restaurant-platform.onrender.com)';
const GAP_MS = 1200;              // manbaga hurmat: so'rovlar orasida
const FRESH_DAYS = 21;            // bundan eski e'lon olinmaydi
const DAY = 864e5;

const CLOZ = 'https://cloz.uz';
// 2026-12-03 (Anas: "aniq yozilgan, restoran yo'nalishidagi manbalar"): o'lchov — restoranlar bo'limida restoran ishlari 62%;
// call-markaz, ma'muriy, HR bo'limlari (restoran ishi 0–9%) olib tashlandi
const CLOZ_CATS = [               // [bo'lim, sahifalar soni, faqat bizning lavozimlarmi]
  ['restoranlar-kafelar-barlar-6', 6, false]
];
const TOZA = 'https://tozaish.uz';

let fetcher = (url, opts) => fetch(url, opts);    // testda almashtiriladi
const sleep = ms => (ms ? new Promise(r => setTimeout(r, ms)) : Promise.resolve());
let gap = GAP_MS;

async function get(url, { md = false } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetcher(url, { headers: { 'User-Agent': UA, Accept: md ? 'text/markdown' : 'text/html' }, signal: ctl.signal });
    const body = await r.text();
    return { status: r.status, body };
  } finally { clearTimeout(t); await sleep(gap); }
}

const unesc = s => String(s || '')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const htmlText = s => unesc(String(s || '').replace(/<\/(p|li|h\d|div|dt|dd|section)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')
  .replace(/<li[^>]*>/gi, '- ').replace(/<[^>]+>/g, '')).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

/** Sahifadagi schema.org JobPosting */
function jobPosting(html) {
  const re = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try {
      const j = JSON.parse(m[1]);
      const arr = Array.isArray(j) ? j : (j['@graph'] || [j]);
      const jp = arr.find(x => x && x['@type'] === 'JobPosting');
      if (jp) return jp;
    } catch (_) { /* boshqa blok */ }
  }
  return null;
}
function fromPosting(jp) {
  const addr = (jp.jobLocation && jp.jobLocation.address) || {};
  const sal = jp.baseSalary && jp.baseSalary.value || {};
  return {
    title: unesc(jp.title || ''),
    org: unesc((jp.hiringOrganization && jp.hiringOrganization.name) || ''),
    district: unesc(addr.addressLocality || ''),
    salaryMin: Number(sal.minValue) || Number(sal.value) || null,
    salaryMax: Number(sal.maxValue) || null,
    salaryUnit: String(sal.unitText || ''),
    datePosted: jp.datePosted ? new Date(jp.datePosted) : null,
    validThrough: jp.validThrough ? new Date(jp.validThrough) : null,
    descText: htmlText(jp.description || '')
  };
}
const ANON = /anonim|аноним/i;
const okRole = (title, restaurantCat) => { const r = guessRole(title); return isValidRole(r) ? r : (restaurantCat ? 'boshqa' : ''); };

// ── cloz.uz ──
/** Bo'lim sahifasi (markdown) -> [{ slug, id, title, org, loc }] */
function clozList(md) {
  const out = [];
  const parts = String(md).split(/\n(?=\[\]\(\/vacancies\/)/);
  for (const p of parts) {
    const m = /^\[\]\(\/vacancies\/([^)?]+?-(\d+))(?:\?[^)]*)?\)/.exec(p);
    if (!m) continue;
    const lines = p.split('\n').map(s => s.trim()).filter(Boolean);
    const ti = lines.findIndex(l => l.startsWith('### '));
    if (ti < 0) continue;
    const org = (lines[ti + 1] || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim();
    out.push({ slug: m[1], id: m[2], title: lines[ti].slice(4).trim(), org, loc: lines[ti + 2] || '' });
  }
  return out;
}
/** Vakansiya sahifasi markdown'idan e'lon matni — reklama va bozor statistikasi olib tashlanadi */
function clozText(md) {
  const s = '\n' + String(md);
  // Sahifada ikkita "# " sarlavha: hujjat nomi va vakansiyaning o'zi — ikkinchisidan boshlaymiz
  const heads = [...s.matchAll(/\n# /g)].map(m => m.index);
  let body = s.slice(heads.length > 1 ? heads[1] : (heads[0] || 0));
  const end = body.search(/\nID \d+|\nOgoh bo|\nОсторожно|\n## Toshkentda o|\n## Похожие/);
  if (end > 0) body = body.slice(0, end);
  // Bozor statistikasi ("Bu rol uchun odatdagi maosh", "Bozordan past maosh") — vakansiyaning o'z maoshi EMAS:
  // sarlavha va undan keyingi qatorlar keyingi bo'sh bo'lmagan sarlavha/maydon qatorigacha tashlanadi
  const out = [];
  let skip = false;
  for (const line of body.split('\n')) {
    const l = line.trim();
    if (/^#+\s*(Bu rol uchun odatdagi maosh|Bozordan|Типичная зарплата|Ниже рынка|Выше рынка|Bozordan yuqori)/i.test(l)) { skip = true; continue; }
    if (skip) { if (/^#+\s|^[A-Za-zА-Яа-яЎўҚқҒғҲҳʻ‘']+[^:]{0,30}:/.test(l)) skip = false; else continue; }
    if (/mln(minimum|o‘rtacha|o'rtacha|maksimum)|млн(минимум|средн|максимум)|murojaat qildi|откликнул|≈|^Manba$|^Источник$|^\[|^!\[|Saqlanganlar|Ish qidiruvchi|^\d\.\s*\[/i.test(l)) continue;
    out.push(line);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000);
}
// Kasb sahifalari (butun O'zbekiston — faqat "Toshkent shahri" olinadi). 2026-11-29, Anas: "urg'u xostessga" —
// restoran bo'limining 6 sahifasida xostess kam edi, kasb sahifasida ~80 ta.
const CLOZ_PROFS = [['xostess', 3]];
async function collectCloz(seen, push, log, { profsOnly = false } = {}) {
  const lists = [
    ...(profsOnly ? [] : CLOZ_CATS.map(([cat, pages, onlyOurs]) => ({ base: `${CLOZ}/r/tashkent_city/categories/${cat}`, pages, onlyOurs, cat, strict: false }))),
    ...CLOZ_PROFS.map(([p, pages]) => ({ base: `${CLOZ}/professions/${p}`, pages, onlyOurs: true, cat: 'prof:' + p, strict: true }))
  ];
  for (const L of lists) {
    for (let p = 1; p <= L.pages; p++) {
      const r = await get(`${L.base}${p > 1 ? '?page=' + p : ''}`, { md: true });
      if (r.status !== 200) { log(`cloz ${L.cat} ${p}: ${r.status}`); break; }
      const items = clozList(r.body);
      if (!items.length) break;
      for (const it of items) {
        if (seen.has('cloz:' + it.id)) continue;
        if (!it.org || ANON.test(it.org)) { seen.add('cloz:' + it.id); continue; }
        // Kasb sahifasida viloyat ham bor ("Toshkent viloyati, Olmaliq") — faqat shahar
        if (it.loc && !(L.strict ? /toshkent shahri|город ташкент|ташкент шахри/i : /toshkent shahri|ташкент|tashkent/i).test(it.loc)) continue;
        const role = okRole(it.title, !L.onlyOurs);
        if (!role) continue;
        seen.add('cloz:' + it.id);
        const url = `${CLOZ}/vacancies/${it.slug}`;
        const [h, m] = [await get(url), await get(url, { md: true })];
        if (h.status !== 200) continue;
        const jp = jobPosting(h.body);
        if (!jp) continue;
        const f = fromPosting(jp);
        if (/Vakansiya yopildi|Вакансия закрыта/i.test(m.body)) continue;
        await push({ source: 'cloz', sourceId: it.id, url, category: L.cat, role,
          raw: Object.assign(f, { org: f.org || it.org, text: clozText(m.body) || f.descText }) });
      }
    }
  }
}

// ── tozaish.uz (+ @toza_ish kanalidagi telefon) ──
async function tozaPhones(pages = 12) {
  const map = {};
  let before = '';
  for (let i = 0; i < pages; i++) {
    const r = await get('https://t.me/s/toza_ish' + (before ? '?before=' + before : ''));
    if (r.status !== 200) break;
    const posts = r.body.split('tgme_widget_message_wrap').slice(1);
    if (!posts.length) break;
    for (const p of posts) {
      const id = (/tozaish\.uz\/(?:ru\/)?vakansiya\/(\d+)-/.exec(p) || [])[1];
      const ph = (/\+998[\d\s()-]{9,14}/.exec(unesc(p.replace(/<[^>]+>/g, ' '))) || [])[0];
      if (id && ph && !map[id]) map[id] = ph.replace(/[^\d+]/g, '');
    }
    const ids = [...r.body.matchAll(/data-post="toza_ish\/(\d+)"/g)].map(x => +x[1]);
    if (!ids.length) break;
    const min = Math.min(...ids);
    if (String(min) === before) break;
    before = String(min);
  }
  return map;
}
async function collectToza(seen, push, log) {
  const sm = await get(`${TOZA}/sitemap-vacancies-uz.xml`);
  if (sm.status !== 200) { log('tozaish sitemap: ' + sm.status); return; }
  const urls = [...sm.body.matchAll(/<loc>(https:\/\/tozaish\.uz\/vakansiya\/(\d+)-([^<]+?)\/?)<\/loc>/g)]
    .map(m => ({ url: m[1], id: m[2], slug: m[3] }))
    .filter(u => isValidRole(guessRole(u.slug.replace(/-/g, ' '))));
  if (!urls.length) return;
  const phones = await tozaPhones();
  for (const u of urls) {
    if (seen.has('tozaish:' + u.id)) continue;
    seen.add('tozaish:' + u.id);
    const h = await get(u.url);
    if (h.status !== 200) continue;
    const jp = jobPosting(h.body);
    if (!jp) continue;
    const f = fromPosting(jp);
    const role = okRole(f.title || u.slug, false);
    if (!role) continue;
    if (!f.org && !phones[u.id]) continue;
    await push({ source: 'tozaish', sourceId: u.id, url: u.url, category: 'tozaish', role,
      raw: Object.assign(f, { phone: phones[u.id] || '', text: f.descText }) });
  }
}

// ── Telegram ish kanallari (t.me/s/ ommaviy sahifa) ──
// Tanlov 2026-11-29 o'lchovi: Toshkent e'lonlari ko'p va ish beruvchi kontakti postda ochiq (20 postdan 17-20 tasida).
// @headhunter_uz, @clozjobs — kontaktsiz (sayt havolasi), olinmaydi. @toza_ish — tozaish.uz orqali olinadi.
// 2026-12-03 o'lchov (438 e'lon): to'liq e'lon (nom, talab, vaqt, grafik, maosh) — manavakansiya_uz 69%, qolganlari 10–36%.
// Faqat manavakansiya_uz qoldi va undan faqat restoran lavozimlari (TG_ROLES). @horeca_ishlari — qo'lda.
// @horeca_ishlari (2026-12-03): faqat restoran/mehmonxona, har postda joy, lavozim, maosh ("договорная" ham), talab, grafik,
// manzil, kontakt — eng to'liq manba; undan hamma lavozim olinadi. manavakansiya_uz'dan — faqat TG_ROLES.
// @rabotarestouz, @rabotavakansiyauz (2026-12-14, Anas: "xostess uchun ko'proq, sifatli"): cloz.uz restoran e'lonlarining
// ASL manbasi — cloz telefonni yashiradi, bu postlarda esa HR telefoni/Telegrami ochiq. Faqat restoran (TG_ROLES).
// Har postning oxirida kanal reklamasi (━━━ dan keyin @rabotarestouz...) — tgPosts uni kesadi, aks holda u "kontakt" bo'lib o'tardi.
const TG_CHANNELS = ['horeca_ishlari', 'manavakansiya_uz', 'rabotarestouz', 'rabotavakansiyauz'];
const TG_ROLES = ['ofitsiant', 'xostess', 'oshpaz', 'barmen', 'kassir'];
const TG_ALL_ROLES = new Set(['horeca_ishlari']);
const CONTACT_RE = /\+?998[\s\d()-]{9,}|(?:^|\D)(?:9[0-9]|33|50|55|77|88|20)[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)|@[A-Za-z][\w]{3,}/;
const TASHKENT_RE = /toshkent|ташкент|tashkent|chilonzor|yunusobod|mirzo|yakkasaroy|shayxontohur|olmazor|uchtepa|sergeli|yashnobod|bektemir|mirobod|yangihayot|чиланзар|юнусабад|мирзо|яккасарай|шайхантахур|алмазар|учтепа|сергели|яшнабад|бектемир|мирабад/i;
function tgPosts(html) {
  const out = [];
  for (const w of String(html).split('tgme_widget_message_wrap').slice(1)) {
    const id = (/data-post="[^"/]+\/(\d+)"/.exec(w) || [])[1];
    const tm = (/<time datetime="([^"]+)"/.exec(w) || [])[1];
    const body = (/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(w) || [])[1];
    if (!id || !body) continue;
    const full = unesc(body.replace(/<br\s*\/?>/gi, '\n').replace(/<a [^>]*href="tel:([^"]+)"[^>]*>[\s\S]*?<\/a>/gi, ' $1 ').replace(/<[^>]+>/g, '')).trim();
    // Kanal reklamasi (━━━ chizig'idan keyin) e'lon emas — kontakt tekshiruvi va AI'ga bormasin
    const text = full.split(/\n\s*[━─]{5,}/)[0].trim();
    out.push({ id, date: tm ? new Date(tm) : null, text });
  }
  return out;
}
async function collectTg(seen, push, log, { channels = TG_CHANNELS, pages = 3 } = {}) {
  for (const ch of channels) {
    let before = '';
    for (let p = 0; p < pages; p++) {
      const r = await get(`https://t.me/s/${ch}${before ? '?before=' + before : ''}`);
      if (r.status !== 200) { log(`tg ${ch}: ${r.status}`); break; }
      const posts = tgPosts(r.body);
      if (!posts.length) break;
      for (const x of posts) {
        const key = `tg:${ch}/${x.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (x.text.length < 60 || !CONTACT_RE.test(x.text) || !TASHKENT_RE.test(x.text)) continue;
        const first = x.text.split('\n').find(l => l.trim()) || '';
        const role = guessRole(first) || guessRole(x.text.slice(0, 300));
        if (!isValidRole(role) || (!TG_ALL_ROLES.has(ch) && !TG_ROLES.includes(role))) continue;
        await push({ source: 'tg', sourceId: `${ch}/${x.id}`, url: `https://t.me/${ch}/${x.id}`, category: ch, role,
          // Telefon — dublikat tekshiruvi uchun darhol (bir e'lon bir nechta kanalga tashlanadi); AI keyin aniqlaydi
          raw: { title: first.replace(/[^\p{L}\p{N}\s,.()'‘’ʻ-]/gu, '').trim().slice(0, 100), org: '', district: '', text: x.text.slice(0, 4000),
            datePosted: x.date, validThrough: null, phone: cleanPhone((/\+?998[\s\d()-]{9,}|(?:9[0-9]|33|50|55|77|88|20)[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/.exec(x.text) || [''])[0]) } });
      }
      const min = Math.min(...posts.map(x => +x.id));
      if (!Number.isFinite(min) || String(min) === before) break;
      before = String(min);
    }
  }
}

// ── AI: manba matni -> bizning shablon ──
const ROLE_HINT = ROLES.map(r => `${r.key} (${r.label})`).join(', ');
const DRAFT_SCHEMA = {
  type: 'object',
  properties: {
    ok:           { type: 'boolean' },
    reason:       { type: 'string' },
    role:         { type: 'string' },
    title:        { type: 'string' },
    shift:        { type: 'string', nullable: true },
    minExp:       { type: 'integer', nullable: true },
    headcount:    { type: 'integer', nullable: true },
    salaryFrom:   { type: 'integer', nullable: true },
    salaryTo:     { type: 'integer', nullable: true },
    salaryPeriod: { type: 'string', nullable: true },
    salaryNego:   { type: 'boolean', nullable: true },
    payout:       { type: 'string', nullable: true },
    schedule:     { type: 'string', nullable: true },
    venue:        { type: 'string', nullable: true },
    landmark:     { type: 'string', nullable: true },
    hook:         { type: 'string', nullable: true },
    conditions:   { type: 'string', nullable: true },
    perks:        { type: 'array', items: { type: 'string' } },
    duties:       { type: 'array', items: { type: 'string' } },
    requirements: { type: 'array', items: { type: 'string' } },
    employerAbout: { type: 'string', nullable: true },
    address:      { type: 'string', nullable: true },
    phone:        { type: 'string', nullable: true },
    telegram:     { type: 'string', nullable: true },
    employerName: { type: 'string', nullable: true },
    district:     { type: 'string', nullable: true }
  },
  required: ['ok', 'reason', 'role', 'title', 'shift', 'minExp', 'headcount', 'salaryFrom', 'salaryTo', 'salaryPeriod', 'payout',
    'schedule', 'venue', 'landmark', 'hook', 'conditions', 'perks', 'duties', 'requirements', 'employerAbout', 'address', 'phone',
    'telegram', 'employerName', 'district']
};

const SYSTEM = `Sen TalentHub ishga joylash agentligining vakansiya muharririsan. Boshqa saytdagi ish e'lonini (o'zbek
yoki rus tilida) bizning vakansiya SHABLONIMIZGA o'tkazasan. Natija — o'zbekcha (lotin), professional, qisqa, aniq.

ok=false (reason — qisqa sabab o'zbekcha) agar:
- firibgarlik belgisi: nomzoddan pul/to'lov/depozit so'raladi, "uydan onlayn kuniga 1 mln", tarmoq marketingi, xorijga ish;
- ish joyi Toshkent shahridan tashqarida;
- jins bo'yicha cheklov bor ("faqat qizlar", "yigitlar kerak") — reason: "Jins bo'yicha talab";
- bu ish e'loni emas.
E'londa bir nechta lavozim bo'lsa — RAD ETMA: "Sarlavha"dagi lavozimni ol (u aniq bo'lmasa — birinchi aytilganini),
maosh/vazifa/talabni faqat shu lavozimga tegishlisini yoz.
Aks holda ok=true, reason="". Tuman yoki manzil ko'rsatilmagani, maosh yo'qligi — rad etish sababi EMAS.
hook — e'londagi ANIQ fakt (to'lov tartibi, ovqat, joylashuv afzalligi); "barqaror maosh", "qulay sharoit" kabi umumiy gap — yozma (null).

MAYDONLAR — FAQAT e'londa bor fakt. Yo'q bo'lsa null (massivlar []):
- role: ${ROLE_HINT}; mos kelmasa "boshqa". "menejer" — FAQAT restoran/kafe/do'kon/filial boshqaruvchisi;
  "administrator" — administrator, resepshn; sotuv/savdo menejeri telefon orqali ishlasa — "operator", aks holda
  (sotuvchi, savdo vakili, savdo agenti) — "sotuvchi".
- title: nomzod ko'radigan sarlavha, o'zbekcha, 2-6 so'z, kompaniya NOMISIZ: "Ofitsiant", "Oshpaz (turk va yevropa oshxonasi)",
  "Kassir, kechki smena", "Pitsa ustasi", "Call-markaz operatori". Katta harflar bilan YOZMA.
- shift: "kunduzgi" | "kechki" | "ikkalasi" | null.
- salaryFrom/salaryTo: butun so'm. "3 000 000 – 5 000 000" -> 3000000 va 5000000; "3,5 mln dan" -> salaryFrom=3500000.
  "Suhbat asosida", "kelishiladi" -> null, LEKIN salaryNego=true. Dollarda bo'lsa null.
- salaryNego: true — maosh raqamsiz, "kelishiladi" / "suhbat asosida" / "договорная" deb ANIQ yozilgan bo'lsa; aks holda false.
  HISOB-KITOB QILMA: faqat e'londa AYNAN yozilgan raqam. Haftalik maoshni oylikka ko'paytirma, fiksa va bonusni qo'shma.
  "2 mln fiksa + bonus 2-15 mln" -> salaryFrom=2000000, salaryTo=15000000. "Haftasiga 1-6 mln" -> salaryFrom/To=null
  (bizda hafta davri yo'q), buni hook'ga yoz: "Haftalik daromad 1–6 mln so'm".
- salaryPeriod: "month" | "day" | "shift" | null (kunlik — "day").
- payout: "daily" | "weekly" | "tenday" (har 10 kunda) | "twice" (oyiga 2 marta) | "monthly" | null.
- schedule: "6/1, 09:00–18:00" ko'rinishida; faqat bor qismi ("6/1" yoki "09:00–18:00"). headcount: nechta odam.
- minExp: eng kam tajriba yili ("1 yillik tajriba" -> 1; "tajribasiz ham" -> null).
- perks — FAQAT shu kalitlar, e'londa aniq aytilganlari: ${I18N.PERK_KEYS.join(', ')}
  (ovqat=ovqat/tushlik beriladi, rasmiy=rasmiy ishga joylash, yol=yo'l kira, turar=yotoqxona/turar joy, oqitish=o'qitish,
  tajribasiz=tajribasizlar ham olinadi, talaba=talabalar uchun qulay, forma=forma beriladi, bonus=bonus/KPI, transport=xizmat transporti).
- venue: joy tavsifi NOMSIZ, tuman bilan: "Pitsseriya tarmog'i, Yunusobod", "Milliy taomlar restorani, Chilonzor".
- landmark: mo'ljal ("Bodomzor metrosi yonida"). hook: bitta haqiqiy jalb qiluvchi fakt e'londan ("Maosh har kuni to'lanadi").
- conditions: qo'shimcha muhim shart (sinov muddati, smena tafsiloti), 1 jumla.
- duties: 3-6 band, requirements: 2-5 band — e'londagini o'zbekchaga o'tkaz, qisqartir (3-9 so'z, bosh harf, nuqtasiz).
  E'londa vazifa yo'q bo'lsa — lavozimdan kelib chiqadigan odatiy vazifalarni yoz (bu o'ylab topish hisoblanmaydi).
  Talablarda yosh, jins, tajriba yili TAKRORLANMASIN. Maosh va va'da yozma.
- employerAbout: ish beruvchi haqida qisqa ("Fast-food tarmog'i", "Pitsseriya"), nomisiz. address: e'londagi to'liq manzil.
- employerName: ish beruvchi (kompaniya, restoran, do'kon) nomi e'londa bo'lsa, aks holda null.
- district: Toshkent tumani o'zbekcha ("Chilonzor", "Yunusobod", "Mirzo Ulug'bek") yoki null.
- phone: ISH BERUVCHINING telefoni "+998XXXXXXXXX" ko'rinishida; telegram: ish beruvchining Telegram'i "@username".
  Kanalning reklama admini ("e'lon berish uchun", "reklama", "@..._admin", kanal havolasi) — ish beruvchi EMAS, yozma.
  Kontakt yo'qligi — rad etish sababi EMAS (uni tizim o'zi tekshiradi); maydonlarni baribir to'ldir.
QAT'IY: maosh, grafik, afzallikni O'YLAB TOPMA.`;

async function draft(x, agencyId, { tier = 'smart' } = {}) {
  const r = x.raw || {};
  const facts = [
    `Sarlavha: ${r.title}`, r.org ? `Ish beruvchi: ${r.org}` : '', r.district ? `Tuman: ${r.district}` : '',
    r.salaryMin ? `Maosh (manba ma'lumoti): ${r.salaryMin}${r.salaryMax ? '–' + r.salaryMax : '+'} ${r.salaryUnit}` : '',
    r.phone ? `Telefon: ${r.phone}` : '', x.source === 'tg' ? `Manba: Telegram kanal posti (${x.category})` : ''
  ].filter(Boolean).join('\n');
  const out = await ai.complete({ system: SYSTEM, messages: [{ role: 'user', content: `${facts}\n\nE'LON MATNI:\n${String(r.text || '').slice(0, 4000)}` }],
    json: true, schema: DRAFT_SCHEMA, maxTokens: 1400, tier, restaurantId: agencyId });
  if (!out || typeof out !== 'object') throw new Error('AI javobi bo\'sh');
  const b = {};
  const put = (k, v) => { if (v != null && v !== '' && !(Array.isArray(v) && !v.length)) b[k] = v; };
  ['title', 'shift', 'minExp', 'headcount', 'salaryFrom', 'salaryTo', 'salaryPeriod', 'payout', 'schedule', 'venue', 'landmark',
    'hook', 'conditions', 'perks'].forEach(k => put(k, out[k]));
  put('duties', (out.duties || []).map(s => String(s).trim()).filter(Boolean).slice(0, 6));
  put('requirements', (out.requirements || []).map(s => String(s).trim()).filter(Boolean).slice(0, 6));
  b.role = isValidRole(out.role) ? out.role : (isValidRole(x.role) ? x.role : 'boshqa');
  if (!b.title) b.title = r.title;
  b.location = String(r.district || out.district || '').replace(/\s*(tumani|район)$/i, '').replace(/^toshkent(\s+shahri)?$/i, '').trim();
  const tgUser = (/@[A-Za-z][\w]{3,31}/.exec(String(out.telegram || '')) || [''])[0];
  // Agentlik qo'lda kiritgan kontakt (cloz telefonni yashiradi) — AI javobi ustidan yozilmaydi
  const prev = x.employer || {};
  const employer = { name: String(prev.name || r.org || out.employerName || '').trim(),
    phone: cleanPhone(prev.phone) || cleanPhone(out.phone || r.phone), telegram: prev.telegram || tgUser,
    about: out.employerAbout || prev.about || '', address: out.address || prev.address || '' };
  // Kontakt bo'yicha qarorni AI emas, server qiladi (2026-11-29: AI sayt e'lonlarini "kontakt yo'q" deb rad etib,
  // maydonlarni to'ldirmagan, kod esa rad etishni bekor qilib bo'sh qoralamani saqlagan). AI "kontakt" deb rad etsa —
  // e'tiborsiz; Telegram postida kontakt bo'lmasa — server rad etadi.
  let reason = String(out.reason || '').trim();
  let ok = out.ok !== false || /kontakt/i.test(reason);
  if (/kontakt/i.test(reason)) reason = '';
  if (ok && x.source === 'tg' && !hasContact(employer)) { ok = false; reason = 'Ish beruvchi kontakti yo\'q'; }
  // Bo'sh javob (EFENDI: manbada maosh/grafik aniq, AI faqat sarlavha qaytargan) — saqlanmaydi, qayta uriniladi
  if (ok && String(r.text || '').length > 150 && !b.salaryFrom && !b.salaryTo && !b.schedule && !(b.duties || []).length) {
    throw Object.assign(new Error('AI javobi bo\'sh (maosh, grafik, vazifa yo\'q) — qayta uriniladi'), { code: 'AI_EMPTY' });
  }
  return { ok, reason, draft: vac.clean(b), employer };
}

/** "+998 (90) 123-45-67", "90 123 45 67" -> "+998901234567"; yaroqsiz -> "" */
function cleanPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 9) d = '998' + d;
  return /^998\d{9}$/.test(d) ? '+' + d : '';
}
const hasContact = e => !!(e && (cleanPhone(e.phone) || /^@\w{4,}$/.test(String(e.telegram || ''))));

const norm = s => String(s || '').toLowerCase().replace(/[«»"'`’‘()]/g, '').replace(/\b(mchj|ooo|llc|xk|ип|ooo)\b/g, '').replace(/\s+/g, ' ').trim();

// ── Yig'ish ishi (fonda; holat xotirada) ──
const JOB = { running: false, startedAt: null, finishedAt: null, found: 0, added: 0, drafted: 0, imported: 0, log: [] };

async function collect(agencyId, { sources = ['tg', 'cloz'], channels = TG_CHANNELS } = {}) {     // tozaish.uz 2026-12-03 dan chiqdi (to'liq e'lon 10%)
  if (JOB.running) return { already: true };
  Object.assign(JOB, { running: true, startedAt: new Date(), finishedAt: null, found: 0, added: 0, drafted: 0, imported: 0, log: [] });
  const log = s => { JOB.log.push(s); if (JOB.log.length > 30) JOB.log.shift(); };
  try {
    const have = await ExtVacancy.find({ agencyId }, 'source sourceId').lean();
    const seen = new Set(have.map(h => h.source + ':' + h.sourceId));
    const fresh = Date.now() - FRESH_DAYS * DAY;
    const push = async (x) => {
      JOB.found++;
      const r = x.raw;
      if (r.validThrough && r.validThrough.getTime() < Date.now()) return;
      if (r.datePosted && r.datePosted.getTime() < fresh) return;
      try {
        await ExtVacancy.create(Object.assign({ id: crypto.randomUUID(), agencyId }, x));
        JOB.added++;
      } catch (e) { if (e.code !== 11000) log('saqlanmadi: ' + e.message); }
    };
    // Kontakti ochiq manbalar oldin (Telegram kanallar, tozaish), cloz oxirida — u eng sekin va kontakti yopiq
    if (sources.includes('tg')) await collectTg(seen, push, log, { channels }).catch(e => log('tg: ' + e.message));
    if (sources.includes('tozaish')) await collectToza(seen, push, log).catch(e => log('tozaish: ' + e.message));
    if (sources.includes('cloz')) await collectCloz(seen, push, log).catch(e => log('cloz: ' + e.message));
    // 'clozprof' — faqat kasb sahifalari (xostess), tez: ~3 sahifa
    else if (sources.includes('clozprof')) await collectCloz(seen, push, log, { profsOnly: true }).catch(e => log('cloz: ' + e.message));
    await draftAll(agencyId, log);
  } finally {
    JOB.running = false; JOB.finishedAt = new Date();
  }
  return { found: JOB.found, added: JOB.added, drafted: JOB.drafted };
}

/** Qoralamasi yo'qlarni AI bilan shablonga o'tkazadi + dublikat belgisi */
async function draftPending(agencyId, limit = 60, log = () => {}) {
  // Navbat — muhimlik bo'yicha (priority): xostess/ofitsiant birinchi, keyin kontakti ochiqlari, keyin yangilari
  // draft yo'q yoki sarlavhasiz (kontakt AI'dan oldin kiritilgan) — navbatda
  const light = await ExtVacancy.find({ agencyId, status: 'new', tries: { $lt: 3 }, $or: [{ draft: null }, { 'draft.title': { $in: [null, ''] } }] },
    '_id role source employer raw.phone raw.datePosted').lean();
  light.sort((a, b) => priority(a) - priority(b));
  const pick = light.slice(0, limit).map(x => String(x._id));
  const docs = await ExtVacancy.find({ _id: { $in: pick } });
  const rows = pick.map(id => docs.find(d => String(d._id) === id)).filter(Boolean);
  // Gemini bepul tarifining daqiqalik limiti bot va Mini App HR yordamchisi bilan UMUMIY: ommaviy tayyorlash
  // har qoralamadan keyin tanaffus qiladi (jonli so'rovlarga joy qolsin). 429 — daqiqalik: kutib, davom etadi;
  // ketma-ket 3 marta bo'lsa — kunlik kvota, to'xtaydi ("Davom ettirish" tugmasi keyin).
  let busy = 0, auto, done = 0, stopped = false;
  for (let i = 0; i < rows.length; i++) {
    // Bazadan YANGI holat: partiya boshida o'qilgan nusxa eskirgan bo'lishi mumkin (shu orada agentlik kontakt
    // kiritgan yoki rad etgan — 2026-11-29 da eski nusxa saqlanib, kiritilgan 28 telefon o'chib ketgan edi)
    const x = await ExtVacancy.findById(rows[i]._id);
    if (!x || x.status !== 'new' || (x.draft && x.draft.title)) continue;
    try {
      // Qayta urinishda boshqa model (bo'sh javob bir modelning holati bo'lishi mumkin)
      const d = await draft(x.toObject(), agencyId, { tier: (x.tries || 0) % 2 ? 'fast' : 'smart' });
      // AI javobini kutish orasida (5–15 s) kiritilgan kontakt ham saqlansin
      const fresh = await ExtVacancy.findById(x._id, 'employer status').lean();
      if (!fresh || fresh.status !== 'new') continue;
      if (fresh.employer && hasContact(fresh.employer)) {
        d.employer.phone = cleanPhone(fresh.employer.phone) || d.employer.phone;
        d.employer.telegram = fresh.employer.telegram || d.employer.telegram;
      }
      x.draft = d.draft; x.employer = d.employer; x.role = d.draft.role || x.role;
      if (!d.ok) { x.status = 'rejected'; x.aiNote = d.reason || 'Yaroqsiz'; }
      x.dupOf = await dupFor(agencyId, x);
      x.error = ''; x.updatedAt = new Date();
      await x.save();
      JOB.drafted++; done++;
      busy = 0;
      if (auto === undefined) auto = await autoOn(agencyId);
      if (auto && await canAuto(agencyId, x)) {
        const r = await importOne(agencyId, x.id, { apply: true }).catch(e => ({ ok: false, error: e.message }));
        if (r.ok) JOB.imported = (JOB.imported || 0) + 1;
      }
      await sleep(draftGap);
    } catch (e) {
      const msg = String(e.message || e).slice(0, 200);
      if (/429|quota|kvota|RESOURCE_EXHAUSTED/i.test(msg)) {
        if (++busy >= 3) { x.error = msg; await x.save().catch(() => {}); log('AI kvotasi tugadi — keyinroq davom ettiring'); stopped = true; break; }
        await sleep(draftGap ? 65000 : 0);
        i--;                                   // shu e'lonni qayta urinamiz
        continue;
      }
      // Faqat xato va urinish soni yoziladi (butun hujjat emas — shu orada kiritilgan kontakt o'chmasin)
      await ExtVacancy.updateOne({ _id: x._id }, { $set: { error: msg, updatedAt: new Date() }, $inc: { tries: 1 } }).catch(() => {});
      log('AI: ' + msg);
    }
  }
  return { done, stopped };
}

/** Navbat tugaguncha partiyalab (60 tadan, ko'pi bilan 10 partiya); kvota tugasa yoki partiya bo'sh o'tsa — to'xtaydi */
async function draftAll(agencyId, log = () => {}) {
  for (let b = 0; b < 10; b++) {
    const r = await draftPending(agencyId, 60, log);
    if (r.stopped || !r.done) break;
  }
}
let draftGap = 7000;

// ── Avtomatik joylash (Restaurant.extAuto) ──
// Faqat xavfsiz qoralama: yangi, AI rad etmagan, ish beruvchi kontakti bor, dublikat emas, sarlavhasi bor.
// Qolganlari (kontakt kerak, rad etilgan, dublikat) — panelda agentlik qarorini kutadi.
const autoOn = async agencyId => !!(await require('../models/Restaurant').findOne({ id: agencyId }, 'extAuto').lean() || {}).extAuto;
// To'liq bo'lmagani (kompaniya, nomi, maosh, grafik, manzil, talablar, vazifa — vac.missing) avtomatik chiqmaydi: Anas "chala vakansiyalar chalkash" dedi
const autoReady = x => x.status === 'new' && x.draft && x.draft.title && !x.dupOf && hasContact(x.employer) && !vac.missing(x.draft, (x.employer && x.employer.name) || (x.raw && x.raw.org) || '').length;

/** Platformadagi chala tashqi vakansiyalar: apply:false — ro'yxat; apply:true — yopiladi (kutish ro'yxatiga qaytadi),
 *  o'rniga to'liqlari avtomatik qo'shiladi */
async function cleanup(agencyId, { apply = false } = {}) {
  const rows = await Vacancy.find({ agencyId, source: 'ext', status: 'open' });
  const bad = rows.map(v => ({ v, miss: vac.missing(v) })).filter(r => r.miss.length);
  const list = bad.map(r => ({ id: r.v.id, title: r.v.title, missing: r.miss }));
  if (!apply) return { count: bad.length, list };
  const now = new Date();
  for (const { v } of bad) {
    v.status = 'closed'; v.closedAt = now; v.updatedAt = now;
    await v.save();
    await require('./appLife').closeForVacancy(agencyId, v).catch(() => {});
    await ExtVacancy.updateOne({ agencyId, vacancyId: v.id }, { $set: { status: 'new', vacancyId: '', updatedAt: now } });
  }
  const refilled = await autoImport(agencyId);
  return { count: bad.length, list, closed: bad.length, refilled };
}

// Anas (2026-11-29): "267 ta juda ko'p — nomzodlarimiz bu darajada emas. 50 tacha muhim vakansiya, xostess va ofitsiant
// majburiy, qolganini o'zing tanla". Chegara — platformada bir vaqtda OCHIQ tashqi vakansiyalar soni; yopilsa o'rni to'ladi.
const AUTO_MAX = +(process.env.EXT_AUTO_MAX || 50);
const ROLE_RANK = { xostess: 0, ofitsiant: 0, barmen: 1, oshpaz: 1, kassir: 2, administrator: 2, operator: 3, menejer: 3, sotuvchi: 4, boshqa: 5 };
/** Kichik son — muhimroq: lavozim, keyin ish beruvchi kontakti ochiq, keyin yangiligi */
function priority(x) {
  const r = (ROLE_RANK[(x.draft && x.draft.role) || x.role] ?? 4) * 1e13;
  const c = (hasContact(x.employer) || x.source === 'tg' || (x.raw && x.raw.phone)) ? 0 : 5e12;
  const age = Date.now() - new Date((x.raw && x.raw.datePosted) || x.fetchedAt || 0).getTime();
  return r + c + Math.min(Math.max(age, 0), 4e12);
}
const roomLeft = async agencyId => AUTO_MAX - await Vacancy.countDocuments({ agencyId, source: 'ext', status: 'open' });
// Lavozim ulushi: birinchi yig'ishda tayyor 29 tadan 25 tasi call-operator chiqdi — 50 ning yarmini egallamasin.
// Xostess/ofitsiant — cheklovsiz (Anas: majburiy).
// sotuvchi: 0 — Anas, 2026-11-29: savdo vakili to'xtatildi, urg'u xostessga (qayta yoqish — shu raqam)
const ROLE_CAP = { oshpaz: 12, operator: 10, kassir: 8, menejer: 6, administrator: 6, barmen: 6, sotuvchi: 0, boshqa: 5 };
async function roleRoom(agencyId, role) {
  const cap = ROLE_CAP[role];
  if (cap == null) return Infinity;
  return cap - await Vacancy.countDocuments({ agencyId, source: 'ext', status: 'open', role });
}
// Avtomatik faqat YANGI e'lon chiqadi (Anas, 2026-12-22: "eskirmagan mahali taklif bilan chiqaylik"): kutish ro'yxatidagi
// eski yuzlab qoralama yoqilganda birdan chiqib ketmasin. Qo'lda "Qo'shish" — cheklovsiz
const AUTO_FRESH_DAYS = 7;
const autoFresh = x => Date.now() - new Date((x.raw && x.raw.datePosted) || x.fetchedAt || 0).getTime() <= AUTO_FRESH_DAYS * DAY;
const canAuto = async (agencyId, x) => autoReady(x) && autoFresh(x) && await roomLeft(agencyId) > 0 && await roleRoom(agencyId, x.draft.role || x.role) > 0;
/** Har kuni ertalab (Toshkent 06–09) avtomatik agentliklar uchun yangi e'lonlarni yig'adi — kuniga bir marta */
let lastAuto = 0;
async function autoTick(now = new Date()) {
  const h = (now.getUTCHours() + 5) % 24;
  if (JOB.running || h < 6 || h >= 9 || now.getTime() - lastAuto < 20 * 3600e3) return { skipped: true };
  lastAuto = now.getTime();
  const ags = await require('../models/Restaurant').find({ kind: 'agency', active: true, extAuto: true }, 'id').lean();
  for (const ag of ags) {
    await collect(ag.id).catch(e => console.error('[EXT] avto yig\'ish:', e.message));
    await autoImport(ag.id).catch(e => console.error('[EXT] avto qo\'shish:', e.message));   // yopilganlar o'rniga
  }
  return { agencies: ags.length };
}

/** Yoqilganda (va manbada yopilganlar o'rniga) — tayyor turganlardan eng muhimlarini chegaragacha qo'shadi */
async function autoImport(agencyId) {
  const rows = (await ExtVacancy.find({ agencyId, status: 'new', draft: { $ne: null }, dupOf: { $in: ['', null] } }))
    .filter(autoReady).sort((a, b) => priority(a) - priority(b));
  let n = 0;
  for (const x of rows) {
    if (await roomLeft(agencyId) <= 0) break;
    if (!(await canAuto(agencyId, x))) continue;
    const r = await importOne(agencyId, x.id, { apply: true }).catch(() => ({ ok: false }));
    if (r.ok) n++;
  }
  return n;
}

/** Shu ish beruvchi + lavozim bo'yicha ochiq vakansiya (bizda) yoki boshqa manbadagi nusxa */
// Bir e'lon bir nechta kanalga tashlanadi — telefon raqami bo'yicha ham tutiladi
const phoneKey = p => String(p || '').replace(/\D/g, '').slice(-9);
const sameEmp = (a, b) => (a.name && b.name && norm(a.name) === norm(b.name)) || (phoneKey(a.phone).length === 9 && phoneKey(a.phone) === phoneKey(b.phone));
async function dupFor(agencyId, x) {
  const me = { name: (x.employer && x.employer.name) || (x.raw && x.raw.org) || '', phone: (x.employer && x.employer.phone) || (x.raw && x.raw.phone) || '' };
  if (!me.name && !me.phone) return '';
  const clients = await Client.find({ agencyId }, 'id name phone').lean();
  const cl = clients.filter(c => sameEmp(me, c)).map(c => c.id);
  if (cl.length) {
    const v = await Vacancy.findOne({ agencyId, clientId: { $in: cl }, role: x.role, status: 'open' }, 'id').lean();
    if (v) return v.id;
  }
  const twin = await ExtVacancy.find({ agencyId, id: { $ne: x.id }, role: x.role, status: { $in: ['new', 'imported'] }, fetchedAt: { $lte: x.fetchedAt || new Date() } },
    'id employer raw.org raw.phone').lean();
  const t = twin.find(o => sameEmp(me, { name: (o.employer && o.employer.name) || (o.raw && o.raw.org), phone: (o.employer && o.employer.phone) || (o.raw && o.raw.phone) }));
  return t ? 'ext:' + t.id : '';
}

// ── Kutish ro'yxatidan haqiqiy vakansiyaga ──
async function importOne(agencyId, id, { apply = false, appBase = '' } = {}) {
  const x = await ExtVacancy.findOne({ agencyId, id });
  if (!x) return { id, ok: false, error: 'Topilmadi' };
  if (x.status === 'imported') return { id, ok: false, error: 'Allaqachon qo\'shilgan', vacancyId: x.vacancyId };
  if (!x.draft || !x.draft.title) return { id, ok: false, error: 'Qoralama hali tayyor emas' };
  const emp = x.employer || {};
  // Anas: "ish beruvchilarga taklif qilishimiz uchun kontaktlari bizda turishi kerak" — kontaktsiz qo'shilmaydi
  // (cloz telefonni kirish ortida yashiradi — agentlik topib, panelda kiritadi)
  if (!hasContact(emp)) return { id, ok: false, error: 'Ish beruvchi kontakti yo\'q — telefon yoki Telegram kiriting', needContact: true };
  // Majburiy maydonlar (Anas, 2026-11-30): kompaniya nomi, nomi, maosh, grafik, manzil, talablar, vazifalar
  const miss = vac.missing(x.draft, emp.name || (x.raw && x.raw.org) || '');
  if (miss.length) return { id, ok: false, error: 'To\'ldiring: ' + vac.missingText(miss), missing: miss };
  const phone = cleanPhone(emp.phone);
  const name = String(emp.name || (x.raw && x.raw.org) || '').trim()
    || `${emp.about || 'Ish beruvchi'} (${phone || emp.telegram})`;
  const clients = await Client.find({ agencyId }, 'id name phone').lean();
  let client = clients.find(c => sameEmp({ name: emp.name || (x.raw && x.raw.org), phone }, c));
  const plan = { id, title: x.draft.title, client: client ? { id: client.id, name: client.name, existing: true } : { name, existing: false } };
  if (!apply) return Object.assign({ ok: true, dry: true }, plan);

  if (!client) {
    const contact = [phone ? `Telefon: ${phone}` : '', emp.telegram ? `Telegram: ${emp.telegram}` : ''].filter(Boolean).join(' · ');
    client = await Client.create({
      id: crypto.randomUUID(), agencyId, name: name.slice(0, 120), phone, status: 'pending', managed: true,
      location: x.draft.location || '', address: String(emp.address || '').slice(0, 200), about: String(emp.about || '').slice(0, 200),
      note: `Tashqi manba (${x.source}): ${x.url}\n${contact}\nAriza kelsa: nomzodga qo'ng'iroq, keyin ish beruvchiga "birinchi ${require('../data/plans').TRIAL.contacts} nomzod bepul".`
    });
  }
  const v = await Vacancy.create(Object.assign({ id: crypto.randomUUID(), agencyId, clientId: client.id }, x.draft, {
    location: x.draft.location || client.location || '',
    source: 'ext', listed: true, status: 'open', confirmedAt: new Date(),
    notes: `Manba: ${x.url}`,
    ext: { source: x.source, url: x.url, sourceId: x.sourceId, validThrough: x.raw && x.raw.validThrough,
      postedAt: (x.raw && x.raw.datePosted) || x.fetchedAt, checkedAt: new Date() }
  }));
  x.status = 'imported'; x.vacancyId = v.id; x.clientId = client.id; x.updatedAt = new Date();
  await x.save();
  vac.fillRu(v.toObject());
  return Object.assign({ ok: true, vacancyId: v.id }, plan, { client: { id: client.id, name: client.name, existing: plan.client.existing } });
}

// ── Har kuni: manba hali ochiqmi ──
/** true — yopilgan, false — ochiq, null — bilib bo'lmadi (manba 5xx/429) */
async function isGone(v, now) {
  if (v.ext.source === 'tg') {
    // Telegram postida muddat yo'q: o'chirilgan bo'lsa yoki 30 kundan oshsa (tasdiqlab bo'lmaydi) — yopiladi
    if (v.ext.postedAt && now - new Date(v.ext.postedAt) > 30 * DAY) return true;
    const r = await get(v.ext.url + '?embed=1');
    if (r.status >= 500 || r.status === 429) return null;
    return r.status === 404 || !/tgme_widget_message_text/.test(r.body);
  }
  const r = await get(v.ext.url);
  if (r.status >= 500 || r.status === 429) return null;
  if (r.status === 404 || r.status === 410) return true;
  if (r.status !== 200) return null;
  const jp = jobPosting(r.body);
  const vt = jp && jp.validThrough ? new Date(jp.validThrough) : null;
  return !jp || !!(vt && vt < now) || /Vakansiya yopildi|Вакансия закрыта/i.test(r.body);
}
let lastRefresh = 0;
async function refreshTick(now = new Date(), { force = false, limit = 15 } = {}) {
  if (!force && now.getTime() - lastRefresh < 3 * 3600e3) return { skipped: true };
  lastRefresh = now.getTime();
  const out = { checked: 0, closed: 0 };
  const rows = await Vacancy.find({ source: 'ext', status: 'open', $or: [{ 'ext.checkedAt': null }, { 'ext.checkedAt': { $lt: new Date(now.getTime() - 20 * 3600e3) } }] })
    .sort({ 'ext.checkedAt': 1 }).limit(limit);
  for (const v of rows) {
    const gone = await isGone(v, now).catch(() => null);
    if (gone === null) continue;                 // manba vaqtincha ishlamayapti — keyingi safar
    out.checked++;
    if (gone) {
      v.status = 'closed'; v.closedAt = now; v.updatedAt = now; v.ext.checkedAt = now;
      await v.save();
      await require('./appLife').closeForVacancy(v.agencyId, v).catch(() => {});
      await ExtVacancy.updateOne({ agencyId: v.agencyId, vacancyId: v.id }, { $set: { status: 'gone', updatedAt: now } });
      out.closed++;
    } else {
      await Vacancy.updateOne({ _id: v._id }, { $set: { confirmedAt: now, 'ext.checkedAt': now } });
    }
  }
  return out;
}

module.exports = {
  collect, draftPending, draftAll, importOne, autoImport, autoTick, refreshTick, cleanup, AUTO_MAX, cleanPhone, hasContact, JOB, FRESH_DAYS,
  _t: { roleRoom, priority, collectCloz, collectToza, collectTg, tgPosts, cleanPhone, clozList, clozText, jobPosting, fromPosting, draft, setFetcher: f => { fetcher = f; }, setGap: ms => { gap = ms; draftGap = ms; }, resetRefresh: () => { lastRefresh = 0; } }
};
