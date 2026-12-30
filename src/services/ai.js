// ── AI PROVAYDER QATLAMI ─────────────────────────────────────
// Yagona interfeys: complete(). Provayder env orqali almashadi,
// chaqiruvchi kod qaysi model ishlatilayotganini bilmasligi kerak.
//
//   AI_PROVIDER   gemini (default) | anthropic
//   GEMINI_API_KEY
//   ANTHROPIC_API_KEY
//
// Model darajalari (tier):
//   'fast'  — chat, qisqa javoblar. Flash-Lite: tezroq, arzonroq.
//   'smart' — baholash va kontent generatsiyasi. Flash: sifatliroq.
//
// MUHIM — modellar 2026-08-06 da haqiqiy chaqiruv bilan tekshirilgan:
//   gemini-2.5-flash, gemini-2.5-flash-lite — YANGI kalitlarga YOPILGAN (404)
//   gemini-2.0-flash-lite                   — bepul kvota yo'q (429)
// Model 404 bera boshlasa, GEMINI_MODEL_FAST / GEMINI_MODEL_SMART env
// o'zgaruvchilari orqali kodga tegmasdan almashtiriladi.
//
// canDisableThinking — ba'zi modellar thinkingBudget:0 ni qabul qilmaydi
// (400 INVALID_ARGUMENT), shuning uchun har model uchun alohida belgilanadi.

const aiQuota = require('./aiQuota');
const aiSarf = require('./aiSarf');

const MODELS = {
  gemini: {
    fast:  { id: process.env.GEMINI_MODEL_FAST  || 'gemini-3.5-flash-lite', canDisableThinking: false },
    smart: { id: process.env.GEMINI_MODEL_SMART || 'gemini-3.5-flash',      canDisableThinking: true  },
    suhbat: { id: process.env.GEMINI_MODEL_SUHBAT || 'gemini-3.5-flash-lite', canDisableThinking: false }
  },
  anthropic: {
    fast:  { id: 'claude-haiku-4-5-20251001', canDisableThinking: false },
    smart: { id: 'claude-haiku-4-5-20251001', canDisableThinking: false },
    // Nomzod bilan suhbat (services/rekruter): Sonnet — Anas tanlovi (2026-12-28, Opus'dan ikki baravar arzon). O'ylash kuchi past: tez javob kerak
    suhbat: { id: process.env.CLAUDE_MODEL_SUHBAT || 'claude-sonnet-5-6', effort: process.env.CLAUDE_EFFORT_SUHBAT || 'low' }
  }
};

let _gemini = null;
function geminiClient() {
  if (!_gemini) {
    const { GoogleGenAI } = require('@google/genai');
    _gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return _gemini;
}

let _anthropic = null;
function anthropicClient() {
  if (!_anthropic) {
    const Anthropic = require('@anthropic-ai/sdk');
    _anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return _anthropic;
}

// Suhbat kaliti alohida: ANTHROPIC_API_KEY qo'yilsa, boshqa AI ishlari ham (e'lon tozalash va h.k.) zaxira sifatida shu kreditni sarflab qo'yardi
const suhbatKalit = () => process.env.REKRUTER_CLAUDE_KEY || process.env.ANTHROPIC_API_KEY || '';
let _suhbat = null;
function suhbatClient() {
  if (!_suhbat) { const Anthropic = require('@anthropic-ai/sdk'); _suhbat = new Anthropic({ apiKey: suhbatKalit() }); }
  return _suhbat;
}

/** Qaysi provayder faol — kalit mavjudligiga qarab avtomatik tanlanadi. */
function activeProvider() {
  const forced = (process.env.AI_PROVIDER || '').toLowerCase();
  if (forced === 'gemini'    && process.env.GEMINI_API_KEY)    return 'gemini';
  if (forced === 'anthropic' && process.env.ANTHROPIC_API_KEY) return 'anthropic';
  if (process.env.GEMINI_API_KEY)    return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
}

/** Nomzod suhbati FAQAT Claude'da (Anas, 2026-12-28). REKRUTER_GEMINI=1 — lokal sinov uchun, uydirma nomzodlar bilan. */
function providerFor(tier) {
  if (tier !== 'suhbat') return activeProvider();
  return suhbatKalit() ? 'anthropic' : process.env.REKRUTER_GEMINI === '1' && process.env.GEMINI_API_KEY ? 'gemini' : null;
}

/** AI umuman sozlanganmi (route'lar 503 qaytarish uchun tekshiradi). */
function isConfigured(tier) {
  return providerFor(tier) !== null;
}

// ── Gemini ────────────────────────────────────────────────────
// Xabar tanasi matn YOKI qismlar massivi bo'lishi mumkin.
// Qism: 'matn' (satr) yoki { audio: { mimeType, data } } — data base64.
// Shu bilan ovozli xabarni to'g'ridan Gemini'ga berish mumkin bo'ladi.
function geminiParts(content) {
  if (!Array.isArray(content)) return [{ text: String(content) }];
  return content.map(p => {
    if (typeof p === 'string') return { text: p };
    if (p && p.audio) return { inlineData: { mimeType: p.audio.mimeType, data: p.audio.data } };
    return { text: String(p) };
  });
}

// AI chaqiruvi chegarasiz kutmasin: chaqiruvlar model bo'yicha navbatda
// (aiQuota.throttle) — bitta osilib qolgan so'rov bot javoblarini ham,
// rezyume tahlilini ham daqiqalab to'xtatardi (2026-10-20 auditda
// topildi). Muddat o'tsa xato — ai.complete zaxira provayderga o'tadi.
const AI_TIMEOUT_MS = +(process.env.AI_TIMEOUT_MS || 45000);
function raceTimeout(promise, label) {
  let timer;
  const t = new Promise((_, rej) => {
    timer = setTimeout(() => rej(Object.assign(new Error(`${label} ${AI_TIMEOUT_MS / 1000} s ichida javob bermadi`),
      { code: 'AI_TIMEOUT' })), AI_TIMEOUT_MS);
  });
  return Promise.race([promise, t]).finally(() => clearTimeout(timer));
}

function hasBinary(messages) {
  return messages.some(m => Array.isArray(m.content) && m.content.some(p => p && p.audio));
}

async function completeGemini({ system, messages, json, schema, maxTokens, tier }) {
  const contents = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: geminiParts(m.content)
  }));

  const spec = MODELS.gemini[tier];
  const config = { maxOutputTokens: maxTokens };
  // Fikrlash byudjeti 0 — bizning vazifalar uchun kerak emas, kechikish va
  // token sarfini kamaytiradi. Faqat qo'llab-quvvatlaydigan modelga yuboriladi.
  if (spec.canDisableThinking) config.thinkingConfig = { thinkingBudget: 0 };
  if (system) config.systemInstruction = system;
  if (json) {
    config.responseMimeType = 'application/json';
    if (schema) config.responseSchema = schema;
  }

  const response = await raceTimeout(geminiClient().models.generateContent({
    model: spec.id,
    contents,
    config
  }), 'Gemini');

  const text = response.text;
  if (!text) throw new Error('Gemini bo\'sh javob qaytardi');
  return text;
}

// ── Anthropic ─────────────────────────────────────────────────
async function completeAnthropic({ system, messages, json, maxTokens, tier }) {
  // Ovoz faqat Gemini orqali ketadi — bu yerga tushsa aniq xato beramiz,
  // aks holda audio String() bo'lib "[object Object]" ga aylanardi.
  if (hasBinary(messages)) {
    throw Object.assign(new Error('Ovozli so\'rov uchun Gemini kerak'), { code: 'AI_AUDIO_UNSUPPORTED' });
  }
  // Anthropic'da JSON rejimi yo'q — prefill orqali majburlaymiz.
  const msgs = messages.map(m => ({ role: m.role, content: String(m.content) }));
  if (json) msgs.push({ role: 'assistant', content: '{' });

  const response = await raceTimeout(anthropicClient().messages.create({
    model: MODELS.anthropic[tier].id,
    max_tokens: maxTokens,
    ...(system ? { system } : {}),
    messages: msgs
  }), 'Anthropic');

  const text = response.content[0].text;
  return json ? '{' + text : text;
}

// Gemini sxemasi -> JSON Schema (Claude qat'iy sxemasi: nullable yo'q, hamma maydon majburiy, ortiqchasi taqiqlangan)
function jsonSchema(s) {
  if (!s || typeof s !== 'object') return s;
  const { nullable, properties, items, ...q } = s;
  if (properties) { q.properties = Object.fromEntries(Object.entries(properties).map(([k, x]) => [k, jsonSchema(x)])); q.required = Object.keys(properties); q.additionalProperties = false; }
  if (items) q.items = jsonSchema(items);
  return nullable ? { anyOf: [q, { type: 'null' }] } : q;
}

// Yangi Claude modellari: prefill yo'q, javob shakli output_config bilan. Boshqa provayderga O'TMAYDI — yiqilsa, nomzodning xabari HR'ga boradi
async function completeSuhbat({ system, asos, messages, schema, maxTokens, sarf }) {
  const m = MODELS.anthropic.suhbat;
  // Qoidalar hamma suhbatda, vakansiya o'z suhbatlarida bir xil: keshdan o'qiladi (20 baravar arzon)
  const kesh = text => ({ type: 'text', text, cache_control: { type: 'ephemeral' } });
  if (asos && system.startsWith(asos) && system.length > asos.length) system = [kesh(asos), kesh(system.slice(asos.length))];
  const r = await raceTimeout(suhbatClient().messages.create({ model: m.id, max_tokens: maxTokens, system, messages,
    output_config: { effort: m.effort, ...(schema ? { format: { type: 'json_schema', schema: jsonSchema(schema) } } : {}) } }), 'Claude');
  aiSarf.claude(m.id, r.usage, sarf);
  if (r.stop_reason !== 'end_turn') throw new Error('Claude javobi yaroqsiz: ' + r.stop_reason);
  const b = r.content.find(x => x.type === 'text');           // birinchi bo'lak o'ylash bo'lishi mumkin
  if (!b || !b.text) throw new Error('Claude bo\'sh javob qaytardi');
  return b.text;
}

/**
 * Laylo suhbati (services/laylo): bitta qadam — model yo vositani chaqiradi, yo javobini beradi. Aylanani chaqiruvchi yuritadi.
 * oqim — berilsa, javob yozilayotgan paytdayoq uzatiladi (ovozli javob tezroq boshlanishi uchun).
 * Xabarlar faqat oxiriga qo'shiladi: javob bo'laklari (o'ylash ham) keyingi qadamda o'zgarmasdan qaytishi shart.
 */
async function qadam({ system, tools, messages, schema, maxTokens = 6000, restaurantId, sarf, oqim }) {
  if (providerFor('suhbat') !== 'anthropic') throw Object.assign(new Error('AI sozlanmagan'), { code: 'AI_NOT_CONFIGURED' });
  const m = MODELS.anthropic.suhbat, soz = { model: m.id, max_tokens: maxTokens, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], cache_control: { type: 'ephemeral' }, tools, messages,
    output_config: { effort: process.env.CLAUDE_EFFORT_LAYLO || 'low', format: { type: 'json_schema', schema } } };
  const sorov = async () => {
    let r; if (!oqim) r = await raceTimeout(suhbatClient().messages.create(soz), 'Claude');
    else { const s = suhbatClient().messages.stream(soz); s.on('text', (_, t) => oqim(t)); r = await raceTimeout(s.finalMessage(), 'Claude').catch(e => { s.abort(); throw e; }); }
    aiSarf.claude(m.id, r.usage, { agencyId: restaurantId, ...sarf }); return r;
  };
  let r = await sorov(); if (r.stop_reason === 'schema_enforcement_failed') r = await sorov();      // kamdan-kam: javob shaklga tushmasa, tashlab yuboriladi
  aiQuota.record(m.id, restaurantId).catch(() => {});
  if (!['end_turn', 'tool_use'].includes(r.stop_reason)) throw Object.assign(new Error('Claude javobi yaroqsiz: ' + r.stop_reason), { code: r.stop_reason === 'refusal' ? 'AI_REFUSAL' : 'AI_STOP' });
  return r;
}

/**
 * Yagona AI chaqiruvi.
 *
 * @param {object}   opts
 * @param {string}  [opts.system]     — system prompt
 * @param {string}  [opts.asos]       — system boshidagi o'zgarmas qism (Claude suhbatida keshlanadi)
 * @param {Array}    opts.messages    — [{ role: 'user'|'assistant', content }]
 * @param {boolean} [opts.json]       — JSON javob talab qilinadi
 * @param {object}  [opts.schema]     — JSON sxemasi (faqat Gemini)
 * @param {number}  [opts.maxTokens]  — default 1024
 * @param {string}  [opts.tier]       — 'fast' | 'smart' (default 'fast')
 * @param {string}  [opts.restaurantId] — kvota sarfini restoran kesimida yozish uchun
 * @returns {Promise<string|object>}  — json:true bo'lsa parse qilingan obyekt
 */
async function complete({ system, asos, messages, json = false, schema, maxTokens = 1024, tier = 'fast', restaurantId, sarf }) {
  const provider = providerFor(tier);
  if (!provider) throw Object.assign(new Error('AI sozlanmagan'), { code: 'AI_NOT_CONFIGURED' });
  if (!Array.isArray(messages) || !messages.length) throw new Error('messages bo\'sh');
  if (!MODELS[provider][tier]) throw new Error(`Noma'lum tier: ${tier}`);

  const args = { system, asos, messages, json, schema, maxTokens, tier, sarf: { agencyId: restaurantId, ...sarf } };
  let text;

  // Suhbatlar bir-birini kutmaydi: aiQuota navbati so'rovlarni bittalab o'tkazadi, bu yerda esa bir vaqtda ko'p nomzod yozadi
  if (provider === 'anthropic' && tier === 'suhbat') {
    text = await completeSuhbat(args);
    aiQuota.record(MODELS.anthropic.suhbat.id, restaurantId).catch(() => {});
  } else try {
    // Kvota va RPM navbati orqali o'tkazamiz.
    text = await aiQuota.run(
      MODELS[provider][tier].id,
      () => (provider === 'gemini' ? completeGemini(args) : completeAnthropic(args)),
      restaurantId
    );
  } catch (err) {
    let recovered = false;
    // 1) Gemini bo'lsa — boshqa Gemini modeliga o'tamiz (flash <-> flash-lite).
    //    Ko'pincha bitta model 429 (kvota) beradi, ikkinchisida kvota qoladi.
    if (provider === 'gemini') {
      const otherTier = tier === 'smart' ? 'fast' : 'smart';
      try {
        console.warn(`[ai] ${MODELS.gemini[tier].id} ishlamadi (${err.message}) — ${MODELS.gemini[otherTier].id} ga o'tildi`);
        text = await aiQuota.run(
          MODELS.gemini[otherTier].id,
          () => completeGemini({ ...args, tier: otherTier }),
          restaurantId
        );
        recovered = true;
      } catch (err2) {
        console.warn('[ai] ikkinchi Gemini modeli ham ishlamadi:', err2.message);
      }
    }
    // 2) Hali ham bo'lmasa — Anthropic zaxirasi (kalit bo'lsa).
    if (!recovered) {
      if (provider === 'gemini' && process.env.ANTHROPIC_API_KEY) {
        console.warn('[ai] Anthropic zaxirasiga o\'tildi');
        text = await aiQuota.run(MODELS.anthropic[tier].id, () => completeAnthropic(args), restaurantId);
      } else {
        throw err;
      }
    }
  }

  if (!json) return text;

  try {
    return JSON.parse(text);
  } catch {
    // Model matn ichiga JSON qo'ygan bo'lishi mumkin — birinchi obyektni ajratamiz.
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch { /* pastga tushadi */ }
    }
    throw Object.assign(
      new Error('AI javobini JSON sifatida o\'qib bo\'lmadi'),
      { code: 'AI_BAD_JSON', raw: text.slice(0, 500) }
    );
  }
}

// AI vaqtincha javob bermayapti (Google band, kvota, timeout) — foydalanuvchiga
// xom xato emas, "keyinroq urining" va zaxira yo'l ko'rsatiladi
function isBusy(err) {
  if (!err) return false;
  if (['AI_TIMEOUT', 'QUOTA_EXHAUSTED'].includes(err.code)) return true;
  return /429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|quota|rate limit/i.test(String(err.message || ''));
}

module.exports = { complete, qadam, jsonSchema, isConfigured, activeProvider, isBusy, MODELS };
