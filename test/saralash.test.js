// Mini app: nomzodlarni saralash (public/js/th-saralash.js) va «Tajriba yo'q» yozuvi. Ma'lumoti yo'q odam jimgina yo'qolmasin
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const P = path.join(__dirname, '..', 'public'), kod = fs.readFileSync(path.join(P, 'js', 'th-saralash.js'), 'utf8'), html = fs.readFileSync(path.join(P, 'miniapp.html'), 'utf8');
const t = (k, v) => k + (v ? JSON.stringify(v) : ''), esc = s => String(s), candOf = r => r.c, eduKey = e => e || null;
const SR = vm.runInNewContext(kod + '\nSR', { t, esc, candOf, eduKey });
const O = (c, mo) => ({ c, it: { fit: mo == null ? undefined : { mo } } });
const katta = O({ age: 24, languages: ['Rus', "O'zbek"], shift: 'ikkalasi', workHistory: [{ company: 'Kafe' }], education: 'no' }, 30);
const boshqa = O({ age: 33, languages: ["O'zbek"], shift: 'kunduzgi', workHistory: [{ company: "Do'kon" }] }, 0);
const tajsiz = O({ age: 18, workNone: true }, 0), yoq = O({}, 0), rezyumesiz = O({ workHistory: [] }, 30);

test('saralash: tajriba — shu ishdagi muddat, boshqa ish, tajribasiz va yozilmagan alohida', () => {
  const kim = v => [katta, boshqa, tajsiz, yoq, rezyumesiz].filter(r => SR.mos(r, { taj: [v] }));
  assert.deepEqual(kim('a'), [katta, rezyumesiz]);      // muddati ma'lum, ish joyi yozilmagan bo'lsa ham
  assert.deepEqual(kim('d'), [boshqa]); assert.deepEqual(kim('e'), [tajsiz]); assert.deepEqual(kim('0'), [yoq]);
});
test('saralash: bir guruhda ikki shart — biri yetarli; tillarda — hammasi kerak; guruhlararo — hammasi', () => {
  assert.ok(SR.mos(katta, { yosh: ['b', 'd'] }) && SR.mos(boshqa, { yosh: ['b', 'd'] }));
  assert.ok(SR.mos(katta, { til: ['a'] }) && !SR.mos(katta, { til: ['a', 'b'] }));
  assert.ok(SR.mos(katta, { vaqt: ['a', 'b'] }) && !SR.mos(boshqa, { vaqt: ['a', 'b'] }));
  assert.ok(!SR.mos(boshqa, { yosh: ['d'], til: ['a'] })); assert.ok(SR.mos(yoq, {}));
});
test('saralash: shart qo\'shish va olish; tanlangani tepada chiqadi', () => {
  const F = {}; SR.teg(F, 'taj', 'a'); SR.teg(F, 'til', 'a'); assert.equal(SR.tanlangan(F).length, 2); assert.match(SR.chiplar(F), /data-cdf="g:taj:a"/);
  SR.teg(F, 'taj', 'a'); SR.teg(F, 'til', 'a'); assert.equal(SR.tanlangan(F).length, 0); assert.equal(SR.chiplar(F), '');
});
test('saralash: hech kimda yo\'q shart ko\'rsatilmaydi, son to\'g\'ri; yashash joyi shart emas', () => {
  const h = SR.guruhlar({}, [katta, boshqa, tajsiz, yoq], () => true);
  assert.match(h, /data-cdf="g:taj:a"[^>]*>hm\.f\.taj\.a<b>1</); assert.doesNotMatch(h, /g:taj:b"|g:til:b"/); assert.doesNotMatch(h, /g:tal:d/);
  assert.equal(SR.guruhlar({}, [yoq], () => true), ''); assert.doesNotMatch(kod, /location|kmNeed|\.km\b/);
});
test('karta: «Tajriba yo\'q» faqat nomzodning o\'z so\'zi, aks holda muddat yoki «Yozilmagan»', () => {
  const m = html.match(/const mqBosh = .*/)[0], B = vm.runInNewContext(m + '\nmqBosh', { t, mqFmt: n => n + ' oy' });
  assert.equal(B({ workNone: true, experienceMonths: 5 }), 'mq.noExpH'); assert.equal(B({}), 'mq.noEx'); assert.equal(B({}, { fit: { mo: 30 } }), '30 oy'); assert.equal(B({ experienceYears: 2 }), '24 oy');
});
