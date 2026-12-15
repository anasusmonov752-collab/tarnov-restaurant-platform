// ── XODIM ROLLARI ────────────────────────────────────────────
// Ilgari har xodim "ofitsiant" edi. Endi restoranda turli lavozimlar bor
// va har biriga alohida o'quv fokusi kerak (barmen ichimlik biladi, oshpaz
// oshxona standartlarini, menejer boshqaruvni). Rol shu yerda BIR MARTA
// belgilanadi — server ham, ikkala frontend ham shu ro'yxatga tayanadi.
//
// key — bazada saqlanadigan qiymat (o'zgartirilmasin, eski yozuvlar buziladi).
// 'ofitsiant' — default, eski xodimlar avtomatik shunga tushadi.

const ROLES = [
  { key: 'ofitsiant', label: 'Ofitsiant', emoji: '🍽' },
  { key: 'barmen',    label: 'Barmen',    emoji: '🍸' },
  { key: 'xostess',   label: 'Xostess',   emoji: '💁' },
  { key: 'oshpaz',    label: 'Oshpaz',    emoji: '👨‍🍳' },
  { key: 'kassir',    label: 'Kassir',    emoji: '🧾' },
  { key: 'menejer',   label: 'Menejer',   emoji: '📋' },
  // 2026-11-29 (Anas): administrator va savdo vakillari menejerga aralashib ketgan edi — alohida lavozim
  { key: 'administrator', label: 'Administrator', emoji: '🛎' },
  { key: 'operator',  label: 'Call-markaz operatori', emoji: '📞' },
  { key: 'sotuvchi',  label: 'Sotuvchi, savdo vakili', emoji: '🛍' },
];

const ROLE_KEYS = ROLES.map(r => r.key);
const DEFAULT_ROLE = 'ofitsiant';

function isValidRole(k) { return ROLE_KEYS.includes(k); }

// ── Erkin matndan lavozimni tanish — YAGONA joy ──
// Rezyume ("Хостес", "менеджер ресторана"), vakansiya sarlavhasi ("Xostes"),
// mijoz so'rovi ("administrator kerak") — hammasi shu funksiyadan o'tadi.
// Ilgari ikkita jadval bor edi (candidateSearch.ROLE_ALIAS va
// vacancy.ROLE_STEMS) va rezyume tahlilchisi umuman tanimasdi: AI "xostes"
// qaytarsa kalitga aynan mos kelmagani uchun 'boshqa' qo'yardi — bazada
// 162 ta nomzod shunday qolib, qidiruvda ko'rinmasdi.
//
// O'zak bo'yicha (xatoli yozuv ham tanilsin). Matnda bir nechta lavozim
// bo'lsa ("менеджер ресторана, старший официант") — BIRINCHI aytilgani:
// odam odatda asosiy lavozimini oldin yozadi.
//
// "Administrator" — alohida lavozim (Anas qarori, 2026-11-29): ilgari menejer deb tanilardi va lavozim
// kartalarida restoran menejeri, ofis administratori va resepshn bitta bo'limga tushardi.
const ROLE_STEMS = [
  ['ofitsiant', /ofits|офиц|оффиц|waiter|waitress/i],
  ['barmen',    /barm|бармен|bartend|barista|бариста/i],
  // "Хостел/hostel" — mehmonxona, xostess emas (2026-11-29: "администратор в новый хостел" xostess deb tanilgan edi)
  ['xostess',   /xost(?!el)|host(?!el)|хост(?!ел)/i],
  // Shashlikchi/mangalchi — oshxona lavozimi (2026-11-27, story'dan tez vakansiya). Faqat kasb
  // shakli (-chi, -щик): "Shashlik house'da ofitsiant" — restoran nomi, oshpaz emas
  ['oshpaz',    /oshpaz|ошпаз|povar|повар|cook|chef|shef|shashlikchi|шашлычник|mangalchi|мангальщик|kabobchi|кебабщик/i],
  ['kassir',    /kass|касс|cashier/i],
  ['menejer',   /menej|менедж|manager|управляющ|direktor|директор|супервайз|supervayz/i],
  ['administrator', /administr|админ|resepshn|reception|ресепшн|ресепшен/i],
  // Faqat call-markaz: "Старший оператор установки по очистке газа" —
  // zavod operatori, bizning "operator" emas. Yolg'iz "operator" so'zi
  // (bot so'rovi: "operator kerak") ham tanilsin.
  ['operator',  /call|колл|кол-?центр|контакт-?центр|^\s*(operator|оператор)\s*$/i],
  // Savdo: sotuvchi, savdo vakili/agenti, sotuv menejeri (telefon orqali bo'lsa — operator, guessRole oxirida)
  ['sotuvchi',  /sotuvchi|продав|savdo vakil|savdo agent|торгов\S* (представ|агент)|sales rep|merchandis|мерчендайз|sotuv menej|savdo menej|менеджер по продаж|sales manager/i]
];
// Savdo/SMM/mijozlar menejeri restoran menejeri emas — restoran konteksti
// bo'lmasa "menejer" hisoblanmaydi (mijoz menejer qidirsa ular chiqmasin)
// O'zbekcha "sotuv/savdo menejeri", "import bo'yicha" ham (2026-11-29: tashqi vakansiyalarda 88 "menejer"ning
// ko'pi savdo menejeri chiqdi). "Savdo menejeri (Call-center)" — shunda operator bo'lib tanilsin.
const NOT_REST_MANAGER = /продаж|sales|по работе с клиент|клиентск|smm|смм|маркет|marketing|sotuv|savdo|сотув|import|eksport|экспорт|импорт/i;
const REST_CONTEXT = /ресторан|restoran|кафе|kafe|зал\b|zal\b|управляющ|директор|direktor|супервайз|supervayz|администр|administr|отел|hotel/i;

function guessRole(text) {
  const t = String(text || '');
  const salesOnly = NOT_REST_MANAGER.test(t) && !REST_CONTEXT.test(t);
  let best = null, at = Infinity, call = false;
  for (const [key, re] of ROLE_STEMS) {
    if (key === 'menejer' && salesOnly) continue;
    const m = re.exec(t);
    if (key === 'operator' && m) call = true;
    if (m && m.index < at && isValidRole(key)) { best = key; at = m.index; }
  }
  // "Savdo menejeri (Call-center)" — telefon orqali sotuv: call-markaz operatori
  if (best === 'sotuvchi' && call) best = 'operator';
  return best || '';
}
function roleLabel(k)   { return (ROLES.find(r => r.key === k) || {}).label || k || 'Ofitsiant'; }

// Faqat mavjud rol kalitlaridan iborat toza massiv qaytaradi (kirish validatsiyasi uchun)
function sanitizeRoles(arr) {
  if (!Array.isArray(arr)) return [];
  return [...new Set(arr.filter(isValidRole))];
}

// ── Lavozim toifasi (2026-12-15, Anas): oshpaz uch xil — yordamchi oshpaz, oddiy oshpaz, shef-povar.
// Elita — shef-povar (bosh oshpaz, su-shef) va menejer: kafolat 2 hafta; qolgan hammasi ommaviy: 3 kun (services/placements).
// Toifa vakansiya NOMIDAN (rol bitta 'oshpaz'): "Shef-povar (milliy oshxona)", "Oshpaz yordamchisi", "Oshpaz-zagotovshik".
const SHEF_RE = /shef|шеф|su-?shef|сушеф|bosh\s*oshpaz|главн\w*\s*повар|chef/i;
const HELPER_RE = /yordamchi|помощник|zagotov|заготов|razdacha|раздач|assistant/i;
/** Oshpaz darajasi: 'shef' | 'yordamchi' | 'oshpaz' ('' — oshpaz emas) */
function cookLevel(role, title = '') {
  if (role !== 'oshpaz') return '';
  const t = String(title || '');
  return SHEF_RE.test(t) ? 'shef' : HELPER_RE.test(t) ? 'yordamchi' : 'oshpaz';
}
/** 'elite' — shef-povar va menejer; 'mass' — qolganlar */
function tierOf(role, title = '') {
  if (role === 'menejer') return 'elite';
  return cookLevel(role, title) === 'shef' ? 'elite' : 'mass';
}

module.exports = { ROLES, ROLE_KEYS, DEFAULT_ROLE, isValidRole, roleLabel, sanitizeRoles, guessRole, cookLevel, tierOf };
