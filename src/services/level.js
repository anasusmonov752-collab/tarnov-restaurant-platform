// ── NOMZOD DARAJASI (2026-12-15, Anas: "Ko'k yoqa biznes modeli" — docs/tarix.md) ──
// Baholashni AI ball emas, MA'LUMOT qiladi. Daraja hamma joyda bitta qoida bilan (Mini App kartalari, filtrlar):
//   S (⭐) — TalentHub orqali ishga kirib, 30+ kun ishlagan (reliability.stayed)
//   B      — tasdiqlangan telefon + rasm + ovoz (ovozli tanishuv, agentlik tasdiqlagan video yoki arizadagi ovozli javob)
//   A      — qolganlar (anketa)
// O'lchov (2026-12-15, Telegramdagi 755 nomzod): tel+rasm 542, ulardan ovozli ~70 — B ataylab kamyob (ovoz yozishga undaydi).
// Saqlanmaydi — har ko'rsatishda hisoblanadi (ishonchlilik kabi): qoida o'zgarsa bazani ko'chirish kerak emas.

const Application = require('../models/Application');
const telefon = require('./telefon');

const LEVELS = ['S', 'B', 'A'];
const rank = l => LEVELS.indexOf(l);           // kichik — yuqori (S=0)

const hasVoice = c => !!(c && ((c.voiceIntro && c.voiceIntro.fileId) || (c.videoIntro && c.videoIntro.fileId && c.videoIntro.status === 'ok')));

/** Bitta nomzod: c — Candidate (lean), rel — reliability.forCandidates natijasi, appVoice — arizada ovozli javob berganmi */
function of(c, rel, appVoice = false) {
  if (!c) return 'A';
  if (rel && rel.stayed) return 'S';
  if (telefon.confirmed(c) && c.hasPhoto && (hasVoice(c) || appVoice)) return 'B';
  return 'A';
}

/** Ko'p nomzod: { [candidateId]: 'S'|'B'|'A' } — arizalardagi ovozli javoblar bitta so'rovda */
async function forCandidates(agencyId, cands, relBy = {}) {
  const list = (cands || []).filter(Boolean);
  if (!list.length) return {};
  const need = list.filter(c => telefon.confirmed(c) && c.hasPhoto && !hasVoice(c) && !(relBy[c.id] && relBy[c.id].stayed)).map(c => c.id);
  const voiced = need.length ? new Set(await Application.distinct('candidateId',
    { agencyId, candidateId: { $in: need }, 'screen.voiceFileId': { $gt: '' } })) : new Set();
  return Object.fromEntries(list.map(c => [c.id, of(c, relBy[c.id], voiced.has(c.id))]));
}

module.exports = { LEVELS, rank, of, forCandidates, hasVoice };
