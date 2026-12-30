// The island: height, coast, rivers, places to live, and how hard it is to walk or sail between them.
export const W = 300;
export const H = 225;

function noise2(rng) {
  const g = new Float32Array(65536).map(() => rng.next());
  const at = (x, y) => g[((y & 255) << 8) | (x & 255)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi);
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
}
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) {
    const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v);
    while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = k; V[i] = v;
  }
  pop() {
    const K = this.k, V = this.v, top = [K[0], V[0]], k = K.pop(), v = V.pop(), n = K.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; }
    return top;
  }
}
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

export function makeIsland(rng, maxSites = 36) {
  const n = noise2(rng), N = W * H;
  const ox = rng.range(0, 200), oy = rng.range(0, 200), angle = rng.range(-.7, .7), bend = rng.range(-.35, .35);
  const fbm = (x, y, o = 5) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * n(x * f, y * f); a *= .5; f *= 2.03; } return s; };
  const h = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x / W - .5) * 2, v = (y / H - .5) * 2;
    const ru = u * Math.cos(angle) + v * Math.sin(angle), rv = -u * Math.sin(angle) + v * Math.cos(angle) + bend * (u * u - .3);
    const edge = Math.max(Math.abs(u), Math.abs(v));
    const body = 1 - Math.hypot(ru / .97, rv / .8) ** 1.7 + (fbm(ox + x / 42, oy + y / 42) - .5) * 1.75;
    const ridge = (1 - Math.abs(fbm(oy + x / 58, ox + y / 58, 4) - .47) * 7) * .62 + fbm(ox + x / 22, y / 22, 3) * .25;
    h[y * W + x] = body - .36 - Math.max(0, edge - .8) * 7 + Math.max(0, ridge) * Math.min(1, Math.max(0, body - .35)) * .9;
  }
  // Drop small specks of land and fill small lakes.
  const seen = new Uint8Array(N);
  const flood = (start, land) => { const c = [start]; seen[start] = 1; for (let i = 0; i < c.length; i++) { const p = c[i], x = p % W; for (const q of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < N && !seen[q] && (h[q] > 0) === land) { seen[q] = 1; c.push(q); } } return c; };
  for (let p = 0; p < N; p++) if (!seen[p]) { const land = h[p] > 0, c = flood(p, land); if (land ? c.length < 260 : c.length < 900) for (const q of c) h[q] = land ? -.05 : .02; }
  let top = 0; for (const v of h) top = Math.max(top, v);
  for (let p = 0; p < N; p++) if (h[p] > 0) h[p] = (h[p] / top) ** 1.15;

  // Distance to the sea, then rivers that run downhill.
  const coast = new Float32Array(N).fill(1e9), hp0 = new Heap();
  for (let p = 0; p < N; p++) if (h[p] <= 0) { coast[p] = 0; hp0.push(0, p); }
  while (hp0.size) { const [d, p] = hp0.pop(); if (d > coast[p]) continue; const x = p % W; for (const [dx, dy, l] of STEPS) { const nx = x + dx, q = p + dx + dy * W; if (nx < 0 || nx >= W || q < 0 || q >= N) continue; if (d + l < coast[q]) { coast[q] = d + l; hp0.push(d + l, q); } } }
  // Priority flood: every land cell learns which neighbour leads down to the sea.
  const down = new Int32Array(N).fill(-1), done = new Uint8Array(N), hp = new Heap(), order = [];
  for (let p = 0; p < N; p++) if (h[p] <= 0) { done[p] = 1; hp.push(h[p] - 1, p); }
  while (hp.size) { const [d, p] = hp.pop(); if (h[p] > 0) order.push(p); const x = p % W; for (const [dx, dy] of STEPS) { const nx = x + dx, q = p + dx + dy * W; if (nx < 0 || nx >= W || q < 0 || q >= N || done[q]) continue; done[q] = 1; down[q] = p; hp.push(Math.max(d, h[q] + .004 * ((q * 7919) % 13) / 13), q); } }
  const flow = new Float32Array(N).fill(1);
  for (let i = order.length - 1; i >= 0; i--) if (down[order[i]] >= 0) flow[down[order[i]]] += flow[order[i]];
  const RIVER = 330, onRiver = new Uint8Array(N), rivers = [];
  const heads = order.filter((p) => flow[p] >= RIVER && !STEPS.some(([dx, dy]) => { const q = p + dx + dy * W; return down[q] === p && flow[q] >= RIVER; }));
  for (const s of heads.sort((a, b) => coast[b] - coast[a])) { const line = []; let p = s; while (p >= 0) { line.push([p % W, Math.floor(p / W), flow[p]]); if (onRiver[p] || h[p] <= 0) break; onRiver[p] = 1; p = down[p]; } if (line.length > 1) rivers.push(line); }

  // The cost to cross each cell.
  const cost = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    const slope = h[p] > 0 && p % W && p > W ? Math.hypot(h[p] - h[p - 1], h[p] - h[p - W]) : 0;
    cost[p] = h[p] <= 0 ? (h[p] > -.5 ? .75 : 1.5) : (1 + 7 * h[p] ** 1.6 + 26 * slope) * (onRiver[p] ? .55 : 1);
  }
  const walk = (starts, landOnly, limit = 1e9) => {
    const d = new Float32Array(N).fill(1e9), who = new Int16Array(N).fill(-1), q = new Heap();
    starts.forEach((p, i) => { d[p] = 0; who[p] = i; q.push(0, p); });
    while (q.size) {
      const [k, p] = q.pop(); if (k > d[p] + 1e-3) continue; if (k > limit) break; const x = p % W;
      for (const [dx, dy, l] of STEPS) {
        const nx = x + dx, r = p + dx + dy * W; if (nx < 0 || nx >= W || r < 0 || r >= N) continue;
        const shore = (h[p] > 0) !== (h[r] > 0) ? (landOnly ? 60 : 9) : 0;
        const c = k + l * (cost[p] + cost[r]) / 2 + shore; if (c < d[r] - 1e-3) { d[r] = c; who[r] = who[p]; q.push(c, r); }
      }
    }
    return { d, who };
  };

  // Good places to live: low land, near a river or the coast, not too close to each other.
  const land = order.filter((p) => { const x = p % W, y = Math.floor(p / W); return x > 9 && y > 9 && x < W - 9 && y < H - 9 && coast[p] > 2.5; });
  const score = new Map(land.map((p) => [p, 1.25 - h[p] * 1.3 + (coast[p] < 9 ? .35 : 0) + (onRiver[p] ? .5 : 0) + rng.next() * .8]));
  const ranked = land.sort((a, b) => score.get(b) - score.get(a)), sites = [];
  for (let gap = 27; gap >= 17 && sites.length < maxSites; gap -= 2.5)
    for (const p of ranked) { if (sites.length >= maxSites) break; const x = p % W, y = Math.floor(p / W); if (sites.every((s) => Math.hypot((s.x - x), (s.y - y) * 1.15) >= gap)) sites.push({ x, y, p, h: h[p], coast: coast[p] }); }
  const S = sites.length, travel = sites.map(() => new Float32Array(S));
  sites.forEach((s, i) => { const { d } = walk([s.p], false, 135); sites.forEach((t, j) => { travel[i][j] = Math.min(400, d[t.p]); }); });
  for (let i = 0; i < S; i++) for (let j = 0; j < i; j++) travel[i][j] = travel[j][i] = (travel[i][j] + travel[j][i]) / 2;
  const { who } = walk(sites.map((s) => s.p), true);
  const owner = who.map((v, p) => (h[p] > 0 ? v : -1));
  return { W, H, h, coast, rivers, sites, travel, owner, territory: who };
}
