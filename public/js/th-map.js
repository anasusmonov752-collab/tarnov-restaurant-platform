// ── Xarita: vakansiyaning aniq joyi (2026-12-02, Anas: "nomzod bosib, kattalashtirib aniq manzilni ko'rsin") ──
// Panel (vakansiyalar.html) — nuqta tanlash; nomzod kabineti (profil.html) — ko'rish va to'liq ekran.
// Leaflet faqat kerak bo'lganda yuklanadi (cdnjs), xarita qatlami — OpenStreetMap (atributsiya bilan).
// Manzil qidiruvi — Nominatim (OSM): Toshkent ichida, kam so'rov (faqat panelda, tugma bilan).
(function () {
  const TASH = [41.3111, 69.2797];
  const LF_CSS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
  const LF_JS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
  let loading = null;
  function load() {
    if (window.L && window.L.map) return Promise.resolve(window.L);
    if (loading) return loading;
    loading = new Promise((res, rej) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = LF_CSS; document.head.appendChild(css);
      const s = document.createElement('script'); s.src = LF_JS; s.async = true;
      s.onload = () => res(window.L); s.onerror = () => { loading = null; rej(new Error('Xarita yuklanmadi')); };
      document.head.appendChild(s);
    });
    return loading;
  }
  const tiles = L => L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    { maxZoom: 19, subdomains: 'abc', attribution: '© OpenStreetMap' });
  // Pin — ko'k tomchi (Leaflet'ning rasmli markeri CDN'da yo'l topolmay qoladi — SVG ichida)
  const pinIcon = L => L.divIcon({ className: 'thm-pin', iconSize: [34, 44], iconAnchor: [17, 42],
    html: '<svg viewBox="0 0 34 44" width="34" height="44"><path d="M17 1C8.2 1 1 8 1 16.7 1 28.4 17 43 17 43s16-14.6 16-26.3C33 8 25.8 1 17 1z" fill="#0A5BD8" stroke="#fff" stroke-width="2"/><circle cx="17" cy="16.5" r="6" fill="#fff"/></svg>' });

  /** Ko'rish: el ichida xarita. opts.interactive — surish/kattalashtirish; aks holda statik ko'rinish */
  async function view(el, p, opts = {}) {
    const L = await load();
    const m = L.map(el, { zoomControl: !!opts.interactive, attributionControl: true, dragging: !!opts.interactive,
      scrollWheelZoom: !!opts.interactive, doubleClickZoom: !!opts.interactive, touchZoom: !!opts.interactive,
      boxZoom: false, keyboard: false, tap: false }).setView([p.lat, p.lng], opts.zoom || 16);
    tiles(L).addTo(m);
    L.marker([p.lat, p.lng], { icon: pinIcon(L), interactive: false }).addTo(m);
    setTimeout(() => m.invalidateSize(), 60);
    return m;
  }

  /** Tanlash (panel): bosish — nuqta, pinni surish mumkin. onChange({lat,lng}) */
  async function picker(el, p, onChange) {
    const L = await load();
    const has = p && p.lat != null;
    const m = L.map(el, { scrollWheelZoom: true }).setView(has ? [p.lat, p.lng] : TASH, has ? 16 : 12);
    tiles(L).addTo(m);
    let mk = null;
    const put = (lat, lng, fly) => {
      if (!mk) { mk = L.marker([lat, lng], { icon: pinIcon(L), draggable: true }).addTo(m);
        mk.on('dragend', () => { const q = mk.getLatLng(); onChange({ lat: q.lat, lng: q.lng }); }); }
      else mk.setLatLng([lat, lng]);
      if (fly) m.setView([lat, lng], Math.max(m.getZoom(), 16));
    };
    if (has) put(p.lat, p.lng);
    m.on('click', e => { put(e.latlng.lat, e.latlng.lng); onChange({ lat: e.latlng.lat, lng: e.latlng.lng }); });
    setTimeout(() => m.invalidateSize(), 80);
    return {
      set: (lat, lng) => put(lat, lng, true),
      clear: () => { if (mk) { m.removeLayer(mk); mk = null; } },
      map: m
    };
  }

  // ── Hudud yoki nuqta tanlash: to'liq ekran (2026-12-22, Anas: "karta ochiladi, dumaloq diapazonni yashaydigan joyiga suradi") ──
  // Doira (yoki pin) ekran O'RTASIDA turadi, xarita uning tagida suriladi — telefonda pinni ushlab surishdan oson, barmoq
  // doirani yopib qo'ymaydi. Joyni bosish ham bo'ladi. mode: 'area' — ~700 m doira (nomzod uyi), 'pin' — aniq nuqta (ish joyi).
  // Matnlar chaqiruvchidan (o.tx) — lug'at bu faylda emas. locate() -> {lat,lng} (GPS), bo'lmasa tugma chiqmaydi.
  // Leaflet yuklanmasa onFail — anketa to'xtab qolmasin.
  const AREA_M = 700;
  const PICK_CSS = `
.thp{position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;background:var(--th-bg,#F2F2F7);color:var(--th-ink,#111)}
.thp-h{flex:none;padding:calc(14px + env(safe-area-inset-top)) 18px 14px;display:flex;gap:12px;align-items:flex-start}
.thp-h div{flex:1;min-width:0}
.thp-h b{display:block;font-size:20px;line-height:1.25;font-weight:var(--th-fw-h,700)}
.thp-h span{display:block;margin-top:5px;font-size:14px;line-height:1.4;color:var(--th-muted,#6b7280)}
.thp-x{flex:none;width:36px;height:36px;border:0;border-radius:50%;background:var(--th-fill,rgba(120,120,128,.14));color:inherit;font-size:15px;cursor:pointer}
.thp-m{flex:1;position:relative;min-height:200px;overflow:hidden}
.thp-map{position:absolute;inset:0;z-index:1;background:#E8EDF3}
.thp-c{position:absolute;left:50%;top:50%;z-index:2;pointer-events:none}
.thp-c.pin{transform:translate(-50%,-100%)}
.thp-c.dot{width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--thp-ring,#0A5BD8);border:2.5px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}
.thp-g{position:absolute;right:14px;bottom:26px;z-index:3;display:flex;align-items:center;gap:8px;height:44px;padding:0 16px;border:0;border-radius:22px;
  background:var(--th-surface,#fff);color:var(--th-brand,#0A5BD8);font:inherit;font-size:15px;font-weight:600;box-shadow:0 2px 12px rgba(0,0,0,.18);cursor:pointer}
.thp-g svg{width:19px;height:19px}
.thp-f{flex:none;padding:14px 18px calc(16px + env(safe-area-inset-bottom))}
.thp-ok{width:100%;height:52px;border:0;border-radius:15px;background:var(--th-brand,#0A5BD8);color:#fff;font:inherit;font-size:17px;font-weight:600;cursor:pointer}
.thp-ok:disabled{opacity:.5}
.thp-sk{display:block;width:100%;margin-top:6px;padding:11px;border:0;background:none;color:var(--th-muted,#6b7280);font:inherit;font-size:15px;font-weight:600;cursor:pointer}`;
  async function pick({ mode = 'area', start = null, zoom = 0, tx = {}, locate = null, onOk, onSkip, onClose, onFail }) {
    const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    if (!document.getElementById('thpCss')) { const s = document.createElement('style'); s.id = 'thpCss'; s.textContent = PICK_CSS; document.head.appendChild(s); }
    const area = mode === 'area', el = document.createElement('div');
    el.className = 'thp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="thp-h"><div><b>${E(tx.title)}</b><span>${E(tx.sub)}</span></div>${onClose ? `<button type="button" class="thp-x" aria-label="${E(tx.close)}">&#10005;</button>` : ''}</div>
      <div class="thp-m"><div class="thp-map"></div>${area ? '<div class="thp-c dot"></div>'
        : '<div class="thp-c pin"><svg viewBox="0 0 34 44" width="40" height="52"><path d="M17 1C8.2 1 1 8 1 16.7 1 28.4 17 43 17 43s16-14.6 16-26.3C33 8 25.8 1 17 1z" fill="#0A5BD8" stroke="#fff" stroke-width="2"/><circle cx="17" cy="16.5" r="6" fill="#fff"/></svg></div>'}
        ${locate ? `<button type="button" class="thp-g"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3 3 10.5l7.5 3L13.500 21z"/></svg><span>${E(tx.gps)}</span></button>` : ''}</div>
      <div class="thp-f"><button type="button" class="thp-ok" disabled>${E(tx.ok)}</button>${onSkip ? `<button type="button" class="thp-sk">${E(tx.skip)}</button>` : ''}</div>`;
    document.body.appendChild(el);
    let m = null, gone = false;
    const close = () => { if (gone) return; gone = true; try { if (m) m.remove(); } catch (e) {} el.remove(); };
    const q = s => el.querySelector(s), okB = q('.thp-ok');
    if (q('.thp-x')) q('.thp-x').onclick = () => { close(); onClose(); };
    if (q('.thp-sk')) q('.thp-sk').onclick = () => { close(); onSkip(); };
    let L;
    try { L = await load(); } catch (e) { if (!gone) { close(); if (onFail) onFail(e); } return { close }; }
    if (gone) return { close };
    const at = start && start.lat != null ? [start.lat, start.lng] : TASH;
    m = L.map(q('.thp-map'), { zoomControl: false, attributionControl: true, inertiaMaxSpeed: 900 }).setView(at, zoom || (start ? 14 : 11));
    tiles(L).addTo(m);
    const RC = getComputedStyle(document.documentElement).getPropertyValue('--thp-ring').trim() || '#0A5BD8';
    const ring = area ? L.circle(at, { radius: AREA_M, color: RC, weight: 2, fillColor: RC, fillOpacity: .16, interactive: false }).addTo(m) : null;
    if (ring) m.on('move', () => ring.setLatLng(m.getCenter()));
    // Butun shahar ko'rinib turganda "shu yer" deb bo'lmaydi: doira ko'rinadigan darajagacha yaqinlashtirish shart
    const minZ = area ? 12 : 14;
    const sync = () => { const far = m.getZoom() < minZ; okB.disabled = false; okB.textContent = far ? tx.closer : tx.ok; };
    m.on('zoomend', sync); sync();
    m.on('click', e => m.setView(e.latlng, Math.max(m.getZoom(), area ? 14 : 16)));
    okB.onclick = async () => {
      if (m.getZoom() < minZ) { m.setZoom(area ? 14 : 16); return; }
      const c = m.getCenter(); okB.disabled = true;
      try { await onOk({ lat: c.lat, lng: c.lng }); close(); } catch (e) { okB.disabled = false; if (tx.fail) q('.thp-h span').textContent = (e && e.message) || tx.fail; }
    };
    if (q('.thp-g')) q('.thp-g').onclick = async () => {
      const s = q('.thp-g span'); s.textContent = '...';
      try { const p = await locate(); if (!gone) m.setView([p.lat, p.lng], area ? 14 : 17); s.textContent = tx.gps; } catch (e) { s.textContent = tx.gpsNo; }
    };
    setTimeout(() => { if (!gone) m.invalidateSize(); }, 80);
    return { close, map: m };
  }

  // Telefon joylashuvi: Telegram LocationManager (8.0+), bo'lmasa brauzer
  function locate() {
    return new Promise((resolve, reject) => {
      const TG = window.Telegram && window.Telegram.WebApp;
      const web = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }) : reject(new Error('no'));
      const LM = TG && TG.LocationManager;
      if (LM && TG.isVersionAtLeast && TG.isVersionAtLeast('8.0')) {
        const go = () => { try { LM.getLocation(d => d && d.latitude != null ? resolve({ lat: d.latitude, lng: d.longitude }) : web()); } catch (e) { web(); } };
        try { LM.isInited ? go() : LM.init(go); } catch (e) { web(); }
      } else web();
    });
  }

  // Tuman tanlangach xarita shu atrofdan ochiladi (taxminiy markaz — faqat boshlang'ich ko'rinish, hech qayerga yozilmaydi)
  const DIST = { bektemir: [41.228, 69.335], chilonzor: [41.277, 69.204], mirobod: [41.290, 69.280], mirzo: [41.327, 69.335], olmazor: [41.350, 69.222],
    sergeli: [41.222, 69.222], shayxontohur: [41.325, 69.225], uchtepa: [41.297, 69.175], yakkasaroy: [41.284, 69.250], yashnobod: [41.295, 69.330],
    yunusobod: [41.365, 69.288], yangihayot: [41.205, 69.215] };
  // key — tuman kaliti yoki matn ("Toshkent, Yunusobod tumani")
  const around = s => { const x = String(s || '').toLowerCase().replace(/[^a-z]/g, ''), k = Object.keys(DIST).find(d => x.includes(d)); return k ? { lat: DIST[k][0], lng: DIST[k][1] } : null; };

  // "41.2956, 69.2553" yoki Yandex/Google/2GIS havolasidan nuqta
  function parse(s) {
    const t = String(s || '').trim();
    if (!t) return null;
    const ok = (lat, lng) => (lat >= 37 && lat <= 46 && lng >= 55 && lng <= 74 ? { lat, lng } : null);
    let m = /(-?\d{2}\.\d+)\s*[,; ]\s*(-?\d{2}\.\d+)/.exec(t);
    // Yandex/2GIS: ll=lng,lat yoki pt=lng,lat yoki m=lng,lat — uzunlik birinchi
    const lngFirst = /[?&](ll|pt|m|whatshere%5Bpoint%5D|whatshere\[point\])=(-?\d{2}\.\d+)(?:%2C|,)(-?\d{2}\.\d+)/.exec(t);
    if (lngFirst) return ok(+lngFirst[3], +lngFirst[2]);
    const at = /@(-?\d{2}\.\d+),(-?\d{2}\.\d+)/.exec(t);            // Google: /@lat,lng,17z
    if (at) return ok(+at[1], +at[2]);
    if (m) { const a = +m[1], b = +m[2]; return ok(a, b) || ok(b, a); }
    return null;
  }

  /** Nominatim: Toshkent atrofida qidirish -> [{lat,lng,label}] */
  async function search(q) {
    const u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=uz&accept-language=uz,ru'
      + '&viewbox=69.10,41.43,69.47,41.18&bounded=0&q=' + encodeURIComponent(q);
    const r = await fetch(u, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('Qidiruv ishlamadi');
    return (await r.json()).map(x => ({ lat: +x.lat, lng: +x.lon, label: x.display_name }));
  }

  // Tashqi xaritalar: Yandex (O'zbekistonda eng ko'p) va Google — nuqta bilan
  const links = p => ({
    yandex: `https://yandex.uz/maps/?pt=${p.lng},${p.lat}&z=17&l=map`,
    google: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
  });

  window.thMap = { load, view, pick, locate, around, picker, parse, search, links, TASH };
})();
