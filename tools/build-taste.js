#!/usr/bin/env node
// Turns the GPX for Sjællands største cirkel into site/taste-data.js, the small map in the section about the ride in the spring,
// and copies the file to site/gpx/ for people to download.
//     node tools/build-taste.js route.gpx ne_10m_land.geojson
// The best-fit circle has radius 400 and centre 0,0, as on the race map. For the land file, see build-route.py.
const fs = require('fs'), path = require('path');
const C = require('../site/cirkelator/core.js');
const PLACES = [['Holbæk', 55.7175, 11.7128], ['Lejre', 55.6046, 11.9748], ['Viby', 55.5487, 12.0230], ['Næstved', 55.2299, 11.7609],
  ['Boeslunde', 55.3010, 11.2830], ['Gørlev', 55.5390, 11.2270]];
const EDGE = 520, MAX_KM = 4.5;

const [gpx, landFile] = process.argv.slice(2);
const pts = [...fs.readFileSync(gpx, 'utf8').matchAll(/<trkpt lat="([\d.-]+)" lon="([\d.-]+)"/g)].map(m => [+m[2], +m[1]]);
const m = C.measure(pts), k = 400 / m.radius, kx = 111320 * Math.cos(m.center[1] * Math.PI / 180);
const at = p => [(p[0] - m.center[0]) * kx * k, (m.center[1] - p[1]) * 110574 * k];
const round = p => p.map(v => +v.toFixed(1));

const thin = (line, tol) => { // Douglas-Peucker: drop points that are closer than tol to the line
  const keep = new Set([0, line.length - 1]), todo = [[0, line.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop(), [ax, ay] = line[i], dx = line[j][0] - ax, dy = line[j][1] - ay, len = Math.hypot(dx, dy);
    let worst = tol, far = -1;
    for (let n = i + 1; n < j; n++) {
      const x = line[n][0] - ax, y = line[n][1] - ay, off = len ? Math.abs(x * dy - y * dx) / len : Math.hypot(x, y);
      if (off > worst) { worst = off; far = n; }
    }
    if (far > 0) { keep.add(far); todo.push([i, far], [far, j]); }
  }
  return line.filter((_, n) => keep.has(n));
};
const loop = (line, tol) => { const h = line.length >> 1; return [...thin(line.slice(0, h + 1), tol), ...thin(line.slice(h), tol).slice(1)]; };

const clip = ring => { // Sutherland-Hodgman against the square the map shows
  for (const [axis, side] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    const out = [], room = p => EDGE - side * p[axis];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], ra = room(a), rb = room(b);
      if (ra >= 0) out.push(a);
      if (ra >= 0 !== rb >= 0) { const t = ra / (ra - rb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
    });
    ring = out;
  }
  return ring;
};
const land = JSON.parse(fs.readFileSync(landFile, 'utf8')).features.flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)
  .flat().map(r => clip(r.slice(0, -1).map(at))).filter(r => r.length > 2)
  .map(r => 'M' + loop([...r, r[0]], .5).map(p => round(p).join(' ')).join('L') + 'Z').join('');

const line = [...pts, pts[0]].map(at);
const places = PLACES.flatMap(([name, lat, lon]) => {
  const p = at([lon, lat]), near = line.reduce((a, b) => Math.hypot(b[0] - p[0], b[1] - p[1]) < Math.hypot(a[0] - p[0], a[1] - p[1]) ? b : a);
  const km = Math.hypot(near[0] - p[0], near[1] - p[1]) / k / 1000;
  if (km > MAX_KM) console.log(`${name} is ${km.toFixed(1)} km from the route and left out`);
  return km > MAX_KM ? [] : [[name, ...round(near)]];
});
const data = { km: Math.round(m.length / 1000), score: Math.round(m.score * 100), diameterKm: Math.round(2 * m.radius / 1000), places, start: round(line[0]), pts: loop(line, .6).map(round), land };
const out = path.join(__dirname, '../site/taste-data.js');
fs.writeFileSync(out, '// Made by tools/build-taste.js. Do not edit by hand.\nconst TASTE = ' + JSON.stringify(data) + ';\n');
fs.writeFileSync(path.join(__dirname, '../site/gpx/sjaellands-stoerste-cirkel.gpx'), fs.readFileSync(gpx, 'utf8').replace(/<desc><\/desc>/g, ''));
console.log(data.km, 'km', data.score, '%', data.diameterKm, 'km across,', data.pts.length, 'points', fs.statSync(out).size, 'bytes', JSON.stringify(places));
