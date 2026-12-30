// Colour from likeness. Villages that understand each other get near colours.
// Each village is a point on a plane. The distance between two points follows how little they understand each other.
// The plane becomes the a and b axes of the OKLab colour space, where equal steps look equal.

export function layout(frames, S, parent) {
  const pos = Array.from({ length: S }, () => null), out = [];
  for (const f of frames) {
    const live = [];
    for (let i = 0; i < S; i++) if (f.lex[i]) { live.push(i); if (!pos[i]) { const p = parent[i] >= 0 && pos[parent[i]] ? pos[parent[i]] : [0, 0], a = i * 2.399963; pos[i] = [p[0] + .01 * Math.cos(a), p[1] + .01 * Math.sin(a)]; } }
    const n = live.length;
    for (let it = 0; it < 14 && n > 1; it++) { // SMACOF: each step can only reduce the error
      const next = live.map((i) => {
        let x = 0, y = 0;
        for (const j of live) if (j !== i) {
          const dx = pos[i][0] - pos[j][0], dy = pos[i][1] - pos[j][1], d = Math.hypot(dx, dy) || 1e-9, want = 1 - f.under[i * S + j];
          x += pos[j][0] + (dx / d) * want; y += pos[j][1] + (dy / d) * want;
        }
        return [x / (n - 1), y / (n - 1)];
      });
      live.forEach((i, k) => { pos[i] = next[k]; });
    }
    const cx = live.reduce((s, i) => s + pos[i][0], 0) / n, cy = live.reduce((s, i) => s + pos[i][1], 0) / n;
    live.forEach((i) => { pos[i] = [pos[i][0] - cx, pos[i][1] - cy]; });
    out.push(pos.map((p) => (p ? p.slice() : null)));
  }
  return out;
}

export function oklab(L, a, b) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
    .map((v) => Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055))));
}
export const likeness = (p) => { const r = Math.hypot(p[0], p[1]) || 1e-9, c = Math.min(.135, r * .3); return oklab(.85, .004 + (p[0] / r) * c, .018 + (p[1] / r) * c); };
