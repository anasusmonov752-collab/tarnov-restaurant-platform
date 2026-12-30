const test = require('node:test'), assert = require('node:assert'); process.env.ELEVENLABS_STT_KEY = 'x'; delete process.env.ELEVENLABS_TTS_KEY;
const lo = require('../src/services/layloOvoz'), client = { agencyId: 'a', id: 'c1' }; let J = [], S = [];
global.fetch = async (u, o) => { S.push({ u: String(u), o }); const r = J.shift(); if (!r) throw new Error('kutilmagan so\'rov'); return new Response(typeof r.b === 'string' ? r.b : JSON.stringify(r.b), { status: r.s || 200 }); };
const tut = async p => { try { await p; } catch (e) { return e; } throw new Error('xato kutilgan edi'); }, so = (m, lp, til = 'uz') => ({ b: { language_code: til, text: m, words: m.split(' ').map(w => ({ type: 'word', text: w, logprob: lp })) } }), B = Buffer.alloc(4000);

test('raqam, vaqt va sana so\'z bilan aytiladi', () => {
  for (const [a, b] of [["Bugun 11:00 da 8 ta suhbat", "Bugun soat o'n birda sakkiz ta suhbat"], ["soat 14:30 ga", "soat o'n to'rt yarimga"], ["2-yanvar, 11:00–17:00", "ikkinchi yanvar, o'n birdan o'n yettigacha"], ["6 mln so'm", "olti million so'm"], ["3 500 000", "uch million besh yuz ming"], ["Madina H.ga yozdim", "Madinaga yozdim"], ["20-dekabr", "yigirmanchi dekabr"], ["1250", "ming ikki yuz ellik"]]) assert.equal(lo.aytiladi(a), b);
  assert.equal(lo.aytiladi('Завтра в 11:00 придут 6 человек'), 'Завтра в 11:00 придут 6 человек');
});
test('uzun javob gap oxirida to\'xtaydi', () => { const t = lo.aytiladi('Bugun hammasi joyida. '.repeat(80)); assert.ok(t.length <= 700 && t.endsWith('.')); });
test('navbat band bo\'lsa qayta uriniladi, kunlik chegara tugasa to\'xtaydi', async () => {
  S = []; J = [{ s: 429, b: 'concurrent' }, { b: 'mp3' }]; assert.equal(await new Response(await lo.ayt({ client, text: 'Salom' })).text(), 'mp3'); assert.equal(S.length, 2); assert.match(S[0].o.body, /eleven_v4_turbo/);
  J = Array.from({ length: 40 }, () => ({ b: 'mp3' })); let e = null; for (let i = 0; i < 40 && !e; i++) e = await lo.ayt({ client, text: 'Bugun hammasi joyida. '.repeat(80) }).then(() => null, x => x); assert.equal(e.status, 429);
});
test('noaniq gap o\'zbekcha qayta eshitiladi; baribir noaniq bo\'lsa belgi bilan qaytadi', async () => {
  S = []; J = [so('Ha charter', -.6), so('Ha chaqir', -.02)]; assert.deepEqual(await lo.eshit(B, 'audio/webm;codecs=opus'), { m: 'Ha chaqir', past: 0 }); assert.equal(S[1].o.body.get('language_code'), 'uz'); assert.equal(S[0].o.body.get('file').name, 'gap.webm');
  J = [so('nimadir', -.9), so('nimadir', -.9)]; assert.equal((await lo.eshit(B, 'audio/webm')).past, 1); S = []; assert.deepEqual(await lo.eshit(Buffer.alloc(10), 'audio/webm'), { m: '', past: 1 }); assert.equal(S.length, 0);
});
test('kalitda ruxsat bo\'lmasa aniq xabar, keyin bekorga urinilmaydi', async () => {
  S = []; J = [{ s: 401, b: { detail: { status: 'missing_permissions' } } }]; const c = { agencyId: 'a', id: 'c2' }; assert.equal((await tut(lo.ayt({ client: c, text: 'Salom' }))).status, 503); assert.equal((await tut(lo.ayt({ client: c, text: 'Salom' }))).status, 503); assert.equal(S.length, 1);
});
