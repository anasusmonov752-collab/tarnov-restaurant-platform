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

  window.thMap = { load, view, picker, parse, search, links, TASH };
})();
