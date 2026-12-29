// Long loops with a pretend route server: straight roads that are 10% longer than the straight line, and a sea in the way.
const test = require('node:test'), assert = require('node:assert'), C = require('../site/cirkelator/core.js'), T = require('../site/cirkelator/tour.js');
const road = (a, b) => Array.from({ length: 41 }, (_, i) => { const p = C.move(a, C.bearingTo(a, b), C.dist(a, b) * i / 40); return i % 2 ? C.move(p, C.bearingTo(a, b) + 90, C.dist(a, b) / 40 * .45) : p; });
const list = r => Object.assign([{ bearing: 90, score: .9 }], { trace: (b, r, gap) => { const c = C.circle([9, 48], r, b, Math.ceil(2 * Math.PI * r / gap)); return [...c, c[0]]; } });
for (const km of [500, 2500, 5000]) test(`${km} km comes out round and the right length`, async () => {
  let most = 0;
  const r = await T.tour({ start: [9, 48], metres: km * 1000, list: list(), choose: l => l, seconds: 3, ask: async p => { most = Math.max(most, p.reduce((s, q, i) => i ? s + C.dist(p[i - 1], q) : 0, 0)); return p.slice(1).map((q, i) => road(p[i], q)); } });
  assert(r.score > .95, 'score ' + r.score); assert(Math.abs(r.length / km / 1000 - 1) < .08, 'length ' + r.length); assert(most <= 140000, 'asked for ' + most); assert(r.pts.length <= 20000);
  assert(C.dist(r.pts[0], [9, 48]) < 100 && C.dist(r.pts[0], r.pts[r.pts.length - 1]) < 200);
});
test('says so when no loop can be made', async () => {
  await assert.rejects(T.tour({ start: [9, 48], metres: 1e6, list: list(), choose: l => l, seconds: 2, ask: async () => { throw Object.assign(new Error('no'), { router: true }); } }), { code: 'none' });
});
test('a large circle scores like a small one', () => {
  for (const r of [3000, 100000, 800000]) { const c = C.circle([9, 52], r, 200, 720), m = C.score([...c, c[0]]); assert(m.score > .985, r + ': ' + m.score); assert(Math.abs(m.radius / r - 1) < .01, r + ' radius ' + m.radius); }
});
