// ── NOMZOD REZYUMESI PDF ────────────────────────────────────
// Bitta A4 varaq (sig'masa, davomi keyingi betda). Matn haqiqiy matn: nusxa olinadi, qidiriladi. Ma'lumot panel ko'radigan
// personOf'dan: telefoni yopiq bo'lsa, PDF'da ham yo'q. Bo'sh maydon yozilmaydi: rezyume «Aytmagan»lar ro'yxatiga aylanmasin.
const path = require('path');
const PDF = require('pdfkit');
const F = n => path.join(__dirname, '..', 'assets', 'fonts', `Inter-${n}.ttf`);
const SM = { kun: 'Kunduzgi', kech: 'Kechki', iki: 'Farqi yo‘q' }, TAL = { kun: 'Kunduzgi talaba', kech: 'Kechki talaba', sirt: 'Sirtqi talaba', yoq: 'O‘qimaydi' };
const CHIQ = { now: 'Ertagayoq', week: 'Shu hafta', later: 'Ikki haftada' };
const oyT = m => [m >= 12 && `${Math.floor(m / 12)} yil`, m % 12 && `${m % 12} oy`].filter(Boolean).join(' ');
const bos = s => s.charAt(0).toUpperCase() + s.slice(1), tel = t => `+998 ${t.slice(0, 2)} ${t.slice(2, 5)} ${t.slice(5, 7)} ${t.slice(7)}`;
const OK = new Set(['jpeg', 'jpg', 'png']);

/** @param {{n:object, lavozim:string, photo:string, kompaniya:string, savollar:Array}} x  n — personOf natijasi */
function yasa({ n, lavozim = '', photo = '', savollar = [] }) {
  const d = new PDF({ size: 'A4', margins: { top: 48, bottom: 56, left: 52, right: 52 }, bufferPages: true, info: { Title: `${n.ism || 'Nomzod'} — rezyume`, Author: 'TalentHub' } });
  d.registerFont('r', F('Regular')); d.registerFont('s', F('SemiBold')); d.registerFont('b', F('Bold'));
  const X = 52, W = d.page.width - 104, SI = '#160F33', KU = '#5F5880', BI = '#4A22BF', CH = '#DDD6EE';
  const joy = h => { if (d.y + h > d.page.height - 62) d.addPage(); };
  // Bosh qism: ism, lavozim, aloqa; o'ngda surati
  const m = /^data:image\/([a-z+]+);base64,(.+)$/i.exec(photo || ''); let rasm = false;
  const RW = 112, RH = 136;
  if (m && OK.has(m[1].toLowerCase())) try { d.save(); d.roundedRect(X + W - RW, 48, RW, RH, 10).clip(); d.image(Buffer.from(m[2], 'base64'), X + W - RW, 48, { cover: [RW, RH], align: 'center', valign: 'top' }); rasm = true; } catch { /* buzuq rasm rezyumeni to'xtatmaydi */ } finally { d.restore(); }
  const BW = rasm ? W - RW - 26 : W;
  d.font('b').fontSize(27).fillColor(SI).text(n.ism || 'Nomzod', X, 48, { width: BW, lineGap: -2 });
  d.moveDown(.25).font('s').fontSize(13).fillColor(BI).text(lavozim, { width: BW });
  d.moveDown(.55).font('r').fontSize(11.5).fillColor(SI).text([n.yosh && `${n.yosh} yosh`, n.tuman, TAL[n.talaba]].filter(Boolean).join(', '), { width: BW });
  d.moveDown(.3).font(n.tel ? 's' : 'r').fontSize(11.5).fillColor(n.tel ? SI : KU).text(n.tel ? tel(n.tel) : 'Aloqa TalentHub orqali', { width: BW });
  d.y = Math.max(d.y + 20, rasm ? 48 + RH + 22 : 0);
  // Shartlari: uch ustun
  const Q = [['Maosh', n.maosh ? `${String(n.maosh).replace('.', ',')} mln so‘m` : 'Kelishiladi'], ['Ish vaqti', SM[n.sm]], ['Ishga chiqishi', CHIQ[n.chiq]], ['Tillar', n.til.length ? bos(n.til.join(', ').toLowerCase()) : ''], ['Tibbiy daftarcha', n.san === 'yes' ? 'Bor' : n.san === 'expired' ? 'Muddati o‘tgan' : n.san === 'no' ? 'Yo‘q' : '']].filter(q => q[1]);
  const kw = W / 3; d.moveTo(X, d.y).lineTo(X + W, d.y).lineWidth(1).strokeColor(CH).stroke(); d.y += 14;
  for (let i = 0; i < Q.length; i += 3) {
    const y = d.y; let past = y;
    Q.slice(i, i + 3).forEach(([k, v], j) => { d.font('r').fontSize(9.5).fillColor(KU).text(k, X + j * kw, y, { width: kw - 12 }); d.font('s').fontSize(12).fillColor(SI).text(v, X + j * kw, d.y + 1, { width: kw - 12 }); past = Math.max(past, d.y); });
    d.y = past + 11;
  }
  const bolim = t => { joy(64); d.y += 10; d.font('b').fontSize(14).fillColor(SI).text(t, X, d.y, { width: W }); d.y += 7; };
  // Tajriba: eng oxirgisi tepada (nomzod kiritgan tartib)
  bolim('Ish tajribasi');
  if (!n.ish.length) d.font('r').fontSize(11.5).fillColor(KU).text('Hali ishlamagan', X, d.y, { width: W });
  for (const j of n.ish) {
    joy(46); const y = d.y, mud = j.oy ? oyT(j.oy) : j.t || '';
    d.font('s').fontSize(11.5).fillColor(KU).text(mud, X + W - 130, y, { width: 130, align: 'right' }); const y2 = d.y;
    d.font('s').fontSize(12.5).fillColor(SI).text(bos(j.lav || 'Ish'), X, y, { width: W - 146 });
    const ost = [j.joy, j.end === 'now' ? 'hozir ham ishlaydi' : /^\d{4}$/.test(j.end || '') ? `${j.end}-yilgacha` : ''].filter(Boolean).join(', ');
    if (ost) d.font('r').fontSize(11).fillColor(KU).text(ost, X, d.y + 1, { width: W - 146 });
    if (j.vaz) d.font('r').fontSize(10.5).fillColor(SI).text(j.vaz, X, d.y + 3, { width: W, lineGap: 2 });
    d.y = Math.max(d.y, y2) + 10;
  }
  if (n.kon.length) { bolim('Ko‘nikmalari'); d.font('r').fontSize(11.5).fillColor(SI).text(bos(n.kon.join(', ')), X, d.y, { width: W, lineGap: 3 }); d.y += 6; }
  if (n.oqi) { bolim('Ma’lumoti'); d.font('r').fontSize(11.5).fillColor(SI).text(n.oqi, X, d.y, { width: W, lineGap: 2 }); d.y += 6; }
  if (n.haq) { bolim('O‘zi haqida'); d.font('r').fontSize(11.5).fillColor(SI).text(n.haq, X, d.y, { width: W, lineGap: 3 }); d.y += 6; }
  const SJ = [...n.qosh, ...savollar];
  if (SJ.length) { bolim('Savol va javoblar'); for (const s of SJ) { joy(44); d.font('r').fontSize(10.5).fillColor(KU).text(s.q, X, d.y, { width: W }); d.font('s').fontSize(11.5).fillColor(SI).text(s.a, X, d.y + 1, { width: W, lineGap: 2 }); d.y += 9; } }
  // Pastki qator har betda
  const r = d.bufferedPageRange(), sana = new Date(Date.now() + 5 * 36e5), OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  for (let i = 0; i < r.count; i++) {
    d.switchToPage(i); const past = d.page.margins.bottom; d.page.margins.bottom = 0;
    d.font('r').fontSize(9).fillColor(KU).text(`TalentHub, ${sana.getUTCFullYear()}-yil ${sana.getUTCDate()}-${OY[sana.getUTCMonth()]}`, X, d.page.height - 38, { width: W / 2, lineBreak: false });
    if (r.count > 1) d.text(`${i + 1} / ${r.count}`, X + W / 2, d.page.height - 38, { width: W / 2, align: 'right', lineBreak: false });
    d.page.margins.bottom = past;
  }
  return d;
}
const bufer = x => new Promise((ok, yoq) => { const d = yasa(x), Q = []; d.on('data', b => Q.push(b)); d.on('end', () => ok(Buffer.concat(Q))); d.on('error', yoq); d.end(); });
module.exports = { bufer };
