// ── NOMZOD KARTASI (2026-12-25) ─────────────────────────────
// Restoran arizalar ro'yxatida ko'radigan karta (miniapp rcHtml tepasi) — anketada, ariza yuborishda va profilda BITTA ko'rinish:
// nomzod o'zini ish beruvchi ko'zi bilan ko'radi. Ism bu yerda YO'Q: restoran uni taklif qilgandan keyin ko'radi.
// Bo'sh joy — uzuq chiziqli va bosiladi (yoq: kalit), shunda nima yetishmayotgani so'zsiz tushunarli. Ko'rinish: css/th-qadam.css (.nk)
const NK = (() => {
  const S = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const YUZ = '<svg class="nk-y" viewBox="0 0 100 124" aria-hidden="true"><path d="M50 22c-14 0-22 10-22 24 0 16 9 29 22 29s22-13 22-29c0-14-8-24-22-24Z"/><path d="M8 124c2-26 18-39 42-39s40 13 42 39"/></svg>';
  const IC = { plus: S('<path d="M12 5v14M5 12h14"/>'), cam: S('<path d="M14.5 4h-5L7.5 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3.5Z"/><circle cx="12" cy="13" r="3.5"/>'),
    gal: S('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-4.5 3 2.5 3.5-3.5L21 17"/>'), ok: S('<path d="M20 6 9 17l-5-5"/>'), nur: S('<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>') };
  const joyQ = s => String(s || '').replace(/^(Toshkent|Ташкент)\s*,?\s*/i, '').replace(/\s*(tumani|район)$/i, '').trim();
  /** Tajriba: anketa javobi (lastJob) yoki profil -> { bor, matn } */
  const tajAnk = w => w === 'none' ? t('rc2.none') : Array.isArray(w) && w.length ? t('qd.taj', { x: I18N.moText(w.reduce((s, x) => s + (+x.mo || { lt6: 3, m6_12: 6, y1_3: 12, y3_5: 36, y5: 60 }[x.dur] || 0), 0) || 1, LANG) }) : '';
  /**
   * d: { rasm, role, lav, taj, yosh, joy, bel:[matn] } — bo'sh maydon ko'rsatilmaydi, yoq[] da bo'lsa «qo'shing» joyi chiqadi.
   * yoq: ['photo','taj','yosh','joy'] ; tur: 'katta' (rasm savoli, yakun)
   */
  function karta(d, { yoq = [], tur = '', uz = '' } = {}) {
    const q = (k, x) => `<button type="button" class="nk-q" data-nk="${k}">${IC.plus}${esc(x)}</button>`;
    const past = [d.yosh ? t('fact.age', { n: d.yosh }) : '', joyQ(d.joy)].filter(Boolean).join(' · ');
    const teg = (d.bel || []).filter(Boolean).slice(0, 3).map(x => `<i>${esc(x)}</i>`).join('') + (yoq.includes('taj') ? q('taj', t('qd.yTaj')) : '') + (yoq.includes('yosh') ? q('yosh', t('qd.yYosh')) : '') + (yoq.includes('joy') ? q('joy', t('qd.yJoy')) : '');
    const ph = d.rasm ? `<img src="${esc(d.rasm)}" alt="">` : YUZ;
    return `<div class="nk ${tur}${d.bor ? ' bor' : ''}">
      ${!d.rasm && yoq.includes('photo') ? `<button type="button" class="nk-p" data-nk="photo">${ph}<em>${IC.cam}${esc(t('qd.yRasm'))}</em></button>` : `<span class="nk-p">${ph}</span>`}
      <span class="nk-t">${d.role ? `<span class="nk-r">${thRoles.neon(d.role)}${esc(d.lav || '')}</span>` : ''}<b>${esc(d.taj || uz || '')}</b>${past ? `<small>${esc(past)}</small>` : ''}${teg ? `<span class="nk-b">${teg}</span>` : ''}</span></div>`;
  }
  return { karta, tajAnk, joyQ, IC, YUZ };
})();
