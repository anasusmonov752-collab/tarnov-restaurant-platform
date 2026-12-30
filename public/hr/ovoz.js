// ── LAYLO BILAN OVOZDA GAPLASHISH (2026-12-30): mikrofon bosiladi, HR gapiradi, jim bo'lsa o'zi yuboradi, Laylo ovozda javob beradi ──
// Yozib so'ralgan savolga ovoz chiqmaydi: ofisda birdan gapirib yubormasin. Tasdiq kutayotgan reja bo'lsa mikrofon o'zi ochilmaydi.
const OVOZ = (() => {
  const O = { h: '', kut: '', oxG: '', ov: 0, ox: null, tug: 0, savol: 0, uz: 0 };      // h: '' | och (ruxsat so'ralyapti) | eshit | tush (matnga aylanyapti) | javob (Laylo o'ylayapti) | ayt
  let ac = null, mic = null, rec = null, an = null, bufr = null, raf = 0, el = null, manba = null, anA = null, bek = null, navb = 0, fil = null, filK = null, filT = 0, filN = 0;
  const bor = () => !!S?.rekruter?.eshit && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder === 'function', tur = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const qoy = h => { O.h = h; if (S && st.yol[0] === 'ai') chiz(); }, daraja = a => { a.getFloatTimeDomainData(bufr); let s = 0; for (const x of bufr) s += x * x; return Math.sqrt(s / bufr.length); }, tahl = () => { const a = ac.createAnalyser(); a.fftSize = 1024; bufr ||= new Float32Array(1024); return a; };
  const micYop = () => { cancelAnimationFrame(raf); raf = 0; mic?.getTracks().forEach(t => t.stop()); mic = an = null; OPAL.ovoz(0); };
  // ov — javob ovozi so'ralgan va kutilyapti; ox — o'sha paytda ekranga chiqib bo'lgan javob; uz — aytilayotgan matn uzunligi
  const jim = () => { navb++; O.ov = O.uz = 0; O.ox = null; O.keyin = ''; fil?.pause(); fil = null; filK = null; clearTimeout(filT); bek?.abort(); bek = null; if (el) { el.pause(); el.removeAttribute('src'); el.load(); } cancelAnimationFrame(raf); raf = 0; OPAL.ovoz(0); };
  function toxta() { if (rec?.state === 'recording') { rec._bekor = 1; rec.stop(); } rec = null; micYop(); jim(); O.kut = ''; if (O.h) qoy(''); }

  async function boshla(ozi) {
    if (LAYLO.band) return ayt('Laylo oldingi ishni tugatyapti'); jim(); const n = ++navb; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { return ayt('Bu brauzerda ovoz ishlamaydi. Yozib yuboring', false, true); } qoy('och');
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { qoy(''); return ayt(/NotAllowed|Security/.test(e.name) ? 'Mikrofonga ruxsat berilmagan. Manzil qatoridagi belgidan ruxsat bering' : 'Mikrofon topilmadi. Ulab, qayta bosing', false, true); }
    if (n !== navb) return micYop(); const T = tur(), B = [], r = rec = new MediaRecorder(mic, T ? { mimeType: T, audioBitsPerSecond: 32000 } : {}); an = tahl(); ac.createMediaStreamSource(mic).connect(an); r.ondataavailable = e => e.data.size && B.push(e.data);
    const t0 = performance.now(), sez = sezgich(); let tax = null, taxN = 0; r.onstop = () => { micYop(); if (rec === r) rec = null; if (r._bekor) return tax?.bk.abort(); if (!sez.gap) { qoy(''); if (!ozi) ayt('Hech narsa eshitilmadi. Mikrofonga yaqinroq gapiring'); return; } yubor(new Blob(B, { type: r.mimeType || T }), tax); }; r.start(250); qoy('eshit');
    // Gap tugaganini o'zi sezadi (sezgich): 1,4 soniya jimlik — tugadi. 0,7 soniyada gap oldindan matnga aylantira boshlanadi: HR gapini davom ettirsa, tashlanadi
    const sikl = () => { if (rec !== r || r.state !== 'recording') return; raf = requestAnimationFrame(sikl); const v = daraja(an), t = performance.now(), jm = sez(v, t); OPAL.ovoz(Math.min(1, v * 9));
      if (tax && !jm) { tax.bk.abort(); tax = null; } if (jm > 700 && !tax && taxN < 3 && /webm|ogg/.test(T) && B.length) { taxN++; const bk = new AbortController(); tax = { bk, p: new Promise(f => { r.addEventListener('dataavailable', f, { once: true }); r.requestData(); }).then(() => bk.signal.aborted ? null : matnga(new Blob(B, { type: r.mimeType || T }), bk.signal)).catch(() => null) }; }
      if (sez.gap && jm > 1400 || !sez.gap && t - t0 > (ozi ? 6000 : 9000) || t - t0 > 60000) r.stop(); }; sikl();
  }
  /** Gap bilan xona shovqinini ajratadi. Shovqin — oxirgi 3 soniyaning eng past joyi (gap orasida ham pasayish bo'ladi), shuning uchun baland shovqinli xonada ham gap tugaganini biladi.
   *  @returns necha ms jim turgani (gap boshlanmagan bo'lsa 0) */
  function sezgich() {
    let tek = -1, cho = 0, gapT = 0, ox = 0, oxB = 0, pt = 0, b0 = 0, n0 = 0, bol = 0, bolT = 0; const Q = [];
    const f = (v, t) => {
      b0 ||= t; if (tek < 0) { if (v > 1e-5) n0 ||= t; if (t - b0 < 700 && (!n0 || t - n0 < 150)) return 0; tek = bol = v; bolT = t; }      // mikrofon ochilgandagi birinchi lahza o'lchovga kirmaydi
      const dt = Math.min(100, t - (pt || t)); pt = t; tek += (v - tek) * Math.min(1, dt / 90); if (t - bolT > 200) { Q.push(bol); if (Q.length > 15) Q.shift(); bol = tek; bolT = t; } bol = Math.min(bol, tek);
      const tub = Math.max(.002, Math.min(bol, ...Q)); if (f.gap) cho = Math.max(cho * (1 - dt / 9000), tek); const ch = f.gap ? tub + Math.max(.006, tub * .45, (cho - tub) * .15) : Math.max(.012, tub * 1.9), b = tek > ch;
      if (tek > tub + (cho - tub) * .42) oxB = t; if (b) { gapT += dt; ox = t; if (gapT > 140 && !f.gap) { f.gap = 1; cho = tek; oxB = t; } } else if (!f.gap && t - ox > 400) gapT = 0; return f.gap ? Math.max(t - ox, t - oxB - 1200) : 0;      // atrofda birov gapirib turgan bo'lsa, HR'ning baland ovozi tinganiga qaraladi
    }; f.gap = 0; return f;
  }
  async function matnga(b, signal) { const r = await fetch('/api/hr/laylo/eshit', { method: 'POST', credentials: 'same-origin', signal, headers: { 'X-TH-HR': '1', 'Content-Type': b.type || 'audio/webm' }, body: b }), j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || 'Eshita olmadim. Yana bir marta ayting'); return j; }
  async function yubor(b, tax) {
    qoy('tush'); const n = ++navb; let j; try { j = tax && await tax.p || await matnga(b); } catch (e) { if (n === navb) { qoy(''); ayt(e instanceof TypeError ? 'Internet yo‘q. Ulanib, qayta ayting' : e.message, false, true); } return; }
    if (n !== navb) return; const m = (j.m || '').trim(); if (!m || j.past) { qoy(''); const i = $('.l-qt input'); if (m && i) { i.value = m; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); } return ayt(m ? 'Aniq eshitilmadi. To‘g‘ri yozilganini tekshirib, yuboring' : 'Tushunmadim. Yana bir marta ayting'); }
    O.kut = 'javob'; O.oxG = LAYLO.oxId; O.h = 'javob'; O.tug = 0; const x = await LAYLO.yoz(m, AI.ekran(), true); if (!x) { O.kut = ''; return qoy(''); } if (x === 'reja' || n !== navb) return;
    filT = setTimeout(() => kutGap(m), 1600); oldin(n);
  }
  // Javob cho'zilsa, HR eshitilganini bilsin: Laylo oldindan yozib qo'yilgan qisqa gapni aytadi. Hech narsa so'ralmaydi, kredit ketmaydi
  function kutGap(m) { const ru = /[а-яё]/i.test(m) && !/[ўқғҳ]/i.test(m), Q = ru ? ['ru1', 'ru2'] : ['uz1', 'uz2', 'uz3'], a = fil = new Audio(`/hr/ovoz/${Q[filN++ % Q.length]}.mp3`); filK = new Promise(f => { a.onended = a.onerror = a.onpause = f; setTimeout(f, 4000); }); a.play().catch(() => a.onerror()); }
  /** Javob ovozi oldindan so'raladi: matn tayyor bo'lishi bilan ovoz ham kela boshlaydi, ekranni kutmaydi */
  async function oldin(n) {
    O.ov = 1; const bk = bek = new AbortController(); let r = null; try { r = await fetch('/api/hr/laylo/ovoz', { method: 'POST', credentials: 'same-origin', signal: bk.signal, headers: { 'X-TH-HR': '1' } }); } catch (e) {} if (n !== navb) return; O.ov = 0;
    if (r?.status === 200) { O.kut = ''; O.savol = O.ox?.savol || 0; O.uz = +r.headers.get('X-Gap') || 0; const ox = O.ox; O.ox = null; return oqi(ox?.t || '', O.savol, r, ox); }
    if (O.ox) { const x = O.ox; O.ox = null; O.kut = ''; oqi(x.t, x.savol); } else if (O.tug) { clearTimeout(filT); O.kut = ''; qoy(''); }
  }
  /** Laylo javob berdi yoki rejani bajarib bo'ldi. Ovoz bilan boshlangan suhbat bo'lsagina aytiladi */
  function javob(t, { id, savol } = {}) {
    if (!t || id && id === O.oxG) return; if (O.ov) { O.ox = { t, savol }; return; }      // ovozi yo'lda
    if (O.uz) { O.savol = savol; O.keyin = O.uz !== t.length ? t : ''; O.uz = 0; return; }      // aytilyapti; matni boshqacha bo'lib chiqsa, keyin o'shani ham aytadi
    if (O.kut !== 'javob') return; O.kut = ''; oqi(t, savol);
  }
  /** Laylo ovozda qayta so'raydi va javobini eshitadi (og'ir rejaning ikkinchi tasdig'i) */
  function sora(t) { O.kut = ''; ayt(t, false, false, 9000); oqi(t, 2); }
  async function oqi(t, savol, tayyor, ox) {
    const n = ++navb; clearTimeout(filT); O.savol = savol; O.keyin = tayyor && ox && O.uz !== ox.t.length ? ox.t : ''; if (!tayyor || ox) O.uz = 0; if (filK) await filK; if (n !== navb) return; fil = filK = null; qoy('ayt'); if (!tayyor) bek = new AbortController(); el ||= new Audio(); if (!manba) { manba = ac.createMediaElementSource(el); anA = tahl(); manba.connect(anA); anA.connect(ac.destination); } let url = '';
    const tugadi = () => { if (url) URL.revokeObjectURL(url); url = ''; if (n !== navb) return; cancelAnimationFrame(raf); raf = 0; OPAL.ovoz(0); O.uz = 0; if (O.keyin) { const k = O.keyin; O.keyin = ''; return oqi(k, O.savol); } qoy(''); if (O.savol && !document.hidden && (!LAYLO.kutadi || O.savol === 2)) boshla(1); };
    try {
      const r = tayyor || await fetch('/api/hr/laylo/ayt', { method: 'POST', credentials: 'same-origin', signal: bek.signal, headers: { 'X-TH-HR': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ t }) }); if (!r.ok) throw Error((await r.json().catch(() => ({}))).error || 'Ovoz hozir ishlamayapti'); if (n !== navb) return;
      const MS = window.MediaSource; el.onended = tugadi; el.onerror = () => { if (n === navb && el.getAttribute('src')) tugadi(); };
      if (MS?.isTypeSupported?.('audio/mpeg')) {      // birinchi bo'lak kelishi bilan gapira boshlaydi
        const ms = new MS(); url = el.src = URL.createObjectURL(ms); await new Promise(f => ms.addEventListener('sourceopen', f, { once: true })); const sb = ms.addSourceBuffer('audio/mpeg'), q = r.body.getReader(); let bosh = 1;
        for (;;) { const { done, value } = await q.read(); if (n !== navb) return; if (done) break; await new Promise((f, x) => { sb.onupdateend = f; sb.onerror = x; sb.appendBuffer(value); }); if (bosh) { bosh = 0; el.play().catch(tugadi); chayq(n); } } if (ms.readyState === 'open') ms.endOfStream();
      } else { const b = await r.blob(); if (n !== navb) return; url = el.src = URL.createObjectURL(b); await el.play(); chayq(n); }
    } catch (e) { if (n !== navb || e.name === 'AbortError') return; O.savol = 0; O.keyin = ''; tugadi(); ayt(`${e.message || 'Ovoz hozir ishlamayapti'}. Javob ekranda`); }
  }
  const chayq = n => { cancelAnimationFrame(raf); const f = () => { if (n !== navb || el.paused && el.currentTime) return; raf = requestAnimationFrame(f); OPAL.ovoz(Math.min(1, daraja(anA) * 5)); }; raf = requestAnimationFrame(f); };
  /** Tugma: gapirmayotganda boshlaydi, gapirayotganda yuboradi, Laylo gapirayotganda to'xtatadi */
  const tugma = () => { if (O.h === 'eshit') return rec?.state === 'recording' && rec.stop(); if (O.h) return toxta(); boshla(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && O.h && O.h !== 'javob') toxta(); }); addEventListener('visibilitychange', () => { if (document.hidden && ['eshit', 'och'].includes(O.h)) toxta(); });
  const YOZ = { och: 'Mikrofonga ruxsat bering', eshit: 'Eshityapman, gapiring', tush: 'Tushunyapman', ayt: 'Laylo gapiryapti' };
  return { bor, tugma, toxta, javob, sora, sezgich, bekorJ: () => { O.tug = 1; if (O.kut && !O.ov) { O.kut = ''; O.h = ''; } }, get h() { return O.h; }, get yozuv() { return YOZ[O.h] || ''; } };
})();
