// ── NAZORAT: suiiste'mol ko'rsatkichlari (2026-12-15, Anas: "Ko'k yoqa biznes modeli" — docs/tarix.md) ──
// Kredit tizimi ikki tomon so'zi bilan ishlaydi — kim ko'p "kelmadi" deydi, kim 3 kun ichida bo'shatadi, kim ishlagan
// kunlarga haq bermaydi — agentlik ko'rishi kerak. Faqat o'qiydi; qaror (kafolatni to'xtatish, mijoz bilan gaplashish) — HR.
// Bayroq faqat yetarli namunada (kamida MIN_N) va o'rtachadan keskin yuqori bo'lsa — bitta "kelmadi" mijozni ayblamaydi.

const Interview = require('../models/Interview');
const Placement = require('../models/Placement');
const Shortlist = require('../models/Shortlist');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');

const DAY = 864e5;
const MIN_N = 5;
const pct = (a, b) => (b ? Math.round(100 * a / b) : 0);

/** @returns {{ days, avgNoshow, clients: [...], candidates: [...] }} */
async function report(agencyId, { days = 60, now = new Date() } = {}) {
  const since = new Date(now.getTime() - days * DAY);
  const [ivs, pls, sls] = await Promise.all([
    Interview.find({ agencyId, createdAt: { $gte: since } }, 'clientId candidateId status clientSaid candSaid at').lean(),
    Placement.find({ agencyId, hiredAt: { $gte: since } }, 'clientId candidateId hiredAt leftAt leftBy status payOk').lean(),
    Shortlist.find({ agencyId, updatedAt: { $gte: since } }, 'clientId items.candidateId items.state items.reason').lean()
  ]);

  // ── Mijozlar ──
  const C = {};
  const row = id => (C[id] = C[id] || { clientId: id, invites: 0, answered: 0, saidNoshow: 0, conflicts: 0, hired: 0, fired3d: 0,
    unpaid: 0, candRefused: 0, misrep: 0, cancels: 0 });
  for (const iv of ivs) {
    const r = row(iv.clientId);
    r.invites++;
    if (iv.clientSaid) r.answered++;
    if (iv.clientSaid === 'noshow') r.saidNoshow++;
    if (iv.status === 'conflict') r.conflicts++;
  }
  for (const p of pls) {
    const r = row(p.clientId);
    r.hired++;
    if (p.leftAt && p.leftBy === 'client' && new Date(p.leftAt) - new Date(p.hiredAt) <= 3 * DAY) r.fired3d++;
    if (p.payOk === 'no') r.unpaid++;
  }
  for (const s of sls) for (const it of s.items || []) {
    if (it.reason === 'cand_refused') row(s.clientId).candRefused++;
    if (it.reason === 'misrepresented') row(s.clientId).misrep++;
    if (it.reason === 'client_cancel') row(s.clientId).cancels++;
  }
  const rows = Object.values(C);
  const tot = rows.reduce((a, r) => ({ ans: a.ans + r.answered, no: a.no + r.saidNoshow }), { ans: 0, no: 0 });
  const avgNoshow = pct(tot.no, tot.ans);
  const names = Object.fromEntries((await Client.find({ agencyId, id: { $in: rows.map(r => r.clientId) } }, 'id name isTest').lean())
    .map(c => [c.id, c]));
  const clients = rows.filter(r => names[r.clientId] && !names[r.clientId].isTest).map(r => {
    const noshowRate = pct(r.saidNoshow, r.answered);
    // Taqqoslash — QOLGAN mijozlar bilan (o'zi o'rtachani ko'tarib, bayroqdan qochmasin); pastki chegara 30%
    const othersAns = tot.ans - r.answered;
    const base = pct(tot.no - r.saidNoshow, othersAns);
    const flags = [];
    // Solishtiradigan boshqa mijozlar yetarli bo'lmasa — bayroq yo'q (2026-12-15 jonli: yagona mijoz Tarnov 23/40 bilan
    // bayroqlandi — bu nomzodlar kelmasligi, mijoz suiiste'moli emas)
    if (r.answered >= MIN_N && othersAns >= MIN_N && noshowRate >= Math.max(30, Math.min(2 * base, base + 25))) flags.push('noshow');
    if (r.conflicts >= 2) flags.push('conflict');
    if (r.fired3d >= 2) flags.push('fired3d');
    if (r.unpaid >= 1) flags.push('unpaid');
    if (r.candRefused >= 3 && r.candRefused >= r.hired) flags.push('refused');
    return Object.assign(r, { name: names[r.clientId].name, noshowRate, flags });
  }).sort((a, b) => (b.flags.length - a.flags.length) || (b.invites - a.invites));

  // ── Nomzodlar: kelmaganlar (2+ marta) ──
  const K = {};
  for (const iv of ivs) {
    const miss = iv.status === 'noshow' || iv.candSaid === 'missed';
    if (!miss && iv.status !== 'done') continue;
    const k = (K[iv.candidateId] = K[iv.candidateId] || { candidateId: iv.candidateId, missed: 0, came: 0 });
    if (miss) k.missed++; else k.came++;
  }
  const bad = Object.values(K).filter(k => k.missed >= 2);
  const cn = Object.fromEntries((await Candidate.find({ restaurantId: agencyId, id: { $in: bad.map(k => k.candidateId) } },
    'id fullName publicCode phone role isTest').lean()).map(c => [c.id, c]));
  const candidates = bad.filter(k => cn[k.candidateId] && !cn[k.candidateId].isTest).map(k => Object.assign(k, {
    name: cn[k.candidateId].fullName || cn[k.candidateId].publicCode || '—', phone: cn[k.candidateId].phone || '', role: cn[k.candidateId].role || ''
  })).sort((a, b) => b.missed - a.missed);

  return { days, avgNoshow, minN: MIN_N, clients, candidates };
}

module.exports = { report, MIN_N };
