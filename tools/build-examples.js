#!/usr/bin/env node
// Turns routes saved from Cirkelator (GPX) into site/examples-data.js, the small circles next to the race route.
//     node tools/build-examples.js small.gpx medium.gpx large.gpx
// Each route is scaled so its best-fit circle has radius 100 and centre 0,0.
const fs = require('fs'), path = require('path');
const C = require('../site/cirkelator/core.js');

const thin = (pts, tol) => { // Douglas-Peucker: drop points that are closer than tol to the line
  const keep = new Set([0, pts.length - 1]), todo = [[0, pts.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop(), [ax, ay] = pts[i], dx = pts[j][0] - ax, dy = pts[j][1] - ay, len = Math.hypot(dx, dy);
    let worst = tol, at = -1;
    for (let k = i + 1; k < j; k++) {
      const x = pts[k][0] - ax, y = pts[k][1] - ay, off = len ? Math.abs(x * dy - y * dx) / len : Math.hypot(x, y);
      if (off > worst) { worst = off; at = k; }
    }
    if (at > 0) { keep.add(at); todo.push([i, at], [at, j]); }
  }
  return pts.filter((_, k) => keep.has(k));
};

const examples = process.argv.slice(2).map(file => {
  const pts = [...fs.readFileSync(file, 'utf8').matchAll(/<trkpt lat="([\d.-]+)" lon="([\d.-]+)"/g)].map(m => [+m[2], +m[1]]);
  const m = C.measure(pts), k = 100 / m.radius, kx = 111320 * Math.cos(m.center[1] * Math.PI / 180);
  const xy = [...pts, pts[0]].map(p => [(p[0] - m.center[0]) * kx * k, (m.center[1] - p[1]) * 110574 * k]);
  // Start halfway round too, so a loop that ends where it began still has a line to thin against.
  const half = xy.length >> 1, line = [...thin(xy.slice(0, half + 1), .2), ...thin(xy.slice(half), .2).slice(1)];
  return { km: Math.round(m.length / 1000), score: Math.round(m.score * 100), pts: line.map(p => p.map(v => +v.toFixed(1))) };
});
fs.writeFileSync(path.join(__dirname, '../site/examples-data.js'),
  '// Made by tools/build-examples.js. Do not edit by hand.\nconst EXAMPLES = ' + JSON.stringify(examples) + ';\n');
console.log(examples.map(e => `${e.km} km ${e.score}% ${e.pts.length} points`).join('\n'));
