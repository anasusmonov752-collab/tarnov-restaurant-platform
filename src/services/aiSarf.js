// ── AI xarajatini dollarda yozib borish. Hisob hech kimni kutdirmaydi va yiqilsa ishni to'xtatmaydi ──
const mongoose = require('mongoose'), AiSarf = require('../models/AiSarf');
// Rasmiy narx, 1 mln token uchun dollar: [kirish, keshga yozish, keshdan o'qish, chiqish] (platform.claude.com, 2026-12-30)
const NARX = [[/^claude-sonnet-5-[56]/, [2, 2.5, .1, 10]], [/^claude-opus-5-[56]/, [4, 5, .2, 20]], [/^claude-haiku-5-5/, [.1, .125, .01, .5]]];
// ElevenLabs: tarif $6 ga 51 098 kredit. Eshitish soatiga $0.20
const KREDIT = +(process.env.ELEVEN_KREDIT_USD || 6 / 51098), SOAT = +(process.env.ELEVEN_STT_USD || .2);
const kunT = (t = Date.now()) => new Date(+t + 5 * 36e5).toISOString().slice(0, 10), ogoh = new Set();

function claudeUsd(model, u = {}) {
  const q = NARX.find(([r]) => r.test(model)); if (!q) { if (!ogoh.has(model)) { ogoh.add(model); console.warn('[SARF] narxi noma\'lum model:', model); } return 0; }
  const [k, y, o, ch] = q[1]; return ((u.input_tokens || 0) * k + (u.cache_creation_input_tokens || 0) * y + (u.cache_read_input_tokens || 0) * o + (u.output_tokens || 0) * ch) / 1e6;
}
function yoz({ agencyId = '', clientId = '', ish = 'nomzod', usd = 0, kr = 0, tok = 0 }) {
  if (mongoose.connection.readyState !== 1) return Promise.resolve();
  return AiSarf.updateOne({ kun: kunT(), agencyId: agencyId || '', clientId: clientId || '', ish }, { $inc: { n: 1, usd, kr, tok } }, { upsert: true }).catch(e => console.warn('[SARF]', e.message));
}
const claude = (model, u, kim = {}) => u && yoz({ ...kim, usd: claudeUsd(model, u), tok: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0) });
const ovoz = (kr, kim) => yoz({ ...kim, ish: 'ovoz', kr, usd: kr * KREDIT }), eshitish = (sek, kim) => yoz({ ...kim, ish: 'eshitish', usd: sek / 3600 * SOAT });

/** Agentlik paneli uchun: bugun, shu oy va shu oyda kim qancha */
async function holat(agencyId, now = Date.now()) {
  const kun = kunT(now), Q = await AiSarf.find({ agencyId, kun: { $gte: kun.slice(0, 8) + '01' } }).lean(), yig = R => ({ usd: +R.reduce((s, x) => s + x.usd, 0).toFixed(4), n: R.reduce((s, x) => s + x.n, 0), kr: Math.round(R.reduce((s, x) => s + x.kr, 0)) }), gr = f => Object.fromEntries([...new Set(Q.map(f))].map(k => [k, yig(Q.filter(x => f(x) === k))]));
  return { bugun: yig(Q.filter(x => x.kun === kun)), oy: yig(Q), ish: gr(x => x.ish), mijoz: gr(x => x.clientId || '-') };
}
module.exports = { claude, ovoz, eshitish, holat, claudeUsd, kunT };
