// Finds promising directions for a circle before any route is asked for. It reads water and roads from the tiles of the
// background map, lays a rough grid over the area, walks each circle on that grid and scores the walk like a real route.
// So a fjord, a bay or a range without roads counts against a direction, anywhere in the world, without a routing server.
(function (root) {
  const Core = typeof module !== 'undefined' ? require('./core.js') : root.Core;
  const CELLS = 64; // per tile, each way

  // ---- vector tiles: just enough of the format to read shapes and their class ----
  function reader(b) {
    let i = 0;
    const varint = () => { let v = 0, m = 1, c; do { c = b[i++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; };
    return { more: () => i < b.length, varint, bytes: () => { const n = varint(), s = b.subarray(i, i + n); i += n; return s; },
      skip: t => { if (t === 0) varint(); else if (t === 1) i += 8; else if (t === 2) i += varint(); else i += 4; } };
  }
  function each(bytes, f) { const r = reader(bytes); while (r.more()) { const k = r.varint(); if (!f(k >> 3, r)) r.skip(k & 7); } }
  const words = b => new TextDecoder().decode(b), numbers = b => { const r = reader(b), out = []; while (r.more()) out.push(r.varint()); return out; };
  function shapes(cmds) {
    const out = []; let x = 0, y = 0, cur;
    for (let i = 0; i < cmds.length;) {
      const op = cmds[i] & 7; let n = cmds[i++] >> 3;
      if (op === 7) { if (cur?.length) cur.push(cur[0]); continue; }
      for (; n > 0; n--) {
        const a = cmds[i++], b = cmds[i++];
        x += a % 2 ? -(a + 1) / 2 : a / 2; y += b % 2 ? -(b + 1) / 2 : b / 2;
        if (op === 1) out.push(cur = []);
        cur.push([x, y]);
      }
    }
    return out;
  }
  function readTile(bytes, use) { // use(layer, class, type, shapes in 0..1)
    each(bytes, (f, r) => {
      if (f !== 3) return false;
      let name = '', extent = 4096; const keys = [], values = [], features = [];
      each(r.bytes(), (g, q) => {
        if (g === 1) name = words(q.bytes());
        else if (g === 2) features.push(q.bytes());
        else if (g === 3) keys.push(words(q.bytes()));
        else if (g === 4) { let v = null; each(q.bytes(), (h, w) => h === 1 && ((v = words(w.bytes())), true)); values.push(v); }
        else if (g === 5) extent = q.varint();
        else return false;
        return true;
      });
      if (name !== 'water' && name !== 'transportation') return true;
      for (const feature of features) {
        let tags = [], type = 0, cmds = [];
        each(feature, (g, q) => {
          if (g === 2) tags = numbers(q.bytes()); else if (g === 3) type = q.varint(); else if (g === 4) cmds = numbers(q.bytes()); else return false;
          return true;
        });
        let kind = null, tunnel = false;
        for (let k = 0; k < tags.length; k += 2) { if (keys[tags[k]] === 'class') kind = values[tags[k + 1]]; if (keys[tags[k]] === 'brunnel') tunnel = values[tags[k + 1]] === 'tunnel'; }
        use(name, tunnel ? 'tunnel' : kind, type, shapes(cmds).map(s => s.map(p => [p[0] / extent, p[1] / extent])));
      }
      return true;
    });
  }

  // ---- the grid: 0 land, 1 road, 2 water ----
  const world = ([lon, lat], z) => { const n = 2 ** z, s = Math.sin(lat * Math.PI / 180); return [(lon + 180) / 360 * n, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
  const back = ([x, y], z) => { const n = 2 ** z; return [x / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI]; };
  async function loadGrid(start, reach, template, load, sharp = 4) {
    const lat = Math.cos(start[1] * Math.PI / 180), across = 40075017 * lat;
    const z = Math.max(4, Math.min(13, Math.floor(Math.log2(across / (2 * reach) * sharp)))); // about four tiles across the area, or more when asked
    const c = world(start, z), r = reach / across * 2 ** z, x0 = Math.floor(c[0] - r), x1 = Math.floor(c[0] + r), y0 = Math.max(0, Math.floor(c[1] - r)), y1 = Math.min(2 ** z - 1, Math.floor(c[1] + r));
    const w = (x1 - x0 + 1) * CELLS, h = (y1 - y0 + 1) * CELLS, cells = new Uint8Array(w * h), jobs = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const n = 2 ** z;
      jobs.push(load(template.replace('{z}', z).replace('{x}', (x % n + n) % n).replace('{y}', y)).then(bytes => [x, y, bytes]));
    }
    const tiles = await Promise.all(jobs), roads = [];
    for (const [x, y, bytes] of tiles) if (bytes) readTile(bytes, (layer, kind, type, parts) => {
      const ox = (x - x0) * CELLS, oy = (y - y0) * CELLS;
      if (layer === 'water') {
        if (type !== 3 || kind === 'swimming_pool' || (z < 8 && kind === 'river')) return; // far out the tiles leave out the bridges, so rivers would look like walls
        for (let row = 0; row < CELLS; row++) { // even-odd fill at the middle of each cell
          const yy = (row + .5) / CELLS, cuts = [];
          for (const s of parts) for (let i = 1; i < s.length; i++) {
            const [ax, ay] = s[i - 1], [bx, by] = s[i];
            if ((ay > yy) !== (by > yy)) cuts.push(ax + (yy - ay) / (by - ay) * (bx - ax));
          }
          cuts.sort((a, b) => a - b);
          for (let i = 0; i + 1 < cuts.length; i += 2) {
            const from = Math.max(0, Math.ceil(cuts[i] * CELLS - .5)), to = Math.min(CELLS - 1, Math.floor(cuts[i + 1] * CELLS - .5));
            for (let k = from; k <= to; k++) cells[(oy + row) * w + ox + k] = 2;
          }
        }
      } else if (type === 2 && kind && !/motorway|ferry|rail|transit|tunnel|aerialway|construction|pier/.test(kind)) roads.push([ox, oy, parts]);
    });
    for (const [ox, oy, parts] of roads) for (const s of parts) for (let i = 1; i < s.length; i++) { // roads last: a road over water is a way across
      const [ax, ay] = s[i - 1], [bx, by] = s[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * CELLS * 2));
      for (let k = 0; k <= n; k++) {
        const px = Math.floor((ax + (bx - ax) * k / n) * CELLS), py = Math.floor((ay + (by - ay) * k / n) * CELLS);
        if (px >= 0 && py >= 0 && px < CELLS && py < CELLS) cells[(oy + py) * w + ox + px] = 1;
      }
    }
    const grid = { w, h, cells, size: across / 2 ** z / CELLS };
    grid.at = p => { const q = world(p, z); return [Math.floor((q[0] - x0) * CELLS), Math.floor((q[1] - y0) * CELLS)]; };
    grid.point = i => back([(i % w + .5) / CELLS + x0, (Math.floor(i / w) + .5) / CELLS + y0], z);
    return grid;
  }

  // Nearest cell that is not water, within `far` cells, or -1.
  function ashore(g, [x, y], far, near = null) { // near: only cells that can be reached
    for (let d = 0; d <= far; d++) {
      let best = -1, least = Infinity;
      for (let a = -d; a <= d; a++) for (const [dx, dy] of [[a, -d], [a, d], [-d, a], [d, a]]) {
        const u = x + dx, v = y + dy;
        if (u < 0 || v < 0 || u >= g.w || v >= g.h || g.cells[v * g.w + u] === 2 || (near && !near[v * g.w + u])) continue;
        if (dx * dx + dy * dy < least) { least = dx * dx + dy * dy; best = v * g.w + u; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  // All cells that can be reached from one of them without crossing water. A point on another island is no use to the route.
  function reachable(g, i) {
    const seen = new Uint8Array(g.w * g.h), todo = [i]; seen[i] = 1;
    while (todo.length) {
      const c = todo.pop(), x = c % g.w, y = Math.floor(c / g.w);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const u = x + dx, v = y + dy, j = v * g.w + u;
        if (u >= 0 && v >= 0 && u < g.w && v < g.h && !seen[j] && g.cells[j] !== 2) { seen[j] = 1; todo.push(j); }
      }
    }
    return seen;
  }

  // Shortest walk between two cells (A*), or null. Off the roads each step costs more.
  function walker(g, offroad) {
    const cost = new Float32Array(g.w * g.h), from = new Int32Array(g.w * g.h), seen = new Uint32Array(g.w * g.h); let turn = 0;
    const heap = [], keys = [];
    const push = (i, k) => { let n = heap.length; heap.push(i); keys.push(k); while (n) { const p = (n - 1) >> 1; if (keys[p] <= k) break; heap[n] = heap[p]; keys[n] = keys[p]; n = p; } heap[n] = i; keys[n] = k; };
    const pop = () => {
      const top = heap[0], i = heap.pop(), k = keys.pop(), len = heap.length;
      if (len) { let n = 0; for (;;) { let c = 2 * n + 1; if (c >= len) break; if (c + 1 < len && keys[c + 1] < keys[c]) c++; if (keys[c] >= k) break; heap[n] = heap[c]; keys[n] = keys[c]; n = c; } heap[n] = i; keys[n] = k; }
      return top;
    };
    return (a, b) => {
      turn++; heap.length = keys.length = 0;
      const bx = b % g.w, by = Math.floor(b / g.w), guess = i => Math.hypot(i % g.w - bx, Math.floor(i / g.w) - by);
      const done = new Set();
      cost[a] = 0; from[a] = -1; seen[a] = turn; push(a, guess(a));
      while (heap.length) {
        const i = pop();
        if (i === b) { const out = []; for (let k = b; k !== -1; k = from[k]) out.push(k); return out.reverse(); }
        if (done.has(i)) continue;
        done.add(i);
        if (done.size > 60000) return null;
        const x = i % g.w, y = Math.floor(i / g.w);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const u = x + dx, v = y + dy, j = v * g.w + u;
          if ((!dx && !dy) || u < 0 || v < 0 || u >= g.w || v >= g.h || g.cells[j] === 2) continue;
          const c = cost[i] + (dx && dy ? Math.SQRT2 : 1) * (g.cells[j] === 1 ? 1 : offroad);
          if (seen[j] !== turn || c < cost[j] - 1e-6) { seen[j] = turn; cost[j] = c; from[j] = i; push(j, c + guess(j)); }
        }
      }
      return null;
    };
  }

  // Every direction with how round the circle could get there, best first: [{ bearing, r, score }].
  async function scout({ start, metres, tiles, count = 36, offroad = 2, load, fine = 4 }) {
    const r0 = metres / (2 * Math.PI * 1.28), g = await loadGrid(start, 2.25 * r0, tiles, load, fine);
    const walk = walker(g, offroad), home = ashore(g, g.at(start), 12), n = Math.max(8, Math.min(24, Math.round(1.64 * Math.sqrt(metres / 1000)))), out = [];
    if (home < 0) return Object.assign(out, { count, wet: () => false });
    const land = reachable(g, home);
    // Walk from one point to the next and home again. On long loops a point that takes a huge detour, such as the far side of a sea, is left out.
    function visit(via) {
      const legs = []; let here = via[0];
      for (let i = 1; i <= via.length; i++) {
        const to = via[i % via.length], leg = walk(here, to), last = i === via.length, line = leg && leg.map(g.point), long = line && Core.length(line);
        if (fine > 4 && !last && (!leg || long > 2.2 * Core.dist(line[0], line[line.length - 1]) + 6 * g.size)) continue;
        if (!leg) return null;
        legs.push({ line, long, to }); here = to;
      }
      return legs.length > 3 ? legs : null;
    }
    for (let k = 0; k < count; k++) {
      const bearing = k * 360 / count; let r = r0, found = null;
      for (let pass = 0; pass < 3; pass++) {
        const far = Math.max(2, Math.round(Math.min(1500, r * .12) / g.size));
        const via = Core.circle(start, r, bearing, n).map((p, i) => i ? ashore(g, g.at(p), far, land) : home).filter(i => i >= 0);
        if (via.length < 4) break;
        const legs = visit(via), pts = legs ? legs.flatMap(l => l.line.slice(1)) : [];
        if (pts.length < 8) break;
        pts.unshift(g.point(home));
        const m = Core.measure(pts);
        found = { bearing, r, score: m.score, missed: n - legs.length, length: m.length };
        const fit = Math.max(.7, Math.min(1.25, metres / (m.length * 1.12)));
        if (Math.abs(fit - 1) < .06) break;
        r *= fit;
      }
      if (found) out.push(found);
    }
    // Points for a real route to pass, about `gap` metres apart: on the circle where there is land, along the shore where there is not.
    function trace(bearing, r, gap) {
      const count = Math.max(8, Math.ceil(2 * Math.PI * r / gap)), far = Math.max(2, Math.round(r * .12 / g.size)), via = [], out = [start];
      Core.circle(start, r, bearing, count).forEach((p, i) => {
        const [x, y] = g.at(p), dry = x >= 0 && y >= 0 && x < g.w && y < g.h && land[y * g.w + x] === 1, c = i ? dry ? y * g.w + x : ashore(g, [x, y], far, land) : home;
        if (c >= 0 && c !== via[via.length - 1]?.c) via.push({ c, p: !i || dry ? p : g.point(c) });
      });
      if (via.length < 4) return null;
      const legs = visit(via.map(v => v.c)); if (!legs) return null;
      for (const { line, long, to } of legs) {
        const b = via.find(v => v.c === to);
        if (long > gap * 1.4) { const n = Math.round(long / gap); let gone = 0; for (let k = 1, m = 1; k < line.length && m < n; k++) if ((gone += Core.dist(line[k - 1], line[k])) >= long * m / n) { out.push(line[k]); m++; } }
        out.push(b.p);
      }
      return out;
    }
    // `wet` lets the planner leave out points in the water at once, instead of asking the router about them.
    return Object.assign(out.sort((a, b) => b.score - a.score), { count, trace, wet: p => ashore(g, g.at(p), Math.ceil(1500 / g.size)) < 0 });
  }

  // The grid tells hopeless directions from good ones, but not which good one is best. So spread the real tries
  // over all the directions that look nearly as good as the best, most promising first.
  function choose(list, most = 6) {
    const good = list.filter(d => d.score > .02 && d.score > list[0].score - .2), out = [];
    for (let gap = Math.max(10, Math.min(60, good.length * 360 / list.count / most)); out.length < most && gap >= 10; gap = gap > 10 ? Math.max(10, gap * .7) : 0)
      for (const d of good) if (out.length < most && out.every(o => Math.abs((d.bearing - o.bearing + 540) % 360 - 180) >= gap - .1)) out.push(d);
    return out;
  }

  const api = { scout, choose, loadGrid };
  if (typeof module !== 'undefined') module.exports = api; else root.Scout = api;
})(typeof self !== 'undefined' ? self : this);
