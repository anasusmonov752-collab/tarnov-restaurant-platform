// ── "BUGUN" — bajariladigan ishlar ro'yxati (2026-12-22) ──
// Bosh sahifa ko'rsatkichlar emas, ISHLAR: nima kutyapti, nechta, qayerda hal qilinadi — muhimidan boshlab. Bo'sh ish chiqmaydi.
// Raqamlar shu yerda qayta hisoblanmaydi: suhbat — Interview, saralash — services/sift, qolgani — yon menyu sanoqlari ta'rifi.

const Interview = require('../models/Interview');
const Client = require('../models/Client');
const Candidate = require('../models/Candidate');
const Vacancy = require('../models/Vacancy');
const Shortlist = require('../models/Shortlist');
const Order = require('../models/Order');
const ChatThread = require('../models/ChatThread');

const H = 36e5, DAY = 24 * H, TZ = 5 * H;
const RESULT_AFTER = 2 * H;          // suhbatdan 2 soat o'tib ham javob yo'q — natijani so'rash kerak
const RESULT_DAYS = 30;
const dayStart = now => new Date(Math.floor((now.getTime() + TZ) / DAY) * DAY - TZ);

/** O'tib ketgan, lekin natijasi yozilmagan yoki ikki tomon ikki xil aytgan suhbatlar */
const needResultQ = (agencyId, now, testIds = []) => ({ agencyId, clientId: { $nin: testIds },
  at: { $lt: new Date(now - RESULT_AFTER), $gt: new Date(now - RESULT_DAYS * DAY) },
  $or: [{ status: 'conflict' }, { status: { $in: ['scheduled', 'confirmed'] }, clientSaid: '' }] });
const testClients = agencyId => Client.distinct('id', { agencyId, isTest: true });
/**
 * Agentlik javobini kutayotgan YOZISHMALAR soni (2026-12-22, bitta qoida: menyu, "Bugun", "Javob kerak").
 * Faqat mijoz ↔ agentlik ('ca') va nomzod ↔ agentlik (tgUnread). Mijoz ↔ nomzod ('cc') suhbatini agentlik faqat kuzatadi —
 * ilgari u ham sanalib, "69 ta javob kutyapti" deb ko'rinardi.
 */
async function chatsWaiting(agencyId) {
  const [a, b] = await Promise.all([
    ChatThread.countDocuments({ agencyId, kind: 'ca', unreadAgency: { $gt: 0 } }),
    Candidate.countDocuments({ restaurantId: agencyId, tgUnread: { $gt: 0 }, isTest: { $ne: true } })
  ]);
  return a + b;
}
/** Mijoz tanlagan, hali hech kim bog'lanmagan nomzodlar (sinov va suhbati borlar kirmaydi) */
async function chosenCount(agencyId, tests) {
  const lists = await Shortlist.find({ agencyId, clientId: { $nin: tests || await testClients(agencyId) }, status: { $ne: 'done' },
    'items.state': { $in: CHOSEN } }, 'id items.state items.candidateId').lean();
  const live = new Set((await Interview.find({ agencyId, shortlistId: { $in: lists.map(s => s.id) }, status: { $nin: ['cancelled'] } }, 'shortlistId candidateId').lean())
    .map(x => x.shortlistId + ':' + x.candidateId));
  return lists.reduce((n, s) => n + (s.items || []).filter(i => CHOSEN.includes(i.state) && !live.has(s.id + ':' + i.candidateId)).length, 0);
}
const CHOSEN = ['selected', 'contacting', 'candidate_ok'];
async function needResult(agencyId, now = new Date()) {
  return Interview.countDocuments(needResultQ(agencyId, now, await testClients(agencyId)));
}

async function build(agencyId, now = new Date()) {
  const tests = await testClients(agencyId);
  const d0 = dayStart(now), d1 = new Date(+d0 + DAY);
  const fresh = new Date(now - require('./vacancy').STALE_DAYS * DAY);
  const vacQ = { agencyId, status: 'open', listed: { $ne: false }, isTest: { $ne: true } };
  const [resN, waitAll, today, chats, orders, chosen, stale, openJobs, sift] = await Promise.all([
    Interview.countDocuments(needResultQ(agencyId, now, tests)),
    Interview.find({ agencyId, clientId: { $nin: tests }, status: { $in: ['offered', 'scheduled'] }, confirmedAt: null, $or: [{ at: { $gt: now } }, { at: null }] }, 'at').lean(),
    Interview.find({ agencyId, clientId: { $nin: tests }, at: { $gte: d0, $lt: d1 }, status: { $nin: ['cancelled', 'expired', 'offered'] } }).sort({ at: 1 }).limit(60).lean(),
    chatsWaiting(agencyId),
    Order.countDocuments({ agencyId, status: 'pending', $or: [{ provider: { $in: ['manual', 'invoice'] } }, { provider: 'card', claimedAt: { $ne: null } }] }),
    chosenCount(agencyId, tests),
    Vacancy.countDocuments({ ...vacQ, confirmedAt: { $lt: fresh } }),
    Vacancy.countDocuments({ ...vacQ, confirmedAt: { $gte: fresh } }),
    require('./sift').overview(agencyId, now)
  ]);
  const waitToday = waitAll.filter(x => x.at && x.at < d1).length, waitLater = waitAll.length - waitToday;
  const T = [];
  const add = (k, n, title, sub, btn, href, hot) => { if (n) T.push({ k, n, title, sub, btn, href, hot: !!hot }); };
  add('waitToday', waitToday, 'Bugungi suhbatni tasdiqlamagan nomzod', 'Qo\'ng\'iroq qilib, kelishini aniqlang', 'Qo\'ng\'iroq qilish', '/chaqiruvlar.html#wait', true);
  add('result', resN, 'Suhbat natijasi yozilmagan', 'Nomzod keldimi? Ish beruvchidan so\'rang', 'Natijani yozish', '/chaqiruvlar.html#res', true);
  add('chats', chats, 'Javob kutayotgan yozishma', 'O\'qilmagan xabarlar bor', 'Javob berish', '/suhbatlar.html#unread', true);
  add('orders', orders, 'Tasdiq kutayotgan to\'lov', 'Tasdiqlangach mijozga tarif yoqiladi', 'Tekshirish', '/tolovlar.html', true);
  add('chosen', chosen, 'Mijoz tanlagan nomzod', 'Nomzod bilan hali bog\'lanilmagan', 'Bog\'lanish', '/mijozlar.html#tan', true);
  add('sift', sift.clientFit, 'Talabga mos nomzod', `${sift.clientVacs} ta vakansiyada mijozga hali tavsiya qilinmagan`, 'Saralash', '/arizalar.html');
  add('wait', waitLater, 'Keyingi kunlardagi suhbatga javob yo\'q', 'Nomzod vaqtni hali tasdiqlamagan', 'Ko\'rish', '/chaqiruvlar.html#wait');
  add('stale', stale, 'Tasdiqlanmagan vakansiya', 'Nomzodlarga ko\'rinmayapti: tasdiqlang yoki yoping', 'Ko\'rib chiqish', '/vakansiyalar.html');
  add('leads', sift.leadReady, 'Tashqi ish beruvchiga taklif tayyor', 'Mos nomzodi bor, hali yozilmagan', 'Taklif yuborish', '/tashqi.html');

  const [cs, ks, vs] = await Promise.all([
    Client.find({ agencyId, id: { $in: [...new Set(today.map(x => x.clientId))] } }, 'id name').lean(),
    Candidate.find({ restaurantId: agencyId, id: { $in: [...new Set(today.map(x => x.candidateId))] } }, 'id fullName phone').lean(),
    Vacancy.find({ agencyId, id: { $in: [...new Set(today.map(x => x.vacancyId))] } }, 'id title').lean()
  ]);
  const C = Object.fromEntries(cs.map(x => [x.id, x.name])), K = Object.fromEntries(ks.map(x => [x.id, x])), V = Object.fromEntries(vs.map(x => [x.id, x.title]));
  const stOf = iv => (iv.status === 'conflict' ? 'conflict' : iv.status === 'done' ? 'came' : iv.status === 'noshow' ? 'noshow' : iv.status === 'declined' ? 'declined'
    : iv.arrivedAt ? 'arrived' : new Date(iv.at) < now ? 'passed' : iv.onWayAt ? 'onway' : iv.confirmedAt ? 'confirmed' : 'wait');
  return {
    tasks: T, openJobs, people: sift.totals.people, fresh: sift.fresh,
    interviews: today.map(iv => ({ id: iv.id, at: iv.at, st: stOf(iv), candId: iv.candidateId, name: (K[iv.candidateId] || {}).fullName || 'Nomzod',
      phone: (K[iv.candidateId] || {}).phone || '', client: C[iv.clientId] || '', vacancy: V[iv.vacancyId] || '' }))
  };
}

module.exports = { build, needResult, chatsWaiting, chosenCount, RESULT_AFTER };
