// Nomzodlarni saralash (mini app, restoran tomoni; 2026-12-26): tajriba, yosh, til, ish vaqti, o'qishi. Holati miniapp.html dagi CD_F da
const SR = (() => {
  // ══ SARALASH ══ Shartlar HR panelidagi bilan bir xil (public/hr/saralash.js). Ma'lumoti yozilmagan odam jimgina tushib qolmaydi: «Yozilmagan» alohida turadi. Yashash joyi shart emas
  const oy = r => (r.it.fit || {}).mo || 0, jami = c => (+c.experienceYears || 0) * 12 || +c.experienceMonths || 0, ish = c => (c.workHistory || []).length || jami(c), tl = (c, x) => (c.languages || []).some(l => x.test(l)), sm = c => c.shift || '';
  const FG = {
    taj: [r => oy(r) || ish(candOf(r)) || candOf(r).workNone, [['a', r => oy(r) >= 24], ['b', r => oy(r) >= 12 && oy(r) < 24], ['c', r => oy(r) > 0 && oy(r) < 12], ['d', r => ish(candOf(r)) && !oy(r)], ['e', r => candOf(r).workNone && !ish(candOf(r))]]],
    yosh: [r => candOf(r).age, [['a', r => candOf(r).age < 20], ['b', r => candOf(r).age >= 20 && candOf(r).age < 25], ['c', r => candOf(r).age >= 25 && candOf(r).age < 30], ['d', r => candOf(r).age >= 30 && candOf(r).age < 40], ['e', r => candOf(r).age >= 40]]],
    til: [r => (candOf(r).languages || []).length, [['a', r => tl(candOf(r), /rus|рус/i)], ['b', r => tl(candOf(r), /ingliz|англ|english/i)]], 1],
    vaqt: [r => sm(candOf(r)), [['a', r => /kunduzgi|ikkalasi/.test(sm(candOf(r)))], ['b', r => /kechki|ikkalasi/.test(sm(candOf(r)))]], 1],
    tal: [r => eduKey(candOf(r).education), [['a', r => eduKey(candOf(r).education) === 'no'], ['b', r => eduKey(candOf(r).education) === 'evening'], ['c', r => eduKey(candOf(r).education) === 'distance'], ['d', r => eduKey(candOf(r).education) === 'day']]]
  };
  const KL = Object.keys(FG), mosG = (k, q, r) => { if (!q || !q.length) return true; const [bil, V, hamma] = FG[k]; if (!bil(r)) return q.includes('0'); const B = V.filter(v => q.includes(v[0])); return !!B.length && B[hamma ? 'every' : 'some'](v => v[1](r)); };
  const mos = (r, F, siz) => KL.every(k => k === siz || mosG(k, F[k], r)), tanlangan = F => KL.flatMap(k => (F[k] || []).map(v => [k, v])), nomi = (k, v) => t(v === '0' ? 'hm.f0' : `hm.f.${k}.${v}`);
  const teg = (F, k, v) => { const q = F[k] || []; F[k] = q.includes(v) ? q.filter(x => x !== v) : [...q, v]; };
  /** Har shart yonida — shuni qo'shsangiz nechta odam qolishi. Ro'yxatda umuman yo'q shart ko'rsatilmaydi; faqat «Yozilmagan» qolsa, guruh ham */
  function guruhlar(F, R, boshqa) {
    return KL.map(k => { const Q = R.filter(r => boshqa(r) && mos(r, F, k)), f = F[k] || [], hamma = FG[k][2]; let bor = 0;
      const T = [...FG[k][1].map(v => v[0]), '0'].map(v => { const on = f.includes(v), n = Q.filter(r => mosG(k, hamma && v !== '0' && !on ? [...f.filter(x => x !== '0'), v] : [v], r)).length; if (!on && !R.some(r => mosG(k, [v], r))) return ''; if (v !== '0' || on) bor = 1; return `<button type="button" class="${on ? 'on' : ''}" data-cdf="g:${k}:${v}" aria-pressed="${on}"${n || on ? '' : ' disabled'}>${esc(nomi(k, v))}<b>${n}</b></button>`; }).join('');
      return bor ? `<div class="hm-fg"><h3>${esc(t('hm.f.' + k))}</h3><div>${T}</div></div>` : ''; }).join('');
  }
  const YOP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const chiplar = F => { const C = [F.lv ? ['lv', t('cdf.lv')] : 0, F.now ? ['now', t('cdf.now')] : 0, ...tanlangan(F).map(([k, v]) => [`g:${k}:${v}`, v === '0' ? t('hm.f0K', { k: t('hm.f.' + k) }) : nomi(k, v)])].filter(Boolean); return C.length ? `<div class="hm-c">${C.map(([k, l]) => `<button type="button" data-cdf="${k}" aria-label="${esc(t('hm.ol', { x: l }))}">${esc(l)}${YOP}</button>`).join('')}</div>` : ''; };
  return { mos, tanlangan, teg, guruhlar, chiplar };
})();
