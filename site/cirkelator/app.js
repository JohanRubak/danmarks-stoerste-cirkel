{
  const $ = id => document.getElementById(id), C = Core;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const LO = 1, HI = CONFIG.maxKm; let END = CONFIG.raceKm; // the slider stops at the race; longer circles are typed
  const toKm = v => LO * (END / LO) ** (v / 100), toSlider = km => Math.min(100, 100 * Math.log(km / LO) / Math.log(END / LO));

  const PI_ROAD = 4.1; // length divided by diameter on real roads: the average of the test routes, for the estimate before a route exists
  let lang = store.get('lang') === 'en' ? 'en' : 'da';
  const S = { start: CONFIG.start, bearing: 250, km: CONFIG.km, sport: 'bike', tab: 'make', busy: null };
  let result = null, capNo = 0;
  const cache = new Map();
  const t = () => TEXT[lang];
  const num = (v, d) => numText(lang, v, d), kmText = m => kmsText(lang, m);

  // ---- map ----
  const blank = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#d6e3e8' } }] };
  let map = null;
  const el = (cls, txt) => { const d = document.createElement('div'); d.className = cls; d.textContent = txt; return d; };
  const line = pts => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts.map(p => [p[0], p[1]]) } });
  // Sea, land and roads in the race site's colours; roads stay quiet so that the route stands out.
  const dark = matchMedia('(prefers-color-scheme:dark)').matches;
  const P = dark ? { sea: '#0a141b', land: '#172833', green: '#1b303a', road: '#2e4656', text: '#93a3ab', route: '#e4ebed', edge: '#172833', tick: '#3d5564', hit: '#ff4b5c' }
    : { sea: '#d6e3e8', land: '#fbfcfb', green: '#eef3ef', road: '#d5dde0', text: '#56666f', route: '#13222e', edge: '#fbfcfb', tick: '#b4c0c5', hit: '#c8102e' };
  function repaint(style) {
    for (const l of style.layers) {
      const src = l['source-layer'] || '', p = l.paint ||= {};
      if (l.type === 'background') p['background-color'] = P.land;
      else if (l.type === 'fill') p['fill-color'] = src === 'water' ? P.sea : /park|landcover/.test(src) ? P.green : /transportation|aeroway/.test(src) ? P.road : P.land;
      else if (l.type === 'line') p['line-color'] = src === 'waterway' ? P.sea : /casing/.test(l.id) ? P.land : P.road;
      else if (l.type === 'symbol') { p['text-color'] = P.text; p['text-halo-color'] = P.land; }
      delete p['fill-pattern'];
    }
    style.layers = style.layers.filter(l => l.id !== 'building' && !/shield/.test(l.id));
    return style;
  }
  // The circle as a gauge: a line at the exact radius, and marks standing on it for each stretch of road, with a longer
  // mark and a number for every tenth. A mark sits where the route has come that far, red where it is within 4% of the circle.
  function gauge(center, radius, pts, metres) {
    const step = [.1, .2, .5, 1, 2, 5, 10, 20, 50].find(v => v * 90000 >= metres) || 100, n = Math.floor(metres / 1000 / step), out = [];
    const add = (kind, geometry, more) => out.push({ type: 'Feature', properties: { kind, hit: !!pts.length, ...more }, geometry });
    const ring = Array.from({ length: 181 }, (_, i) => C.move(center, i * 2, radius));
    add('ring', { type: 'LineString', coordinates: ring });
    const home = C.bearingTo(center, pts[0] || S.start);
    for (let k = 1, i = 1, gone = 0; k <= n; k++) {
      const d = k * step * 1000, long = k % 10 === 0;
      let to = home + 360 * d / metres, hit = false;
      if (pts.length) {
        let leg;
        while (gone + (leg = C.dist(pts[i - 1], pts[i])) < d && i < pts.length - 1) { gone += leg; i++; }
        const f = leg ? Math.min(1, (d - gone) / leg) : 0, a = pts[i - 1], b = pts[i], p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        to = C.bearingTo(center, p); hit = Math.abs(C.dist(p, center) / radius - 1) < .04;
      }
      add('mark', { type: 'LineString', coordinates: [C.move(center, to, radius), C.move(center, to, radius * (long ? 1.09 : 1.05))] }, { hit, long });
      if (long && (metres - d) > step * 4000) add('km', { type: 'Point', coordinates: C.move(center, to, radius * 1.145) }, { text: String(Math.round(k * step)) });
    }
    return { type: 'FeatureCollection', features: out };
  }
  let pin, hub;
  // The π is drawn, not typed: letters sit at different heights from one computer to the next. It is as far to each edge of the disc.
  function hubEl() { const d = el('hub', ''); d.innerHTML = '<svg viewBox="-24 -24 48 48" aria-hidden="true"><path d="M-10.5 -7.25H10.5M-5 -7.25V9M5 -7.25V5.2Q5 7.25 7 7.25H9.2" fill="none" stroke="#fff" stroke-width="3.5"/></svg>'; return d; }
  // A map stretches the north, so the middle of the drawn circle is a little north of its centre on the ground.
  function middle(c, r) { const y = v => Math.asinh(Math.tan(v * Math.PI / 180)), m = (y(C.move(c, 0, r)[1]) + y(C.move(c, 180, r)[1])) / 2; return [c[0], Math.atan(Math.sinh(m)) * 180 / Math.PI]; }
  async function initMap() {
    let style = blank;
    try { const r = await fetch(CONFIG.mapStyle); if (r.ok) style = repaint(await r.json()); } catch { /* route still drawn, without a background map */ }
    try { map = new maplibregl.Map({ container: 'map', style, center: S.start, zoom: 10, cooperativeGestures: matchMedia('(max-width:820px)').matches, attributionControl: false }); } catch { map = null; return; }
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '© OpenStreetMap, routes by BRouter and Valhalla (FOSSGIS)' }));
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
    pin = new maplibregl.Marker({ element: el('pin', ''), draggable: true }).setLngLat(S.start).addTo(map);
    hub = new maplibregl.Marker({ element: hubEl() }).setLngLat(S.start).addTo(map);
    pin.on('dragend', () => setStart(pin.getLngLat().toArray(), false));
    map.on('click', e => { if (S.tab === 'make' && !S.busy) setStart(e.lngLat.toArray(), false); });
    map.on('load', () => {
      map.addSource('ideal', { type: 'geojson', data: line([S.start, S.start]) });
      map.addSource('route', { type: 'geojson', data: line([S.start, S.start]) });
      map.addLayer({ id: 'case', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': P.edge, 'line-width': 8 } });
      map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': P.route, 'line-width': 4 } });
      const color = ['case', ['boolean', ['get', 'hit'], false], P.hit, P.tick];
      map.addLayer({ id: 'ideal', type: 'line', source: 'ideal', filter: ['!=', ['get', 'kind'], 'km'], paint: { 'line-color': color, 'line-width': ['case', ['==', ['get', 'kind'], 'ring'], 2, ['boolean', ['get', 'long'], false], 3.5, 2.5] } });
      if (style.glyphs) map.addLayer({ id: 'km', type: 'symbol', source: 'ideal', filter: ['==', ['get', 'kind'], 'km'], layout: { 'text-field': ['get', 'text'], 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-allow-overlap': true }, paint: { 'text-color': P.route, 'text-halo-color': P.land, 'text-halo-width': 2 } });
      map.ready = true; draw(true);
      setTimeout(() => document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'), 6000); // stays one tap away behind the i
    });
  }
  const ideal = () => {
    if (result) { const n = C.move(result.center, 0, result.radius), c = C.circle(n, result.radius, 180, 180); return { ring: [...c, c[0]], center: result.center, radius: result.radius }; }
    const r = S.km * 1000 / PI_ROAD / 2, c = C.circle(S.start, r, S.bearing, 180);
    return { ring: [...c, c[0]], center: C.move(S.start, S.bearing, r), radius: r };
  };
  function draw(fit) {
    if (!map || !map.ready) return;
    const showIdeal = S.tab === 'make' || (result && result.radius), i = ideal(), pts = result ? result.pts : [];
    map.getSource('ideal').setData(showIdeal ? gauge(i.center, i.radius, pts, result ? result.length : S.km * 1000) : line([]));
    map.getSource('route').setData(line(pts));
    pin.setLngLat(S.start); hub.setLngLat(middle(i.center, i.radius));
    pin.getElement().hidden = hub.getElement().hidden = S.tab !== 'make';
    pin.getElement().style.display = hub.getElement().style.display = S.tab === 'make' ? '' : 'none';
    if (fit) {
      const all = [...(showIdeal ? i.ring : []), ...pts];
      if (all.length) {
        const b = all.reduce((q, p) => q.extend([p[0], p[1]]), new maplibregl.LngLatBounds([all[0][0], all[0][1]], [all[0][0], all[0][1]]));
        map.fitBounds(b, { padding: 64, animate: !matchMedia('(prefers-reduced-motion:reduce)').matches, duration: 500 });
      }
    }
  }

  // ---- routing ----
  const router = C.makeRouter([...(CONFIG.ownRouter ? [{ kind: 'brouter', url: location.origin + '/brouter' }] : []), ...CONFIG.routers], () => say(t().queue)), askRouter = (points, signal) => router(CONFIG.sports[S.sport], points, signal);
  const say = m => { $('msg').textContent = m || ''; };

  // Directions worth trying, judged from water and roads on the map. Without the map data the planner tries six evenly spread ones.
  let tileUrl = null;
  async function look(start, metres, signal, fine) {
    try {
      const ask = u => fetch(u, { signal: AbortSignal.any ? AbortSignal.any([AbortSignal.timeout(fine ? 15000 : 6000), signal]) : signal });
      tileUrl ||= (await (await ask(CONFIG.mapTiles)).json()).tiles[0];
      const list = await Scout.scout({ start, metres, tiles: tileUrl, fine, load: async u => { const r = await ask(u); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } });
      return { directions: Scout.choose(list), wet: list.wet, list };
    } catch (e) { if (signal.aborted) throw e; console.warn('no scouting:', e.message); return {}; }
  }

  // Hundreds of kilometres or more: tour.js lays the route a stretch at a time, on the engine that answers fastest.
  async function longWay(metres, ctl, onBest) {
    const engine = CONFIG.routers.find(r => r.kind === 'valhalla'), sport = CONFIG.sports[S.sport], { list } = await look(S.start, metres, ctl.signal, 8);
    if (!list) throw new Error('no map data');
    if (!list.length) throw Object.assign(new Error('sea'), { code: 'sea' });
    let shown = false;
    return Tour.tour({ start: S.start, metres, list, choose: Scout.choose, foot: sport.costing === 'pedestrian', stop: () => S.enough,
      ask: (points, big) => C.stretch(engine.url, sport, points, ctl.signal, big),
      onProgress: gone => { if (ctl.dropped || shown) return; say(t().laying(Math.min(99, Math.round(gone / metres * 100))) + '. ' + t().long(Math.round(Tour.budget(metres) / 10) * 10)); },
      onBest: r => { shown = true; onBest(r); } });
  }

  async function make() {
    const km = parseFloat($('km').value);
    if (!(km >= 1 && km <= CONFIG.maxKm)) return say(t().errKm(CONFIG.maxKm));
    S.km = km;
    const key = JSON.stringify([S.start.map(v => v.toFixed(5)), km, S.sport]);
    const ctl = new AbortController(), metres = km * 1000, far = km >= CONFIG.longKm, wait = far ? Tour.budget(metres) : CONFIG.maxSeconds, timer = setTimeout(() => ctl.abort(), 1000 * (far ? 2.5 * wait + 60 : 180)), began = Date.now();
    S.busy = ctl; S.enough = false; $('go').disabled = true; $('stop').hidden = false; let found = null; result = null; $('result').hidden = true; say(far ? t().long(Math.round(wait / 10) * 10) : t().working); let k = 0;
    try {
      const onBest = r => { if (ctl.dropped) return; found = result = r; say(t().better(Math.round(r.score * 100))); draw(r.r !== S.fitted); S.fitted = r.r; };
      const res = cache.get(key) || (far ? await longWay(metres, ctl, onBest) : await C.plan({ start: S.start, metres: km * 1000, bearing: 0, auto: true, ...await look(S.start, km * 1000, ctl.signal), route: p => askRouter(p, ctl.signal), 
        onTry: b => { if (ctl.dropped) return; k++; if (!found) { S.bearing = b; draw(); } if (k > 1) say(t().trying(k)); },
        onBest, stop: (share = 1) => S.enough || Date.now() - began > CONFIG.maxSeconds * 1000 * share }));
      if (ctl.dropped) return;
      cache.set(key, res);
      result = { ...res, planned: true, sport: S.sport, off: Math.abs(res.length / 1000 / km - 1) > .08 }; S.bearing = res.bearing; capNo = 0;
      say(''); show(); draw(true); remember();
      $('result').scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) {
      if (ctl.dropped) return;
      result = null; say(e.code === 'start' ? t().errStart : e.code === 'sea' ? t().errSea : e.code === 'none' ? t().errNone : t().errNet); draw();
      if (!e.code) console.warn('route failed:', e.message);
    } finally { clearTimeout(timer); if (S.busy === ctl) S.busy = null; $('go').disabled = false; $('stop').hidden = true; }
  }

  // ---- result ----
  const caption = () => circleText(lang, result.score, 2 * result.radius, [2, 4, 10][capNo % 3]) + '\n\n🏁 ' + CONFIG.race[lang] + (siteLink ? '\n' + siteLink : '');
  function show() {
    if (!result) { $('result').hidden = true; return; }
    const p = result.score * 100, f = t().facts;
    $('result').hidden = false;
    $('pct').textContent = num(p, 0) + (lang === 'da' ? ' %' : '%');
    $('verdict').textContent = t().verdicts.find(x => p >= x[0])[1];
    $('facts').replaceChildren(...[[f.len, kmText(result.length) + ' km'], [f.dia, kmText(2 * result.radius) + ' km'], [f.pi, result.pi ? num(result.pi, 2) : '∞'], [f.up, result.climb == null ? '–' : num(result.climb, 0) + ' m']].map(([a, b]) => {
      const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); return d;
    }));
    $('warn').textContent = result.planned ? [result.sport === 'back' && t().warnBack, result.sport === 'xc' && t().warnXc, result.dropped && t().warnSea, result.off && t().warnLen, result.length > CONFIG.longKm * 1000 && (result.score < .6 ? t().warnWet + ' ' : '') + t().warnLong].filter(Boolean).join(' ') : '';
    $('routeButtons').hidden = !result.planned;
    $('routeButtons').style.display = result.planned ? '' : 'none';
    $('capHead').textContent = result.planned ? t().capPlan : t().capRide;
    $('cap').value = caption();
  }
  const routeName = () => `${lang === 'da' ? 'Cirkel' : 'Circle'} ${kmText(result.length)} km, ${num(result.score * 100, 0)}%`;
  function save(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function flash(b, key, work) { try { await work(); b.textContent = t()[key]; } catch { return; } setTimeout(() => { b.textContent = t()[b.dataset.t]; }, 1800); }

  // The same picture as strava/picture.js draws for activities from Strava. Change both together.
  function picture() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), W = c.width = 1080, H = c.height = 1350, da = lang === 'da';
    const font = s => `700 ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    g.fillStyle = '#f1f4f4'; g.fillRect(0, 0, W, H);
    const [lon, lat] = result.center, kx = Math.cos(lat * Math.PI / 180), R = result.radius / 111195, pts = result.pts.map(p => [(p[0] - lon) * kx, lat - p[1]]);
    const k = 470 / pts.reduce((m, p) => Math.max(m, Math.abs(p[0]), Math.abs(p[1])), R);
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#13222e'; g.lineWidth = 11; g.beginPath();
    pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](W / 2 + p[0] * k, 530 + p[1] * k)); g.stroke();
    g.strokeStyle = '#c8102e'; g.lineWidth = 5; g.beginPath(); g.arc(W / 2, 530, R * k, 0, 2 * Math.PI); g.stroke();
    const percent = $('pct').textContent, facts = [kmText(result.length) + ' km', `Diameter ${kmText(2 * result.radius)} km`];
    if (result.climb) facts.push(`${num(result.climb, 0)} m ${da ? 'stigning' : 'climb'}`);
    g.fillStyle = '#c8102e'; g.font = font(270); g.fillText(percent, 58, 1262);
    const x = 58 + g.measureText(percent).width + 40;
    g.fillStyle = '#13222e'; g.font = font(60); facts.forEach((f, i) => g.fillText(f, x, 1130 + i * 66));
    g.fillStyle = '#56666f'; g.font = font(34); g.fillText(CONFIG.race[lang], 58, 1322);
    return new Promise(r => c.toBlob(r, 'image/png'));
  }

  // ---- state ----
  // The link holds the start, distance, sport and direction, so a friend can make the same circle.
  const link = () => location.origin + location.pathname + '#' + [S.start[1].toFixed(5), S.start[0].toFixed(5), S.km, S.sport, Math.round(S.bearing)].join(',');
  const remember = () => store.set('last', link().split('#')[1]);
  function recall(h) {
    const [la, lo, km, sp, b] = (h || '').split(','), n = [la, lo, km, b].map(Number);
    if (!(Math.abs(n[0]) <= 85 && Math.abs(n[1]) <= 180 && n[2] >= 1 && n[2] <= CONFIG.maxKm && n[3] >= 0 && n[3] <= 360 && CONFIG.sports[sp])) return false;
    Object.assign(S, { start: [n[1], n[0]], km: n[2], sport: sp, bearing: n[3] });
    return true;
  }
  function changed(fit) { if (S.busy) { S.busy.dropped = true; S.busy.abort(); } result = null; $('result').hidden = true; say(''); draw(fit); }
  // A finished route takes most of a minute to make, so ask before anything replaces it.
  const finished = () => S.tab === 'make' && !!result && result.planned;
  function replace(yes, no = () => {}) {
    if (!finished()) return yes();
    const d = $('ask'); if (d.open) return;
    $('askText').textContent = t().askText(kmText(result.length));
    d.returnValue = 'no'; d.onclose = () => d.returnValue === 'yes' ? yes() : no();
    d.onclick = e => { if (e.target === d) d.close('no'); };
    d.showModal();
  }
  function setStart(p, fit = true, then = () => {}) { replace(() => { S.start = [((p[0] + 540) % 360) - 180, p[1]]; then(); changed(fit); }, () => { say(''); draw(); }); }

  function words() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t()[e.dataset.t]; });
    $('lang').textContent = t().other; $('q').placeholder = t().ph; $('kmr').setAttribute('aria-label', t().slider);
    $('sports').replaceChildren(...Object.keys(CONFIG.sports).map(k => {
      const l = document.createElement('label'), i = document.createElement('input');
      i.type = 'radio'; i.name = 'sport'; i.id = 'sport-' + k; i.value = k; i.checked = k === S.sport; i.onchange = () => replace(() => { S.sport = k; changed(); }, () => { $('sport-' + S.sport).checked = true; });
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true'); icon.innerHTML = ICONS[k] || '';
      l.append(i, icon, t().sports[k]); return l;
    }));
    $('how').replaceChildren(...t().how.map(x => { const l = document.createElement('li'); l.textContent = x; return l; }));
    if (CONFIG.raceUrl) { const a = document.createElement('a'); a.href = CONFIG.raceUrl; a.textContent = '← ' + CONFIG.race[lang]; $('race').replaceChildren(a); } else $('race').textContent = CONFIG.race[lang];
    farText(); say(''); show(); connect();
  }
  // Strava: 'soon' until the service behind /strava/ answers that it is open.
  let strava = { open: false, me: false }, siteLink = CONFIG.siteUrl; // the service also tells its link, so that the text people copy ends like the automatic one
  function connect() {
    const c = t().con, [head, text] = strava.me ? c.on : strava.open ? c.open : c.soon, a = (href, words, cls) => { const x = document.createElement('a'); x.href = href; x.textContent = words; if (cls) x.className = cls; return x; };
    const go = () => strava.me ? [a('/strava/mine', c.openMine, 'big')] : strava.open ? [CONFIG.stravaButton ? Object.assign(a('/strava/connect?lang=' + lang, ''), { innerHTML: `<img src="${CONFIG.stravaButton}" alt="Connect with Strava" height="48">` }) : a('/strava/connect?lang=' + lang, 'Connect with Strava', 'strava'), ' ', a('/strava/privacy?lang=' + lang, c.privacy)] : [];
    for (const box of document.querySelectorAll('.con')) { // under the text for Strava, and on the tab for My circles
      const [h, p, g] = box.children;
      h.textContent = strava.open && !strava.me && box.id !== 'connect' ? c.soon[0] : head; p.textContent = text; g.replaceChildren(...go());
    }
  }
  function tab(name) {
    if (name === 'score' && finished()) return replace(() => { result = null; tab(name); });
    const mine = name === 'mine';
    for (const x of ['make', 'score', 'mine']) $('tab-' + x).setAttribute('aria-selected', x === name);
    $('mine').hidden = !mine; $('panel').classList.toggle('on-mine', mine);
    if (mine || name === S.tab) return; // a circle that is made stays while someone looks at My circles
    S.tab = name;
    $('make').hidden = name !== 'make'; $('check').hidden = name === 'make';
    changed(name === 'make');
  }

  async function search() {
    const q = $('q').value.trim(); if (!q) return;
    say(t().finding); $('hits').hidden = true;
    try {
      const r = await fetch(CONFIG.geocoder + '?' + new URLSearchParams({ q, format: 'jsonv2', limit: 5, 'accept-language': lang }));
      const hits = await r.json();
      if (!hits.length) return say(t().noHit);
      say('');
      const pick = h => { $('hits').hidden = true; setStart([+h.lon, +h.lat], true, () => { $('q').value = h.display_name.split(',').slice(0, 2).join(','); }); };
      if (hits.length === 1) return pick(hits[0]);
      $('hits').replaceChildren(...hits.map(h => { const l = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = h.display_name; b.onclick = () => pick(h); l.append(b); return l; }));
      $('hits').hidden = false;
    } catch { say(t().errNet); }
  }
  async function readFile(f) {
    if (!f) return;
    try {
      const pts = C.readTrack(new DOMParser().parseFromString(await f.text(), 'application/xml'));
      if (pts.length < 2) throw new Error('empty');
      result = { ...C.measure(pts), planned: false, sport: '' }; capNo = 0;
      say(''); show(); draw(true);
    } catch { result = null; show(); draw(); say(t().errFile); }
    $('file').value = '';
  }

  // ---- events ----
  $('make').onsubmit = e => { e.preventDefault(); if (!S.busy && !$('ask').open) make(); };
  $('stop').onclick = () => { S.enough = true; };
  $('q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); search(); } };
  $('find').onclick = search;
  $('here').onclick = () => { if (!navigator.geolocation) return say(t().noGeo); say(t().finding); navigator.geolocation.getCurrentPosition(p => setStart([p.coords.longitude, p.coords.latitude]), () => say(t().noGeo), { timeout: 15000, maximumAge: 60000 }); };
  const fix = v => +v.toFixed(v < 10 ? 1 : 0);
  const farText = () => { $('far').textContent = t().far(kmsText(lang, END * 1000), num(HI, 0)); };
  let was = null; // the size of a finished route, while another size is being typed or dragged
  function size(km, from) { // slider, length and diameter always follow each other
    if (!(km >= LO && km <= HI)) return;
    if (from && finished()) was ??= S.km;
    S.km = km;
    if (from !== 'km') $('km').value = fix(km);
    if (from !== 'dia') $('dia').value = +(km / PI_ROAD).toFixed(1);
    if (from !== 'kmr') $('kmr').value = toSlider(km);
    if (was === null) changed(true);
  }
  function sized() { // let go of the slider, or done typing
    if (was === null) return;
    const old = was, now = S.km; was = null;
    const back = () => { was = old; size(old); was = null; }; // the numbers as they were, with the route still there
    if (now === old) back(); else replace(() => changed(true), back);
  }
  $('kmr').oninput = () => { const v = toKm(+$('kmr').value); size(v > END * .995 ? END : v < 10 ? Math.round(v * 2) / 2 : v < 100 ? Math.round(v) : Math.round(v / 5) * 5, 'kmr'); };
  $('km').oninput = () => size(parseFloat($('km').value), 'km');
  $('dia').oninput = () => size(Math.round(parseFloat($('dia').value) * PI_ROAD * 10) / 10, 'dia');
  $('kmr').onchange = $('km').onchange = sized;
  $('dia').onchange = () => was === null ? $('dia').value = +(S.km / PI_ROAD).toFixed(1) : sized();
  $('lang').onclick = () => { lang = lang === 'da' ? 'en' : 'da'; store.set('lang', lang); words(); };
  $('tab-make').onclick = () => tab('make'); $('tab-score').onclick = () => tab('score'); $('tab-mine').onclick = () => tab('mine');
  if (location.hash === '#mine') tab('mine');
  $('file').onchange = () => readFile($('file').files[0]);
  for (const n of ['dragover', 'dragleave', 'drop']) $('drop').addEventListener(n, e => { e.preventDefault(); $('drop').classList.toggle('over', n === 'dragover'); if (n === 'drop') readFile(e.dataTransfer.files[0]); });
  $('again').onclick = () => { capNo++; $('cap').value = caption(); };
  $('copy').onclick = () => flash($('copy'), 'copied', () => navigator.clipboard.writeText($('cap').value));
  $('gpx').onclick = () => { const sp = CONFIG.sports[result.sport]; save(new Blob([C.gpx({ pts: result.pts, name: routeName(), desc: caption().replace(/[\p{Extended_Pictographic}\uFE0F]+ ?/gu, '').replace(/\n+/g, '\n'), /* no symbols: not every bike computer can show them */ type: sp.type, creator: CONFIG.name })], { type: 'application/gpx+xml' }), `circle-${Math.round(result.length / 1000)}km.gpx`); };
  $('share').onclick = async () => { if (navigator.share) { try { await navigator.share({ title: CONFIG.name, text: routeName(), url: link() }); } catch { /* closed */ } } else flash($('share'), 'linkCopied', () => navigator.clipboard.writeText(link())); };
  $('pic').onclick = async () => { await document.fonts.load('700 40px "Barlow Condensed"'); save(await picture(), 'circle.png'); };

  const shared = recall(location.hash.slice(1));
  if (!shared) recall(store.get('last'));
  $('km').max = HI; size(S.km);
  // The slider ends where the race does, also when its route changes.
  if (CONFIG.raceUrl && location.protocol.startsWith('http')) fetch(new URL('route-data.js', new URL(CONFIG.raceUrl, location.href))).then(r => r.ok ? r.text() : '').then(x => { const km = +(/"km":\s*([\d.]+)/.exec(x) || [])[1]; if (km > 10 && km <= HI && km !== END) { END = km; farText(); $('kmr').value = toSlider(S.km); } }).catch(() => {});
  words();
  function askStrava() {
    fetch('/strava/status').then(r => r.ok ? r.json() : null).then(x => {
      if (!x || !('open' in x)) return;
      strava = x; connect();
      if ('link' in x && x.link !== siteLink) { siteLink = x.link; if (result) $('cap').value = caption(); }
    }).catch(() => {});
  }
  if (location.protocol.startsWith('http')) { askStrava(); addEventListener('focus', askStrava); }
  initMap().then(() => { if (shared) make(); });
}
