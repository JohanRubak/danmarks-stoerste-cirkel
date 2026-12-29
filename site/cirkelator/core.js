// Pure logic: geometry, circularity score, route planning, GPX. No DOM and no network here,
// so it runs the same in the browser and in Node tests.
(function (root) {
  const RAD = Math.PI / 180, M = 111320; // metres per degree of latitude

  const dist = (a, b) => {
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > .3) { // far apart: along the curved Earth
      const p = a[1] * RAD, q = b[1] * RAD, h = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2;
      return 2 * Math.asin(Math.min(1, Math.sqrt(h))) * 6371008.8;
    }
    const x = (b[0] - a[0]) * RAD * Math.cos((a[1] + b[1]) / 2 * RAD), y = (b[1] - a[1]) * RAD;
    return Math.hypot(x, y) * 6371008.8;
  };
  const length = p => { let s = 0; for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]); return s; };
  const move = ([lon, lat], bearing, metres) => {
    const d = metres / 6371008.8, b = bearing * RAD, la = lat * RAD;
    const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b));
    const lo2 = lon * RAD + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
    return [lo2 / RAD, la2 / RAD];
  };
  const bearingTo = (a, b) => {
    const dl = (b[0] - a[0]) * RAD, p = a[1] * RAD, q = b[1] * RAD;
    return (Math.atan2(Math.sin(dl) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(dl)) / RAD + 360) % 360;
  };

  // n points on the circle through `start` whose centre lies `bearing` degrees from it. First point is `start`.
  function circle(start, radius, bearing, n, clockwise = true) {
    const c = move(start, bearing, radius), home = bearingTo(c, start), out = [start]; // on a globe the way back is not simply half a turn
    for (let i = 1; i < n; i++) out.push(move(c, home + (clockwise ? 1 : -1) * 360 * i / n, radius));
    return out;
  }

  // Cut detours: when the route comes back to a point it passed less than `maxLoop` metres ago,
  // drop everything in between. Removes dead-end spurs and laps round a block at a via point.
  function prune(pts, maxLoop) {
    const out = [], cum = [], seen = new Map();
    for (const p of pts) {
      const k = p[0].toFixed(6) + ',' + p[1].toFixed(6), at = seen.get(k);
      const here = out.length ? cum[cum.length - 1] + dist(out[out.length - 1], p) : 0;
      if (at !== undefined && here - cum[at] < maxLoop) {
        while (out.length > at + 1) {
          const q = out.pop(); cum.pop();
          const qk = q[0].toFixed(6) + ',' + q[1].toFixed(6);
          if (seen.get(qk) === out.length) seen.delete(qk);
        }
        continue;
      }
      seen.set(k, out.length); out.push(p); cum.push(here);
    }
    return out;
  }

  // Circularity, 0 to 1. First find the circle that overlaps the enclosed area best (fit). Then follow the whole
  // track, closing the gap if it has one, and measure how far it is from that circle: the root mean square distance,
  // as a share of the radius, so that big detours count most. The score halves for every 0.12 of that.
  // A circle is 1, a hexagon about 0.76, a square 0.5, a triangle 0.2, and there-and-back is 0.
  // Laps count as one. A ride out to the circle and home again counts against it.
  const HALF = .12;
  function score(pts) {
    const f = fit(pts);
    if (!f.radius) return { ...f, score: 0 };
    const all = [...pts, pts[0]], step = length(all) / 3000;
    let sum = 0, total = 0;
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1], b = all[i], d = dist(a, b), n = Math.max(1, Math.ceil(d / step));
      if (!d) continue;
      for (let k = 0; k < n; k++) {
        const x = (k + .5) / n, off = dist([a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x], f.center) / f.radius - 1;
        sum += off * off * d / n;
      }
      total += d;
    }
    return { ...f, score: 2 ** (-Math.sqrt(sum / total) / HALF) };
  }

  function fit(pts, N = 220) {
    const none = { overlap: 0, center: pts[0] || null, radius: 0 };
    if (pts.length < 4) return none;
    // On a flat map around the middle, where distances from the middle are true. So a circle across half a continent stays one.
    const box = pts.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [Infinity, -Infinity, Infinity, -Infinity]);
    const mid = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2], small = box[3] - box[2] < 1 && box[1] - box[0] < 1.5, kx = M * Math.cos(mid[1] * RAD);
    const flat = small ? p => [(p[0] - mid[0]) * kx, (p[1] - mid[1]) * M] : p => { const d = dist(mid, p), b = bearingTo(mid, p) * RAD; return [d * Math.sin(b), d * Math.cos(b)]; };
    const round = (x, y) => small ? [mid[0] + x / kx, mid[1] + y / M] : move(mid, Math.atan2(x, y) / RAD, Math.hypot(x, y));
    const X = [], Y = []; for (const p of pts) { const q = flat(p); X.push(q[0]); Y.push(q[1]); }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < X.length; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); }
    const h = Math.max(x1 - x0, y1 - y0) / N;
    if (!(h > 0)) return none;
    // Scanline fill with the non-zero winding rule, so laps count once and both halves of an 8 count.
    const rows = Array.from({ length: N }, () => []);
    for (let i = 0, n = X.length; i < n; i++) {
      const j = (i + 1) % n, dir = Y[j] > Y[i] ? 1 : -1, lo = Math.min(Y[i], Y[j]), hi = Math.max(Y[i], Y[j]);
      if (lo === hi) continue;
      for (let r = Math.max(0, Math.ceil((lo - y0) / h - .5)); r < N; r++) {
        const y = y0 + (r + .5) * h;
        if (y >= hi) break;
        rows[r].push([X[i] + (y - Y[i]) / (Y[j] - Y[i]) * (X[j] - X[i]), dir]);
      }
    }
    // Keep each row as spans [from, to]; overlap with a circle is then exact along the row.
    let area = 0, cx = 0, cy = 0;
    const spans = rows.map((r, k) => {
      r.sort((a, b) => a[0] - b[0]);
      const s = []; let w = 0, from = 0;
      for (const [x, d] of r) { if (w === 0) from = x; w += d; if (w === 0 && x > from) { s.push([from, x]); area += x - from; cx += (x * x - from * from) / 2; cy += (x - from) * (y0 + (k + .5) * h); } }
      return s;
    });
    // A small circle far from home needs finer rows than the whole trip does.
    const need = Math.min(3000, Math.ceil(N * h / (Math.sqrt(area * h / Math.PI) / 60)));
    if (N === 220 && area > 0 && need > N) return fit(pts, need);
    if (area * h < 1e-5 * (N * h) ** 2) return none;
    cx /= area; cy /= area; area *= h;
    const iou = (a, b, R) => {
      let both = 0;
      for (let k = 0; k < N; k++) {
        const dy = y0 + (k + .5) * h - b, q = R * R - dy * dy;
        if (q <= 0) continue;
        const w = Math.sqrt(q);
        for (const [f, t] of spans[k]) both += Math.max(0, Math.min(t, a + w) - Math.max(f, a - w));
      }
      both *= h;
      return both / (area + Math.PI * R * R - both);
    };
    let R = Math.sqrt(area / Math.PI), best = iou(cx, cy, R);
    for (let step = R / 4; step > R / 1500; step /= 2) {
      for (let moved = true; moved;) {
        moved = false;
        for (const [a, b, c] of [[step, 0, 0], [-step, 0, 0], [0, step, 0], [0, -step, 0], [0, 0, step], [0, 0, -step]]) {
          if (R + c <= 0) continue;
          const v = iou(cx + a, cy + b, R + c);
          if (v > best + 1e-7) { best = v; cx += a; cy += b; R += c; moved = true; }
        }
      }
    }
    return { overlap: Math.min(1, best), center: round(cx, cy), radius: R };
  }

  // Full height from each low point to the next high point. Wobbles under 5 m are mostly noise in the height data.
  function climb(pts) {
    let up = 0, low = null, high = null, rising = false;
    for (const p of pts) {
      const h = p[2];
      if (h == null || Number.isNaN(h)) continue;
      if (low === null) low = high = h;
      if (rising) {
        if (h > high) high = h;
        else if (h < high - 5) { up += high - low; low = h; rising = false; }
      } else if (h < low) low = h;
      else if (h > low + 5) { high = h; rising = true; }
    }
    return low === null ? null : Math.round(up + (rising ? high - low : 0));
  }

  const measure = pts => {
    const s = score(pts), len = length(pts);
    return { pts, length: len, ...s, pi: s.radius ? len / (2 * s.radius) : null, climb: climb(pts) };
  };

  // Which via point a router error is about, or null. Index 0 is the start.
  function badPoint(message, n) {
    let m = /(from|to|via(\d+))-position not mapped/.exec(message);
    if (m) return m[1] === 'from' || m[1] === 'to' ? 0 : +m[2];
    m = /(start|target) island detected for section (\d+)/.exec(message);
    if (m) return m[1] === 'start' ? +m[2] : (+m[2] + 1) % n;
    return null;
  }

  // Sharp turns per km, seen on a line with a point every 40 m or more.
  function turns(pts) {
    const o = [pts[0]]; let n = 0;
    for (const p of pts) if (dist(o[o.length - 1], p) > 40) o.push(p);
    for (let i = 2; i < o.length; i++) {
      const d = Math.abs(bearingTo(o[i - 2], o[i - 1]) - bearingTo(o[i - 1], o[i]));
      if (Math.min(d, 360 - d) > 55) n++;
    }
    return n / Math.max(.1, length(pts) / 1000);
  }

  // What the planner minimises: a poor shape first, then needless road (a high π), corners and a wrong length.
  function judge(pts, metres) {
    const m = measure(pts);
    m.shape = 1 - m.score + .06 * Math.max(0, (m.pi || 9) - 4) + .02 * turns(pts);
    m.cost = m.shape + 6 * Math.max(0, Math.abs(m.length / metres - 1) - .04);
    return m;
  }

  // Cut a track into the parts between the points it was asked to pass.
  function split(track, points) {
    const at = [0];
    for (let k = 1, from = 0; k < points.length - 1; k++) {
      let near = Infinity, i = from;
      for (let j = from; j < track.length; j++) near = Math.min(near, dist(track[j], points[k]));
      while (dist(track[i], points[k]) > near + 1) i++;
      at.push(from = i);
    }
    at.push(track.length - 1);
    return at.slice(1).map((e, i) => track.slice(at[i], e + 1));
  }

  // Stretches of `share` of the loop that cover much more road than ground: [from, to, from, to, …], at most ten.
  function kinks(pts, share) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    const w = cum[cum.length - 1] * share, found = [];
    for (let i = 1, j = 1; i < pts.length - 1; i++) {
      while (j < pts.length - 2 && cum[j] - cum[i] < w) j++;
      if (cum[j] - cum[i] < w * .8) break;
      const r = (cum[j] - cum[i]) / Math.max(1, dist(pts[i], pts[j]));
      if (r > 1.5) found.push([r, i, j]);
    }
    const use = [];
    for (const [, i, j] of found.sort((a, b) => b[0] - a[0])) if (use.length < 10 && use.every(u => j < u[0] || i > u[1])) use.push([i, j]);
    return use.sort((a, b) => a[0] - b[0]).flat();
  }

  // One round of improvement. Cut the loop in n parts (or at the given positions), ask for another way between the cuts, and swap in
  // each part that makes the whole loop better. With `pull`, the other way goes by a point near the circle;
  // without it the router picks freely. So the route may leave the circle wherever that gives a rounder whole.
  async function improve(best, metres, route, n, phase, pull) {
    const pts = best.pts, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    const cuts = [0];
    if (Array.isArray(n)) cuts.push(...n);
    else for (let k = 0, i = 0; k < n; k++) {
      const want = cum[cum.length - 1] * (k + phase) / n;
      while (cum[i] < want) i++;
      if (i > cuts[cuts.length - 1] && i < pts.length - 1) cuts.push(i);
    }
    cuts.push(pts.length - 1);
    const mids = [], ask = [pts[0]], R = pull && best.radius * pull.size * Math.max(.92, Math.min(1.08, metres / best.length));
    for (let k = 1; k < cuts.length; k++) {
      if (pull) {
        const a = bearingTo(best.center, pts[cuts[k - 1]]), d = (bearingTo(best.center, pts[cuts[k]]) - a + 540) % 360 - 180;
        mids.push(ask.length); ask.push(move(best.center, a + d * pull.where, R));
      }
      ask.push(pts[cuts[k]]);
    }
    let legs;
    for (let t = 0; !legs; t++) {
      try { legs = split(await route(ask), ask); } catch (e) {
        const one = e.router ? badPoint(e.message, ask.length - 1) : null, bad = e.bad || (one === null ? [] : [one]);
        if (!e.router || e.fatal) throw e;
        if (t > 7 || !bad.length || !bad.every(i => mids.includes(i))) return best;
        for (const i of bad) ask[i] = ask[i + 1]; // nothing to ride on there, so aim straight for the next cut
      }
    }
    if (pull) legs = cuts.slice(1).map((_, k) => [...legs[2 * k], ...legs[2 * k + 1].slice(1)]);
    let cur = pts;
    for (let k = cuts.length - 1; k > 0; k--) { // from the end, so that earlier positions stay valid
      const g = legs[k - 1], from = pts[cuts[k - 1]], to = pts[cuts[k]];
      if (g.length < 2 || dist(g[0], from) > 15 || dist(g[g.length - 1], to) > 15) continue;
      const next = [...cur.slice(0, cuts[k - 1]), from, ...g.slice(1, -1), ...cur.slice(cuts[k])], tidy = prune(next, metres * .12);
      if (Math.abs(length(tidy) - best.length) < 1) continue; // same road
      const m = judge(tidy, metres);
      if (m.cost < best.cost - 1e-4) { best = { ...best, ...m }; cur = next; }
    }
    return best;
  }

  // Plan a loop of `metres` from `start`. `route(points)` asks the router and resolves to [[lon,lat,ele],…].
  // First a quick loop in each direction, then rounds of improvement on the most promising one.
  // onBest gets every better route as it is found; stop() can end the improving early.
  async function plan({ start, metres, bearing, auto, directions, wet = () => false, clockwise = true, route, rounds = 22, onTry = () => {}, onBest = () => {}, stop = () => false }) {
    const n = Math.max(6, Math.min(24, Math.round(1.64 * Math.sqrt(metres / 1000))));
    const attempt = async (b, r) => {
      onTry(b, r);
      let via = circle(start, r, b, n, clockwise).filter((p, k) => !k || !wet(p));
      if (via.length < 3) return null;
      for (;;) {
        try {
          const res = judge(prune(await route([...via, via[0]]), metres * .12), metres);
          return Object.assign(res, { bearing: b, r, dropped: n - via.length });
        } catch (e) {
          const one = e.router ? badPoint(e.message, via.length) : null, bad = e.bad || (one === null ? [] : [one]);
          if (bad.includes(0)) throw Object.assign(new Error('start'), { code: 'start' });
          if (!bad.length || via.length - bad.length < 3) { if (e.router && !e.fatal) return null; throw e; }
          via = via.filter((_, k) => !bad.includes(k)); // in the sea or cut off: go round without it
        }
      }
    };
    let best = null, second = null;
    // Promising directions from the scout when it has any, otherwise six evenly spread ones.
    for (const to of directions?.length ? directions : (auto ? [0, 120, 240, 60, 180, 300] : [0]).map(turn => ({ bearing: (bearing + turn) % 360 }))) {
      if (best && stop(.5)) break; // slow server: spend the rest of the time on the best direction so far
      const t = await attempt(to.bearing, to.r || metres / (2 * Math.PI * 1.28)); // roads are longer than the ideal circle
      if (!t || t.length < metres * .2) continue;
      if (!best || t.shape < best.shape) { second = best; onBest(best = t); } else if (!second || t.shape < second.shape) second = t;
    }
    if (!best) throw Object.assign(new Error('none'), { code: 'none' });
    const resize = async t => { // towards the wanted length
      for (let k = 0; k < 3 && Math.abs(t.length / metres - 1) > .05 && !stop(.6); k++) {
        const u = await attempt(t.bearing, t.r * Math.max(.7, Math.min(1.4, metres / t.length)));
        if (!u || u.cost >= t.cost) break;
        t = u;
      }
      return t;
    };
    const polish = async (t, from, to, show) => {
      for (let k = from, idle = 0; k < to && idle < 8 && !stop(); k++) {
        const j = (k >> 1) % 4, pull = k % 4 ? { where: [.5, .5, .35, .65][j], size: [1, .95, 1.05, 1][j] } : null;
        const u = await improve(t, metres, route, [9, 7, 12, 5, 16][k % 5], (k * .38 + .5) % 1, pull);
        if (u.cost < t.cost) { t = u; idle = 0; if (show) onBest(t); } else idle++;
      }
      return t;
    };
    try {
      best = await resize(best); onBest(best);
      const early = Math.min(6, rounds);
      best = await polish(best, 0, early, true);
      if (second && !stop(.5)) { // the runner-up often ends up rounder
        const t = await polish(await resize(second), 0, early, false);
        if (t.cost < best.cost) onBest(best = t);
      }
      best = await polish(best, early, rounds, true);
      // Last, iron out kinks and side trips: ask for the direct way past each of the worst ones.
      for (const share of [.025, .05, .012]) {
        if (stop()) break;
        const at = kinks(best.pts, share), t = at.length ? await improve(best, metres, route, at, 0, null) : best;
        if (t.cost < best.cost) onBest(best = t);
      }
    } catch (e) { if (!e.router && e.name !== 'TimeoutError' && !(e instanceof TypeError && /fetch|load|network/i.test(e.message))) throw e; } // the server gave up: keep what we have
    return best;
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

  function gpx({ pts, name, desc, type, creator }) {
    const p = pts.map(q => q.slice()), a = p[0], z = p[p.length - 1];
    // Garmin Connect on iPhone refused courses whose first and last point were identical (fixed in 5.31).
    if (a[0].toFixed(6) === z[0].toFixed(6) && a[1].toFixed(6) === z[1].toFixed(6)) z[1] += 1e-5;
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="${esc(creator)}" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${esc(name)}</name><desc>${esc(desc)}</desc><copyright author="OpenStreetMap contributors"><license>https://www.openstreetmap.org/copyright</license></copyright></metadata>
<trk><name>${esc(name)}</name><desc>${esc(desc)}</desc><type>${esc(type)}</type><trkseg>
${p.map(q => `<trkpt lat="${q[1].toFixed(6)}" lon="${q[0].toFixed(6)}">${q[2] == null ? '' : `<ele>${q[2]}</ele>`}</trkpt>`).join('\n')}
</trkseg></trk>
</gpx>
`;
  }

  // Reads the track from a GPX or TCX document (already parsed by DOMParser).
  function readTrack(doc) {
    const all = (n, t) => [...n.getElementsByTagNameNS('*', t)], num = n => n ? parseFloat(n.textContent) : null;
    let pts = all(doc, 'trkpt');
    if (!pts.length) pts = all(doc, 'rtept');
    const out = pts.length
      ? pts.map(p => [+p.getAttribute('lon'), +p.getAttribute('lat'), num(all(p, 'ele')[0])])
      : all(doc, 'Trackpoint').map(p => [num(all(p, 'LongitudeDegrees')[0]), num(all(p, 'LatitudeDegrees')[0]), num(all(p, 'AltitudeMeters')[0])]);
    return out.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]) && (p[0] || p[1]));
  }

  const pause = (ms, signal) => new Promise((ok, no) => { const id = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(id); no(signal.reason); }, { once: true }); });
  const get = (url, signal, ms) => fetch(url, { signal: AbortSignal.any ? AbortSignal.any([AbortSignal.timeout(ms), ...(signal ? [signal] : [])]) : signal });
  const fail = (msg, extra) => Object.assign(new Error(String(msg).slice(0, 300)), { router: true }, extra);

  // Ask a BRouter server for a route through the points.
  async function brouter(url, sport, points, signal) {
    const q = new URLSearchParams({ lonlats: points.map(p => p[0].toFixed(6) + ',' + p[1].toFixed(6)).join('|'), profile: sport.profile, alternativeidx: 0, format: 'geojson' });
    for (const [k, v] of Object.entries(sport.params)) q.set('profile:' + k, v);
    for (let k = 0; ; k++) {
      const r = await get(url + '?' + q, signal, 25000), body = await r.text();
      if (body.startsWith('{')) { const c = JSON.parse(body).features?.[0]?.geometry?.coordinates; if (c?.length > 1) return c; }
      if (/position not mapped|island detected|no track found/i.test(body)) throw fail(body);
      // Anything else is a busy or broken server ("killed by thread-priority-watchdog"). Wait once, then give up on it.
      if (k) throw fail(body, { fatal: true });
      await pause(2500, signal);
    }
  }

  // Ask a Valhalla server. The public one takes one request a second, and 10 points or 150 km in each,
  // so longer loops are fetched in parts.
  let lastAsk = 0;
  async function ask(url, body, signal, ms = 5000) {
    await pause(Math.max(0, lastAsk + 1100 - Date.now()), signal); lastAsk = Date.now();
    // It normally answers in under a second, but now and then one question hangs. Drop that question and go on with the next.
    const hang = e => { if (signal?.aborted || e.name !== 'TimeoutError') throw e; throw fail('no answer in time', { slow: true }); };
    const r = await get(url + '?json=' + encodeURIComponent(JSON.stringify(body)), signal, ms).catch(hang), j = await r.json().catch(e => e.name === 'TimeoutError' ? hang(e) : null);
    if (!j && r.status === 504) throw fail('HTTP 504', { slow: true });
    return j || { error: 'HTTP ' + r.status };
  }
  async function valhalla(url, sport, points, signal) {
    const out = [], costing = { costing: sport.costing, costing_options: { [sport.costing]: sport.options } };
    const at = p => ({ lon: +p[0].toFixed(6), lat: +p[1].toFixed(6), search_cutoff: 1500 });
    const most = Math.max(1, Math.min(9, Math.floor(80000 / dist(points[0], points[1]))));
    for (let i = 0; i < points.length - 1; i += most) {
      const part = points.slice(i, i + most + 1);
      const j = await ask(url + '/route', { locations: part.map((p, k) => ({ ...at(p), type: k && k < part.length - 1 ? 'via' : 'break' })), ...costing, directions_type: 'none', elevation_interval: 100 }, signal);
      if (j.error_code === 171) { // a point with no road near it; ask which ones
        const bad = [];
        for (let k = 0; k < points.length - 1; k += 10) {
          const l = await ask(url + '/locate', { locations: points.slice(k, Math.min(k + 10, points.length - 1)).map(at), ...costing, verbose: false }, signal);
          if (!Array.isArray(l)) throw fail(l.error, { fatal: true });
          l.forEach((x, m) => { if (!x.edges?.length && !x.nodes?.length) bad.push(k + m); });
        }
        throw fail(j.error, { bad });
      }
      if (!j.trip) throw fail(j.error, { fatal: ![154, 442].includes(j.error_code) });
      for (const leg of j.trip.legs) out.push(...lift(leg));
    }
    return out;
  }
  // One stretch of a long loop: a single question of at most 150 km by bike or 100 km on foot, with a wide search around each point.
  async function stretch(url, sport, points, signal, big = true) {
    const at = (p, k) => ({ lon: +p[0].toFixed(6), lat: +p[1].toFixed(6), search_cutoff: 25000, type: k && k < points.length - 1 ? 'via' : 'break', ...(big && k ? { search_filter: { min_road_class: 'tertiary' } } : {}) });
    const j = await ask(url + '/route', { locations: points.map(at), costing: sport.costing, costing_options: { [sport.costing]: sport.options }, directions_type: 'none', elevation_interval: 200 }, signal, 15000);
    if (!j.trip) throw fail(j.error, { fatal: ![154, 171, 442].includes(j.error_code) });
    return j.trip.legs.map(lift);
  }
  function lift(leg) { // the points of a leg, with heights
    const pts = decode(leg.shape), e = leg.elevation || [], step = leg.elevation_interval || 100; let d = 0;
    return pts.map((p, n) => {
      if (n) d += dist(pts[n - 1], p);
      const x = Math.min(d / step, e.length - 1), k = Math.floor(x);
      return e.length ? [...p, Math.round((e[k] + ((e[k + 1] ?? e[k]) - e[k]) * (x - k)) * 10) / 10] : p;
    });
  }
  function decode(s) { // Google polyline with six decimals
    const out = []; let i = 0, la = 0, lo = 0;
    const next = () => { let v = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; v += (b & 31) * 2 ** sh; sh += 5; } while (b >= 32); return v % 2 ? -(v + 1) / 2 : v / 2; };
    while (i < s.length) { la += next(); lo += next(); out.push([lo / 1e6, la / 1e6]); }
    return out;
  }

  // Try each server in turn, and stay with the first that answers for the rest of the visit. A question that hangs is
  // skipped; two in a row mean that the server is in trouble.
  function makeRouter(servers, onSwitch = () => {}) {
    let at = 0, hung = 0;
    return async (sport, points, signal) => {
      for (;;) {
        try {
          const track = await ({ brouter, valhalla })[servers[at].kind](servers[at].url, sport, points, signal);
          hung = 0;
          return track;
        } catch (e) {
          hung = e.slow ? hung + 1 : 0;
          if (signal?.aborted || (e.router && !e.fatal && hung < 2) || at === servers.length - 1) throw e;
          at++; hung = 0; onSwitch(e);
        }
      }
    };
  }

  const api = { stretch, judge, makeRouter, decode, dist, length, move, bearingTo, circle, prune, score, climb, measure, turns, badPoint, split, improve, plan, gpx, readTrack };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
