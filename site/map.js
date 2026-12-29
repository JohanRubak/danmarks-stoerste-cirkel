// The zoomable map. It loads when someone scrolls near it, since it is much heavier than the rest of the page.
{
  const $ = id => document.getElementById(id);
  const box = $('map'), da = () => document.documentElement.lang !== 'en';
  const words = () => da() ? {
    loading: 'Henter kortet…', fail: 'Kortet kunne ikke hentes. Tjek forbindelsen, og genindlæs siden.', start: 'Start og mål',
    ui: { 'NavigationControl.ZoomIn': 'Zoom ind', 'NavigationControl.ZoomOut': 'Zoom ud', 'FullscreenControl.Enter': 'Vis kortet i fuld skærm', 'FullscreenControl.Exit': 'Luk fuld skærm',
      'AttributionControl.ToggleAttribution': 'Vis kilder', 'CooperativeGesturesHandler.WindowsHelpText': 'Hold Ctrl nede, og scroll for at zoome',
      'CooperativeGesturesHandler.MacHelpText': 'Hold ⌘ nede, og scroll for at zoome', 'CooperativeGesturesHandler.MobileHelpText': 'Brug to fingre til at flytte kortet' },
  } : {
    loading: 'Loading the map…', fail: "The map didn't load. Check your connection and reload the page.", start: 'Start and finish',
    ui: { 'FullscreenControl.Enter': 'Show the map full screen', 'FullscreenControl.Exit': 'Close full screen', 'CooperativeGesturesHandler.WindowsHelpText': 'Hold Ctrl and scroll to zoom',
      'CooperativeGesturesHandler.MacHelpText': 'Hold ⌘ and scroll to zoom', 'CooperativeGesturesHandler.MobileHelpText': 'Use two fingers to move the map' },
  };
  const colours = {
    light: { sea: '#d6e3e8', land: '#fbfcfb', green: '#eef3ef', road: '#d5dde0', big: '#c3cdd1', text: '#56666f', route: '#13222e', red: '#c8102e' },
    dark: { sea: '#0a141b', land: '#172833', green: '#1b303a', road: '#2e4656', big: '#3d5564', text: '#93a3ab', route: '#e4ebed', red: '#ff4b5c' },
  };
  // The page can be told which theme to use; otherwise it follows the device.
  const theme = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');

  const [lon, lat] = LINE.center, ky = 110.574, kx = 111.32 * Math.cos(lat * Math.PI / 180);
  const spot = (km, a) => [lon + km * Math.sin(a) / kx, lat + km * Math.cos(a) / ky];
  const angle = p => Math.atan2((p[0] - lon) * kx, (p[1] - lat) * ky);
  const feature = (type, coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type, coordinates } });
  const all = features => ({ type: 'geojson', data: { type: 'FeatureCollection', features } });
  const circle = all([
    feature('LineString', Array.from({ length: 361 }, (_, i) => spot(LINE.radiusKm, i * Math.PI / 180)), { kind: 'ring' }),
    ...LINE.marks.map(([km, ...p]) => feature('LineString', [spot(LINE.radiusKm, angle(p)), spot(LINE.radiusKm * (km % 50 ? 1.03 : 1.06), angle(p))], { kind: km % 50 ? 'mark' : 'long' })),
  ]);
  // Close up the numbers sit on the route itself, so you can always see how far along you are.
  const numbers = all(LINE.marks.map(([km, ...p]) => feature('Point', p, { text: `${km} km`, big: km % 50 === 0 })));

  async function tiles(P) { // roads and names from OpenFreeMap, in this page's colours
    const r = await fetch(CONFIG.map);
    if (!r.ok) throw new Error(r.status);
    const style = await r.json();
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

  async function builtIn(P) { // a smaller map that comes with the page, for places where map tiles can't be loaded
    const [base, letters] = await Promise.all(['map/base.json', 'map/letters.json'].map(async f => {
      const r = await fetch(f);
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }));
    maplibregl.addProtocol('letters', async ({ url }) => {
      const [, font, range] = decodeURIComponent(url).match(/^letters:\/\/(.+)\/(.+)$/);
      const b = atob(range === '0-255' ? letters[font] : '');
      return { data: Uint8Array.from(b, c => c.charCodeAt(0)).buffer };
    });
    const is = (...k) => ['in', ['get', 'kind'], ['literal', k]];
    const line = (id, kinds, color, stops, minzoom = 0) => ({ id, type: 'line', source: 'base', minzoom, filter: is(...kinds), layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], ...stops] } });
    const fill = (id, kind, color) => ({ id, type: 'fill', source: 'base', filter: is(kind), paint: { 'fill-color': color, 'fill-antialias': false } });
    const names = (id, kinds, size, minzoom, font = 'Noto Sans Regular') => ({ id, type: 'symbol', source: 'base', minzoom, filter: is(...kinds),
      layout: { 'text-field': ['get', 'name'], 'text-font': [font], 'text-size': size, 'symbol-sort-key': ['get', 'rank'], 'text-padding': 4, 'text-variable-anchor': ['center', 'left', 'right', 'top', 'bottom'], 'text-radial-offset': .6 },
      paint: { 'text-color': P.text, 'text-halo-color': P.land, 'text-halo-width': 1.5 } });
    return {
      version: 8, glyphs: 'letters://{fontstack}/{range}',
      sources: { base: { type: 'geojson', data: base, maxzoom: 14, tolerance: .3, attribution: '© OpenStreetMap contributors, OpenMapTiles, OpenFreeMap' } },
      layers: [
        { id: 'land', type: 'background', paint: { 'background-color': P.land } },
        fill('far', 'far', P.sea), fill('patch', 'patch', P.land), fill('water', 'water', P.sea),
        { ...line('tracks', ['track'], P.road, [12, .8, 16, 3], 12), paint: { 'line-color': P.big, 'line-width': 1.2, 'line-dasharray': [3, 2] } },
        line('small', ['road4'], P.road, [11, .5, 16, 8], 11.5), line('medium', ['road3'], P.road, [9, .6, 16, 10], 10),
        line('large', ['road2'], P.road, [7, .5, 16, 12], 8), line('main', ['road1'], P.big, [6, .5, 10, 1.6, 16, 14]),
        { ...line('ferries', ['ferry'], P.big, [6, 1, 16, 2], 8), paint: { 'line-color': P.text, 'line-width': 1.2, 'line-dasharray': [4, 3] } },
        names('hamlets', ['hamlet', 'suburb'], 12, 12.5), names('villages', ['village'], 13, 10), names('towns', ['town'], 14, 6.8), names('cities', ['city'], 16, 5, 'Noto Sans Bold'),
      ],
    };
  }

  let map = null, run = 0;
  async function draw() {
    const mine = ++run, P = colours[theme()], t = words(), view = map && { center: map.getCenter(), zoom: map.getZoom() };
    $('map-text').textContent = t.loading; $('map-text').hidden = false;
    try {
      const style = CONFIG.map ? await tiles(P) : await builtIn(P);
      if (mine !== run) return;
      map?.remove();
      const m = map = new maplibregl.Map({
        container: box, style, locale: t.ui, attributionControl: false, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        maxZoom: CONFIG.map ? 17 : 15.5, maxBounds: [[2.5, 53.6], [16.5, 59.4]],
        ...(view || { bounds: [spot(LINE.radiusKm * 1.5, Math.PI * 1.25), spot(LINE.radiusKm * 1.5, Math.PI * .25)], fitBoundsOptions: { padding: 24 } }),
      });
      m.touchZoomRotate.disableRotation();
      m.addControl(new maplibregl.AttributionControl({ compact: true }));
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }));
      m.addControl(new maplibregl.FullscreenControl({ container: box }));
      m.on('load', () => {
        $('map-text').hidden = true;
        m.addSource('circle', circle); m.addSource('numbers', numbers);
        m.addSource('line', all([feature('LineString', LINE.pts)]));
        const round = { 'line-join': 'round', 'line-cap': 'round' };
        const below = style.layers.find(l => l.type === 'symbol')?.id; // names stay readable on top of the route
        m.addLayer({ id: 'line-edge', type: 'line', source: 'line', layout: round, paint: { 'line-color': P.land, 'line-width': 8 } }, below);
        m.addLayer({ id: 'line', type: 'line', source: 'line', layout: round, paint: { 'line-color': P.route, 'line-width': 4 } }, below);
        m.addLayer({ id: 'circle', type: 'line', source: 'circle', paint: { 'line-color': P.red, 'line-width': ['match', ['get', 'kind'], 'ring', 2, 'long', 3.5, 2] } }, below);
        const label = (id, filter, minzoom, size) => m.addLayer({ id, type: 'symbol', source: 'numbers', minzoom, filter,
          layout: { 'text-field': ['get', 'text'], 'text-font': ['Noto Sans Bold'], 'text-size': size, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': .8 },
          paint: { 'text-color': P.red, 'text-halo-color': P.land, 'text-halo-width': 2 } });
        label('km5', ['!', ['get', 'big']], 9.5, 13); label('km50', ['get', 'big'], 0, 14);
        const dot = document.createElement('div');
        dot.className = 'map-start'; dot.title = t.start;
        new maplibregl.Marker({ element: dot }).setLngLat(LINE.pts[0]).addTo(m);
        setTimeout(() => box.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'), 6000); // stays one tap away behind the i
        box.dataset.ready = 'yes';
      });
    } catch (e) {
      if (mine === run) { $('map-text').textContent = t.fail; $('map-text').hidden = false; }
      console.warn('map:', e.message);
    }
  }

  const add = (tag, props) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), props, { onload: ok, onerror: () => no(new Error(props.src || props.href)) })));
  let asked = false;
  async function load() {
    asked = true;
    $('map-text').textContent = words().loading;
    try { await Promise.all([add('link', { rel: 'stylesheet', href: 'map/maplibre-gl.css' }), add('script', { src: 'map/maplibre-gl.js' })]); } catch { $('map-text').textContent = words().fail; return; }
    draw();
  }
  const close = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { close.disconnect(); load(); } }, { rootMargin: '700px' });
  close.observe(box);
  // A new language or theme means new words or colours; the map keeps its place.
  const again = () => { if (asked && window.maplibregl) draw(); };
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-theme'] });
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', again);
}
