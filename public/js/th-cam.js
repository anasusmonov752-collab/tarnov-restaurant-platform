// ── KAMERA SAHIFA ICHIDA (selfi) ─────────────────────────────
// <input type=file> tizim kamerasi yoki galereyasini ochadi: Telegram orqa fonga ketadi va xotirasi kam Android
// uni yopib yuboradi — nomzod "rasm tashlayman desam ilovadan chiqib ketyapti" deydi (Anas, 2026-12-23).
// Bu yerda kamera shu sahifaning o'zida ochiladi, ilovadan chiqilmaydi.
//   thCam.ok()                                     — brauzer qo'llaydimi
//   thCam.open({ tx, onPhoto, onGallery, onFail }) — { close }; onPhoto(dataURL) — JPEG, 800px gacha
(function () {
  var MAX = 800;
  function ok() { return !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function css() {
    if (document.getElementById('thCamCss')) return;
    var s = document.createElement('style'); s.id = 'thCamCss';
    s.textContent = '.thcam{position:fixed;inset:0;z-index:300;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;gap:18px;padding:calc(20px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom))}' +
      '.thcam-box{position:relative;width:min(100%,calc((100vh - 250px)*.75));aspect-ratio:3/4;border-radius:28px;overflow:hidden;background:#1C1C1E}' +
      '.thcam-box video,.thcam-box img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
      '.thcam-box video{transform:scaleX(-1)}' +
      '.thcam-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font-size:16px;line-height:1.45;color:#EBEBF5}' +
      '.thcam-hint{font-size:15px;color:#EBEBF5;text-align:center;min-height:21px}' +
      '.thcam-row{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;max-width:420px;min-height:76px}' +
      '.thcam-shot{width:74px;height:74px;border-radius:50%;border:4px solid #fff;background:#fff;background-clip:content-box;padding:4px;cursor:pointer}' +
      '.thcam-shot:disabled{opacity:.35}' +
      '.thcam-b{flex:1;border:0;border-radius:16px;padding:16px 12px;font:inherit;font-size:16px;font-weight:700;background:#2C2C2E;color:#fff;cursor:pointer}' +
      '.thcam-b.main{background:#0A84FF}' +
      '.thcam-side{flex:1;border:0;background:none;color:#fff;font:inherit;font-size:15px;font-weight:600;padding:14px 4px;cursor:pointer}';
    document.head.appendChild(s);
  }
  function open(o) {
    css();
    var tx = o.tx || {}, stream = null, dead = false, live = false, timer = null, data = '';
    var el = document.createElement('div'); el.className = 'thcam';
    el.innerHTML = '<div class="thcam-box"><video playsinline muted autoplay></video><img alt="" hidden><div class="thcam-msg"></div></div>' +
      '<div class="thcam-hint"></div><div class="thcam-row"></div>';
    document.body.appendChild(el);
    var video = el.querySelector('video'), img = el.querySelector('img'), msg = el.querySelector('.thcam-msg'),
        hint = el.querySelector('.thcam-hint'), row = el.querySelector('.thcam-row');
    function stop() { clearTimeout(timer); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    function close() { if (dead) return; dead = true; stop(); document.removeEventListener('visibilitychange', onVis); el.remove(); if (o.onClose) o.onClose(); }
    function fail(code) { if (dead) return; close(); if (o.onFail) o.onFail(code); }
    function onVis() { if (document.hidden && live) close(); }      // boshqa ilovaga o'tdi — kamera band qolmasin
    function btn(cls, text, fn, label) {
      var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text;
      if (label) b.setAttribute('aria-label', label);
      b.onclick = fn; row.appendChild(b); return b;
    }
    function drawLive() {
      row.innerHTML = ''; img.hidden = true; video.hidden = false; hint.textContent = live ? tx.hint || '' : '';
      msg.textContent = live ? '' : tx.wait || '';
      btn('thcam-side', tx.cancel || '', close);
      btn('thcam-shot', '', shoot, tx.shot || '').disabled = !live;
      btn('thcam-side', tx.gallery || '', function () { close(); if (o.onGallery) o.onGallery(); });
    }
    function shoot() {
      var W = video.videoWidth, H = video.videoHeight;
      if (!W || !H) return;
      // Ekranda ko'ringan 3:4 markaz olinadi — odam ko'rgani bilan rasm bir xil
      var w = Math.min(W, H * 3 / 4), h = w * 4 / 3, k = Math.min(1, MAX / h), c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d').drawImage(video, (W - w) / 2, (H - h) / 2, w, h, 0, 0, c.width, c.height);
      data = c.toDataURL('image/jpeg', 0.85);
      img.src = data; img.hidden = false; video.hidden = true; hint.textContent = tx.check || '';
      row.innerHTML = '';
      btn('thcam-b', tx.again || '', drawLive);
      btn('thcam-b main', tx.use || '', function () { var d = data; close(); if (o.onPhoto) o.onPhoto(d); });
    }
    document.addEventListener('visibilitychange', onVis);
    drawLive();
    if (!ok()) { setTimeout(function () { fail('no'); }, 0); return { close: close }; }
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } })
      .then(function (s) {
        if (dead) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s; video.srcObject = s;
        // Ruxsat berildi, lekin tasvir kelmadi (ba'zi WebView) — qora ekranda qoldirmaymiz
        timer = setTimeout(function () { if (!live) fail('black'); }, 8000);
        var on = function () { if (dead || live || !video.videoWidth) return; live = true; clearTimeout(timer); drawLive(); };
        video.onloadeddata = on; video.onplaying = on;
        var p = video.play(); if (p && p.catch) p.catch(function () {});
      })
      .catch(function (e) { fail(e && e.name === 'NotAllowedError' ? 'deny' : 'no'); });
    return { close: close };
  }
  window.thCam = { ok: ok, open: open };
})();
