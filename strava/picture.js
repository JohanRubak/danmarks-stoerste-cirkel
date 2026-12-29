// Draws one activity as a PNG: the circle it was aiming for in red, and the route it became. No browser or library needed.
// letters.json holds the outlines of Barlow Condensed Bold (SIL Open Font License), 1000 units to the em.
const zlib = require('node:zlib'), LETTERS = require('./letters.json');
const PAPER = [241, 244, 244], INK = [19, 34, 46], RED = [200, 16, 46], SOFT = [86, 102, 111];

function canvas(W, H) {
  const px = Buffer.alloc(W * H * 3);
  for (let i = 0; i < px.length; i++) px[i] = PAPER[i % 3];
  const blend = (x, y, part, color) => { const o = (y * W + x) * 3; for (let c = 0; c < 3; c++) px[o + c] += Math.round((color[c] - px[o + c]) * part); };

  // A line of the given width. Coverage is collected first, so that overlapping pieces do not show.
  function line(pts, width, color) {
    const cover = new Float32Array(W * H), half = width / 2;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - half - 1)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + half + 1));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - half - 1)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + half + 1));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = len ? Math.max(0, Math.min(1, ((x + .5 - ax) * dx + (y + .5 - ay) * dy) / len)) : 0;
        const c = Math.min(1, half + .5 - Math.hypot(x + .5 - ax - t * dx, y + .5 - ay - t * dy));
        if (c > cover[y * W + x]) cover[y * W + x] = c;
      }
    }
    cover.forEach((c, i) => { if (c > 0) blend(i % W, Math.floor(i / W), c, color); });
  }

  // Text with its baseline at y. Returns where it ends.
  function text(words, x, y, size, color) {
    const s = size / 1000, ROWS = 4;
    for (const ch of words) {
      const [advance, shapes] = LETTERS[ch] || LETTERS['-'], edges = [];
      for (const p of shapes) for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; edges.push([x + p[i] * s, y - p[i + 1] * s, x + p[j] * s, y - p[j + 1] * s]); }
      if (edges.length) {
        const top = Math.max(0, Math.floor(Math.min(...edges.map(e => e[1])))), end = Math.min(H - 1, Math.ceil(Math.max(...edges.map(e => e[1]))));
        for (let row = top; row <= end; row++) {
          const cover = new Map();
          for (let k = 0; k < ROWS; k++) {
            const yy = row + (k + .5) / ROWS, cuts = edges.filter(e => (e[1] > yy) !== (e[3] > yy)).map(e => [e[0] + (yy - e[1]) / (e[3] - e[1]) * (e[2] - e[0]), e[3] > e[1] ? 1 : -1]).sort((a, b) => a[0] - b[0]);
            for (let i = 0, wind = 0; i + 1 < cuts.length; i++) {
              wind += cuts[i][1];
              if (wind) for (let c = Math.max(0, Math.floor(cuts[i][0])); c < Math.min(W, cuts[i + 1][0]); c++) cover.set(c, (cover.get(c) || 0) + Math.max(0, Math.min(c + 1, cuts[i + 1][0]) - Math.max(c, cuts[i][0])) / ROWS);
            }
          }
          for (const [c, part] of cover) blend(c, row, Math.min(1, part), color);
        }
      }
      x += advance * s;
    }
    return x;
  }

  function png() {
    const rows = Buffer.alloc((W * 3 + 1) * H), head = Buffer.alloc(13);
    for (let y = 0; y < H; y++) px.copy(rows, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
    head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
    const chunk = (name, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length, 0); b.write(name, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, data.length + 8)), data.length + 8); return b; };
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
  }
  return { line, text, png };
}

// track: [[lon, lat], …]; circle: { score, center, radius } from Core.score; facts: up to three short lines of text.
function picture(track, circle, facts, percent, name) {
  const W = 1080, H = 1350, c = canvas(W, H), kx = Math.cos(circle.center[1] * Math.PI / 180), M = 111195;
  const at = p => [(p[0] - circle.center[0]) * kx * M, (circle.center[1] - p[1]) * M], pts = track.map(at);
  const reach = pts.reduce((m, p) => Math.max(m, Math.abs(p[0]), Math.abs(p[1])), circle.radius), k = 470 / reach, put = p => [W / 2 + p[0] * k, 530 + p[1] * k];
  // Points closer than a pixel add nothing but time.
  const thin = []; for (const p of pts.map(put)) { const q = thin[thin.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1) thin.push(p); }
  c.line(thin, 11, INK);
  c.line(Array.from({ length: 361 }, (_, i) => put([circle.radius * Math.sin(i * Math.PI / 180), circle.radius * Math.cos(i * Math.PI / 180)])), 5, RED); // on top, so it can always be seen
  const x = c.text(percent, 58, 1262, 270, RED) + 40;
  facts.forEach((f, i) => c.text(f, x, 1130 + i * 66, 60, INK));
  c.text(name, 58, 1322, 34, SOFT);
  return c.png();
}
module.exports = { picture };
