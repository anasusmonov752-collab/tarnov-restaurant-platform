// ── STORY KO'RSATGICH (2026-12-03, Anas: "Instagram'dagidek, professional") ──────────────
// Bitta modul ikki joyda: nomzod kabineti (vakansiya story'lari) va mijoz Mini App'i (nomzod
// videotanishuvlari). Boshqaruv Instagram/Telegram bilan AYNAN bir xil (tadqiqot 2026-12-03):
//   o'ng tomonni bosish — keyingi slayd, chap ~30% — oldingi; ushlab turish — pauza;
//   yon tomonga surish — keyingi/oldingi guruh (vakansiya yoki nomzod); pastga surish — yopish.
// Slayd: { html } — 6 s (rasm/karta), yoki { video, poster } — haqiqiy uzunligi, 60 s gacha.
// Video: muted + playsinline + poster (iOS va Telegram WebView avtoijro cheklovi); o'ynamasa — "bosing".
// Har guruhda BITTA asosiy harakat (pastda, xavfsiz zonadan yuqorida).
//
//   thStories.ring(el, groups, { seen, onOpen(i) })  — halqalar qatori
//   thStories.open(groups, i, { onClose, onSeen(id), t })
//   thStories.isOpen(), thStories.close()
(function () {
  if (window.thStories) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CARD_MS = 6000, VIDEO_MAX = 60000, HOLD_MS = 220;

  const CSS = `
.sr{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 12px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.sr::-webkit-scrollbar{display:none}
.sr-i{flex:none;width:68px;border:0;background:none;padding:0;cursor:pointer;font-family:inherit;color:inherit;text-align:center}
.sr-r{width:64px;height:64px;margin:0 auto;border-radius:50%;padding:2.5px;background:conic-gradient(from 200deg,#2F6BFF,#18B8A8,#2F6BFF)}
.sr-i.top .sr-r{background:conic-gradient(from 200deg,#E3B341,#F6D77A,#C9932A,#E3B341)}
.sr-i.seen .sr-r{background:#D4D9E1}
.sr-a{width:100%;height:100%;border-radius:50%;border:2.5px solid var(--bg,#fff);display:flex;align-items:center;justify-content:center;
  font-size:19px;font-weight:700;overflow:hidden;position:relative;background:#E8EEF8;color:#2B4C8C}
.sr-a img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sr-a svg{width:26px;height:26px}
.sr-l{margin-top:6px;font-size:11.5px;line-height:1.25;font-weight:600;max-height:2.5em;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.sr-i.seen .sr-l{color:var(--muted,#7A8596);font-weight:500}

.sv{position:fixed;inset:0;z-index:9000;background:#05070B;display:none;touch-action:none;user-select:none;-webkit-user-select:none}
.sv.on{display:block}
.sv-f{position:absolute;inset:0;margin:auto;max-width:min(100vw,calc(100vh * 9 / 16));overflow:hidden;background:#0B1220}
@media (min-width:700px){.sv-f{top:16px;bottom:16px;border-radius:14px}}
.sv-bars{position:absolute;top:calc(10px + env(safe-area-inset-top));left:10px;right:10px;display:flex;gap:4px;z-index:5}
.sv-bar{flex:1;height:2.5px;border-radius:2px;background:rgba(255,255,255,.32);overflow:hidden}
.sv-bar i{display:block;height:100%;width:0;background:#fff}
.sv-h{position:absolute;top:calc(20px + env(safe-area-inset-top));left:12px;right:8px;display:flex;align-items:center;gap:10px;z-index:5;color:#fff}
.sv-h .av{width:34px;height:34px;border-radius:50%;flex:none;overflow:hidden;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;position:relative}
.sv-h .av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sv-h .tx{flex:1;min-width:0}
.sv-h .tx b{display:block;font-size:14px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sv-h .tx span{display:block;font-size:12px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sv-ib{width:40px;height:40px;border:0;background:none;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none}
.sv-ib svg{width:24px;height:24px}
.sv-s{position:absolute;inset:0}
.sv-s video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000}
.sv-play{position:absolute;inset:0;display:none;align-items:center;justify-content:center;z-index:4}
.sv-play.on{display:flex}
.sv-play span{width:72px;height:72px;border-radius:50%;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center}
.sv-play svg{width:30px;height:30px;color:#fff;margin-left:4px}
.sv-b{position:absolute;left:14px;right:14px;bottom:calc(18px + env(safe-area-inset-bottom));display:flex;gap:10px;z-index:6}
.sv-b button{flex:1;height:50px;border-radius:14px;border:0;font-family:inherit;font-size:15.5px;font-weight:650;cursor:pointer}
.sv-b .p{background:#fff;color:#0B1220}
.sv-b .s{flex:0 0 auto;padding:0 18px;background:rgba(255,255,255,.16);color:#fff;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.sv-b button:disabled{opacity:.6}
.sv-pz{position:absolute;inset:0;z-index:3}
@media (prefers-reduced-motion:reduce){.sv-bar i{transition:none}}
`;
  const IC = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    on: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>'
  };

  let st = null;      // { groups, gi, si, t0, elapsed, paused, raf, opts }
  let root, frame, bars, head, stage, bottom, playOv;

  function mount() {
    if (root) return;
    const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    root = document.createElement('div');
    root.className = 'sv';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    root.innerHTML = `<div class="sv-f"><div class="sv-s"></div><div class="sv-pz"></div><div class="sv-play"><span>${IC.play}</span></div>
      <div class="sv-bars"></div><div class="sv-h"></div><div class="sv-b"></div></div>`;
    document.body.appendChild(root);
    frame = root.querySelector('.sv-f'); bars = root.querySelector('.sv-bars'); head = root.querySelector('.sv-h');
    stage = root.querySelector('.sv-s'); bottom = root.querySelector('.sv-b'); playOv = root.querySelector('.sv-play');
    gestures(root.querySelector('.sv-pz'));
    playOv.onclick = () => { const v = stage.querySelector('video'); if (v) { v.play().then(() => playOv.classList.remove('on')).catch(() => {}); } };
    document.addEventListener('keydown', e => {
      if (!st) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    });
    document.addEventListener('visibilitychange', () => { if (st) (document.hidden ? pause() : resume()); });
  }

  // ── Halqalar qatori ──
  // data-nozoom SHART: aks holda th-viewer.js (rasmni kattalashtirish, capture) bosishni ushlab oladi va video o'rniga
  // rasm ochiladi (2026-12-22, jonli buzilgan)
  function ring(el, groups, { seen = new Set(), onOpen } = {}) {
    mount();
    if (!groups.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="sr" role="list">${groups.map((g, i) => `<button class="sr-i${g.top ? ' top' : ''}${seen.has(g.id) ? ' seen' : ''}" role="listitem" data-sri="${i}" aria-label="${esc(g.title)}">
      <div class="sr-r" data-nozoom><div class="sr-a"${g.tint ? ` style="background:${g.tint[0]};color:${g.tint[1]}"` : ''}>${g.avatar || esc(String(g.title || '?').slice(0, 1))}</div></div>
      <div class="sr-l">${esc(g.ringLabel || g.title)}</div></button>`).join('')}</div>`;
    el.querySelectorAll('[data-sri]').forEach(b => b.onclick = () => onOpen && onOpen(+b.dataset.sri));
  }

  // ── Ko'rsatgich ──
  function open(groups, gi = 0, opts = {}) {
    mount();
    st = { groups, gi, si: 0, elapsed: 0, paused: false, opts, muted: true };
    root.classList.add('on');
    document.documentElement.style.overflow = 'hidden';
    showGroup();
  }
  function close() {
    if (!st) return;
    stopTimer();
    const v = stage.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    stage.innerHTML = '';
    root.classList.remove('on');
    document.documentElement.style.overflow = '';
    const cb = st.opts.onClose; st = null;
    if (cb) cb();
  }
  const isOpen = () => !!st;
  const cur = () => st.groups[st.gi];

  function showGroup() {
    const g = cur();
    if (st.opts.onSeen) st.opts.onSeen(g.id);
    head.innerHTML = `<div class="av" data-nozoom${g.tint ? ` style="background:${g.tint[1]};color:#fff"` : ''}>${g.avatar || esc(String(g.title || '?').slice(0, 1))}</div>
      <div class="tx"><b>${esc(g.title)}</b>${g.sub ? `<span>${esc(g.sub)}</span>` : ''}</div>
      <button class="sv-ib hide-m" data-mute aria-label="Ovoz" style="display:none">${IC.off}</button>
      <button class="sv-ib" data-x aria-label="Yopish">${IC.x}</button>`;
    head.querySelector('[data-x]').onclick = close;
    head.querySelector('[data-mute]').onclick = toggleMute;
    bars.innerHTML = g.slides.map(() => '<div class="sv-bar"><i></i></div>').join('');
    bottom.innerHTML = (g.actions || []).map((a, i) => `<button class="${a.primary ? 'p' : 's'}" data-ai="${i}"${a.disabled ? ' disabled' : ''}>${esc(a.label)}</button>`).join('');
    bottom.querySelectorAll('[data-ai]').forEach(b => b.onclick = e => { e.stopPropagation(); const a = g.actions[+b.dataset.ai]; if (a && a.onClick) a.onClick({ close, next: nextGroup }); });
    showSlide();
  }

  function showSlide() {
    stopTimer();
    const g = cur(), s = g.slides[st.si];
    [...bars.children].forEach((b, i) => { b.firstChild.style.width = i < st.si ? '100%' : '0'; });
    playOv.classList.remove('on');
    const old = stage.querySelector('video'); if (old) { old.pause(); old.removeAttribute('src'); old.load(); }
    const mute = head.querySelector('[data-mute]');
    if (s.video) {
      stage.innerHTML = `<video playsinline webkit-playsinline muted preload="metadata"${s.poster ? ` poster="${esc(s.poster)}"` : ''}></video>${s.overlay || ''}`;
      const v = stage.querySelector('video');
      v.muted = st.muted;
      v.src = s.video;
      mute.style.display = ''; mute.innerHTML = st.muted ? IC.off : IC.on;
      st.dur = VIDEO_MAX;
      v.addEventListener('loadedmetadata', () => { if (isFinite(v.duration) && v.duration > 0) st.dur = Math.min(VIDEO_MAX, v.duration * 1000); });
      v.addEventListener('ended', () => next());
      v.addEventListener('error', () => { playOv.classList.add('on'); });
      v.play().then(() => startTimer(v)).catch(() => { playOv.classList.add('on'); v.addEventListener('playing', () => startTimer(v), { once: true }); });
    } else {
      stage.innerHTML = s.html || '';
      mute.style.display = 'none';
      st.dur = s.ms || CARD_MS;
      startTimer(null);
    }
    // Keyingi slayd posterini oldindan (video faylni emas — mobil internet)
    const nx = g.slides[st.si + 1] || (st.groups[st.gi + 1] && st.groups[st.gi + 1].slides[0]);
    if (nx && nx.poster) { const im = new Image(); im.src = nx.poster; }
  }

  function startTimer(video) {
    stopTimer();
    st.elapsed = 0; st.t0 = performance.now(); st.video = video;
    const bar = bars.children[st.si] && bars.children[st.si].firstChild;
    const tick = now => {
      if (!st) return;
      if (!st.paused) {
        const p = video ? (video.currentTime * 1000) : (st.elapsed + now - st.t0);
        if (bar) bar.style.width = Math.min(100, p / st.dur * 100) + '%';
        if (!video && p >= st.dur) { next(); return; }
        if (video && p >= st.dur) { next(); return; }
      }
      st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
  }
  function stopTimer() { if (st && st.raf) cancelAnimationFrame(st.raf); }
  function pause() {
    if (!st || st.paused) return;
    st.paused = true; st.elapsed += performance.now() - st.t0;
    if (st.video) st.video.pause();
  }
  function resume() {
    if (!st || !st.paused) return;
    st.paused = false; st.t0 = performance.now();
    if (st.video) st.video.play().catch(() => playOv.classList.add('on'));
  }
  function toggleMute(e) {
    e && e.stopPropagation();
    st.muted = !st.muted;
    const v = stage.querySelector('video'); if (v) { v.muted = st.muted; if (!st.muted) v.play().catch(() => {}); }
    head.querySelector('[data-mute]').innerHTML = st.muted ? IC.off : IC.on;
  }

  function next() { const g = cur(); if (st.si < g.slides.length - 1) { st.si++; showSlide(); } else nextGroup(); }
  function prev() { if (st.si > 0) { st.si--; showSlide(); } else prevGroup(); }
  function nextGroup() { if (!st) return; if (st.gi < st.groups.length - 1) { st.gi++; st.si = 0; showGroup(); } else close(); }
  function prevGroup() { if (st.gi > 0) { st.gi--; st.si = 0; showGroup(); } else { st.si = 0; showSlide(); } }

  // ── Imo-ishoralar: bosish, ushlab turish, surish ──
  function gestures(pz) {
    let x0, y0, t0, held, timer;
    pz.addEventListener('pointerdown', e => {
      x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); held = false;
      timer = setTimeout(() => { held = true; pause(); }, HOLD_MS);
    });
    pz.addEventListener('pointerup', e => {
      clearTimeout(timer);
      if (!st) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (held) { resume(); if (Math.abs(dx) < 40 && Math.abs(dy) < 40) return; }
      if (dy > 90 && Math.abs(dy) > Math.abs(dx)) { close(); return; }
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? nextGroup() : prevGroup(); return; }
      if (Date.now() - t0 > 600) return;
      const r = frame.getBoundingClientRect();
      (e.clientX - r.left) < r.width * 0.3 ? prev() : next();
    });
    pz.addEventListener('pointercancel', () => { clearTimeout(timer); resume(); });
    pz.addEventListener('contextmenu', e => e.preventDefault());
  }

  window.thStories = { ring, open, close, isOpen };
})();
