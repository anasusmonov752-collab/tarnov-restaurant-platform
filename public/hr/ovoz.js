// ── LAYLO BILAN OVOZDA GAPLASHISH (2026-12-30): mikrofon bosiladi, HR gapiradi, jim bo'lsa o'zi yuboradi, Laylo ovozda javob beradi ──
// Yozib so'ralgan savolga ovoz chiqmaydi: ofisda birdan gapirib yubormasin. Tasdiq kutayotgan reja bo'lsa mikrofon o'zi ochilmaydi.
const OVOZ = (() => {
  const O = { h: '', kut: '', oxG: '' };      // h: '' | och (ruxsat so'ralyapti) | eshit | tush (matnga aylanyapti) | javob (Laylo o'ylayapti) | ayt
  let ac = null, mic = null, rec = null, an = null, bufr = null, raf = 0, el = null, manba = null, anA = null, bek = null, navb = 0;
  const bor = () => !!S?.rekruter?.eshit && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder === 'function', tur = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const qoy = h => { O.h = h; if (S && st.yol[0] === 'ai') chiz(); }, daraja = a => { a.getFloatTimeDomainData(bufr); let s = 0; for (const x of bufr) s += x * x; return Math.sqrt(s / bufr.length); }, tahl = () => { const a = ac.createAnalyser(); a.fftSize = 1024; bufr ||= new Float32Array(1024); return a; };
  const micYop = () => { cancelAnimationFrame(raf); raf = 0; mic?.getTracks().forEach(t => t.stop()); mic = an = null; OPAL.ovoz(0); };
  const jim = () => { navb++; bek?.abort(); bek = null; if (el) { el.pause(); el.removeAttribute('src'); el.load(); } cancelAnimationFrame(raf); raf = 0; OPAL.ovoz(0); };
  function toxta() { if (rec?.state === 'recording') { rec._bekor = 1; rec.stop(); } rec = null; micYop(); jim(); O.kut = ''; if (O.h) qoy(''); }

  async function boshla(ozi) {
    if (LAYLO.band) return ayt('Laylo oldingi ishni tugatyapti'); jim(); const n = ++navb; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { return ayt('Bu brauzerda ovoz ishlamaydi. Yozib yuboring', false, true); } qoy('och');
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { qoy(''); return ayt(/NotAllowed|Security/.test(e.name) ? 'Mikrofonga ruxsat berilmagan. Manzil qatoridagi belgidan ruxsat bering' : 'Mikrofon topilmadi. Ulab, qayta bosing', false, true); }
    if (n !== navb) return micYop(); const T = tur(), B = [], r = rec = new MediaRecorder(mic, T ? { mimeType: T, audioBitsPerSecond: 32000 } : {}); an = tahl(); ac.createMediaStreamSource(mic).connect(an); r.ondataavailable = e => e.data.size && B.push(e.data);
    const t0 = performance.now(); let gap = 0, gapT = 0, ox = 0, tub = .008; r.onstop = () => { micYop(); if (rec === r) rec = null; if (r._bekor) return; if (!gap) { qoy(''); if (!ozi) ayt('Hech narsa eshitilmadi. Mikrofonga yaqinroq gapiring'); return; } yubor(new Blob(B, { type: r.mimeType || T })); }; r.start(250); qoy('eshit');
    // Gap tugaganini o'zi sezadi: xona shovqini o'lchanadi, undan balandi — gap; 1,4 soniya jimlik — tugadi
    const sikl = () => { if (rec !== r || r.state !== 'recording') return; raf = requestAnimationFrame(sikl); const v = daraja(an), t = performance.now(); if (v < tub * 1.6) tub += (Math.max(.002, v) - tub) * .04; const b = v > Math.max(.012, tub * 2.6); OPAL.ovoz(Math.min(1, v * 9)); if (b) { gapT += t - (sikl.t || t); ox = t; if (gapT > 140) gap = 1; } else if (!gap && t - ox > 400) gapT = 0; sikl.t = t; if (gap && t - ox > 1400 || !gap && t - t0 > (ozi ? 6000 : 9000) || t - t0 > 60000) r.stop(); }; sikl();
  }
  async function yubor(b) {
    qoy('tush'); const n = ++navb; let j; try { const r = await fetch('/api/hr/laylo/eshit', { method: 'POST', credentials: 'same-origin', headers: { 'X-TH-HR': '1', 'Content-Type': b.type || 'audio/webm' }, body: b }); j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || 'Eshita olmadim. Yana bir marta ayting'); } catch (e) { if (n === navb) { qoy(''); ayt(e instanceof TypeError ? 'Internet yo‘q. Ulanib, qayta ayting' : e.message, false, true); } return; }
    if (n !== navb) return; const m = (j.m || '').trim(); if (!m || j.past) { qoy(''); const i = $('.l-qt input'); if (m && i) { i.value = m; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); } return ayt(m ? 'Aniq eshitilmadi. To‘g‘ri yozilganini tekshirib, yuboring' : 'Tushunmadim. Yana bir marta ayting'); }
    O.kut = 'javob'; O.oxG = LAYLO.oxId; O.h = 'javob'; if (!await LAYLO.yoz(m, AI.ekran(), true)) { O.kut = ''; qoy(''); }
  }
  /** Laylo javob berdi yoki rejani bajarib bo'ldi. Ovoz bilan boshlangan suhbat bo'lsagina aytiladi */
  function javob(t, { id, savol } = {}) { if (O.kut !== 'javob' || !t || id && id === O.oxG) return; O.kut = ''; oqi(t, savol); }
  async function oqi(t, savol) {
    const n = ++navb; qoy('ayt'); bek = new AbortController(); el ||= new Audio(); if (!manba) { manba = ac.createMediaElementSource(el); anA = tahl(); manba.connect(anA); anA.connect(ac.destination); } let url = '';
    const tugadi = () => { if (url) URL.revokeObjectURL(url); url = ''; if (n !== navb) return; cancelAnimationFrame(raf); raf = 0; OPAL.ovoz(0); qoy(''); if (savol && !document.hidden && !LAYLO.kutadi) boshla(1); };
    try {
      const r = await fetch('/api/hr/laylo/ayt', { method: 'POST', credentials: 'same-origin', signal: bek.signal, headers: { 'X-TH-HR': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ t }) }); if (!r.ok) throw Error((await r.json().catch(() => ({}))).error || 'Ovoz hozir ishlamayapti'); if (n !== navb) return;
      const MS = window.MediaSource; el.onended = tugadi; el.onerror = () => { if (n === navb && el.getAttribute('src')) tugadi(); };
      if (MS?.isTypeSupported?.('audio/mpeg')) {      // birinchi bo'lak kelishi bilan gapira boshlaydi
        const ms = new MS(); url = el.src = URL.createObjectURL(ms); await new Promise(f => ms.addEventListener('sourceopen', f, { once: true })); const sb = ms.addSourceBuffer('audio/mpeg'), q = r.body.getReader(); let bosh = 1;
        for (;;) { const { done, value } = await q.read(); if (n !== navb) return; if (done) break; await new Promise((f, x) => { sb.onupdateend = f; sb.onerror = x; sb.appendBuffer(value); }); if (bosh) { bosh = 0; el.play().catch(tugadi); chayq(n); } } if (ms.readyState === 'open') ms.endOfStream();
      } else { const b = await r.blob(); if (n !== navb) return; url = el.src = URL.createObjectURL(b); await el.play(); chayq(n); }
    } catch (e) { if (n !== navb || e.name === 'AbortError') return; savol = 0; tugadi(); ayt(`${e.message || 'Ovoz hozir ishlamayapti'}. Javob ekranda`); }
  }
  const chayq = n => { cancelAnimationFrame(raf); const f = () => { if (n !== navb || el.paused && el.currentTime) return; raf = requestAnimationFrame(f); OPAL.ovoz(Math.min(1, daraja(anA) * 5)); }; raf = requestAnimationFrame(f); };
  /** Tugma: gapirmayotganda boshlaydi, gapirayotganda yuboradi, Laylo gapirayotganda to'xtatadi */
  const tugma = () => { if (O.h === 'eshit') return rec?.state === 'recording' && rec.stop(); if (O.h) return toxta(); boshla(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && O.h && O.h !== 'javob') toxta(); }); addEventListener('visibilitychange', () => { if (document.hidden && ['eshit', 'och'].includes(O.h)) toxta(); });
  const YOZ = { och: 'Mikrofonga ruxsat bering', eshit: 'Eshityapman, gapiring', tush: 'Tushunyapman', ayt: 'Laylo gapiryapti' };
  return { bor, tugma, toxta, javob, bekorJ: () => { if (O.kut) { O.kut = ''; O.h = ''; } }, get h() { return O.h; }, get yozuv() { return YOZ[O.h] || ''; } };
})();
