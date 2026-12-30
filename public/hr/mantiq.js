// TalentHub HR: hisob va qoidalar. Haqiqiy qoida — serverda (services/hr, interviews, shortlist); bu yerda shu qoidaning ekrandagi
// nusxasi: amal darhol ko'rinadi, server javobi kelgach holat baribir serverniki bo'ladi (asos.js, yangila).
const M = (() => {
  const SOAT = 36e5, KUN = 24 * SOAT, TZ = 5 * SOAT, MIN = 6e4, L = o => Object.values(o);
  const kunB = t => Math.floor((t + TZ) / KUN) * KUN - TZ, hk = t => new Date(t + TZ).getUTCDay();
  // Ish vaqti: dushanba–shanba, 9:00–18:00. Javob tezligi shu soatlarda o'lchanadi: tun va yakshanba rekruterga yozilmaydi
  const IB = 9, IO = 18, ishSoat = (a, b) => { let n = 0; for (let k = kunB(a); k < b; k += KUN) if (hk(k)) n += Math.max(0, Math.min(b, k + IO * SOAT) - Math.max(a, k + IB * SOAT)); return n / SOAT; };
  const OY = 'yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr'.split(' '), sana = t => { const d = new Date(t + TZ); return `${d.getUTCDate()}-${OY[d.getUTCMonth()]}`; }, soatT = t => new Date(t + TZ).toISOString().slice(11, 16);

  const LAV = { ofitsiant: 'Ofitsiant', oshpaz: 'Oshpaz', salatchi: 'Salatchi', kassir: 'Kassir', barmen: 'Barmen', xostess: 'Xostess', yuvuvchi: 'Idish yuvuvchi', menejer: 'Menejer', administrator: 'Administrator', operator: 'Operator', sotuvchi: 'Sotuvchi', boshqa: 'Boshqa ish' };
  const SMENA = { kun: 'Kunduzgi', kech: 'Kechki', iki: 'Farqi yo‘q' }, SMZ = { kun: 'Kunduzgi', kech: 'Kechki', iki: 'Kunduzgi yoki kechki' };
  const mlnT = m => `${(m[0] === m[1] ? [m[0]] : m).join('–').replaceAll('.', ',')} mln`, maoshZ = z => z.maosh ? `${mlnT(z.maosh)} so‘m` : z.maoshT || 'Maoshi kelishiladi';
  const RAD = { exp: 'Tajribasi yetmaydi', req: 'Talabga mos emas', sched: 'Ish vaqti mos emas', salary: 'Maosh kutishi yuqori', other: 'Boshqa sabab' };
  const RADA = { ...RAD, filled: 'O‘rin to‘lgan', nomzod: 'Nomzod o‘zi voz kechdi', kelmadi: 'Kelmadi', ketdi: 'Ishdan ketdi', bekor: 'Suhbat bekor bo‘lgan' };
  const SAVOL = { last: 'Oxirgi ish joyingizda aynan nima ish qilgansiz?', left: 'Oxirgi ishingizdan nega ketgansiz?', rus: 'Mijozlar bilan rus tilida gaplasha olasizmi?', long: 'Bu ishda qancha vaqt ishlamoqchisiz?', start: 'Qaysi kundan ish boshlay olasiz?' };
  const X = m => { throw Object.assign(Error(m), { oddiy: true }); };

  // ── So'rov. eski — panel yoqilishidan oldin olingan odam: hozirgi bo'sh o'ringa sanalmaydi ──
  const zA = (S, z) => S.zAr[z.id] || [], olingan = a => ['olindi', 'chiqdi'].includes(a.b) && !a.eski;
  const sanoq = (S, z) => { let olindi = 0, chiqdi = 0; for (const a of zA(S, z)) if (olingan(a)) a.b === 'chiqdi' ? chiqdi++ : olindi++; return { olindi, chiqdi, band: olindi + chiqdi, qoldi: Math.max(0, z.soni - olindi - chiqdi) }; };
  const kech = (S, z) => z.holat === 'ochiq' && !!z.muddat && z.muddat < S.hozir && sanoq(S, z).qoldi > 0;
  const qolKun = (S, z) => Math.round((kunB(z.muddat) - kunB(S.hozir)) / KUN), mdt = z => z.muddat || 9e15;
  const zHolat = (S, z) => { if (z.holat === 'yangi') return ['tasdiq', 'Tasdiq kutyapti']; if (z.holat === 'yopiq') return ['yopiq', 'Yopilgan']; if (z.holat === 'toxtagan') return ['tox', 'To‘xtatilgan']; if (z.holat === 'rad') return ['yopiq', 'Qaytarildi'];
    if (!sanoq(S, z).qoldi) return ['tola', 'Hamma o‘rin to‘ldi']; if (!z.muddat) return ['ochiq', 'Muddat qo‘yilmagan']; const k = qolKun(S, z); return kech(S, z) ? ['kech', `${-k || 1} kun kechikdi`] : k <= 3 ? ['yaqin', k ? `${k} kun qoldi` : 'Bugun oxirgi kun'] : ['ochiq', `${k} kun qoldi`]; };
  const oraliq = (S, l) => { const q = L(S.zakaz).filter(z => z.l === l && z.maosh).flatMap(z => z.maosh); return q.length ? [Math.min(...q), Math.max(...q)] : null; };
  const yuk = (S, r) => L(S.zakaz).filter(z => z.rek === r && z.holat === 'ochiq').reduce((n, z) => n + sanoq(S, z).qoldi, 0);
  const boshRek = S => { const Q = L(S.rek), r = Q.filter(x => x.rol === 'rek'); return (r.length ? r : Q).map(x => [x.id, yuk(S, x.id)]).sort((a, b) => a[1] - b[1])[0]?.[0] || ''; };

  // ── Nomzod ──
  const oyT = m => m < 12 ? `${m} oy` : `${Math.floor(m / 12)} yil${m % 12 ? ` ${m % 12} oy` : ''}`;
  // Aynan shu ishda va unga yaqin ishda (ranner uchun ofitsiant, konditer uchun oshpaz) ishlagani alohida hisoblanadi
  const OILA = { salatchi: 'oshpaz', konditer: 'oshpaz', shashlikchi: 'oshpaz', novvoy: 'oshpaz', sushichi: 'oshpaz', shef: 'oshpaz', yordamchi: 'oshpaz', ranner: 'ofitsiant', barista: 'barmen' }, oila = s => OILA[s] || s;
  const MUTN = { rekruter: 'Rekruter', ranner: 'Ranner', konditer: 'Konditer', shashlikchi: 'Shashlikchi', novvoy: 'Novvoy', sushichi: 'Sushi oshpazi', shef: 'Shef-povar', yordamchi: 'Oshpaz yordamchisi', barista: 'Barista' };
  const ishN = i => MUTN[i.s] || (LAV[i.l] && i.l !== 'boshqa' ? LAV[i.l] : i.lav || 'Boshqa ish');
  const aynan = (i, z) => i.s === z.s || i.l === z.s && oila(i.s) !== i.l || z.s === 'oshpaz' && ['shef', 'shashlikchi'].includes(i.s), yaqin = (i, z) => !aynan(i, z) && z.s !== 'boshqa' && (oila(i.s) === oila(z.s) || i.l === oila(z.s));
  const tajZ = (n, z) => { const A = n.ish.filter(i => aynan(i, z)), Y = n.ish.filter(i => yaqin(i, z)), q = Q => Q.reduce((s, i) => s + i.oy, 0); return { bor: A.length > 0, oy: q(A), yaq: Y.length > 0, yoy: q(Y) }; };
  const yaqT = z => z.s !== oila(z.s) ? `${LAV[oila(z.s)]} bo‘lib ishlagan` : 'Yaqin ishda ishlagan', tajJ = n => n.ish.reduce((s, i) => s + i.oy, 0);
  const yopiqN = (S, a) => !S.nomzod[a.n].ism, 
    // Bitta odam uchun bir vaqtda bitta to'lov: boshqa so'rovdagi suhbati davom etayotgan bo'lsa, yana yechilmaydi (shortlist.reveal)
    tolov = (S, a) => a.manba === 'th' && !a.kr && !a.och && !a.chq && !S.bepul && !L(S.ariza).some(x => x.n === a.n && x.kr && x.b === 'suhbat');
  // Moslik: faqat aniq ma'lumot bilan. Yashash joyi baholanmaydi
  const ball = (S, a) => { const z = S.zakaz[a.z], n = S.nomzod[a.n], tj = tajZ(n, z), t = tj.oy, mos = (h, y) => h == null ? 0 : h ? 1 : y ?? -1; return 100 * (mos(!z.taj ? null : t >= z.taj * 12, tj.yoy >= z.taj * 12 ? 0 : -1) * 2 + mos(z.rus ? n.rus >= 2 : null) + mos(!n.sm ? null : z.sm === 'iki' || n.sm === 'iki' || n.sm === z.sm) + mos(!n.maosh || !z.maosh ? null : n.maosh <= z.maosh[1], 0) + mos(a.bot?.shart == null ? null : a.bot.shart)) + Math.min(150, t * 12.5) + Math.min(50, t / 2) + (t ? 0 : Math.min(60, tj.yoy * 5)); };
  // Chaqirib bo'lmaydigan ariza (server aytadi: hr.js chq)
  const CHQ = { old: 'Arizasi eskirgan', phone: 'Telefoni tekshirilmagan', not_looking: 'Hozir ish qidirmayapti', no_tg: 'Telegramda emas' };
  // Bir odam bir nechta ishga yozadi: boshqa arizalari va ulardan suhbatda yoki ishga olingani
  const boshqa = (S, a) => (S.nAr[a.n] || []).filter(x => x.z !== a.z), bandQ = (S, a) => boshqa(S, a).find(x => x.b === 'suhbat' || ['olindi', 'chiqdi'].includes(x.b) && !x.eski);
  const kutar = (S, z) => zA(S, z).filter(a => a.b === 'yangi' && !bandQ(S, a));
  const kutish = (S, a) => a.b === 'yangi' ? a.t.ariza : a.b === 'suhbat' ? a.iv.at || a.iv.yub : a.b === 'qayta' ? a.t.qayta : a.b === 'olindi' ? a.chiqish : a.t.ariza;
  const band = (S, f, t, o) => L(S.ariza).some(a => a !== o && a.b === 'suhbat' && a.iv.h === 'belgilandi' && (S.zakaz[a.z].f === f || !!a.iv.f && a.iv.f === f) && Math.abs(a.iv.at - t) < 30 * MIN);

  // ── Mini ilovadagi olti bo'lim: qoidasi miniapp.html dagi slSeg va rwWhy bilan bir xil ──
  const BOSQ = [['yoz', 'Yangi'], ['jar', 'Jarayonda'], ['suh', 'Suhbatlar'], ['qayta', 'Qayta ishlash'], ['ol', 'Ishga olindi'], ['rad', 'Rad etilganlar']];
  const QAYTA = { conflict: '«Bordim» degan, siz «kelmadi» belgilagansiz', fail: 'Xabar yetmadi, qo‘ng‘iroq qiling', unseen: 'Taklifni ochmagan, qo‘ng‘iroq qiling', noreply: 'Taklifni ko‘rgan, javob bermagan', declined: 'Bora olmasligini aytgan', expired: 'Taklifga javob bermagan', noshow: 'Suhbatga kelmagan' };
  const nega = (S, a) => { const v = a.iv; if (!v) return ''; if (a.b === 'qayta') return ['conflict', 'declined', 'expired'].includes(v.sb) ? v.sb : v.h === 'kelmadi' ? 'noshow' : ''; if (!javobsiz(S, a)) return ''; return v.yq ? 'fail' : v.esk ? v.kor ? 'noreply' : 'unseen' : ''; };
  const bosqich = (S, a) => a.b === 'yangi' ? 'yoz' : a.b === 'rad' ? 'rad' : ['olindi', 'chiqdi'].includes(a.b) ? 'ol' : nega(S, a) ? 'qayta' : a.b === 'suhbat' ? 'suh' : 'jar';

  // ── Suhbatga kelish ──
  const javobsiz = (S, a) => a.b === 'suhbat' && !a.iv.ha && !a.iv.yol && (a.iv.h === 'taklif' || a.iv.h === 'belgilandi' && a.iv.at > S.hozir);
  // Yana so'rash mumkinmi (qoidasi — interviews.reask): kunduzi, oxirgi xabardan 3 soat keyin, suhbatgacha yarim soatdan ko'p
  const sorasa = (S, a) => { const s = new Date(S.hozir + TZ).getUTCHours(); return javobsiz(S, a) && !!a.iv.id && !a.iv.yq && s >= 9 && s < 21 && (!a.iv.at || a.iv.at > S.hozir + 30 * MIN) && S.hozir - (a.iv.sor || 0) >= 3 * SOAT; };
  // Nechtasi keladi: kompaniyaning o'z tarixidagi ulush bilan. Tarix kam bo'lsa (20 suhbat) yoki odam 5 tadan kam bo'lsa — aytilmaydi (o'tgan kunlarda sinalgan: o'rtacha xato 0,6 kishi)
  const keladi = (S, Q) => { const K = S.kelish, j = K && K.ha[1] + K.yoq[1]; if (!K || j < 20 || Q.length < 5) return null; const u = (K.ha[0] + K.yoq[0]) / j, p = k => K[k][1] >= 8 ? K[k][0] / K[k][1] : u; return Q.reduce((n, a) => n + p(a.iv.yol ? 'yol' : a.iv.ha ? 'ha' : 'yoq'), 0); };

  // ── Natijalar. Har son o'z ro'yxatini (q) ham qaytaradi: bosilsa, aynan shu odamlar chiqadi ──
  const orta = Q => Q.length ? Q.reduce((s, x) => s + x, 0) / Q.length : null, ayir = (S, o) => L(S.ariza).filter(a => !o.rek || S.zakaz[a.z].rek === o.rek);
  const toldi = (S, z) => { const T = zA(S, z).filter(olingan).map(a => a.t.olindi).sort((a, b) => a - b); return T.length >= z.soni ? T[z.soni - 1] : null; };
  const KP = {
    muddat: { yaxshi: 1, izoh: 'Muddati shu davrga tushgan so‘rovlardan nechtasida hamma o‘rin vaqtida to‘lgan. To‘xtatilgan yoki odam olinmay yopilgani kirmaydi.' },
    tez: { yaxshi: -1, izoh: 'So‘rov tasdiqlangan kundan odam ishga chiqqan kungacha, o‘rtacha.' },
    kelish: { yaxshi: 1, izoh: 'Vaqti o‘tgan suhbatlarga kelganlar ulushi. Vaqti kelmagan suhbatlar kirmaydi.' },
    javob: { yaxshi: -1, izoh: 'Odam yozganidan birinchi javobgacha, ish soatlarida (dushanba–shanba, 9:00–18:00). Javobsiz turgani ham kutgan vaqti bilan qo‘shiladi.' },
  };
  function kpi(S, k, o) {
    const [t0, t1] = o.d, ich = t => t != null && t >= t0 && t < t1, h = S.hozir, A = () => ayir(S, o); let q;
    if (k === 'muddat') q = L(S.zakaz).filter(z => (!o.rek || z.rek === o.rek) && ich(z.muddat) && z.muddat < h && (z.holat === 'ochiq' || z.holat === 'yopiq' && toldi(S, z))).map(z => { const t = toldi(S, z); return { z: z.id, ok: !!t && t <= z.muddat, m: t ? `${sana(t)} to‘ldi, muddati ${sana(z.muddat)}` : `Hali to‘lmagan, muddati ${sana(z.muddat)}` }; });
    else if (k === 'tez') q = A().filter(a => a.b === 'chiqdi' && ich(a.t.chiqdi)).map(a => ({ a: a.id, v: Math.max(0, (a.t.chiqdi - S.zakaz[a.z].tas) / KUN), m: `${sana(S.zakaz[a.z].tas)} tasdiqlangan, ${sana(a.t.chiqdi)} ishga chiqdi` }));
    else if (k === 'javob') q = A().filter(a => ich(a.t.ariza) && a.ap && (a.t.birinchi || a.b === 'yangi')).map(a => ({ a: a.id, v: ishSoat(a.t.ariza, a.t.birinchi || h), m: a.t.birinchi ? 'Javob berilgan' : 'Hali javobsiz' }));
    else if (k === 'kelish') q = A().filter(a => a.iv && ich(a.iv.at) && ['keldi', 'kelmadi'].includes(a.iv.h)).map(a => ({ a: a.id, ok: a.iv.h === 'keldi', m: `${sana(a.iv.at)}, ${a.iv.h === 'keldi' ? 'keldi' : 'kelmadi'}` }));
    else q = A().filter(a => a.b === 'chiqdi' && ich(a.t.chiqdi)).map(a => ({ a: a.id, ok: true, m: `${sana(a.t.chiqdi)} ishga chiqdi` }));
    if (k === 'chiqdi') return { v: q.length, q }; if (k === 'tez' || k === 'javob') return { v: orta(q.map(x => x.v)), q: q.sort((a, b) => b.v - a.v) };
    return { v: q.length ? q.filter(x => x.ok).length / q.length * 100 : null, q: q.sort((a, b) => a.ok - b.ok) };
  }
  const maqsadda = (S, k, v) => v == null || S.maqsad[k] == null ? null : KP[k].yaxshi > 0 ? v >= S.maqsad[k] : v <= S.maqsad[k];
  // Davrda yozgan yoki ishga chiqqan odamlar qayergacha yetgani (oldinroq yozib, shu davrda ishga chiqqani ham kiradi)
  const yetgan = (a, k) => k === 'ariza' || a.t[k] != null, ichD = (t, d) => t != null && t >= d[0] && t < d[1], yol = (S, o, man) => { const A = ayir(S, o).filter(a => (ichD(a.t.ariza, o.d) || ichD(a.t.chiqdi, o.d)) && (!man || a.manba === man)); return ['ariza', 'chaq', 'keldi', 'chiqdi'].map(k => ({ k, n: new Set(A.filter(a => yetgan(a, k)).map(a => a.n)).size })); };

  // ── Amallar (ekrandagi nusxasi) ──
  const faol = z => { if (z.holat === 'toxtagan') X('Qidiruv to‘xtatilgan. Avval uni davom ettiring.'); if (z.holat !== 'ochiq') X('Bu so‘rov ochiq emas.'); };
  const joyBor = (S, z) => { if (!sanoq(S, z).qoldi) X('Bo‘sh o‘rin qolmadi. Yana odam kerak bo‘lsa, sonini oshiring.'); };
  const qaytar = (S, a) => { if (a.kr) { a.kr = 0; S.kredit++; } }, tegdi = (S, a) => { a.t.birinchi ??= S.hozir; }, ziz = (S, z, nima) => z.iz.push({ t: S.hozir, kim: S.men.nom, nima });
  const A = {
    // Bazadagi nomzod so'rovga qo'shiladi (chaqirilganda)
    qosh(S, v) { const id = `${v.z}~${v.n}`; if (S.ariza[id]) return id; const a = S.ariza[id] = { ...structuredClone(v), id, t: { ariza: S.hozir }, ap: '', sl: '' }; (S.zAr[v.z] ||= []).push(a); (S.nAr[v.n] ||= []).push(a); return id; },
    chaqir(S, d) { const a = S.ariza[d.a], z = S.zakaz[a.z]; faol(z); if (a.b === 'yangi' && a.chq) X(`${CHQ[a.chq]}, chaqirib bo‘lmaydi.`); if (['olindi', 'chiqdi', 'rad'].includes(a.b) || a.b === 'suhbat' && a.iv.h === 'keldi') X('Bu nomzodni hozir chaqirib bo‘lmaydi.'); joyBor(S, z); if (d.ts) { d.ts = d.ts.filter(t => t >= S.hozir + 30 * MIN); if (!d.ts.length) X('Tanlangan vaqtlar o‘tib ketgan.'); } else if (d.t < S.hozir + 30 * MIN) X('Suhbat kamida yarim soatdan keyin bo‘lsin.'); if (d.t && band(S, z.f, d.t, a) || d.t && d.f && band(S, d.f, d.t, a)) X('Bu vaqtda shu filialda boshqa suhbat bor.');
      if (tolov(S, a)) { if (S.kredit < 1) X('Kredit tugagan'); S.kredit--; a.kr = 1; } tegdi(S, a); a.b = 'suhbat'; a.t.chaq ??= S.hozir; a.iv = { id: '', f: d.f || '', h: d.ts ? 'taklif' : 'belgilandi', at: d.ts ? 0 : d.t, slot: d.ts || [], yub: S.hozir, ha: a.chq || d.t && a.rek?.wish === d.t ? 1 : 0, yol: 0 }; },
    // Ariza boshqa so'rovga o'tadi: nomzodga bot yozadi (miniapp.js /applications/:id/move)
    kochir(S, d) { const a = S.ariza[d.a], z = S.zakaz[d.z], id = `${d.z}~${a.n}`; if (a.b !== 'yangi' || !a.ap) X('Faqat yangi arizani o‘tkazsa bo‘ladi.'); faol(z); if (S.ariza[id]) X('Nomzod bu ishga allaqachon yozgan.'); S.zAr[a.z] = S.zAr[a.z].filter(x => x !== a); delete S.ariza[a.id]; a.id = id; a.z = d.z; S.ariza[id] = a; (S.zAr[d.z] ||= []).push(a); },
    ivBek(S, d) { const a = S.ariza[d.a]; if (a.b !== 'suhbat' || a.iv.h === 'keldi') X('Bekor qiladigan suhbat yo‘q.'); if (!a.iv.at || a.iv.at - S.hozir > 2 * SOAT) qaytar(S, a); a.b = 'qayta'; a.t.qayta = S.hozir; a.iv.h = 'bekor'; a.iv.sb = 'cancelled'; },
    sora(S, d) { const a = S.ariza[d.a]; if (!sorasa(S, a)) X('Yaqinda so‘ralgan, javobini kuting.'); a.iv.sor = S.hozir; },
    natija(S, d) { const a = S.ariza[d.a]; if (a.b !== 'suhbat' || a.iv.h === 'keldi') X('Natija allaqachon yozilgan.'); a.iv.at = Math.min(a.iv.at || S.hozir, S.hozir); if (d.keldi) { a.iv.h = 'keldi'; a.t.keldi = S.hozir; } else { a.iv.h = 'kelmadi'; a.iv.sb = 'noshow'; if (a.iv.id || !a.och) { a.b = 'qayta'; a.t.qayta = S.hozir; } else { a.b = 'rad'; a.yop = { t: S.hozir, sabab: 'kelmadi', oldin: 'suhbat' }; } qaytar(S, a); } },
    ol(S, d) { const a = S.ariza[d.a], z = S.zakaz[a.z]; if (a.b !== 'suhbat' || a.iv.h !== 'keldi') X('Avval suhbat natijasini yozing.'); joyBor(S, z); a.t.olindi = S.hozir; a.b = 'olindi'; a.chiqish = kunB(S.hozir) + d.kun * KUN + 9 * SOAT; a.bq = a.kt = a.kunO = 1; },
    chiqdi(S, d) { const a = S.ariza[d.a]; if (!['olindi', 'chiqdi'].includes(a.b)) X('Nomzod ishga olinmagan.'); if (d.ha) { a.b = 'chiqdi'; a.t.chiqdi = S.hozir; } else { a.b = 'rad'; a.yop = { t: S.hozir, sabab: d.sabab || 'kelmadi', oldin: 'olindi' }; delete a.t.olindi; delete a.t.chiqdi; if (S.hozir - a.chiqish <= 3 * KUN) qaytar(S, a); } },
    ketdi(S, d) { const a = S.ariza[d.a]; if (a.b !== 'chiqdi') X('Nomzod hali ishga chiqmagan.'); a.b = 'rad'; a.yop = { t: S.hozir, sabab: 'ketdi', oldin: 'chiqdi' }; },
    kun(S, d) { const a = S.ariza[d.a]; if (a.b !== 'olindi') X('Nomzod ishga olinmagan.'); a.chiqish = kunB(S.hozir) + d.kun * KUN + 9 * SOAT; },
    rad(S, d) { const a = S.ariza[d.a]; if (['rad', 'chiqdi', 'olindi'].includes(a.b)) X('Bu nomzod bo‘yicha qaror qilingan.'); a.yop = { t: S.hozir, sabab: d.sabab, oldin: a.b }; tegdi(S, a); a.qayt = a.b === 'yangi'; a.b = 'rad'; qaytar(S, a); },
    qaytarish(S, d) { const a = S.ariza[d.a]; if (a.b !== 'rad' || !a.qayt) X('Bu nomzodni qaytarib bo‘lmaydi.'); faol(S.zakaz[a.z]); a.b = 'yangi'; delete a.yop; },
    yashir(S, d) { (S.yash[d.z] ||= []).push(d.n); },
    zTasdiq(S, d) { const z = S.zakaz[d.z]; if (z.holat !== 'yangi') X('Bu so‘rov allaqachon ko‘rib chiqilgan.'); if (!S.rek[d.rek]) X('Rekruterni tanlang.'); z.holat = 'ochiq'; z.tas = S.hozir; z.rek = d.rek; if (d.maosh) z.maosh = [...d.maosh]; ziz(S, z, 'Tasdiqladi'); },
    zQaytar(S, d) { const z = S.zakaz[d.z]; if (z.holat !== 'yangi') X('Bu so‘rov allaqachon ko‘rib chiqilgan.'); z.holat = 'rad'; z.yopildi = S.hozir; ziz(S, z, `Qaytarildi: ${d.sabab}`); },
    zToxtat(S, d) { const z = S.zakaz[d.z]; faol(z); z.holat = 'toxtagan'; z.tox = S.hozir; ziz(S, z, 'Qidiruv to‘xtatildi'); },
    zDavom(S, d) { const z = S.zakaz[d.z]; if (z.holat !== 'toxtagan') X('Qidiruv to‘xtatilmagan.'); if (z.muddat && z.tox) z.muddat += S.hozir - z.tox; z.holat = 'ochiq'; ziz(S, z, 'Qidiruv davom etdi'); },
    zYop(S, d) { const z = S.zakaz[d.z]; if (z.holat === 'yopiq') X('So‘rov yopilgan.'); z.holat = 'yopiq'; z.yopildi = S.hozir; ziz(S, z, 'So‘rov yopildi'); for (const a of zA(S, z)) if (a.b === 'yangi') { a.b = 'rad'; a.yop = { t: S.hozir, sabab: 'filled', oldin: 'yangi' }; } },
    zMuddat(S, d) { const z = S.zakaz[d.z]; if (!(d.muddat > S.hozir)) X('Muddat bugundan keyin bo‘lsin.'); z.muddat = d.muddat; ziz(S, z, `Muddat ${sana(d.muddat)} qilib belgilandi`); },
    zRek(S, d) { const z = S.zakaz[d.z]; z.rek = d.rek; ziz(S, z, `Endi ${S.rek[d.rek].nom} qidiradi`); },
    zJoy(S, d) { const z = S.zakaz[d.z]; z.f = d.f; ziz(S, z, `Filial: ${S.filial[d.f].nom}`); },
    zSoni(S, d) { const z = S.zakaz[d.z], n = sanoq(S, z); if (d.soni < Math.max(1, n.band)) X(`${n.band} kishi allaqachon olingan, bundan kam bo‘lmaydi.`); ziz(S, z, `O‘rin soni ${z.soni} edi, ${d.soni} bo‘ldi`); z.soni = d.soni; },
  };
  /** Reja og'irmi: rad javobi, vakansiyani yopish yoki besh va undan ko'p odam. Unda ovozda bitta «ha» yetmaydi, «tasdiqlayman» kerak: birov aytgan «ha» ni mikrofon eshitib qolishi mumkin */
  const kishi = r => new Set(r.ish.flatMap(o => o.k || [])).size, ogir = r => !!r && (r.ish.some(o => ['rad', 'vakansiya_yop', 'ishdan_ketdi'].includes(o.tur)) || kishi(r) >= 5);
  /** Rejani ovozda aytgach qo'shiladigan savol, HR tilida */
  const yozuv = t => { const kr = (t.match(/[а-яё]/gi) || []).length > t.length * .3; return [kr, !kr || /[ўқғҳ]/i.test(t)]; };
  const sora = (t, r) => { const [kr, uz] = yozuv(t); return ogir(r) ? !kr ? ' Rozi bo‘lsangiz, «tasdiqlayman» deng.' : uz ? ' Рози бўлсангиз, «тасдиқлайман» денг.' : ' Если согласны, скажите «подтверждаю».' : !kr ? ' Tasdiqlaysizmi?' : uz ? ' Тасдиқлайсизми?' : ' Подтверждаете?'; };
  /** Og'ir rejaga ovozda «ha» deyilganda: necha kishiga ta'sir qilishi va qaysi so'z kerakligi */
  const qayta = (t, r) => { const [kr, uz] = yozuv(t), n = kishi(r); return (n > 1 ? !kr ? `Bu ish ${n} kishiga ta’sir qiladi.` : uz ? `Бу иш ${n} кишига таъсир қилади.` : `Это коснётся ${n} кандидатов.` : !kr ? 'Buni ortga qaytarish qiyin.' : uz ? 'Буни ортга қайтариш қийин.' : 'Это трудно отменить.') + sora(t, r); };
  return { ogir, kishi, sora, qayta, SOAT, KUN, MIN, TZ, L, kunB, hk, sana, soatT, LAV, SMENA, SMZ, mlnT, maoshZ, RAD, RADA, SAVOL, KP, zA, olingan, sanoq, kech, qolKun, zHolat, mdt, oraliq, yuk, boshRek, oyT, tajZ, ishN, yaqT, tajJ, yopiqN, tolov, ball, CHQ, boshqa, bandQ, kutar, kutish, band, javobsiz, sorasa, BOSQ, QAYTA, nega, bosqich, keladi, kpi, maqsadda, yol, A };
})();
