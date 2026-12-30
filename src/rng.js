// A small seeded generator (mulberry32). The same seed always gives the same island.
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    chance: (p) => next() < p,
    int: (n) => Math.floor(next() * n),
    range: (lo, hi) => lo + next() * (hi - lo),
    pick: (list) => list[Math.floor(next() * list.length)],
    weighted(items, weightOf) {
      let total = 0;
      const w = items.map((x) => { const v = Math.max(0, weightOf(x)); total += v; return v; });
      if (!total) return null;
      let r = next() * total;
      for (let i = 0; i < items.length; i++) { r -= w[i]; if (r < 0) return items[i]; }
      return items[items.length - 1];
    },
    shuffle(list) {
      const a2 = list.slice();
      for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; }
      return a2;
    },
  };
}
