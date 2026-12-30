// ── 100 BALLIK BAHO (2026-12-29, Anas: «birinchi rezyumeni baholaydi, keyin savollar berib kandidatni, 100 balli shkalada») ──
// Rezyume — 40 ball: tajribasi 20, ish vaqti 10, vakansiya talablari 10. FAQAT kod hisoblaydi, shuning uchun bir xil rezyume bir xil ball oladi.
// Suhbat — 60 ball: savollarga teng bo'linadi. Har javobga model 0–10 va sabab yozadi, jamini kod qo'shadi.
// Jami ball FAQAT vakansiyaning tasdiqlangan savollari (Vacancy.hr.baho) to'liq berilganda chiqadi: hammaga bir xil savol, shuning uchun
// odamlarni solishtirib bo'ladi. Boshqa topshiriqda har javob alohida, 10 balldan baholanadi va jami yozilmaydi.
// Bahoga KIRMAYDI: yoshi, jinsi, yashash joyi, surati, ismi, maoshi. Ball hech kimni o'zi rad etmaydi: qaror HR'niki.
// Eshitib bo'lmagan ovozga past ball qo'yilmaydi: «o'zingiz eshiting» bo'ladi va HR bahoni o'zi qo'yadi.
//
// Claude ovoz faylini qabul qilmaydi: ovoz avval ElevenLabs'da matnga aylanadi (Anas ruxsati, 2026-12-29). Kalit: ELEVENLABS_STT_KEY
const matchScore = require('./matchScore');

const REZ = 40, REZ0 = 20, MINS = 3, MAXS = 6;
const kalit = () => process.env.ELEVENLABS_STT_KEY || '';
const bor = () => !!kalit();
const TILLAR = new Set(['uz', 'uzb', 'ru', 'rus', 'en', 'eng']);
// Shovqinda xizmat ravon, lekin aytilmagan gapni o'ylab topadi. O'lchov (2026-12-29, 17 ta uydirma golos): to'g'ri matnda o'rtacha ishonch
// -0.07 dan yuqori, buzilganida -0.12 dan past. Shubhali bo'lsa baho qo'yilmaydi, HR o'zi eshitadi
const LP = +(process.env.STT_MIN_LOGPROB || -0.1);

async function sorov(buf, til, video, tur, kim) {
  const b = new FormData(); b.set('model_id', process.env.STT_MODEL || 'scribe_v3'); b.set('tag_audio_events', 'false'); if (til) b.set('language_code', til);
  b.set('file', new Blob([buf], { type: tur || (video ? 'video/mp4' : 'audio/ogg') }), tur ? 'gap.' + (/mp4/.test(tur) ? 'm4a' : /ogg/.test(tur) ? 'ogg' : 'webm') : video ? 'video.mp4' : 'ovoz.ogg');
  const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': kalit() }, body: b, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw Object.assign(new Error('ElevenLabs ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 160)), { status: r.status });
  const j = await r.json(); require('./aiSarf').eshitish(+(j.words || []).at(-1)?.end || 0, kim); return j;
}
/** Telegram ovozi yoki dumaloq videosi -> { m: matn, past: aniq eshitilmadi }. @throws — xizmat ishlamadi (keyin qayta uriniladi) */
async function matn(fid, video, kim) {
  const tg = require('./telegram'), f = await tg.getFileBase64(tg.platformToken(), fid, { maxBytes: 20 * 1024 * 1024 }); return eshit(Buffer.from(f.base64, 'base64'), '', video, '', kim);
}
/** Ovoz (bayt) -> { m, past }. tur — fayl turi, brauzerdan kelganda */
async function eshit(buf, tur, video, til = '', kim) {
  let j = await sorov(buf, til, video, tur, kim);
  // O'zbekchani turkcha yoki qozoqcha deb o'ylasa, o'zbekcha deb qayta o'qitiladi
  if (!TILLAR.has(String(j.language_code || '').toLowerCase())) j = await sorov(buf, 'uz', video, tur, kim);
  const W = (j.words || []).filter(w => w.type === 'word' && Number.isFinite(w.logprob)), lp = W.length ? W.reduce((s, w) => s + w.logprob, 0) / W.length : 0, m = String(j.text || '').replace(/\s+/g, ' ').trim().slice(0, 2500);
  const yom = W.filter(w => w.logprob < -0.5).length;
  return { m, past: !m || lp < LP || yom > 1 && yom >= W.length * .1 ? 1 : 0 };
}

const oyT = n => [Math.floor(n / 12) ? `${Math.floor(n / 12)} yil` : '', n % 12 ? `${n % 12} oy` : ''].filter(Boolean).join(' ');
/** Rezyume balli. Noma'lum narsa — yarim ball: yozilmagani «yo'q» degani emas. taj: false — HR odamni o'zi o'rgatadi, tajribasi sanalmaydi. @returns {{ b, j, s }} */
function rezyume(c, v, a, f = {}, { taj = true } = {}) {
  const r = matchScore.compare(c || {}, v, (a && a.screen) || {}), nice = new Set((v.hr && v.hr.nice) || []), S = [], P = [];
  const jim = !c.workNone && !(c.workRaw || []).length && !(c.workHistory || []).length && !c.experienceYears && !c.experienceMonths, kerak = nice.has('exp') ? 0 : v.minExp ? v.minExp * 12 : 0, mo = Math.round(r.sameMo), bir = r.jobs.some(j => j.same || j.key === v.role);
  let x;
  if (!taj) S.push('tajribasi hisobga olinmadi');
  else if (jim) { x = .5; S.push('tajribasi yozilmagan'); }
  else if (mo) { x = kerak ? Math.min(1, mo / kerak) : Math.min(1, .6 + .4 * mo / 12); S.push(`shu ishda ${oyT(mo)} ishlagan`); }
  else if (bir) { x = .6; S.push('shu ishda ishlagan, muddati yozilmagan'); }
  else if (r.anyMo) { x = kerak ? .25 : .5; S.push(`boshqa ishda ${oyT(Math.round(r.anyMo))} ishlagan`); }
  else { x = kerak ? 0 : .4; S.push('tajribasi yo\'q'); }
  if (taj) P.push([20, x]);
  const t = r.rows.find(q => q.k === 'time').st, vq = f.vaqt_mos === 'ha' || !f.vaqt_mos && t === 'ok' ? 1 : f.vaqt_mos === 'yoq' ? 0 : t === 'warn' ? .3 : .5;
  P.push([10, vq]); S.push(vq === 1 ? 'ish vaqti mos' : vq === .5 ? 'ish vaqti noma\'lum' : vq ? 'ish vaqtini aniqlash kerak' : 'ish vaqti mos emas');
  // Talablar: tajriba yuqorida sanalgan, yosh va o'qish sanalmaydi
  const T = r.rows.find(q => q.k === 'reqs').sub.filter(s => ['lang', 'skill'].includes(s.t) && s.st);
  if (T.length) { const yo = s => /rezyumeda yo.q/.test(s.cand), R = { 'bilmaydi': 'ruscha bilmaydi', 'boshlang\'ich': 'ruschani ozgina biladi', 'tushunadi, gapira oladi': 'ruscha gapira oladi', 'erkin gaplashadi': 'ruschani erkin biladi' }, dal = s => R[s.cand.replace(/^Rus tili: /, '')] || `${s.req}: ${s.cand}`; P.push([10, T.reduce((n, s) => n + (s.st === 'ok' ? 1 : s.st === 'bad' ? 0 : .5), 0) / T.length]); for (const s of [...T].sort((x, y) => (x.st === 'ok') - (y.st === 'ok')).slice(0, 1)) S.push(yo(s) ? `«${s.req}» noma'lum` : dal(s)); }
  // Tajriba sanalmasa rezyumeda ozgina narsa qoladi: u 20 ball, javoblar 80. Aks holda deyarli hammaga tekin 40 ball tushardi
  const j = P.reduce((n, p) => n + p[0], 0), s = S.join(', '), J = taj ? REZ : REZ0;
  return { b: Math.round(J * P.reduce((n, p) => n + p[0] * p[1], 0) / j), j: J, s: s[0].toUpperCase() + s.slice(1) };
}

/** i-savolning eng yuqori bali: vakansiya savollarida rezyumedan qolgani (60 yoki 80) bo'linadi, qoldig'i birinchilariga; boshqa topshiriqda 10 */
const eng = (z, i) => { if (!z.tp) return 10; const S = 100 - (z.taj === 0 ? REZ0 : REZ), n = z.Q.length; return Math.floor(S / n) + (i < S % n ? 1 : 0); }, olgan = (z, i) => Math.round(z.Q[i].b / 10 * eng(z, i));
/**
 * Jami ball: faqat vakansiya savollari bo'yicha (z.tp). Javob bermay qo'ygan savoliga 0, lekin kamida yarmiga javob bergan bo'lsa.
 * Javobi bor, bahosi hali yo'q bo'lsa (ovozi aniq emas, xizmat ishlamadi) jami chiqmaydi: yarim baho bilan odamlarni solishtirib bo'lmaydi.
 * Ekranda ko'ringan ballar yig'indisi jamiga aynan teng.
 * @returns {null|{ b: number|null, R, n: number }} n — nechta savolga javob bergan
 */
function jami(z) {
  if (!z || !z.tp || !z.R || z.uz || !['tayyor', 'jim'].includes(z.h)) return null;
  const J = z.Q.filter(q => q.a), n = J.length; if (!n || n * 2 < z.Q.length) return null;
  return { b: J.every(q => q.b != null) ? z.R.b + z.Q.reduce((s, q, i) => s + (q.a ? olgan(z, i) : 0), 0) : null, R: z.R, n };
}

module.exports = { bor, matn, eshit, rezyume, jami, eng, olgan, MINS, MAXS };
