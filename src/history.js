// 2,000 years. One village becomes many, and one language becomes many.
//
// The model has two forces that work against each other:
//   - people move away and take their speech with them (a tree)
//   - neighbours copy each other (waves)
// A change crosses from one village to the next only while the two still understand each other.
import { makeRng } from './rng.js';
import { makeIsland } from './island.js';
import { makeProto, CONCEPTS, compoundsOf, nearTo, C, join, placePair } from './lexicon.js';
import { LAWS, applyLaw } from './laws.js';
import { wordDistance } from './phon.js';

export const STEP = 20; // years
export const YEARS = 2000;
export const TICKS = YEARS / STEP;
export const SAME_LANGUAGE = .55; // two villages share a language when they understand at least 55 words in 100
const K = CONCEPTS.length, SMALL = C.small;

const SETTLE_END = 34;            // ticks until the island is full
const LOSS = .0028;               // chance that a word is replaced in one step: about 14 in 100 in 1,000 years
const FRESH = 14;                 // ticks that a change stays fashionable
export const SETTINGS = {
  reach: 26,                      // how far daily contact goes, in travel cost
  invent: .03,                    // chance that a village starts a new sound change in one step
  push: 1.8,                      // how eagerly neighbours copy a change
};

/** How well a listener follows a word at this distance. 1 = fully, 0 = not at all. */
export const followed = (d) => Math.max(0, Math.min(1, 1.2 - d * 2.6));

export function simulate(seed, options) {
  const run = simulateSteps(seed, options);
  for (;;) { const r = run.next(); if (r.done) return r.value; }
}

/** The same simulation in small steps, so that a page can show progress. Yields the tick. */
export function* simulateSteps(seed, { ticks = TICKS, ...custom } = {}) {
  const { reach, invent, push: eager } = { ...SETTINGS, ...custom };
  const rng = makeRng(seed);
  const island = makeIsland(rng);
  const proto = makeProto(rng);
  const S = island.sites.length;

  let ids = 0;
  // A node is one stage in the life of one word in one village. Nodes never change, so villages can share them.
  const node = (form, tick, kind, village, extra = {}) => ({ id: ids++, form, tick, kind, village, prev: null, roots: null, ...extra });
  const words = proto.words.map((form, c) => { const n = node(form, 0, 'root', -1, { concept: c }); n.roots = [n.id]; return n; });

  const settled = new Array(S).fill(-1), parent = new Array(S).fill(-1);
  const lex = new Array(S).fill(null), names = new Array(S).fill(null), nameNow = new Array(S).fill(null);
  const heard = Array.from({ length: S }, () => new Map()); // change index -> tick
  const contact = island.travel.map((row, i) => Float32Array.from(row, (d, j) => (i === j ? 0 : Math.exp(-d / reach))));
  const drift = Array.from({ length: S }, () => rng.range(0, 6.28));
  const weight0 = Array.from({ length: S }, () => Math.exp(rng.range(-.7, .9)));
  const prestige = (i, t) => weight0[i] * (1 + .7 * Math.sin(drift[i] + t / 13));
  const changes = [], shifts = [], frames = [];

  const found = (v, from, t) => {
    settled[v] = t; parent[v] = from;
    lex[v] = from < 0 ? words.slice() : lex[from].slice();
    if (from >= 0) heard[v] = new Map(heard[from]);
    const [a, b] = placePair(rng);
    names[v] = nameNow[v] = node(join(lex[v][a].form, lex[v][b].form), t, 'name', v, { parts: [lex[v][a], lex[v][b]], pair: [a, b] });
  };
  // The first boat lands on the coast.
  const shore = island.sites.map((s, i) => i).filter((i) => island.sites[i].coast < 10);
  found(rng.pick(shore.length ? shore : [0]), -1, 0);

  const effect = (law, v) => { let n = 0; for (const w of lex[v]) if (applyLaw(law, w.form) !== w.form) n++; return n; };
  const adopt = (change, v, t) => {
    heard[v].set(change.index, t);
    change.when[v] = t;
    const law = LAWS[change.law];
    const step = (n) => { const f = applyLaw(law, n.form); return f === n.form ? n : node(f, t, 'law', v, { prev: n, change: change.index, concept: n.concept, roots: n.roots }); };
    const seen = new Map(); // words that share a node keep sharing it
    lex[v] = lex[v].map((n) => { if (!seen.has(n)) seen.set(n, step(n)); return seen.get(n); });
    nameNow[v] = step(nameNow[v]);
  };

  const cache = new Map();
  const nodeDistance = (a, b) => {
    if (a === b) return 0;
    const key = a.id < b.id ? a.id * 4194304 + b.id : b.id * 4194304 + a.id;
    let d = cache.get(key);
    if (d === undefined) cache.set(key, d = wordDistance(a.form, b.form));
    return d;
  };
  const measure = () => { // share of the basic words that i and j understand
    const m = new Float32Array(S * S);
    for (let i = 0; i < S; i++) if (lex[i]) { m[i * S + i] = 1; for (let j = 0; j < i; j++) if (lex[j]) { let s = 0; for (let c = 0; c < K; c++) s += followed(nodeDistance(lex[i][c], lex[j][c])); m[i * S + j] = m[j * S + i] = s / K; } }
    return m;
  };
  let under = measure();

  const replace = (v, c, t) => {
    const L = lex[v], old = L[c], options = [];
    for (const [a, b] of compoundsOf[c]) if (a !== c && b !== c) { const n = L[a].form.length + L[b].form.length; if (n >= 3 && n <= 10) options.push({ w: 3, make: () => node(join(L[a].form, L[b].form), t, 'compound', v, { parts: [L[a], L[b]], roots: [...new Set([...L[a].roots, ...L[b].roots])] }) }); }
    for (const a of nearTo[c]) if (a !== c && L[a].form.length > 1) {
      if (a !== SMALL && c !== SMALL && L[a].form.length + L[SMALL].form.length <= 9) options.push({ w: 2, make: () => node(join(L[a].form, L[SMALL].form), t, 'little', v, { parts: [L[a], L[SMALL]], roots: [...new Set([...L[a].roots, ...L[SMALL].roots])] }) });
      if (L[a].form.length > 2) options.push({ w: .8, make: () => node(L[a].form, t, 'shift', v, { parts: [L[a]], roots: L[a].roots }) });
    }
    for (let j = 0; j < S; j++) if (lex[j] && j !== v && contact[v][j] > .08 && lex[j][c].form.length > 2 && nodeDistance(lex[j][c], old) > .4)
      options.push({ w: 14 * contact[v][j] * prestige(j, t), make: () => loan(v, j, c, t) });
    const o = rng.weighted(options, (x) => x.w);
    if (!o) return;
    const fresh = o.make();
    if (L.some((x, k) => k !== c && fresh.kind !== 'shift' && x.form.join(' ') === fresh.form.join(' '))) return; // never replace one clash with another
    L[c] = Object.assign(fresh, { concept: c, lost: old });
  };
  const loan = (v, j, c, t) => node(lex[j][c].form, t, 'loan', v, { from: j, source: lex[j][c], roots: lex[j][c].roots });

  const snapshot = (t) => frames.push({ tick: t, lex: lex.map((l) => (l ? l.slice() : null)), names: nameNow.slice(), under, languages: group(under, S, lex) });
  snapshot(0);

  for (let t = 1; t <= ticks; t++) {
    const live = []; for (let i = 0; i < S; i++) if (lex[i]) live.push(i);

    // 1. Some people leave and build a new village.
    const want = Math.round(S * Math.min(1, (t / SETTLE_END) ** 1.25));
    for (let n = live.length; n < want; n++) {
      const pairs = [];
      for (const i of live) for (let j = 0; j < S; j++) if (!lex[j] && settled[j] < 0) pairs.push([i, j, Math.exp(-island.travel[i][j] / 26) + 1e-9]);
      const p = rng.weighted(pairs, (x) => x[2]);
      if (!p) break;
      found(p[1], p[0], t);
    }

    // 2. New sound changes start. A law can start only where it would change enough words.
    for (const v of live) if (rng.chance(invent)) {
      const law = rng.weighted(LAWS, (l) => { const n = effect(l, v); return n < 4 ? 0 : l.weight * Math.min(n, 24) ** .6; });
      if (!law) continue;
      const change = { index: changes.length, law: law.index, origin: v, start: t, when: new Array(S).fill(-1), force: Math.exp(rng.range(-.9, 1)) };
      changes.push(change);
      adopt(change, v, t);
    }

    // 3. Changes spread to neighbours who still understand the speakers.
    for (const ch of changes) if (t - ch.start <= FRESH && t > ch.start) {
      const have = live.filter((i) => ch.when[i] >= 0 && ch.when[i] < t);
      for (const j of live) if (!heard[j].has(ch.index)) {
        let push = 0;
        for (const i of have) { const u = under[i * S + j]; if (u > .3) push += contact[i][j] * prestige(i, t) * ((u - .3) / .7) ** 2.2; }
        if (push > .01 && rng.chance(1 - Math.exp(-eager * ch.force * push)) && effect(LAWS[ch.law], j) > 0) adopt(ch, j, t);
      }
    }

    // 4. Words wear out, collide, and are replaced. Neighbours pass new words along.
    for (const v of live) {
      const L = lex[v], byForm = new Map();
      L.forEach((n) => { const k = n.form.join(' '); byForm.set(k, (byForm.get(k) || 0) + 1); });
      for (let c = 0; c < K; c++) {
        const f = L[c].form, clash = byForm.get(f.join(' ')) > 1;
        if (rng.chance(LOSS + (f.length <= 1 ? .1 : 0) + (f.length === 2 ? .004 : 0) + (clash ? .02 : 0) + (f.length > 9 ? .03 : 0))) replace(v, c, t);
      }
      for (let tries = 0; tries < 2; tries++) {
        const c = rng.int(K), j = rng.weighted(live, (i) => (i === v ? 0 : contact[v][i] * prestige(i, t) * (.15 + under[v * S + i])));
        if (j === null || j === undefined) continue;
        const theirs = L[c] && lex[j][c];
        if (contact[v][j] > .1 && theirs.form.length > 1 && !theirs.roots.some((r) => L[c].roots.includes(r)) && rng.chance(.22 * Math.min(1.5, prestige(j, t))))
          L[c] = Object.assign(loan(v, j, c, t), { concept: c, lost: L[c] });
      }
    }

    // 5. Rarely, a whole village gives up its language for that of a strong neighbour. Its name stays.
    if (t > SETTLE_END) for (const v of live) {
      if (!rng.chance(.008)) continue;
      const j = rng.weighted(live, (i) => (i !== v && under[i * S + v] < SAME_LANGUAGE ? contact[v][i] * prestige(i, t) ** 2 : 0));
      if (j === null || contact[v][j] < .12) continue;
      shifts.push({ village: v, to: j, tick: t, last: lex[v].slice() });
      lex[v] = lex[j].slice();
      heard[v] = new Map(heard[j]);
      for (const ch of changes) ch.when[v] = heard[v].has(ch.index) ? heard[v].get(ch.index) : -1;
    }

    under = measure();
    snapshot(t);
    yield t;
  }
  return { seed, island, proto, S, frames, changes, shifts, settled, parent, names, ticks };
}

/** Group villages into languages. A and C share a language if a chain of neighbours who understand each other joins them. */
export function group(under, S, lex) {
  const g = new Int16Array(S).fill(-1); let count = 0;
  for (let i = 0; i < S; i++) if (lex[i] && g[i] < 0) {
    const stack = [i]; g[i] = count;
    while (stack.length) { const a = stack.pop(); for (let b = 0; b < S; b++) if (lex[b] && g[b] < 0 && under[a * S + b] >= SAME_LANGUAGE) { g[b] = count; stack.push(b); } }
    count++;
  }
  return { of: g, count };
}

/** The full life of a word, oldest stage first. Loans and compounds continue into the words they came from. */
export function life(n) {
  const steps = [];
  for (let x = n; x; x = x.kind === 'loan' ? x.source : x.kind === 'shift' ? x.parts[0] : x.prev) steps.push(x);
  return steps.reverse();
}

/** Say the word again from its origin, using only the recorded laws. It must give the same form. */
export function replay(n, changes) {
  if (n.kind === 'root') return n.form;
  if (n.kind === 'law') return applyLaw(LAWS[changes[n.change].law], replay(n.prev, changes));
  if (n.kind === 'loan') return replay(n.source, changes);
  if (n.kind === 'shift') return replay(n.parts[0], changes);
  return join(replay(n.parts[0], changes), replay(n.parts[1], changes)); // compound, little, name
}
