// AI'ga buyruq (2026-12-28, Anas: «mana nomzodga mana xabarni rasmiy qilib yoz… suhbatga chaqir, vaqtini belgila»).
// Bitta oyna: ism yozilsa — odam topiladi, gap yozilsa — AI ishni tayyorlaydi. AI faqat gapni tushunadi va matn yozadi; kimligini shu fayl
// panelning o'z ro'yxatidan topadi (nomzodlar modelga yuborilmaydi), ishni esa odam tugmani bosgandagina panelning odatdagi yo'li bajaradi.
const BUY = (() => {
  let B = null;                                                     // { ctx, x, K: [ariza id], Q: [{nom, ids}], yoq, chiq, matn, til, tab, vaqt, sabab, ish }
  const bor = () => !!S.rekruter?.bor, E_ = id => S.ariza[id], KUTKN = n => n > 5 ? KUTK : 7000;
  const NOM = { topshiriq: 'Bilib olish', xabar: 'Xabar', chaqir: 'Suhbatga chaqirish', bekor: 'Suhbatni bekor qilish', sora: 'Kelishini so‘rash', rad: 'Rad javobi', keldi: 'Suhbatga keldi', kelmadi: 'Suhbatga kelmadi' };

  // ── Ism: «Нилуфар», «Nilufar», «Niluphar» emas, lekin bitta harfi boshqa yozilgani ham topiladi ──
  const KR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h' }, tvX = new Map();
  const tov = s => { let v = tvX.get(s); if (v == null) { v = nrm(String(s)).replace(/[а-яёўқғҳ]/g, c => KR[c] ?? c).replace(/sh/g, 'š').replace(/ch/g, 'č').replace(/zh|dj/g, 'j').replace(/h/g, 'x').replace(/q/g, 'k').replace(/w/g, 'v').replace(/iy/g, 'i').replace(/(.)\1/g, '$1').replace(/[^a-zšč0-9]+/g, ' ').trim(); if (tvX.size > 8000) tvX.clear(); tvX.set(s, v); } return v; };
  const bir = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y; };
  const oxsh = (q, ism) => { const W = tov(ism).split(' '); return Math.min(...tov(q).split(' ').map(t => Math.max(...W.map(w => w === t ? 3 : t.length > 2 && w.startsWith(t) ? 2 : t.length > 4 && bir(w, t) ? 1 : 0)))); };

  // ── Bu odam bilan shu ishni qilsa bo'ladimi: bo'lmasa — sababi ──
  const YOP = ['olindi', 'chiqdi'], ivB = a => a.b === 'suhbat' && a.iv.h !== 'keldi';
  function ne(a, m) {
    if (m === 'xabar') return odm(a).tg ? '' : 'Telegramda emas, xabar yetmaydi';
    if (m === 'chaqir') return YOP.includes(a.b) ? 'Ishga olingan' : a.b === 'rad' ? 'Rad etilgan' : a.b === 'suhbat' && a.iv.h === 'keldi' ? 'Suhbatga kelgan' : zk(a).holat !== 'ochiq' ? 'Vakansiya yopilgan' : a.b === 'yangi' && a.chq && !a.qol ? M.CHQ[a.chq] : !M.sanoq(S, zk(a)).qoldi ? 'Bo‘sh o‘rin qolmagan' : '';
    if (m === 'topshiriq') return !odm(a).tg ? 'Botga ulanmagan, Laylo yoza olmaydi' : YOP.includes(a.b) ? 'Ishga olingan' : a.b === 'rad' ? 'Rad etilgan' : !a.ap ? 'Ariza bermagan, Laylo faqat arizachilar bilan yozishadi' : a.rek?.vaz?.h === 'gap' ? 'Hozir Laylo bilan gaplashyapti' : a.rek?.vaz?.h === 'kech' ? 'Unga ertalab 9:00 da yoziladi' : '';
    if (m === 'rad') return YOP.includes(a.b) ? 'Ishga olingan' : a.b === 'rad' ? 'Rad javobi berilgan' : '';
    if (m === 'odam') return ''; if (!ivB(a)) return 'Belgilangan suhbati yo‘q';
    if (m === 'sora') return a.iv.ha || a.iv.yol ? 'Kelishini aytgan' : M.sorasa(S, a) ? '' : new Date(S.hozir + M.TZ).getUTCHours() < 9 || new Date(S.hozir + M.TZ).getUTCHours() >= 21 ? 'Soat 9:00 dan 21:00 gacha so‘raladi' : 'Yaqinda so‘ralgan, javobi kutilyapti';
    if (m === 'keldi' || m === 'kelmadi') return a.iv.h !== 'belgilandi' ? 'Suhbat vaqti belgilanmagan' : ''; return '';
  }
  const TART = { suhbat: 0, yangi: 1, tanlov: 2, qayta: 3 }, tart = (p, q) => (TART[p.b] ?? 5) - (TART[q.b] ?? 5) || q.t.ariza - p.t.ariza;
  // Bir odam bir nechta ishga yozgan bo'lishi mumkin: shu ishni qilsa bo'ladigani, avval suhbatdagisi
  const eng = (n, m, Z) => { const Q = (S.nAr[n] || []).filter(a => oz(zk(a)) && (!Z.length || Z.includes(a.z))).sort(tart); return Q.find(a => !ne(a, m)) || Q[0]; };
  const kunT_ = (a, k) => a.iv?.at && M.kunB(a.iv.at) === k, kunK = s => s ? M.kunB(Date.parse(s + 'T12:00:00+05:00')) : 0;
  function guruh(g, kun, Z) {
    const k = kunK(kun), H = L(S.ariza).filter(a => oz(zk(a)) && (!Z.length || Z.includes(a.z))), JAR = ['yangi', 'tanlov', 'qayta', 'suhbat'], YT = { tajribasiz: 'exp', tilsiz: 'lang', yoshi: 'yosh', vaqti: 'time' };
    const F = { hamma: a => a.ap && JAR.includes(a.b) && !(a.b === 'suhbat' && a.iv.h === 'keldi'), kunlik: a => ivB(a) && a.iv.h === 'belgilandi' && (k ? kunT_(a, k) : a.iv.at > S.hozir), javobsiz: a => M.javobsiz(S, a) && (!k || kunT_(a, k)), kelmagan: a => a.b === 'qayta' && a.iv?.h === 'kelmadi' && (k ? kunT_(a, k) : S.hozir - a.iv.at < 7 * M.KUN), yangi: a => a.b === 'yangi' && !M.bandQ(S, a) && !a.chq, mos: a => a.b === 'yangi' && !!a.rek && AI.holat(a) === 'mos' }[g] || (a => AI.yetm(a) === YT[g]);
    const K = new Set(); return H.filter(F).sort((p, q) => (p.iv?.at || 0) - (q.iv?.at || 0) || q.t.ariza - p.t.ariza).filter(a => !K.has(a.n) && K.add(a.n));
  }
  const GN = { hamma: 'ariza topshirgan odam', kunlik: 'suhbati bor odam', javobsiz: 'javob bermagan odam', kelmagan: 'kelmagan odam', yangi: 'yangi ariza', mos: 'mos deb topilgan odam', tajribasiz: 'tajribasi yetmagan odam', tilsiz: 'tili yetmagan odam', yoshi: 'yoshi to‘g‘ri kelmagan odam', vaqti: 'ish vaqti to‘g‘ri kelmagan odam' };

  /** AI javobidan odamlarni topish. Bitta ismga ikki kishi to'g'ri kelsa — o'zi tanlamaydi, so'raydi */
  function top_(x, eski) {
    const Z = x.z.length && x.z.length < L(S.zakaz).filter(z => z.holat === 'ochiq').length ? x.z : [], k = x.kim; B.K = []; B.Q = []; B.yoq = []; B.chiq = []; B.kim = 1;
    const qosh = a => { const s = ne(a, x.amal) || (x.amal === 'xabar' ? kamT(a, x) : ''); s ? B.chiq.push([a.id, s]) : B.K.includes(a.id) || B.K.push(a.id); };
    if (k.guruh) { const G = guruh(k.guruh, k.kun, Z); if (!G.length) B.yoq.push(`Hozir ${GN[k.guruh]} yo‘q`); G.forEach(a => k.guruh === 'hamma' && ['old', 'not_looking'].includes(a.chq) ? B.chiq.push([a.id, M.CHQ[a.chq]]) : qosh(a)); }
    for (const nom of k.ism) {
      const P = new Map(); for (const a of L(S.ariza)) { if (P.has(a.n) || !oz(zk(a)) || M.yopiqN(S, a)) continue; const b = oxsh(nom, odm(a).ism); if (b) P.set(a.n, b); }
      const u = Math.max(0, ...P.values()), Q = [...P].filter(([, b]) => b === u || u < 3).map(([n]) => eng(n, x.amal, Z)).filter(Boolean).sort((p, q) => !!ne(p, x.amal) - !!ne(q, x.amal) || tart(p, q)), mos = Q.filter(a => !ne(a, x.amal));
      // Ochiq turgan odamning ismi aytilgan bo'lsa — o'sha
      const o = B.ctx && Q.find(a => a.n === arz(B.ctx)?.n);
      if (!Q.length) B.yoq.push(`«${nom}» ismli nomzod topilmadi`); else if (o) qosh(o); else if (Q.length === 1) qosh(Q[0]); else if (['sora', 'bekor', 'keldi', 'kelmadi'].includes(x.amal) && mos.length === 1) qosh(mos[0]); else B.Q.push({ nom, ids: Q.map(a => a.id) });
    }
    if (!k.ism.length && !k.guruh) { const c = arz(B.ctx || ''); if (c && (k.ochiq || !eski.length)) { const a = E_(c.id) || c; Z.length && !Z.includes(a.z) ? qosh(eng(a.n, x.amal, Z) || a) : qosh(ne(a, x.amal) && eng(a.n, x.amal, []) || a); } else if (eski.length) eski.filter(E_).forEach(id => qosh(E_(id))); else if (x.amal === 'topshiriq' && Z.length) { k.guruh = 'hamma'; return top_(x, eski); } else B.kim = 0; }
  }
  // Kim haqida ekani aytilmagan bo'lsa, gap rad etilmaydi: shu ishni qilsa bo'ladigan guruhlar soni bilan chiqadi
  const GT = { yangi: 'Yangi arizalar', mos: 'Laylo mos deganlar', hamma: 'Hamma arizachilar', kunlik: 'Suhbati belgilanganlar', javobsiz: 'Kelishini aytmaganlar', kelmagan: 'Suhbatga kelmaganlar' };
  const zT = x => x.z.length && x.z.length < L(S.zakaz).filter(z => z.holat === 'ochiq').length ? x.z : [];
  const guruhQ = () => { const x = B.x, G = (['bekor', 'sora', 'keldi', 'kelmadi'].includes(x.amal) ? ['kunlik', 'javobsiz'] : ['yangi', 'mos', 'hamma', 'kunlik', 'kelmagan']).filter(g => g !== x.kim.guruh).map(g => [g, guruh(g, '', zT(x)).filter(a => !ne(a, x.amal)).length]).filter(q => q[1]); return `${B.yoq?.length ? '' : `<h3>${G.length ? 'Kimlar bilan?' : 'Bu ishni qiladigan nomzod hozir yo‘q'}</h3>`}${G.length ? `<div class="by-g">${G.map(([g, n]) => `<button type="button" data-o="byGr:${g}"><b>${GT[g]}</b><span>${n}</span></button>`).join('')}</div>${B.yoq?.length ? '' : '<p class="by-i">Bitta odam bo‘lsa, ismini yozing</p>'}` : ''}`; };

  // ── Xabar matni: belgilar o'rniga haqiqiy ism, lavozim, vaqt va manzil ──
  const OYR = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' '), RUL = { ofitsiant: 'официант', oshpaz: 'повар', salatchi: 'повар холодного цеха', kassir: 'кассир', barmen: 'бармен', xostess: 'хостес', yuvuvchi: 'мойщик посуды', menejer: 'менеджер', administrator: 'администратор', operator: 'оператор', sotuvchi: 'продавец' };
  const BLG = [['ism', 'ismi'], ['ish', 'ishi'], ['vaqt', 'vaqti'], ['manzil', 'manzili']], korin = s => BLG.reduce((s, [a, b]) => s.replaceAll(`{${a}}`, `[${b}]`), s), asl = s => BLG.reduce((s, [a, b]) => s.replaceAll(`[${b}]`, `{${a}}`), s);
  const ivV = a => a.b === 'suhbat' && a.iv.at > S.hozir ? a.iv.at : 0, manz = a => { const f = joyF(a.iv?.f || (zk(a).f !== 'x' ? zk(a).f : '')); return f[0] ? f.filter(Boolean).join(', ') : ''; };
  const vaqtM = (t, til) => { const d = new Date(t + M.TZ); return til === 'ru' ? `${d.getUTCDate()} ${OYR[d.getUTCMonth()]}, ${M.soatT(t)}` : `${M.sana(t)}, soat ${M.soatT(t)}`; };
  const kamT = (a, x) => /\{vaqt\}/.test(x.uz) && !ivV(a) ? 'Belgilangan suhbat vaqti yo‘q' : /\{manzil\}/.test(x.uz) && !manz(a) ? 'Suhbat manzili ko‘rsatilmagan' : '';
  const tilA = a => odm(a).tl === 'ru' ? 'ru' : 'uz', yopT = a => M.yopiqN(S, a);
  function tol(s, a, til) { const z = zk(a); s = yopT(a) || !odm(a).ism ? s.replace(/,?\s*\{ism\}/g, '') : s.replaceAll('{ism}', ismQ(a)); return s.replaceAll('{ish}', til === 'ru' ? RUL[z.l] || lavN(z).toLowerCase() : lavN(z).toLowerCase()).replaceAll('{vaqt}', ivV(a) ? vaqtM(ivV(a), til) : '').replaceAll('{manzil}', manz(a)); }
  // Bir kishiga — tayyor matn; ko'p kishiga — [ismi] kabi o'rinlari bilan, har kimga o'ziniki yoziladi
  function matnQ() { const x = B.x, bitta = B.K.length === 1 && E_(B.K[0]); B.matn = { uz: x.uz, ru: x.ru || x.uz }; if (bitta) for (const t of ['uz', 'ru']) B.matn[t] = tol(B.matn[t], bitta, t); else for (const t of ['uz', 'ru']) B.matn[t] = korin(B.matn[t]); B.til = ''; const R = B.K.filter(id => tilA(E_(id)) === 'ru').length; B.tab = R && R >= B.K.length / 2 ? 'ru' : 'uz'; }
  const matnA = a => { const t = B.K.length === 1 ? B.tab : tilA(a); return tol(asl(B.matn[t]), a, t).trim(); };

  // ── Ko'rinishi ──
  const vz = a => { const n = [zNom(zk(a)), a.b === 'suhbat' && a.iv.at ? `suhbat ${qachon(a.iv.at)}` : a.b === 'yangi' ? `${kunT(a.t.ariza)} yozgan` : M.BOSQ.find(b => b[0] === M.bosqich(S, a))?.[1].toLowerCase()].filter(Boolean); return n.join(', '); };
  const qator = (id, ich = '') => { const a = E_(id) || arz(id); return `<div class="by-o">${yuz(a)}<span><b>${esc(ismi(a))}</b><small>${esc(vz(a))}</small></span>${ich}</div>`; };
  const royx = () => { const n = B.K.length, bosh_ = B.kop ? n : 4; return `<div class="by-r">${B.K.slice(0, bosh_).map(id => qator(id, n > 1 ? `<button type="button" class="ib" data-o="byX:${id}" aria-label="${esc(ismi(E_(id)))}ni chiqarish">${IC.x}</button>` : '')).join('')}${n > bosh_ ? `<button type="button" class="by-y" data-o="byKop">Yana ${n - bosh_} kishini ko‘rish</button>` : ''}</div>`; };
  const chiqN = () => { if (!B.chiq.length) return ''; const G = {}; for (const [id, s] of B.chiq) (G[s] ||= []).push(id); return `<div class="by-ch">${Object.entries(G).map(([s, I_]) => `<p>${esc(I_.length < 4 ? I_.map(i => ismK(E_(i) || arz(i))).join(', ') : `${I_.length} kishi`)}: ${esc(kich(s))}</p>`).join('')}</div>`; };
  const tanQ = () => { const q = B.Q[0], h = B.tanK ? 60 : 5; return `<h3>Qaysi ${esc(q.nom)}?</h3><div class="by-t">${q.ids.slice(0, h).map(id => { const s = ne(E_(id), B.x.amal); return `<button type="button" data-o="byT:${id}" ${s ? 'disabled' : ''}>${yuz(E_(id))}<span><b>${esc(ismi(E_(id)))}</b><small>${esc(s || vz(E_(id)))}</small></span></button>`; }).join('')}${q.ids.length > h ? `<button type="button" class="by-y" data-o="byTk">Yana ${q.ids.length - h} kishi bor. Familiyasini ham yozsangiz, darrov topiladi</button>` : ''}</div>`; };
  const oyoq = (nom, o, izoh = '', yoq) => `<footer><button type="button" class="by-b" data-o="${o}" ${yoq ? 'disabled' : ''}>${nom}</button>${izoh ? `<small>${esc(izoh)}</small>` : ''}</footer>`;
  const nK = (n, bitta) => n > 1 ? `${n} kishiga` : `${bitta}ga`;

  function xabarQ_() {
    const n = B.K.length, a = E_(B.K[0]), R = B.K.filter(id => tilA(E_(id)) === 'ru').length, t = B.tab, tb = R ? `<div class="by-tb" role="radiogroup" aria-label="Xabar tili">${['uz', 'ru'].map(k => `<button type="button" role="radio" aria-checked="${t === k}" data-o="byTil:${k}">${k === 'uz' ? 'O‘zbekcha' : 'Ruscha'}${n > 1 ? `, ${k === 'ru' ? R : n - R} kishi` : ''}</button>`).join('')}</div>` : '';
    const bl = n > 1 && /\[(ismi|ishi|vaqti|manzili)\]/.test(B.matn[t]), sh = B.x.shubha || [], qisq = n > 1 && a ? tol(asl(B.matn[tilA(a)]), a, tilA(a)) : '';
    return `<h3>${n > 1 ? `${n} kishiga xabar` : `${esc(ismK(a))}ga xabar`}</h3>${royx()}${tb}<textarea id="byM" maxlength="900" rows="4" aria-label="Xabar matni">${esc(B.matn[t])}</textarea>${bl ? `<p class="by-i">[ismi] kabi joylarga har kimning o‘ziniki yoziladi. ${esc(ismK(a))}ga shunday boradi: «${esc(qisq.replace(/\s+/g, ' ').slice(0, 90))}${qisq.length > 90 ? '…' : ''}»</p>` : ''}${sh.length ? `<p class="by-s">Matnda siz aytmagan son bor: ${sh.join(', ')}. Tekshirib yuboring</p>` : ''}${chiqN()}${oyoq(n > 1 ? `${n} kishiga yuborish` : 'Yuborish', 'byH', `Boshiga «${S.nom} HR xodimidan xabar» deb yoziladi`, B.matn[t].trim().length < 3)}`;
  }
  // Topshiriq: Laylo nima so'rashi oldindan ko'rinadi, har savolni o'zgartirsa bo'ladi. Bir marta tasdiqlanadi, qolganini o'zi qiladi
  const IX_ = I('<path d="M12 6v12M6 12h12"/>', 2);
  function topQ_() {
    const T = B.top, n = B.K.length, a = E_(B.K[0]), R = B.K.filter(id => tilA(E_(id)) === 'ru').length, toza = T.Q.filter(x => x.q.trim().length > 4).length, z = zk(a), p = z.ai?.baho, kam = T.baho && toza < 3, ozg = T.baho && p && izQ(T) !== izQ(p) ? L(S.ariza).filter(x => x.rek?.bal?.tp === p.id).length : 0, k_ = n > 1 ? `${n} kishi` : '', tun = tunda();
    const tab_ = `<div class="by-tb" role="radiogroup" aria-label="Topshiriq turi">${[[1, '100 ballda baholash'], [0, 'Alohida savollar']].map(([k, m]) => `<button type="button" role="radio" aria-checked="${!!T.baho === !!k}" data-o="byTb:${k}">${m}</button>`).join('')}</div>`;
    const boh = T.baho ? `<p class="by-i">${esc(lavN(z))} vakansiyasidagi hamma nomzodga shu savollar beriladi, shuning uchun ballarini solishtirsa bo‘ladi. Rezyumesi ${T.taj ? 40 : 20} ball, javoblari ${T.taj ? 60 : 80} ball</p>` : '', taj = T.baho ? `<div class="by-kl"><p><b>Tajribasi ham ballga qo‘shilsin</b><small>${T.taj ? 'Shu ishda ishlagan odam ko‘proq ball oladi' : 'O‘zingiz o‘rgatsangiz, o‘chiq tursin: tajribasiz odam ball yo‘qotmaydi'}</small></p><button type="button" class="a-kal" role="switch" aria-checked="${!!T.taj}" aria-label="Tajribasi ham ballga qo‘shilsin" data-o="byTj"><i></i></button></div>` : '';
    return `<h3>${T.baho ? n > 1 ? `Laylo ${n} kishini baholaydi` : `Laylo ${esc(ismK(a))}ni baholaydi` : n > 1 ? `Laylo ${n} kishidan bilib oladi` : `Laylo ${esc(ismK(a))}dan bilib oladi`}</h3>${royx()}${tab_}${boh}<ol class="by-q">${T.Q.map((x, i) => `<li><div><b>${esc(x.nom || 'Savol')}</b>${x.til ? `<small>${esc(TILN[x.til.toLowerCase()] || `${x.til} tilida`)} beriladi</small>` : ''}<button type="button" class="by-ov" data-o="byQo:${i}" aria-pressed="${!!x.ov}" title="Bosib almashtiring">${x.ov ? IC.mik : ''}${x.ov ? 'Ovozli javob' : 'Yozma javob'}</button></div><textarea data-tq="${i}" rows="1" maxlength="400" aria-label="${i + 1}-savol" placeholder="Savolingiz">${esc(x.q)}</textarea>${x.mz ? `<p class="by-mz">Yaxshi javob: ${esc(kich(x.mz))}</p>` : ''}${T.Q.length > 1 ? `<button type="button" class="ib" data-o="byQx:${i}" aria-label="${i + 1}-savolni olib tashlash" title="Olib tashlash">${IC.x}</button>` : ''}</li>`).join('')}</ol>${T.Q.length < 6 ? `<button type="button" class="by-y by-qq" data-o="byQq">${IX_}Savol qo‘shish</button>` : ''}${taj}${kam ? '<p class="by-s">Baholash uchun kamida 3 ta savol kerak</p>' : ''}${ozg ? `<p class="by-s">Savollar o‘zgardi. Oldin baholangan ${ozg} kishining bali yangilari bilan solishtirilmaydi</p>` : ''}${T.izoh ? `<p class="by-s">${esc(T.izoh)}</p>` : ''}${R ? `<p class="by-i">${n > 1 ? `${R} kishiga` : 'Unga'} savollar ruscha boradi</p>` : ''}${chiqN()}${tun ? `<footer><button type="button" class="by-b" data-o="byH" ${!toza || kam ? 'disabled' : ''}>Ertalab 9:00 da boshlash</button><button type="button" class="by-b ik" data-o="byH:hozir" ${!toza || kam ? 'disabled' : ''}>Hozir yozish</button><small>Kech bo‘ldi, nomzod uxlayotgan bo‘lishi mumkin</small></footer>` : oyoq(k_ ? `${k_}da boshlash` : 'Boshlash', 'byH', `Laylo savollarni bittadan beradi. ${T.baho ? '' : 'Har javobiga 10 balldan baho qo‘yadi. '}${T.Q.some(x => x.ov) ? 'Ovozini o‘zingiz ham eshitasiz' : 'Mavhum javobni aniqlashtiradi'}`, !toza || kam)}`;
  }
  const tunda = () => { const h = new Date(S.hozir + M.TZ).getUTCHours(); return h < 9 || h >= 21; }, izQ = T => JSON.stringify([T.taj ? 1 : 0, ...T.Q.filter(x => x.q.trim()).map(x => [x.q.trim(), x.ov ? 1 : 0, x.til || ''])]);
  /** 100 ballik baho: vakansiyaning savollari bir marta tuzilib tasdiqlanadi, keyin shu oynada tayyor chiqadi */
  const kes20 = () => { for (const id of B.K.splice(20)) B.chiq.push([id, 'Bir martada 20 kishi. Shularga topshirgach, yana buyruq bering']); };
  function bahoY(text = '') {
    B.K0 ||= [B.K.slice(), B.chiq.slice()]; const N = {}; for (const id of B.K) N[E_(id).z] = (N[E_(id).z] || 0) + 1; const z = S.zakaz[Object.entries(N).sort((p, q) => q[1] - p[1])[0]?.[0]], p = z?.ai?.baho; if (!z) return chizB();
    B.K = B.K.filter(id => { const a = E_(id), s = a.z !== z.id ? 'Boshqa vakansiyaga yozgan, alohida baholanadi' : p && a.rek?.bal?.tp === p.id ? `Shu savollar bilan baholangan, ${a.rek.bal.b} ball` : ''; if (s) B.chiq.push([id, s]); return !s; }); kes20();
    if (!B.K.length) return chizB(); if (!p) { B.top = null; return void rejaY(text || '100 ballda baholash', [], 1); }
    B.top = { baho: 1, nom: '100 ballik baho', matn: '100 ballda baholash', Q: p.Q.map(x => ({ ...x })), taj: p.taj }; chizB(); fokus();
  }
  const TILN = { rus: 'rus tilida', ingliz: 'ingliz tilida', ozbek: 'o‘zbek tilida' };
  /** Savollarni Laylo tuzadi. oldin — ekrandagi savollar: HR ularni o'zgartirishni so'radi */
  async function rejaY(text, oldin = [], bah = 0) {
    const b = B, e = $('#qkI'); b.ish = 2; if (e) e.disabled = true; chizB();
    try { const r = await sorov('POST', '/api/hr/topshiriq/reja', { ids: b.K, text, oldin, ...(bah ? { baho: 1 } : {}) }); if (B !== b || !$('#byN')) return; b.top = { ...r, ...(bah ? { baho: 1, nom: '100 ballik baho', taj: b.top ? b.top.taj : zk(E_(b.K[0])).taj > 0 ? 1 : 0 } : {}), matn: oldin.length ? `${b.top.matn}. ${text}`.slice(0, 800) : text }; if (e) e.value = ''; } catch (er) { if (!er.chiq) ayt(er.message, false, true); if (B === b && !b.top) b.x = null; } finally { b.ish = 0; if (e) e.disabled = false; if (B === b) { chizB(); fokus(); } }
  }
  // Chaqirish: vaqt aytilgan bo'lsa tekshiriladi; band yoki aytilmagan bo'lsa bo'sh vaqtlar chiqadi, hech biri oldindan tanlanmaydi
  const kunB_ = (z, a, k) => { const Q = vSuh(z, a); const V = vKun(k).filter(t => !vXato(Q, t)), h = s => +s.slice(0, 2) * M.SOAT + +s.slice(3, 5) * M.MIN, P = S.ish, I_ = P?.dan && P.gacha ? V.filter(t => t - k >= h(P.dan) && t - k < h(P.gacha)) : V; return I_.length ? I_ : V; };
  const kunlar3 = () => { const P = S.ish?.kun, B0 = M.kunB(S.hozir), V = []; for (let i = 0; i < 14 && V.length < 2; i++) { const k = B0 + i * M.KUN, h = M.hk(k); if (P ? P.includes(h) || P.includes(h || 7) : h) V.push(k); } return V; };
  const kunN = k => ({ 0: 'Bugun', 1: 'Ertaga' }[farq(k)] || HAFTA_[M.hk(k)]) + `, ${M.sana(k)}`;
  function chaqirQ_() {
    const a = E_(B.K[0]) || arz(B.K[0]), z = zk(a), Q = vSuh(z, a), t = B.vaqt, eski = ivV(a), xt = t ? t === eski ? 'Suhbati allaqachon shu vaqtga belgilangan' : vXato(Q, t) : '', qol = B.K.length - 1, kun = kunK(B.x.sana), V = joyV(z), v = V.find(x => x[0] === joyI(z, a));
    const jd = t && !xt && !B.boshqa ? `<div class="by-v"><time>${M.soatT(t)}</time><span>${kunN(M.kunB(t))}</span><button type="button" data-o="byBv">O‘zgartirish</button></div>` : `${t && xt ? `<p class="by-s">${M.soatT(t)}: ${esc(kich(xt))}</p>` : ''}${(kun && !B.kunX ? [kun] : kunlar3()).map(k => { const T_ = kunB_(z, a, k); return `<div class="by-k"><b>${kunN(k)}</b>${T_.length ? `<div>${T_.map(x => `<button type="button" aria-pressed="${t === x}" data-o="byV:${x}">${vS(x)}</button>`).join('')}</div>` : '<p>Bo‘sh vaqt qolmagan</p>'}</div>`; }).join('')}<button type="button" class="by-y" data-o="${kun && !B.kunX ? 'byKx' : `byPl:${a.id}`}">${kun && !B.kunX ? 'Boshqa kunlar' : 'Kun daftarini ochish'}</button>`;
    return `<h3>${eski ? `${esc(ismK(a))} bilan suhbat vaqtini o‘zgartirish` : `${esc(ismK(a))}ni suhbatga chaqirish`}</h3>${qator(a.id)}${eski ? `<p class="by-i">Hozirgi vaqti: ${esc(qachon(eski))}</p>` : ''}${jd}${v ? `<p class="by-i">Manzil: ${esc([v[1], v[2]].filter(Boolean).join(', '))}</p>` : ''}${chiqN()}${oyoq(eski ? 'Vaqtni o‘zgartirish' : 'Chaqirish', 'byH', [krS(a), qol ? `Keyin yana ${qol} kishi` : ''].filter(Boolean).join('. '), !t || !!xt)}`;
  }
  const SRL = { sora: n => n > 1 ? `${n} kishidan so‘rash` : 'So‘rash', bekor: n => n > 1 ? `${n} ta suhbatni bekor qilish` : 'Suhbatni bekor qilish', rad: n => n > 1 ? `${n} kishiga yuborish` : 'Rad javobini yuborish', keldi: n => n > 1 ? `${n} kishi keldi` : 'Ha, keldi', kelmadi: n => n > 1 ? `${n} kishi kelmadi` : 'Ha, kelmadi' };
  const IZ = { sora: 'Bot nomzodga suhbat vaqtini eslatib, kelasizmi deb so‘raydi', bekor: 'Nomzodga suhbat bekor bo‘lgani aytiladi', rad: 'Nomzodga xushmuomala javob boradi', keldi: '', kelmadi: '' };
  function ishQ_() {
    const m = B.x.amal, n = B.K.length, a = E_(B.K[0]), h = { sora: n > 1 ? `${n} kishidan kelishini so‘rash` : `${esc(ismK(a))}dan kelishini so‘rash`, bekor: n > 1 ? `${n} ta suhbatni bekor qilish` : `${esc(ismK(a))} bilan suhbatni bekor qilish`, rad: `${n > 1 ? `${n} kishiga` : `${esc(ismK(a))}ga`} rad javobi`, keldi: n > 1 ? `${n} kishi suhbatga keldimi?` : `${esc(ismK(a))} suhbatga keldimi?`, kelmadi: n > 1 ? `${n} kishi suhbatga kelmadimi?` : `${esc(ismK(a))} suhbatga kelmadimi?` }[m];
    return `<h3>${h}</h3>${royx()}${m === 'rad' ? `<div class="by-tb sb" role="radiogroup" aria-label="Sababi">${['exp', 'req', 'sched', 'salary', 'other'].map(k => `<button type="button" role="radio" aria-checked="${B.sabab === k}" data-o="bySb:${k}">${M.RAD[k]}</button>`).join('')}</div>` : ''}${chiqN()}${oyoq(SRL[m](n), 'byH', IZ[m])}`;
  }
  const nomA = () => { const T_ = L(S.ariza).filter(a => a.b === 'suhbat' && a.iv.at > S.hozir && oz(zk(a)) && !yopT(a)).sort((p, q) => p.iv.at - q.iv.at)[0] || L(S.ariza).filter(a => a.b === 'yangi' && oz(zk(a)) && !yopT(a) && !a.chq).sort((p, q) => q.t.ariza - p.t.ariza)[0]; return T_ ? ismQ(T_) : ''; };
  const namuna = () => { const i = nomA(); return B.ctx && arz(B.ctx) ? ['100 ballda baholab chiq', 'Rus tili darajasini savol berib bilib ol', 'Hujjatlarini olib kelsin deb rasmiy yoz', 'Ertaga 14:00 ga suhbatga chaqir', 'Suhbat vaqti va manzilini eslat'] : ['Yangi arizalarni 100 ballda baholab chiq', 'Ertaga keladiganlarga vaqti va manzilini eslat', 'Ertaga kelishini aytmaganlardan so‘ra', ...(i ? [`${i}ga hujjatlarini olib kelsin deb rasmiy yoz`] : []), 'Kecha kelmaganlarga boshqa kun taklif qilib yoz']; };
  const namQ = s => `<div class="by-n">${s ? `<p>${s}</p>` : ''}${namuna().map(m => `<button type="button" data-o="byN:${esc(m)}">${esc(m)}</button>`).join('')}</div>`;

  function ich() {
    if (B.ish) return '<div class="by-w" role="status"><i></i>' + (B.ish === 2 ? 'Laylo savollarni tuzyapti' : 'AI tayyorlayapti') + '</div>'; const x = B.x; if (!x) return '';
    const yoqN = B.yoq?.length ? `<p class="by-s">${B.yoq.map(esc).join('. ')}</p>` : ''; if (x.amal === 'tushunmadim') return namQ('Tushunmadim. Boshqacha yozib ko‘ring, masalan:');
    if (B.Q.length) return yoqN + tanQ(); if (!B.kim) return guruhQ();
    if (!B.K.length) return `${yoqN || (B.chiq.length ? '' : '<p class="by-s">Mos odam topilmadi</p>')}${chiqN()}${x.kim?.guruh ? guruhQ() : ''}`;
    return yoqN + (x.amal === 'topshiriq' ? B.top ? topQ_() : '' : x.amal === 'xabar' ? xabarQ_() : x.amal === 'chaqir' ? chaqirQ_() : ishQ_());
  }
  const fokus = () => { const e = $('#qkI'); e?.focus({ preventScroll: true }); };
  function chizB() { const e = $('#byN'); if (!e || !B) return; const y = e.scrollTop; e.innerHTML = ich(); e.scrollTop = y; const c = $('#byC'), a = !(B.x && B.x.amal !== 'tushunmadim' && (B.K.length || B.Q.length)) && B.ctx && arz(B.ctx); c.innerHTML = a ? `<span>${yuz(a)}${esc(ismK(a))} haqida</span><button type="button" class="ib" data-o="byCx" aria-label="Bu nomzoddan boshqa haqida">${IC.x}</button>` : ''; c.hidden = !a; const i = $('#qkI'); i.placeholder = !bor() ? 'Ism, telefon yoki filial' : B.top && B.x?.amal === 'topshiriq' ? 'Savollarni o‘zgartirish: masalan, soddaroq qil' : B.x?.amal === 'xabar' && B.K.length && !B.Q.length ? 'Matnni o‘zgartirish: masalan, qisqaroq qil' : a ? `${ismK(a)}ga nima qilamiz?` : 'Ism yoki AI’ga buyruq yozing'; olch(); royxatQ(); }
  const olch = () => { const e = $('#byM'); if (e) { e.style.height = 'auto'; e.style.height = Math.min(230, e.scrollHeight + 2) + 'px'; } for (const t of $$('.by-q textarea')) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; } };
  // Yozilayotganda: ism bo'lsa odamlar chiqadi, gap bo'lsa birinchi qatorda AI turadi (Enter birinchisini bosadi)
  function royxatQ() {
    const e = $('#qkQ'), q = $('#qkI')?.value.trim() || ''; if (!e || !B) return; if (B.ish) { e.innerHTML = ''; return; } const A = q.length > 3 && bor() ? `<button type="button" class="pk by-a" data-o="byY"><i class="ro">${AIB}</i><span><b>${B.x && B.K?.length ? 'Shunday o‘zgartirish' : 'AI’ga topshirish'}</b><small>${esc(q)}</small></span></button>` : '';
    if (B.x) { e.innerHTML = A; return; } if (!q && bor()) { e.innerHTML = namQ(); return; } qkN0(q); const top = e.querySelector('.pk'); if (!A) return; if (!top) e.innerHTML = A; else e.insertAdjacentHTML(q.split(/\s+/).length > 2 ? 'afterbegin' : 'beforeend', A);
  }
  const AIB = I('<path d="M5 7l4.500 5L5 17M12.500 17H19"/>', 2);

  function och(matn = '', ctx = '') {
    const c = ctx || st.ochiq || st.tan || ''; if (st.ochiq) st.ochiq = ''; B = { ctx: c && arz(c) && !(st.yol[0] === 'ai' && !ctx && !c) ? c : '', x: null, K: [], Q: [], yoq: [], chiq: [], ish: 0 };
    oyna(`<label class="qk">${IC.qid}<input id="qkI" autocomplete="off" maxlength="800" aria-label="Qidirish yoki AI’ga buyruq" autofocus></label><div id="byC" hidden></div><div id="byN" aria-live="polite"></div><div id="qkQ"></div>`, 'qo byr');
    st.qay = () => { if (!B || !$('#byN')) return; for (const k of ['K']) B[k] = B[k].filter(id => arz(id)); if (document.activeElement?.id === 'byM' || document.activeElement?.dataset?.tq || B.ish) return; chizB(); }; $('#qkI').value = matn; chizB(); fokus();
  }
  async function yubor() {
    const e = $('#qkI'), text = e.value.trim(), b = B; if (text.length < 4 || b.ish) return; if (b.top && b.x?.amal === 'topshiriq' && b.K.length) return rejaY(text, b.top.Q.filter(x => x.q.trim()), b.top.baho); b.buyT = text; const eski = b.x?.amal === 'xabar' ? b.K.slice() : [], oldin = eski.length ? asl(b.matn[b.tab]) : ''; b.ish = 1; e.disabled = true; chizB();
    try {
      const x = await sorov('POST', '/api/hr/rek/buyruq', { text, ochiq: !!(b.ctx && arz(b.ctx)) || eski.length === 1, oldin }); if (B !== b || !$('#byN')) return; b.ish = 0; e.disabled = false; e.value = ''; qabul(x, eski, text);
    } catch (er) { b.ish = 0; e.disabled = false; if (B === b) { chizB(); fokus(); } if (!er.chiq) ayt(er.message, false, true); }
  }
  /** AI tushungan ish: sozlama bo'lsa AI bo'limiga, odam haqida bo'lsa shu oynada kartasi chiqadi */
  function qabul(x, eski = [], text = '') {
    if (!x.kim && x.amal !== 'tushunmadim') { yopO(1); $('#ov').hidden || yopO(); return AI.qabul(x); }
    Object.assign(B, { x, kop: 0, tanK: 0, boshqa: 0, kunX: 0, sabab: x.sabab || 'other', top: null, tl: null, K0: null, vaqt: x.kim && x.sana && x.soat ? Date.parse(`${x.sana}T${x.soat}:00+05:00`) : 0, matn: null }); if (x.amal === 'tushunmadim') { $('#qkI').value = text; chizB(); return fokus(); }
    if (text) B.buyT ||= text; top_(x, eski); tayyor();
  }
  function tayyor() {
    const x = B.x; if (!B.Q.length && B.K.length) {
      if (x.amal === 'odam') { if (B.K.length === 1) return O_.topA(B.K[0]); B.Q = [{ nom: 'nomzod', ids: B.K }]; B.K = []; }
      if (x.amal === 'xabar') { B.K = B.K.slice(0, 30); matnQ(); }
      if (x.amal === 'topshiriq') { if (x.ball) return bahoY(); kes20(); return void rejaY(B.buyT || $('#qkI').value.trim()); }
      if (x.amal === 'chaqir') { const a = arz(B.K[0]), e = ivV(a); if (!x.sana && x.soat && e) B.vaqt = M.kunB(e) + (+x.soat.slice(0, 2) * 60 + +x.soat.slice(3)) * M.MIN; }
    }
    chizB(); fokus();
  }
  const keyin = () => { const q = B.x.qoldi, id = B.K[0]; if (B.x.amal === 'chaqir' && B.K.length > 1) { B.K.shift(); B.vaqt = 0; B.boshqa = 0; return chizB(); } if (q) return och(q, id); yopO(1); if (!$('#ov').hidden) yopO(); };
  const kopY = (Q, f) => async () => { const X_ = []; for (const a of Q) try { await f(a)(); } catch (e) { if (e.chiq) throw e; X_.push([a, e.message]); } if (X_.length) throw Error(X_.length === 1 && Q.length === 1 ? X_[0][1] : `${X_.length} kishida bajarilmadi. ${ismi(X_[0][0])}: ${X_[0][1]}`); };
  function bajar(qach) {
    const m = B.x.amal, Q = B.K.map(id => arz(id)).filter(Boolean), n = Q.length, a = Q[0]; if (!n) return;
    if (m === 'xabar') { const items = Q.map(a => ({ z: a.z, n: a.n, m: matnA(a) })), nom = Object.fromEntries(Q.map(a => [a.n, ismK(a)])); if (items.some(x => x.m.length < 3)) return ayt('Xabar matnini yozing', false, true); if (!qilKop([], `${nK(n, ismK(a))} xabar yuboriladi`, async () => { const r = await sorov('POST', '/api/hr/xabar', { items }); if (r.xato.length) throw Error(n === 1 ? r.xato[0].m : `${r.xato.length} kishiga xabar ketmadi. ${nom[r.xato[0].n] || ''}: ${r.xato[0].m}`); }, KUTKN(n))) return; return keyin(); }
    if (m === 'topshiriq') { const T = B.top, Q_ = T.Q.map(x => ({ ...x, q: x.q.trim() })).filter(x => x.q.length > 4), ids = Q.map(a => a.id), nom = Object.fromEntries(Q.map(a => [a.n, ismK(a)])); if (!Q_.length) return ayt('Savollarni yozing', false, true); const ert = tunda() && qach !== 'hozir' ? 'ertalab 9:00 da ' : ''; if (!qilKop([], `Laylo ${ert}${n > 1 ? `${n} kishiga` : `${ismK(a)}ga`} yozadi`, async () => { const r = await sorov('POST', '/api/hr/topshiriq', { ids, text: T.matn, nom: T.nom, Q: Q_, ...(T.baho ? { baho: 1, taj: T.taj ? 1 : 0 } : {}), ...(qach === 'hozir' ? { hozir: 1 } : {}) }); if (r.ok && n === 1) AI.kor(ids[0]); if (r.xato.length) throw Error(n === 1 ? r.xato[0].m : `${r.xato.length} kishi bilan boshlanmadi. ${nom[r.xato[0].n] || ''}: ${r.xato[0].m}`); }, KUTKN(n))) return; return keyin(); }
    if (m === 'chaqir') { const t = B.vaqt; if (!t || t === ivV(a) || vXato(vSuh(zk(a), a), t)) return chizB(); if (M.tolov(S, a) && S.kredit < 1) { yopO(1); if (!$('#ov').hidden) yopO(); return O_.kredit('yoq'); } O_.chaqirT(`${a.id}:${t}`); return keyin(); }
    if (m === 'rad') { const k = B.sabab, items = Q.map(a => [a.z, a.n]); if (n === 1) { qil('rad', { a: a.id, sabab: k }, `${ismK(a)}ga javob yuboriladi${krQ(a)}`, Y.rad(a.z, a.n, k)); return keyin(); } qilKop(Q.map(a => ['rad', { a: a.id, sabab: k }]), `${n} kishiga javob yuboriladi`, async () => { const r = await sorov('POST', '/api/hr/bulk', { act: 'rad', items, reason: k }); if (r.xato.length) throw Error(`${r.xato.length} kishida bajarilmadi. ${r.xato[0].m}`); }, KUTKN(n)); return keyin(); }
    if (m === 'sora') { qilKop(Q.map(a => ['sora', { a: a.id }]), n > 1 ? `${n} kishidan so‘raladi` : `${ismK(a)}dan so‘raladi`, Y.sora(Q.map(a => [a.z, a.n])), KUTKN(n)); return keyin(); }
    if (n === 1) { m === 'bekor' ? O_.ivBek(a.id) : O_.natija(`${m === 'keldi' ? 1 : 0}:${a.id}`); return keyin(); }
    qilKop(Q.map(a => m === 'bekor' ? ['ivBek', { a: a.id }] : ['natija', { a: a.id, keldi: m === 'keldi' }]), m === 'bekor' ? `${n} ta suhbat bekor bo‘ldi` : `${n} kishi ${m === 'keldi' ? 'keldi' : 'kelmadi'}`, kopY(Q, a => (m === 'bekor' ? Y.ivBek : Y[m])(a.z, a.n)), KUTKN(n)); keyin();
  }

  const qkN0 = qkN; qkN = () => royxatQ(); qidir = och;
  Object.assign(O_, {
    qidir: () => och(), buyA: id => och('', id), byY: yubor, byH: bajar, byN: m => { const e = $('#qkI'); e.value = m; if (B.x?.amal === 'tushunmadim') B.x = null; chizB(); yubor(); },
    byGr: g => { B.x.kim = { ism: [], ochiq: false, guruh: g, kun: '' }; $('#qkI').value = ''; top_(B.x, []); tayyor(); }, byX: id => { B.K = B.K.filter(x => x !== id); if (B.x.amal === 'xabar' && B.K.length === 1) matnQ(); chizB(); },
    byTj: () => { B.top.taj = B.top.taj ? 0 : 1; chizB(); }, byTb: k => { k = +k; if (!!B.top.baho === !!k) return; B.tl = { ...(B.tl || {}), [k ? 0 : 1]: [B.top, B.K, B.chiq] }; const e = B.tl[k]; if (e) { [B.top, B.K, B.chiq] = e; return chizB(); } if (k) return bahoY(); if (B.K0) [B.K, B.chiq] = [B.K0[0].slice(), B.K0[1].slice()], kes20(); B.top = { nom: 'Savollar', matn: 'Savollar', Q: [{ nom: '', q: '', ru: '', til: '', ov: 0 }] }; chizB(); $('.by-q textarea')?.focus(); },
    byQx: i => { B.top.Q.splice(+i, 1); chizB(); }, byQo: i => { const x = B.top.Q[+i]; x.ov = x.ov ? 0 : 1; chizB(); }, byQq: () => { B.top.Q.push({ nom: '', q: '', ru: '', til: '', ov: B.top.Q.length && B.top.Q.every(x => x.ov) ? 1 : 0 }); chizB(); $$('.by-q textarea').pop()?.focus(); }, byKop: () => { B.kop = 1; chizB(); }, byTk: () => { B.tanK = 1; chizB(); }, byCx: () => { B.ctx = ''; chizB(); fokus(); },
    byT: id => { if (B.x.amal === 'odam') return O_.topA(id); B.Q.shift(); const a = E_(id), s = ne(a, B.x.amal) || (B.x.amal === 'xabar' ? kamT(a, B.x) : ''); s ? B.chiq.push([id, s]) : B.K.includes(id) || B.K.push(id); B.tanK = 0; tayyor(); },
    byTil: t => { B.tab = t; chizB(); }, bySb: k => { B.sabab = k; chizB(); }, byV: t => { B.vaqt = +t; B.boshqa = 1; chizB(); }, byBv: () => { B.boshqa = 1; chizB(); }, byKx: () => { B.kunX = 1; chizB(); }, byPl: id => { yopO(1); if (!$('#ov').hidden) yopO(); O_.chaqir(id); }
  });
  addEventListener('input', e => { const tq = e.target.dataset?.tq; if (tq && B?.top) { const x = B.top.Q[+tq]; x.q = e.target.value; x.ru = ''; if (x.mz) { x.mz = ''; e.target.parentNode.querySelector('.by-mz')?.remove(); } olch(); const kam = B.top.Q.filter(x => x.q.trim().length > 4).length < (B.top.baho ? 3 : 1); for (const b of $$('.byr .by-b')) b.disabled = kam; return; } if (e.target.id === 'byM') { B.matn[B.tab] = e.target.value; olch(); const b = $('.byr .by-b'); if (b) b.disabled = e.target.value.trim().length < 3; } });
  /** Tugmadan: shu odamlarni baholash */
  function bahola(ids) { och('', ''); Object.assign(B, { x: { amal: 'topshiriq', kim: { ism: [] }, z: [] }, kim: 1 }); for (const id of ids) { const a = E_(id), s = a && ne(a, 'topshiriq'); if (a) s ? B.chiq.push([id, s]) : B.K.push(id); } B.K.length ? bahoY() : chizB(); }
  return { och, bahola, qabul: (x, text) => { och('', ''); qabul(x, [], text); }, oxsh, tov };
})();
