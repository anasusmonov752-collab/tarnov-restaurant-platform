// ── LAYLO OVOZI (2026-12-30, Anas: «Siriga, Alisaga o'xshab ovozda javob qaytara oladimi?») ──
// Faqat HR xodimi bilan. HR gapiradi -> ElevenLabs matnga aylantiradi -> Laylo odatdagidek javob beradi -> javobi ovozda aytiladi.
// HR ovozi hech qayerda saqlanmaydi. Kalit: ELEVENLABS_TTS_KEY, bo'lmasa ELEVENLABS_STT_KEY (unda «Text to Speech» ruxsati bo'lsa).
const KUN_BELGI = +(process.env.LAYLO_OVOZ_KUN || 15000), MAXB = 700;      // bitta kompaniya kuniga shuncha belgidan ko'p ayttira olmaydi
const VOICE = () => process.env.LAYLO_VOICE || 'be8NaFhayAGetAu9Itv2', kalit = () => process.env.ELEVENLABS_TTS_KEY || process.env.ELEVENLABS_STT_KEY || '';
const xatoK = (m, status = 400) => Object.assign(new Error(m), { status });

// ── Sonlarni so'z bilan: ovoz «11:00», «2-yanvar», «6 mln» ni to'g'ri o'qishi uchun ──
const BIR = ['nol', 'bir', 'ikki', 'uch', "to'rt", 'besh', 'olti', 'yetti', 'sakkiz', "to'qqiz"], ON = ['', "o'n", 'yigirma', "o'ttiz", 'qirq', 'ellik', 'oltmish', 'yetmish', 'sakson', "to'qson"];
function son(n) {
  n = Math.trunc(+n); if (!Number.isFinite(n) || n < 0 || n >= 1e12) return String(n); if (n < 10) return BIR[n];
  if (n < 100) return ON[Math.floor(n / 10)] + (n % 10 ? ' ' + BIR[n % 10] : ''); if (n < 1000) return (n < 200 ? '' : BIR[Math.floor(n / 100)] + ' ') + 'yuz' + (n % 100 ? ' ' + son(n % 100) : '');
  for (const [k, s] of [[1e9, 'milliard'], [1e6, 'million'], [1e3, 'ming']]) if (n >= k) return `${k === 1e3 && n < 2000 ? '' : son(Math.floor(n / k)) + ' '}${s}${n % k ? ' ' + son(n % k) : ''}`;
}
const tartib = n => { const s = son(n); return s + (/[aeiou]$/.test(s) ? 'nchi' : 'inchi'); }, soat = (h, m) => son(h) + (+m === 30 ? ' yarim' : +m ? ' ' + son(m) : '');
/** Ekrandagi javob -> aytiladigan gap. Ruscha (kirill) matnga tegilmaydi: u sonlarni o'zi to'g'ri o'qiydi */
function aytiladi(t) {
  t = String(t || '').replace(/[‘’ʻʼ`]/g, "'").replace(/\s+/g, ' ').trim(); if ((t.match(/[а-яё]/gi) || []).length > t.length * .3) return t.slice(0, MAXB);
  t = t.replace(/\b([A-Z][a-z']+(?:-[A-Z][a-z']+)?) (?:Sh|Ch|Yo|Yu|Ya|[OG]'|[A-Z])\.(?=[a-z\s,;:)!?]|$)/g, '$1')      // «Madina H.ga» -> «Madinaga»
    .replace(/\s*\(([^)]*)\)/g, ', $1,').replace(/,\s*([,.;!?])/g, '$1').replace(/;/g, '.')
    .replace(/(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})/g, (_, a, b, c, d) => `${soat(a, b)}dan ${soat(c, d)}gacha`).replace(/(?:\bsoat\s+)?(\d{1,2}):(\d{2})(?!\d)(\s*-?(?:da|ga|dan|gacha|dagi|ni|lar)\b)?/gi, (_, a, b, q) => `soat ${soat(a, b)}${q ? q.trim().replace('-', '') : 'da'}`)
    .replace(/(\d)[\s\u00a0](?=\d{3}\b)/g, '$1').replace(/(\d+)\s*[–—]\s*(\d+)/g, (_, a, b) => `${son(a)} ${son(b)}`).replace(/(\d+)-(?=[a-z])/gi, (_, a) => tartib(a) + ' ')
    .replace(/(\d+)[.,]5(?!\d)/g, (_, a) => son(a) + ' yarim').replace(/(\d+)[.,](\d+)/g, (_, a, b) => `${son(a)} butun ${son(b)}`).replace(/(\d+)\s*%/g, (_, a) => son(a) + ' foiz').replace(/\d+/g, a => son(a))
    .replace(/\bmln\b\.?/gi, 'million').replace(/\bHR\b/g, 'eych ar').replace(/\bAI\b/g, "sun'iy intellekt").replace(/[«»"*_#]/g, '').replace(/\s[–—]\s/g, ', ').replace(/\s+/g, ' ').trim();
  if (t.length > MAXB) t = t.slice(0, MAXB).replace(/[^.!?]*$/, '') || t.slice(0, MAXB); return t;
}

const sarf = new Map(); let yopiq = 0;      // kalitda ruxsat bo'lmasa, o'n daqiqa urinilmaydi: HR har safar kutib o'tirmasin
const bor = () => !!kalit() && Date.now() > yopiq;
/** Matn -> ovoz oqimi (mp3). @throws status bilan */
async function ayt({ client, text }) {
  const t = aytiladi(text); if (!t) throw xatoK('Matn yo\'q'); if (!bor()) throw xatoK('Ovoz hozir ishlamayapti', 503);
  const k = `${client.agencyId}|${client.id}|${new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10)}`, s = sarf.get(k) || 0; if (s + t.length > KUN_BELGI) throw xatoK('Bugungi ovoz chegarasi tugadi. Javoblarni yozuvda o\'qiysiz', 429);
  if (sarf.size > 500) sarf.clear(); sarf.set(k, s + t.length);
  const sorov = () => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE()}/stream?output_format=mp3_44100_128`, { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'xi-api-key': kalit(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: t, model_id: process.env.LAYLO_TTS_MODEL || 'eleven_v4_turbo', language_code: /[а-яё]/i.test(t) ? 'ru' : 'uz', voice_settings: { stability: .5, similarity_boost: .8 } }) }).catch(e => { throw Object.assign(xatoK('Ovoz hozir ishlamayapti', 503), { sabab: e.message }); });
  let r = await sorov(); for (let i = 0; i < 3 && r.status === 429; i++) { await new Promise(f => setTimeout(f, 900)); r = await sorov(); }      // tarifda bir vaqtda uchta so'rov: band bo'lsa, navbat kutiladi
  if (!r.ok) { const x = (await r.text().catch(() => '')).slice(0, 200); sarf.set(k, s); if ([401, 402, 403].includes(r.status) || /quota/i.test(x)) yopiq = Date.now() + 10 * 6e4; console.error('[LAYLO OVOZ]', r.status, x); throw xatoK('Ovoz hozir ishlamayapti', 503); }
  require('./aiSarf').ovoz(+r.headers.get('character-cost') || Math.ceil(t.length * .2), { agencyId: client.agencyId, clientId: client.id }); return r.body;
}
/** HR gapi -> { m, past }. past — aniq eshitilmadi: yuborilmaydi, HR ko'rib tuzatadi */
async function eshit(buf, tur, client) {
  const baho = require('./baho'); if (!baho.bor()) throw xatoK('Ovozni tushunish hali ulanmagan. Yozib yuboring', 503); if (!Buffer.isBuffer(buf) || buf.length < 900) return { m: '', past: 1 };
  const T = String(tur || '').split(';')[0] || 'audio/webm', kim = client && { agencyId: client.agencyId, clientId: client.id };
  try { const a = await baho.eshit(buf, T, false, '', kim); if (!a.past) return a; const b = await baho.eshit(buf, T, false, 'uz', kim); return b.past ? a : b; }      // qisqa «ha»ni boshqa tilda deb o'ylasa, o'zbekcha deb qayta eshitadi
 catch (e) { console.error('[LAYLO ESHITISH]', e.message); throw xatoK('Eshita olmadim. Yana bir marta ayting yoki yozib yuboring', 503); }
}
module.exports = { ayt, eshit, aytiladi, son, bor };
