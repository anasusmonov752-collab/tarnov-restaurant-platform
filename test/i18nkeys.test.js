// ── Lug'at kalitlari takrorlanmasin (public/js/th-i18n.js) ──
// 2026-12-22: 'cb.secMain' ikki marta yozilgan edi — keyingisi oldingisini jimgina bosib, nomzodning shaxsiy
// ma'lumotlari ustida "Tasdiqlangan ish o'rinlari" sarlavhasi turardi. JS buni xato demaydi.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'public', 'js', 'th-i18n.js');

test('lug\'at: kalit bir tilda bir marta, uz va ru to\'plami bir xil', () => {
  const seen = { uz: {}, ru: {} }, dup = [];
  let sec = 'uz';
  fs.readFileSync(FILE, 'utf8').split(/\r?\n/).forEach((l, i) => {
    if (/^\s*ru:\s*\{/.test(l)) sec = 'ru';
    if (/^\s*uz:\s*\{/.test(l)) sec = 'uz';
    // Satrlar ketma-ket o'qiladi: ortidan ':' kelgani — kalit, qolgani — qiymat
    for (const m of l.matchAll(/'((?:[^'\\]|\\.)*)'(\s*:)?/g)) {
      if (!m[2] || !/^[a-zA-Z]\w*\.[\w.\-]+$/.test(m[1])) continue;
      if (seen[sec][m[1]]) dup.push(`${sec} ${m[1]}: ${seen[sec][m[1]]} va ${i + 1}-qator`);
      else seen[sec][m[1]] = i + 1;
    }
  });
  assert.ok(Object.keys(seen.uz).length > 1500, 'kalitlar o\'qildi');
  assert.deepEqual(dup, []);
  const { D } = require(FILE);
  assert.deepEqual(Object.keys(D.uz).filter(k => D.ru[k] === undefined), [], 'ruscha yo\'q');
  assert.deepEqual(Object.keys(D.ru).filter(k => D.uz[k] === undefined), [], 'o\'zbekcha yo\'q');
});
