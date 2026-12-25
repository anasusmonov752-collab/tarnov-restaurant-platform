// Nomzod oynasi: kitobdagi bilan bir xil ikki bet (chapda portret, o'ngda suhbati, rezyumesi va javob tugmalari). Tor oynada — filial.js dagi bitta varaq.
const kunO = t => Math.max(0, Math.round((M.kunB(S.hozir) - M.kunB(t)) / M.KUN)), jamoN = f => f && f !== 'x' && S.filial[f] ? S.filial[f].nom : '';
// Suhbat haqida bitta qator: qachon, qayerda va nima kutilyapti
function suhB(a, z) {
  const v = a.iv; if (!v || !['suhbat', 'qayta', 'olindi'].includes(a.b)) return ''; const joy = jamoN(v.f) || jamoN(z.f), k = v.at ? kunO(v.at) : 0;
  const [t, s, sor] = a.b === 'olindi' ? [qadam(a, z)[0], '', farq(a.chiqish) <= 0] : v.h === 'taklif' ? ['Suhbat vaqti tanlanmagan', 'Nomzod vaqtni o‘zi tanlaydi', 0] : v.h === 'keldi' ? [`${bos(qachon(v.at))} suhbatga keldi`, k ? `${k} kundan beri qaroringizni kutyapti` : 'Qaroringizni kutyapti', k > 2] : keldiK(a) ? [`Suhbat ${qachon(v.at)} edi`, 'Kelganini belgilang', 1] : a.b === 'qayta' ? [qadam(a, z)[0], '', 0] : [`Suhbat ${qachon(v.at)}`, v.yol === 1 ? 'Yo‘lda' : v.ha ? 'Kelaman degan' : 'Hali javob bermagan', 0];
  return `<div class="kx-s ${sor ? 'sor' : ''}"><b>${esc(t)}</b><small>${esc([s, nbSoz(lavN(z)), joy.replace(/^.*\((.+)\)$/, '$1')].filter(Boolean).join(', '))}</small></div>`;
}
function kartaO(a) {
  const id = a.id, z = zk(a), Q = st.tartib, i = Q.indexOf(id), och = z.holat === 'ochiq', yangi = a.b === 'yangi', asos = amalQ(a, z).replace(/class="b t"/g, 'class="b och"');
  const q = [och && yangi && tug(radN(id), `rad:${id}`, 'och'), a.b === 'rad' && a.qayt && och && tug('Qaytarish', `radQ:${id}`, 'och')].filter(Boolean).join(''), sv = och && odm(a).tg && !['rad', 'chiqdi', 'olindi'].includes(a.b) ? tug('Savol berish', `savol:${id}`, 'jim') : '';
  const yn = (d, t, ic) => `<button type="button" class="ib" data-o="yon:${d}" aria-label="${t}">${ic}</button>`;
  oyna(`<div class="kx"><div class="jbt c">${betCh(a)}</div><div class="jbt o"><nav class="jn">${i >= 0 && Q.length > 1 ? yn(-1, 'Oldingi nomzod', IC.chap) + `<span>${i + 1} / ${Q.length}</span>` + yn(1, 'Keyingi nomzod', IC.ong) : ''}<button type="button" class="ib yo_" data-o="yop" aria-label="Yopish">${IC.x}</button></nav>${suhB(a, z)}<div class="vqi">${betT(a, z)}</div>${asos || q || sv ? `<footer class="kx-f"><div>${asos}${q}</div>${sv}</footer>` : ''}</div></div>`, 'kxo'); st.ochiq = id; korildi(a); kel_(id);
}

// ── Suhbatlar ostidagi ishlar: bitta tanlangan guruh, har odam o'z kartasida, javob shu yerning o'zida ──
const IQN = { qaror: 'Qaror kerak', keldi: 'Keldimi?', jav: 'Javob bermagan', jav1: 'Ertaga keladi, javobi yo‘q', vaqt: 'Vaqt tanlamagan' };
function iqKarta(a, g) {
  const z = zk(a), k = a.iv.at ? kunO(a.iv.at) : 0, joy = jamoN(a.iv.f) || jamoN(z.f), eski = k > 2 && (g === 'qaror' || g === 'keldi');
  const vaq = a.iv.at ? g === 'jav' ? M.soatT(a.iv.at) : bos(qachon(a.iv.at)) : '', holi = g === 'qaror' ? k ? `${k} kundan beri kutyapti` : 'Bugun keldi' : g === 'keldi' ? k ? `${k} kun o‘tdi` : 'Vaqti o‘tdi' : a.iv.yq ? 'Xabar yetib bormadi' : a.iv.kor ? 'Taklifni ko‘rgan' : 'Taklifni ochmagan';
  const tg = g === 'qaror' ? tug('Ishga olish', `ol:${a.id}`, 'o') + tug('Olinmaydi', `rad:${a.id}`, 'och') : g === 'keldi' ? tug('Keldi', `natija:1:${a.id}`, 'o') + tug('Kelmadi', `natija:0:${a.id}`, 'och') : tug('Boshqa vaqt', `chaqir:${a.id}`, 'och');
  return `<li data-k="${a.id}"><button type="button" class="iq-y" data-o="och:${a.id}" aria-label="${esc(ismK(a))}, ma’lumotini ochish">${yuz(a, 1)}</button><div><button type="button" class="iq-i" data-o="och:${a.id}"><b>${esc(ismK(a))}</b><small>${esc([nbSoz(lavN(z)), joy.replace(/^.*\((.+)\)$/, '$1')].filter(Boolean).join(', '))}</small></button><p>${esc(vaq)}<em class="${eski ? 'sor' : ''}">${esc(holi)}</em></p><footer>${tg}</footer></div></li>`;
}
function iqQ(G) {
  if (!G.length) return ''; if (!G.some(g => g[0] === st.iq)) st.iq = G[0][0]; const [g, R] = G.find(x => x[0] === st.iq), s = ['jav', 'jav1', 'vaqt'].includes(g) ? R.filter(a => M.sorasa(S, a)) : [];
  return `<header><nav aria-label="Javob kutayotganlar">${G.map(([k, Q]) => `<button type="button" data-o="iq:${k}" class="${k === g ? 'on' : ''}" aria-pressed="${k === g}">${IQN[k]}<i>${Q.length}</i></button>`).join('')}</nav><span>${s.length ? tug(s.length > 1 ? `${s.length} kishidan yana so‘rash` : 'Yana so‘rash', `sora:${g}`, 'iq-s') : ''}<span class="iq-o"><button type="button" class="ib" data-o="iqS:-1" aria-label="Oldingilari">${IC.chap}</button><button type="button" class="ib" data-o="iqS:1" aria-label="Keyingilari">${IC.ong}</button></span></span></header><ul class="iq-q">${R.map(a => iqKarta(a, g)).join('')}</ul>`;
}
const iqO = () => { const u = $('.iq-q'), o = $('.iq-o'); if (!u) return; o.hidden = u.scrollWidth <= u.clientWidth + 4; const [a, b] = o.children; a.disabled = u.scrollLeft < 4; b.disabled = u.scrollLeft > u.scrollWidth - u.clientWidth - 4; };
Object.assign(O_, { iq: k => { st.iq = k; chiz(); }, iqS: d => { const u = $('.iq-q'), w = u.firstElementChild.offsetWidth + 14; u.scrollBy({ left: d * w * Math.max(1, Math.floor(u.clientWidth / w)), behavior: sekin_ ? 'auto' : 'smooth' }); } });
addEventListener('scroll', e => { if (e.target.classList?.contains('iq-q')) iqO(); }, true);
