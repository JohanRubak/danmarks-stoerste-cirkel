// Long loops, hundreds to thousands of kilometres. The route server answers one question a second, for a stretch at a time,
// so there is time for only a few whole loops. The scout's map of land and water picks the direction and the points to pass;
// then the loop is laid stretch by stretch, and the time left is spent on the parts that lie furthest from the circle.
(function (root) {
  const C = typeof module !== 'undefined' ? require('./core.js') : root.Core;

  // Fewer points, never more than `off` metres from the line (Douglas-Peucker).
  function simplify(pts, off) {
    const keep = new Uint8Array(pts.length), jobs = [[0, pts.length - 1]]; keep[0] = keep[pts.length - 1] = 1;
    while (jobs.length) {
      const [a, b] = jobs.pop(), k = Math.cos(pts[a][1] * Math.PI / 180), px = (pts[b][0] - pts[a][0]) * k, py = pts[b][1] - pts[a][1], q = px * px + py * py;
      let far = 0, at = -1;
      for (let i = a + 1; i < b; i++) {
        const x = (pts[i][0] - pts[a][0]) * k, y = pts[i][1] - pts[a][1], t = q ? Math.max(0, Math.min(1, (x * px + y * py) / q)) : 0, d = Math.hypot(x - t * px, y - t * py) * 111195;
        if (d > far) { far = d; at = i; }
      }
      if (far > off) { keep[at] = 1; jobs.push([a, at], [at, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }
  const thin = (pts, most) => { for (let off = 5; ; off *= 1.5) { const s = simplify(pts, off); if (s.length <= most || off > 200) return s; } };

  // seconds: how long it may take. ask(points, big): the legs between the points, from the route server.
  const budget = metres => 40 + metres / 25000;
  async function tour({ start, metres, list, choose, ask, foot = false, seconds = budget(metres), onProgress = () => {}, onBest = () => {}, stop = () => false }) {
    const began = Date.now(), used = () => (Date.now() - began) / 1000, most = foot ? 60000 : 85000, limit = foot ? 95000 : 140000;
    // Failures are normal here: a point on an island, a road that is closed to bikes, an answer that never comes.
    const attempt = async (points, big) => { try { return await ask(points, big); } catch (e) { if (!e.router || e.fatal) throw e; return null; } };
    const legBetween = async (a, b) => {
      if (C.dist(a, b) > limit) return null;
      for (const big of [true, false]) { const l = await attempt([a, b], big); if (l && C.length(l[0]) < 3.2 * C.dist(a, b) + 20000) return l[0]; }
      return null;
    };
    const join = legs => { const all = []; for (const l of legs) for (const p of l) all.push(p); return C.prune(all, Math.min(60000, metres * .05)); };
    const measure = legs => { const raw = join(legs), m = C.judge(thin(raw, 9000), metres); m.length = C.length(raw); m.climb = C.climb(raw); m.pi = m.length / (2 * m.radius); m.raw = raw; m.cost = m.shape + 6 * Math.max(0, Math.abs(m.length / metres - 1) - .04); return m; };

    async function lay(points, say) {
      const legs = []; let here = points[0], i = 1, gone = 0, lost = 0;
      while (i < points.length) {
        if (stop() && !say) return null;
        let k = i, sum = C.dist(here, points[i]); // as many points as fit in one question
        while (k + 1 < points.length && k - i < 7 && sum + C.dist(points[k], points[k + 1]) < most) sum += C.dist(points[k], points[++k]);
        let got = k > i || sum < limit ? await attempt([here, ...points.slice(i, k + 1)], true) : null;
        if (got && got.some((l, n) => C.length(l) > 3.2 * C.dist(l[0], l[l.length - 1]) + 20000 && n < got.length)) got = null;
        if (!got) { // one at a time, leaving out points that cannot be reached
          k = i; let l = null;
          while (k < points.length && !(l = await legBetween(here, points[k]))) { k++; if (++lost > Math.max(6, points.length * .25) || k - i > 3) return null; }
          if (!l) return null; got = [l];
        }
        for (const l of got) { legs.push(l); gone += C.length(l); }
        here = legs[legs.length - 1][legs[legs.length - 1].length - 1]; i = k + 1;
        if (say) onProgress(gone, legs);
      }
      return legs;
    }

    const gapFor = r => Math.min(most * .7, r * .35);
    // The scout knows water but not hills. So try a few stretches in each good direction first: how much longer are the roads
    // than the straight line, and how far do they stray from the circle? That picks the direction and sets the size.
    const center = (b, r) => C.move(start, b, r), r0 = metres / (2 * Math.PI * 1.2), plans = [];
    for (const d of choose(list, 4)) {
      if (plans.length && (stop() || used() > seconds * .3)) break;
      if (plans.length && d.score < list[0].score - .12) continue;
      const points = list.trace(d.bearing, r0, gapFor(r0)); if (!points) continue;
      const c = center(d.bearing, r0), tests = metres > 7e5 ? 6 : 4, longer = []; let off = 0, n = 0;
      for (let k = 0; k < tests; k++) {
        const i = Math.floor((k + .5) / tests * (points.length - 1)), gap = C.dist(points[i], points[i + 1]), l = gap < most ? await attempt([points[i], points[i + 1]], true) : null;
        if (!l) { if (gap < most) longer.push(2); continue; }
        longer.push(C.length(l[0]) / Math.max(1000, C.dist(l[0][0], l[0][l[0].length - 1])));
        for (let q = 0; q < l[0].length; q += 1 + (l[0].length >> 5)) { off += Math.min(.3, Math.abs(C.dist(l[0][q], c) / r0 - 1)) ** 2; n++; }
      }
      if (!longer.length) { plans.push({ d, r: r0, worth: d.score * .5 }); continue; }
      const f = longer.reduce((a, b) => a + Math.min(b, 2.5), 0) / longer.length; let around = 0;
      for (let i = 1; i < points.length; i++) around += C.dist(points[i - 1], points[i]);
      const water = Math.log2(Math.max(.01, d.score)) * -.12, roads = n ? Math.sqrt(off / n) : .1;
      plans.push({ d, r: r0 * Math.max(.6, Math.min(1.3, metres / (around * f))), worth: 2 ** (-Math.hypot(water, roads) / .12) - .5 * Math.max(0, f - 1.35) });
    }
    plans.sort((a, b) => b.worth - a.worth);

    let best = null, loops = 0; const sure = used();
    for (const { d, r } of plans) {
      const from = used();
      if (best && (stop() || from + (from - sure) / loops > seconds * .65)) break;
      const points = list.trace(d.bearing, r, gapFor(r)); if (!points) continue;
      let legs = await lay(points, true), m = legs && measure(legs); loops++;
      if (m && Math.abs(m.length / metres - 1) > .05 && used() + (used() - from) < seconds * .8 && !stop()) { // wrong length and time for another go
        const again = list.trace(d.bearing, r * Math.max(.6, Math.min(1.5, metres / m.length)), gapFor(r)), l = again && await lay(again, true), n = l && measure(l); loops++;
        if (n && n.cost < m.cost) m = n;
      }
      if (!m) continue;
      if (!best || m.cost < best.cost) onBest(best = Object.assign(m, { bearing: d.bearing, r }));
    }
    if (!best) throw Object.assign(new Error('none'), { code: 'none' });

    // Now the parts furthest from the circle: ask for a way by a point on it instead, or straight past.
    const tried = new Set(), ways = [[1.6, 1, .5], [1, 1, .5], [2.2, 1, .5], [.6, 1, .5], [1.6, null], [1.2, 1, .35], [1, .97, .5], [1.2, 1, .65], [.7, null]];
    for (let turn = 0, idle = 0; used() < seconds && !stop() && idle < ways.length;) {
      const [wide, size, where] = ways[turn++ % ways.length], pts = best.raw, w = Math.min(limit * .8, gapFor(best.radius) * wide), cum = [0], bad = [0];
      for (let i = 1; i < pts.length; i++) {
        const d = C.dist(pts[i - 1], pts[i]); cum.push(cum[i - 1] + d);
        bad.push(bad[i - 1] + (C.dist(pts[i], best.center) / best.radius - 1) ** 2 * d);
      }
      let pick = null, worst = 0;
      for (let i = 0, j = 0, next = 0; i < pts.length; i++) {
        if (cum[i] < next) continue; next = cum[i] + w / 4;
        while (j < pts.length - 1 && cum[j] - cum[i] < w) j++;
        const b = bad[j] - bad[i], key = turn % ways.length + '/' + pts[i].slice(0, 2).map(x => x.toFixed(2)); 
        if (b > worst && !tried.has(key)) { worst = b; pick = [i, j, key]; }
      }
      if (!pick) { idle++; continue; }
      const [from, to, key] = pick, a = pts[from], b = pts[to]; tried.add(key);
      const at = C.bearingTo(best.center, a), arc = (C.bearingTo(best.center, b) - at + 540) % 360 - 180, points = size ? [a, C.move(best.center, at + arc * where, best.radius * size), b] : [a, b];
      if (points.reduce((s, p, i) => i ? s + C.dist(points[i - 1], p) : 0, 0) > limit) { idle++; continue; }
      const l = await attempt(points, turn % 2 > 0).catch(() => null), near = (p, q) => C.dist(p, q) < 60;
      if (l && near(l[0][0], a) && near(l[l.length - 1][l[l.length - 1].length - 1], b)) {
        const m = measure([pts.slice(0, from + 1), ...l, pts.slice(to)]);
        if (m.cost < best.cost - 1e-5) onBest(best = { ...best, ...m });
      }
      idle = 0; // stop early only when there is nothing left to try
    }
    return { ...best, pts: thin(best.raw, 20000), raw: undefined }; // few enough points for a bike computer
  }
  const api = { tour, simplify, thin, budget };
  if (typeof module !== 'undefined') module.exports = api; else root.Tour = api;
})(typeof self !== 'undefined' ? self : this);
