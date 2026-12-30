// Draws the island. The land is a coloured raster. The coast, rivers and borders are smooth lines on top.
import { W, H } from './island.js';

const smooth = (pts, times, closed) => {
  for (let k = 0; k < times; k++) {
    const out = closed ? [] : [pts[0]], n = pts.length;
    for (let i = 0; i < n - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; out.push([.75 * a[0] + .25 * b[0], .75 * a[1] + .25 * b[1]], [.25 * a[0] + .75 * b[0], .25 * a[1] + .75 * b[1]]); }
    if (!closed) out.push(pts[n - 1]);
    pts = out;
  }
  return pts;
};
const trace = (path, pts, closed) => { pts.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]))); if (closed) path.closePath(); };

/** The coast, as closed lines, from marching squares. */
function coastline(h) {
  const next = new Map(), at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : h[y * W + x]), key = (p) => p[0].toFixed(3) + ',' + p[1].toFixed(3);
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1), t = (p, q) => Math.max(.15, Math.min(.85, p / (p - q)));
    const code = (a > 0) | (b > 0) << 1 | (c > 0) << 2 | (d > 0) << 3;
    if (!code || code === 15) continue;
    const T = () => [x + t(a, b), y], R = () => [x + 1, y + t(b, c)], B = () => [x + t(d, c), y + 1], L = () => [x, y + t(a, d)];
    const seg = (p, q) => next.set(key(p), [p, q]);
    ({ 1: () => seg(L(), T()), 2: () => seg(T(), R()), 3: () => seg(L(), R()), 4: () => seg(R(), B()), 5: () => { seg(L(), T()); seg(R(), B()); }, 6: () => seg(T(), B()), 7: () => seg(L(), B()), 8: () => seg(B(), L()), 9: () => seg(B(), T()), 10: () => { seg(T(), R()); seg(B(), L()); }, 11: () => seg(B(), R()), 12: () => seg(R(), L()), 13: () => seg(R(), T()), 14: () => seg(T(), L()) })[code]();
  }
  const loops = [];
  while (next.size) { const [k0] = next.keys(); let k = k0; const loop = []; while (next.has(k)) { const [p, q] = next.get(k); next.delete(k); loop.push(p); k = key(q); } if (loop.length > 6) loops.push(smooth(loop, 2, true)); }
  return loops;
}

/** Lines between territories, one group for each pair of villages. */
function borders(owner, h) {
  const pairs = new Map(), id = (x, y) => y * (W + 1) + x;
  const add = (a, b, p, q) => { const k = a < b ? a * 256 + b : b * 256 + a; let g = pairs.get(k); if (!g) pairs.set(k, g = new Map()); for (const [s, e] of [[p, q], [q, p]]) { if (!g.has(s)) g.set(s, []); g.get(s).push(e); } };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x, near = h[p] > -.12;
    if (x < W - 1 && owner[p] !== owner[p + 1] && (near || h[p + 1] > -.12)) add(owner[p], owner[p + 1], id(x + 1, y), id(x + 1, y + 1));
    if (y < H - 1 && owner[p] !== owner[p + W] && (near || h[p + W] > -.12)) add(owner[p], owner[p + W], id(x, y + 1), id(x + 1, y + 1));
  }
  const out = [];
  for (const [k, g] of pairs) {
    const path = new Path2D(), used = new Set();
    const edge = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
    const go = (s) => { const line = [s]; let p = s; for (;;) { const q = g.get(p).find((e) => !used.has(edge(p, e))); if (q === undefined) break; used.add(edge(p, q)); line.push(q); p = q; } return line; };
    for (const s of [...[...g.keys()].filter((v) => g.get(v).length !== 2), ...g.keys()]) while (g.get(s).some((e) => !used.has(edge(s, e)))) {
      const line = go(s).map((v) => [v % (W + 1) - .5, Math.floor(v / (W + 1)) - .5]);
      // Average the steps of the grid away, then round the corners. The ends stay in place.
      let pts = line; for (let n = 0; n < 3; n++) pts = pts.map((p, i) => (i && i < pts.length - 1 ? [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4] : p));
      trace(path, smooth(pts, 1, false), false);
    }
    out.push({ a: Math.floor(k / 256), b: k % 256, path });
  }
  return out;
}

const Z = 3; // raster detail: pixels per grid cell
export function makeMap(canvas, island, territory) {
  const { h, rivers } = island, loops = coastline(h), coast = new Path2D();
  loops.forEach((l) => trace(coast, l, true));
  const xs = loops.flat().map((p) => p[0]), ys = loops.flat().map((p) => p[1]);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const lines = borders(territory, h);
  const streams = rivers.flatMap((r) => { // short pieces, so that a river can grow on its way to the sea
    const pts = smooth(r.map(([x, y]) => [x, y]), 2, false), out = [], n = 6;
    for (let i = 0; i < pts.length - 1; i += n) { const p = new Path2D(); trace(p, pts.slice(i, i + n + 1), false); out.push([p, Math.min(1.5, .3 + Math.sqrt(r[Math.min(r.length - 1, Math.floor(i / pts.length * r.length))][2]) / 60)]); }
    return out;
  });

  // Owner and light for each fine pixel. Light comes from the north-west.
  const w = W * Z, hh = H * Z, own = new Int16Array(w * hh), light = new Float32Array(w * hh);
  const lift = Float32Array.from(h, (v) => Math.max(0, v));
  const at = (x, y) => { const x0 = Math.max(0, Math.min(W - 2, Math.floor(x))), y0 = Math.max(0, Math.min(H - 2, Math.floor(y))), u = Math.max(0, Math.min(1, x - x0)), v = Math.max(0, Math.min(1, y - y0)), p = y0 * W + x0; return (lift[p] * (1 - u) + lift[p + 1] * u) * (1 - v) + (lift[p + W] * (1 - u) + lift[p + W + 1] * u) * v; };
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const gx = (x + .5) / Z - .5, gy = (y + .5) / Z - .5, x0 = Math.max(0, Math.min(W - 2, Math.floor(gx))), y0 = Math.max(0, Math.min(H - 2, Math.floor(gy))), u = gx - x0, v = gy - y0, p = y0 * W + x0;
    const c = [p, p + 1, p + W, p + W + 1], q = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]; let best = 0, who = territory[p];
    for (let i = 0; i < 4; i++) { let s = 0; for (let j = 0; j < 4; j++) if (territory[c[j]] === territory[c[i]]) s += q[j]; if (s > best) { best = s; who = territory[c[i]]; } }
    own[y * w + x] = who;
    const slope = (at(gx + 1, gy) - at(gx - 1, gy)) + (at(gx, gy + 1) - at(gx, gy - 1));
    light[y * w + x] = Math.max(.6, Math.min(1.12, 1 + slope * .95 - .1 * at(gx, gy)));
  }
  const raster = document.createElement('canvas'); raster.width = w; raster.height = hh;
  const rc = raster.getContext('2d'), img = rc.createImageData(w, hh), px = new Uint32Array(img.data.buffer), ctx = canvas.getContext('2d');
  let scale = 1, ox = 0, oy = 0, dpr = 1;

  return {
    fit() {
      const r = canvas.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      const pad = r.width < 600 ? 14 : 30;
      scale = Math.min((r.width - 2 * pad) / (box[2] - box[0]), (r.height - 2 * pad) / (box[3] - box[1]));
      ox = r.width / 2 - scale * (box[0] + box[2]) / 2; oy = r.height / 2 - scale * (box[1] + box[3]) / 2;
      return r;
    },
    place: (s) => [ox + scale * s.x, oy + scale * s.y],
    /** paint[i] is [r, g, b] for village i, or null where nobody lives. weigh(a, b) gives [width, colour] for a border. */
    draw(paint, weigh, sea) {
      const wild = [203, 203, 184], col = (c, l) => 0xff000000 | Math.min(255, c[2] * l) << 16 | Math.min(255, c[1] * l) << 8 | Math.min(255, c[0] * l);
      for (let i = 0; i < px.length; i++) px[i] = col(paint[own[i]] || wild, light[i]);
      rc.putImageData(img, 0, 0);
      const g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy); g.lineJoin = g.lineCap = 'round';
      for (const [wd, a] of [[17, .05], [11, .07], [6, .1], [2.4, .22]]) { g.strokeStyle = `rgba(214,240,228,${a})`; g.lineWidth = wd; g.stroke(coast); }
      g.save(); g.clip(coast, 'evenodd'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(raster, -.5, -.5, W, H);
      g.strokeStyle = sea; for (const [p, wd] of streams) { g.lineWidth = wd; g.stroke(p); }
      for (const l of lines) { const s = weigh(l.a, l.b); if (s) { g.lineWidth = s[0] / scale; g.strokeStyle = s[1]; g.stroke(l.path); } }
      g.restore(); g.lineWidth = 1.4 / scale; g.strokeStyle = 'rgba(13,28,26,.75)'; g.stroke(coast);
    },
  };
}
