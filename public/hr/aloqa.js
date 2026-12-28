// Server bilan aloqa. Amal ekranda darhol ko'rinadi, serverga 7 soniyadan keyin ketadi: shu orada «Bekor qilish» haqiqatan bekor qiladi
// (nomzodga xabar ham, kredit ham ketmagan bo'ladi). Keyingi amal bosilsa yoki sahifa yopilsa — kutmasdan yuboriladi.
let S = null, RT = '', izS = '';                                                      // holat va rasm tokeni
const POOL = {}, T = { kut: null, t: 0, q: [], ish: false, xato: '', xom: null, toza: false, v: 0, iz: '' };
async function sorov(usul, yol, tana, yopil) {
  let r; try { r = await fetch(yol, { method: usul, credentials: 'same-origin', keepalive: !!yopil || T.yopil, headers: { 'X-TH-HR': '1', ...(tana ? { 'Content-Type': 'application/json' } : {}) }, ...(tana ? { body: JSON.stringify(tana) } : {}) }); } catch (e) { throw Object.assign(Error('Internet yo‘q. Ulanib, qayta urinib ko‘ring.'), { tarmoq: true }); }
  RT = r.headers.get('X-Photo-Token') || RT; const j = await r.json().catch(() => ({}));
  if (r.status === 401) { kirishE(); throw Object.assign(Error('Qaytadan kiring'), { chiq: true }); }
  if (!r.ok) throw Error(j.error || 'Saqlanmadi. Qayta urinib ko‘ring.'); return j;
}
// Server holati -> ekran holati. Nomzod kaliti barqaror: so'rov~odam (ariza hali yo'q paytda ham shu bo'ladi)
function holat(x) {
  const s = { ...x, ariza: {}, zAr: {}, nAr: {}, farq: x.hozir - Date.now(), yash: S?.yash || {} }; for (const z in x.zakaz) s.zAr[z] = [];
  for (const a of Object.values(x.ariza).sort((p, q) => p.t.ariza - q.t.ariza)) { const id = `${a.z}~${a.n}`; s.ariza[id] = { ...structuredClone(a), id }; } for (const a of Object.values(s.ariza)) { s.zAr[a.z].push(a); (s.nAr[a.n] ||= []).push(a); }
  for (const p of Object.values(POOL)) for (const n in p.nomzod) s.nomzod[n] ||= p.nomzod[n]; return s;
}
const yangiVaqt = () => { if (S) S.hozir = Date.now() + S.farq; };
async function yangila(jim) { const v = ++T.v, x = await sorov('GET', '/api/hr/state').catch(e => { if (e.chiq) return null; if (!jim) ayt(e.message, false, true); return null; }); if (!x) return; T.xom = x; T.toza = true; izS = x.iz; if (T.kut || T.ish || v !== T.v) return;
  const iz = JSON.stringify({ ...x, hozir: 0, iz: 0 }); if (iz !== T.iz || !S) { T.iz = iz; S = holat(x); chiz(); } if (T.xato) { ayt(T.xato, false, true, 12000); T.xato = ''; } }
// Serverdagi yozuv: oldingi amaldan keyin eskirgan bo'lsa, yangisi olinadi
async function topil(z, n) { if (!T.toza) { T.xom = await sorov('GET', '/api/hr/state'); T.toza = true; } const r = Object.values(T.xom.ariza).filter(a => a.z === z && a.n === n).pop(); return r; }
const qil = (nom, d, xabar, yubor) => qilKop([[nom, d]], xabar, yubor);
// Bir nechta amal — bitta «Bekor qilish»: hammasi birga ko'rinadi, birga qaytadi, serverga bitta so'rov ketadi
function qilKop(Q, xabar, yubor, ms = 7000) {
  if (T.kut) topshir(); const old = structuredClone(S); try { yangiVaqt(); let a; for (const [nom, d] of Q) { a = d.a; if (String(a)[0] === 'n') a = M.A.qosh(S, virt[a]); M.A[nom](S, { ...d, a }); } T.kut = { old, yubor, kop: ms > 7000, kim: S.ariza[a] && !M.yopiqN(S, S.ariza[a]) ? ismK(S.ariza[a]) : '' }; st.jq = null; T.t = setTimeout(topshir, ms); T.iz = ''; ayt(typeof xabar === 'function' ? xabar(S.ariza[a]) : xabar, true, false, ms); chiz(); return a || true; } catch (e) { S = old; if (!e.oddiy) throw e; ayt(e.message, false, true); return false; }
}
function topshir() { const k = T.kut; if (!k) return; clearTimeout(T.t); T.kut = null; aytYop(); T.q.push(Object.assign(k.yubor, { kim: k.kim })); return yur(); }
async function yur() { if (T.ish) return; T.ish = true; T.v++; while (T.q.length) { const f = T.q.shift(); try { await f(); } catch (e) { if (e.chiq) { T.q = []; T.ish = false; return; } T.xato = `Saqlanmadi. ${f.kim ? f.kim + ': ' : ''}${e.message.replace(/^Saqlanmadi\. /, '')}`; } T.toza = false; } T.ish = false; if (T.kut) { if (T.xato) topshir(); return; } T.iz = ''; await yangila(); }
function bekorQil() { if (!T.kut) return false; clearTimeout(T.t); S = T.kut.old; T.kut = null; T.iz = ''; chiz(); return true; }
// Bekor qilib bo'lmaydigan, shakldan yuboriladigan amal (yangi so'rov, jamoa, filial, maqsad)
async function togri(f, xabar) { if (T.kut) topshir(); try { const r = await f(); T.toza = false; T.iz = ''; await yangila(); if (xabar) ayt(xabar); return r; } catch (e) { if (!e.chiq) ayt(e.message, false, true); return null; } }
addEventListener('pagehide', () => { T.yopil = true; topshir(); }); addEventListener('pageshow', () => { T.yopil = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!T.kut?.kop) topshir(); } else if (S) yangila(true); });
// Telefondan (mini app) yoki botdan kelgan o'zgarish shu yerda ham darrov ko'rinadi: har 5 soniyada faqat «belgi» so'raladi, u o'zgarsa
// to'liq holat olinadi. Belgi sezmaydigan narsa (masalan, nomzod anketasini tuzatgani) uchun uch daqiqada bir marta baribir yangilanadi
let izT = Date.now(), izB = false;
setInterval(async () => {
  if (!S || document.hidden || T.kut || T.ish || izB) return; izB = true;
  try { const { iz } = await sorov('GET', '/api/hr/iz'); if (iz !== izS || Date.now() - izT > 18e4) { izT = Date.now(); await yangila(true); } } catch {} finally { izB = false; }
}, 5000);

// Tayyor nomzodlar: so'rov ochilganda bir marta olinadi, 5 daqiqadan keyin yangilanadi
async function poolOl(z) { const p = POOL[z.id]; if (p?.ish || p && Date.now() - p.t < 3e5) return; POOL[z.id] = { ...(p || { th: [], baza: [], nomzod: {}, key: '' }), ish: true, t: Date.now() }; const x = await sorov('GET', '/api/hr/pool/' + encodeURIComponent(z.id)).catch(e => ({ xato: e })); if (x.xato) { POOL[z.id] = { th: [], baza: [], nomzod: {}, key: '', t: 0, xato: 1 }; if (!x.xato.chiq) chiz(); return; } POOL[z.id] = { ...x, t: Date.now() }; if (!S) return; for (const n in x.nomzod) S.nomzod[n] ||= x.nomzod[n]; if (T.kut) for (const n in x.nomzod) T.kut.old.nomzod[n] ||= x.nomzod[n]; chiz(); }

// ── Amal -> server yo'li (telefondagi ilova bilan bitta endpointlar) ──
const E = encodeURIComponent, SL = r => `/api/ma/shortlists/${E(r.sl)}/items/${E(r.n)}`, SLR = { exp: 'experience', req: 'language', salary: 'salary_ask', kelmadi: 'no_show', nomzod: 'cand_refused' };
// Bazadagi odam ro'yxat kaliti bilan chaqiriladi. Saqlanganlardan chaqirilsa, odam o'sha ro'yxatga serverda qo'shiladi
const kalit = async (z, n) => { const p = POOL[z]; return p?.key && (p.th.includes(n) || p.baza.includes(n)) ? p.key : (await sorov('POST', `/api/hr/pool/${E(z)}/key`, { candidateId: n })).key; };
const Y = {
  // t — bitta vaqt yoki (nomzod o'zi tanlasin) vaqtlar ro'yxati
  chaqir: (z, n, t, f) => { const b = Array.isArray(t) ? { mode: 'pick', slots: t.map(x => new Date(x).toISOString()), place: f } : { mode: 'fixed', at: new Date(t).toISOString(), place: f }; return async () => { const r = await topil(z, n); if (r?.sl && r.chq === 'no_tg') return sorov('POST', SL(r), { state: 'interview', interviewAt: b.at }); return sorov('POST', r?.sl ? SL(r) + '/interview' : r?.ap ? `/api/ma/applications/${E(r.ap)}/interview` : `/api/ma/search/${await kalit(z, n)}/candidates/${E(n)}/interview`, b); }; },
  kochir: (z, n, z2) => async () => sorov('POST', `/api/ma/applications/${E((await topil(z, n)).ap)}/move`, { vacancyId: z2 }),
  ivBek: (z, n) => async () => { const r = await topil(z, n); return sorov('POST', `/api/ma/interviews/${E(r.iv.id)}/cancel`); },
  // Hali serverga yetmagan yoki shu orada javob bergan odam so'ralmaydi
  sora: Q => async () => { const ids = []; for (const [z, n] of Q) { const r = await topil(z, n); if (r?.iv?.id && !r.iv.ha) ids.push(r.iv.id); } if (!ids.length) return; const r = await sorov('POST', '/api/hr/interviews/ask', { ids }); if (r.xato.length) throw Error(r.xato.length === 1 ? `${S.nomzod[r.xato[0].n]?.ism?.split(' ')[0] || 'Bir kishi'}: ${r.xato[0].m}` : `${r.xato.length} kishidan so‘ralmadi. ${r.xato[0].m}`); },
  keldi: (z, n) => async () => sorov('POST', SL(await topil(z, n)) + '/came'),
  kelmadi: (z, n) => async () => { const r = await topil(z, n); return r.iv?.id ? sorov('POST', `/api/ma/interviews/${E(r.iv.id)}/outcome`, { came: false }) : sorov('POST', SL(r), { state: 'not_fit', reason: 'no_show' }); },
  ol: (z, n, kun) => async () => sorov('POST', SL(await topil(z, n)), { state: 'hired', start: kun }),
  // Ishga olingandan keyin: chiqdi, olinmadi, ishdan ketdi yoki kuni o'zgardi (routes/hr hires)
  ish: (z, n, b) => async () => sorov('POST', `/api/hr/hires/${E((await topil(z, n)).sl)}/${E(n)}`, b),
  rad: (z, n, k) => async () => { const r = await topil(z, n); return r.sl ? sorov('POST', SL(r), { state: 'not_fit', reason: SLR[k] || 'other' }) : sorov('POST', `/api/ma/applications/${E(r.ap)}/reject`, { reason: k }); },
  qaytar: (z, n) => async () => sorov('POST', `/api/hr/applications/${E((await topil(z, n)).ap)}/restore`),
  yashir: (z, n) => () => sorov('POST', `/api/hr/pool/${E(z)}/hide`, { candidateId: n }),
  z: (z, b) => () => sorov('PATCH', '/api/hr/vacancies/' + E(z), b),
  tasdiq: (z, owner, m) => () => sorov('POST', `/api/hr/requests/${E(z)}/approve`, { owner, ...(m ? { from: m[0] * 1e6, to: m[1] * 1e6 } : {}) }),
  zQaytar: (z, reason) => () => sorov('POST', `/api/hr/requests/${E(z)}/return`, { reason }),
};
