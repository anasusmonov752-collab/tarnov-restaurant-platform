// ── 100 BALLIK BAHO (2026-12-29, Anas: «birinchi rezyumeni baholaydi, keyin savollar berib kandidatni, 100 balli shkalada») ──
// Rezyume — 40 ball: tajribasi 20, ish vaqti 10, vakansiya talablari 10. FAQAT kod hisoblaydi, shuning uchun bir xil rezyume bir xil ball oladi.
// Suhbat — 60 ball: savollarga teng bo'linadi. Har javobga model 0–10 va sabab yozadi, jamini kod qo'shadi.
// Bahoga KIRMAYDI: yoshi, jinsi, yashash joyi, surati, ismi, maoshi. Ball hech kimni o'zi rad etmaydi: qaror HR'niki.
// Eshitib bo'lmagan ovozga past ball qo'yilmaydi: «o'zingiz eshiting» bo'ladi va HR bahoni o'zi qo'yadi.
//
// Claude ovoz faylini qabul qilmaydi: ovoz avval ElevenLabs'da matnga aylanadi (Anas ruxsati, 2026-12-29). Kalit: ELEVENLABS_STT_KEY
const matchScore = require('./matchScore');

const REZ = 40, SUH = 60, MAXS = 6;
const kalit = () => process.env.ELEVENLABS_STT_KEY || '';
const bor = () => !!kalit();
const TILLAR = new Set(['uz', 'uzb', 'ru', 'rus', 'en', 'eng']);
// Shovqinda xizmat ravon, lekin aytilmagan gapni o'ylab topadi. O'lchov (2026-12-29, 17 ta uydirma golos): to'g'ri matnda o'rtacha ishonch
// -0.07 dan yuqori, buzilganida -0.12 dan past. Shubhali bo'lsa baho qo'yilmaydi, HR o'zi eshitadi
const LP = +(process.env.STT_MIN_LOGPROB || -0.1);

async function sorov(buf, til) {
  const b = new FormData(); b.set('model_id', process.env.STT_MODEL || 'scribe_v3'); b.set('tag_audio_events', 'false'); if (til) b.set('language_code', til);
  b.set('file', new Blob([buf], { type: 'audio/ogg' }), 'ovoz.ogg');
  const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': kalit() }, body: b, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw Object.assign(new Error('ElevenLabs ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 160)), { status: r.status });
  return r.json();
}
/** Telegram ovozi -> { m: matn, past: aniq eshitilmadi }. @throws — xizmat ishlamadi (keyin qayta uriniladi) */
async function matn(fid) {
  const tg = require('./telegram'), f = await tg.getFileBase64(tg.platformToken(), fid, { maxBytes: 5 * 1024 * 1024 }), buf = Buffer.from(f.base64, 'base64');
  let j = await sorov(buf);
  // O'zbekchani turkcha yoki qozoqcha deb o'ylasa, o'zbekcha deb qayta o'qitiladi
  if (!TILLAR.has(String(j.language_code || '').toLowerCase())) j = await sorov(buf, 'uz');
  const W = (j.words || []).filter(w => w.type === 'word' && Number.isFinite(w.logprob)), lp = W.length ? W.reduce((s, w) => s + w.logprob, 0) / W.length : 0, m = String(j.text || '').replace(/\s+/g, ' ').trim().slice(0, 2500);
  const yom = W.filter(w => w.logprob < -0.5).length;
  return { m, past: !m || lp < LP || yom > 1 && yom >= W.length * .1 ? 1 : 0 };
}

const oyT = n => [Math.floor(n / 12) ? `${Math.floor(n / 12)} yil` : '', n % 12 ? `${n % 12} oy` : ''].filter(Boolean).join(' ');
/** Rezyume balli. Noma'lum narsa — yarim ball: yozilmagani «yo'q» degani emas. @returns {{ b, j, s }} */
function rezyume(c, v, a, f = {}) {
  const r = matchScore.compare(c || {}, v, (a && a.screen) || {}), nice = new Set((v.hr && v.hr.nice) || []), S = [], P = [];
  const jim = !c.workNone && !(c.workRaw || []).length && !(c.workHistory || []).length && !c.experienceYears && !c.experienceMonths, kerak = nice.has('exp') ? 0 : v.minExp ? v.minExp * 12 : 0, mo = Math.round(r.sameMo), bir = r.jobs.some(j => j.same || j.key === v.role);
  let x;
  if (jim) { x = .5; S.push('tajribasi yozilmagan'); }
  else if (mo) { x = kerak ? Math.min(1, mo / kerak) : Math.min(1, .6 + .4 * mo / 12); S.push(`shu ishda ${oyT(mo)} ishlagan`); }
  else if (bir) { x = .6; S.push('shu ishda ishlagan, muddati yozilmagan'); }
  else if (r.anyMo) { x = kerak ? .25 : .5; S.push(`boshqa ishda ${oyT(Math.round(r.anyMo))} ishlagan`); }
  else { x = kerak ? 0 : .4; S.push('tajribasi yo\'q'); }
  P.push([20, x]);
  const t = r.rows.find(q => q.k === 'time').st, vq = f.vaqt_mos === 'ha' || !f.vaqt_mos && t === 'ok' ? 1 : f.vaqt_mos === 'yoq' ? 0 : t === 'warn' ? .3 : .5;
  P.push([10, vq]); S.push(vq === 1 ? 'ish vaqti mos' : vq === .5 ? 'ish vaqti noma\'lum' : vq ? 'ish vaqtini aniqlash kerak' : 'ish vaqti mos emas');
  // Talablar: tajriba yuqorida sanalgan, yosh va o'qish sanalmaydi
  const T = r.rows.find(q => q.k === 'reqs').sub.filter(s => ['lang', 'skill'].includes(s.t) && s.st);
  if (T.length) { const yo = s => /rezyumeda yo.q/.test(s.cand), R = { 'bilmaydi': 'ruscha bilmaydi', 'boshlang\'ich': 'ruschani ozgina biladi', 'tushunadi, gapira oladi': 'ruscha gapira oladi', 'erkin gaplashadi': 'ruschani erkin biladi' }, dal = s => R[s.cand.replace(/^Rus tili: /, '')] || `${s.req}: ${s.cand}`; P.push([10, T.reduce((n, s) => n + (s.st === 'ok' ? 1 : s.st === 'bad' ? 0 : .5), 0) / T.length]); for (const s of [...T].sort((x, y) => (x.st === 'ok') - (y.st === 'ok')).slice(0, 1)) S.push(yo(s) ? `«${s.req}» noma'lum` : dal(s)); }
  const j = P.reduce((n, p) => n + p[0], 0), s = S.join(', ');
  return { b: Math.round(REZ * P.reduce((n, p) => n + p[0] * p[1], 0) / j), j: REZ, s: s[0].toUpperCase() + s.slice(1) };
}

/** Baholangan savollar: hozirgi topshiriq va oldingisi, ko'pi bilan 6 ta. Bir savol qayta berilgan bo'lsa, oxirgisi */
const savollar = z => { const Q = z.Q || [], E = (z.eski || []).filter(e => e.b != null && !Q.some(q => q.nom === e.nom)); return [...Q, ...E.slice(-Math.max(0, MAXS - Q.length) || E.length)]; };
/**
 * Jami ball. Biror javob bahosiz bo'lsa jami chiqmaydi: yarim baho bilan odamlarni solishtirib bo'lmaydi.
 * @returns {null|{ b: number|null, R, max, S: (number|null)[] }} S — z.Q tartibida, har savolga olgan bali
 */
function jami(z) {
  if (!z || !z.R || !['tayyor', 'jim', 'toxta'].includes(z.h) || !(z.Q || []).some(q => q.b != null || q.ns)) return null;
  const Q = savollar(z), max = SUH / Q.length, B = q => q.b == null ? null : Math.round(q.b / 10 * max), hammasi = Q.every(q => q.b != null);
  return { b: hammasi ? Math.min(100, z.R.b + Math.round(Q.reduce((n, q) => n + B(q), 0))) : null, R: z.R, max: Math.round(max), S: Q.map(B) };
}

module.exports = { bor, matn, rezyume, jami, savollar, REZ, SUH };
