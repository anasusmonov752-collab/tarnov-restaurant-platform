// Panel xaritasi: tashqi plitka (protobuf) to'g'ri ochiladimi, begona joy so'ralmaydimi, xizmat yiqilsa nima bo'ladi. Internetsiz.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('zlib');

// ── Kichik MVT yozuvchi: test o'z plitkasini yasaydi ──
const vi = n => { const o = []; do { o.push((n % 128) | (n >= 128 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return Buffer.from(o); };
const bay = (n, b) => Buffer.concat([vi(n << 3 | 2), vi(b.length), b]), son = (n, x) => Buffer.concat([vi(n << 3), vi(x)]), zz = n => (n < 0 ? -2 * n - 1 : 2 * n);
const yol = (P, yop) => { let x = 0, y = 0; const c = [vi(9)]; P.forEach(([a, b], i) => { if (i === 1) c.push(vi((P.length - 1) << 3 | 2)); c.push(vi(zz(a - x)), vi(zz(b - y))); x = a; y = b; }); if (yop) c.push(vi(15)); return Buffer.concat(c); };
const qatlam = (nom, F) => { const K = [...new Set(F.map(f => f.sinf))]; return bay(3, Buffer.concat([son(15, 2), bay(1, Buffer.from(nom)), ...F.map(f => bay(2, Buffer.concat([bay(2, Buffer.concat([vi(0), vi(K.indexOf(f.sinf))])), son(3, f.tur), bay(4, yol(f.P, f.tur === 3))]))), bay(3, Buffer.from('class')), ...K.map(k => bay(4, bay(1, Buffer.from(k)))), son(5, 4096)])); };
const PLITKA = Buffer.concat([
  qatlam('transportation', [{ sinf: 'primary', tur: 2, P: [[0, 0], [2048, 400], [4096, 4096]] }, { sinf: 'rail', tur: 2, P: [[0, 0], [4096, 0]] }]),
  qatlam('building', [{ sinf: 'uy', tur: 3, P: [[400, 400], [800, 400], [800, 800], [400, 800]] }]),
  qatlam('poi', [{ sinf: 'cafe', tur: 1, P: [[10, 10]] }])]);

const asl = global.fetch; let yiqil = false, soni = 0;
global.fetch = async u => { if (yiqil) throw new Error('tarmoq yo\'q'); if (/\/planet$/.test(u)) return { ok: true, json: async () => ({ tiles: ['https://t/{z}/{x}/{y}.pbf'] }) }; soni++; return { ok: true, arrayBuffer: async () => PLITKA.buffer.slice(PLITKA.byteOffset, PLITKA.byteOffset + PLITKA.length) }; };
after(() => { global.fetch = asl; });
const X = require('../src/services/xarita');

test('plitka ochiladi: ko\'cha sinfi bo\'yicha, temir yo\'l tashlanadi, uylar faqat yaqinda', () => {
  const r = X.chizma(PLITKA, 14); assert.deepEqual(Object.keys(r.y), ['2']); assert.equal(r.y[2].length, 1);
  assert.deepEqual(r.y[2][0].slice(0, 2), [0, 0]); assert.equal(r.y[2][0].filter((_, i) => i % 2 === 0).reduce((a, b) => a + b), 1024, 'oxirgi nuqta plitka chetida');
  assert.equal(r.u.length, 1); assert.equal(X.chizma(PLITKA, 12).u.length, 0);
});
test('begona joy so\'ralmaydi: faqat O\'zbekiston, 6–14-masshtab, butun son', () => {
  assert.equal(X.togri(14, 11349, 6128), true); assert.equal(X.togri(14, 8192, 5461), false); assert.equal(X.togri(15, 22698, 12256), false);
  for (const q of [[14, -1, 5], [14, 1.5, 5], [NaN, 1, 1], [6, 64, 3]]) assert.equal(X.togri(...q), false);
});
test('bir plitka bir marta yuklanadi; yiqilgan yuklash eslab qolinmaydi', async () => {
  const [a, b] = await Promise.all([X.plitka(14, 1, 1), X.plitka(14, 1, 1)]); assert.equal(soni, 1); assert.equal(a, b);
  assert.equal(JSON.parse(zlib.gunzipSync(a)).u.length, 1);
  yiqil = true; await assert.rejects(X.plitka(14, 2, 2)); yiqil = false; assert.ok((await X.plitka(14, 2, 2)).length);
});
