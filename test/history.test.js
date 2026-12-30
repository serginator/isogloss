import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, replay, life, group, SAME_LANGUAGE, TICKS } from '../src/history.js';
import { LAWS, applyLaw } from '../src/laws.js';
import { CONCEPTS } from '../src/lexicon.js';

const seeds = (process.env.SEEDS || '1,2,3').split(',').map(Number);
for (const seed of seeds) {
  const h = simulate(seed), end = h.frames.at(-1), nodes = end.lex.flat();

  test(`seed ${seed}: every word can be replayed from its origin`, () => {
    for (const n of [...nodes, ...end.names]) assert.deepEqual(replay(n, h.changes), n.form);
  });
  test(`seed ${seed}: sound change is regular`, () => {
    // When a village adopts a law, no word in its vocabulary escapes it.
    for (const ch of h.changes) ch.when.forEach((t, v) => {
      if (t < 1 || h.shifts.some((s) => s.village === v)) return;
      const before = h.frames[t - 1].lex[v]; if (!before) return;
      const others = h.changes.filter((c) => c !== ch && c.when[v] === t);
      if (others.length) return; // two laws in one step: the order hides the simple check
      before.forEach((n, c) => {
        const now = h.frames[t].lex[v][c], want = applyLaw(LAWS[ch.law], n.form);
        if (now.kind === 'law' && now.tick === t || now === n) assert.deepEqual(now.form, want, `${CONCEPTS[c]} in village ${v}`);
      });
    });
  });
  test(`seed ${seed}: history is in order and complete`, () => {
    assert.equal(h.frames.length, TICKS + 1);
    assert.ok(end.lex.every((l) => l && l.length === CONCEPTS.length && l.every(Boolean)));
    for (const n of nodes) { const s = life(n); for (let i = 1; i < s.length; i++) assert.ok(s[i].tick >= s[i - 1].tick); assert.ok(s[0].kind === 'root' || s[0].parts); }
  });
  test(`seed ${seed}: one language becomes several`, () => {
    assert.equal(h.frames[1].languages.count, 1);
    assert.ok(end.languages.count >= 2 && end.languages.count < h.S, `${end.languages.count} languages`);
    assert.deepEqual(group(end.under, h.S, end.lex), end.languages);
    for (let i = 0; i < h.S; i++) for (let j = 0; j < h.S; j++) { assert.equal(end.under[i * h.S + j], end.under[j * h.S + i]); if (end.under[i * h.S + j] >= SAME_LANGUAGE) assert.equal(end.languages.of[i], end.languages.of[j]); }
  });
  if (seed === seeds[0]) test('the same seed gives the same history', () => {
    const g = simulate(seed);
    assert.deepEqual(g.frames.at(-1).lex.map((l) => l.map((n) => n.form.join(''))), end.lex.map((l) => l.map((n) => n.form.join(''))));
  });
}
