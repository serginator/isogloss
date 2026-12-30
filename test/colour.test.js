import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, likeness } from '../src/colour.js';
import { simulate } from '../src/history.js';
test('near colours mean near speech', () => {
  const h = simulate(2), pos = layout(h.frames, h.S, h.parent).at(-1), u = h.frames.at(-1).under, a = [], b = [];
  for (let i = 0; i < h.S; i++) for (let j = 0; j < i; j++) { a.push(1 - u[i * h.S + j]); b.push(Math.hypot(pos[i][0] - pos[j][0], pos[i][1] - pos[j][1])); }
  const mean = (x) => x.reduce((s, v) => s + v, 0) / x.length, ma = mean(a), mb = mean(b);
  const r = a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0) / Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0) * b.reduce((s, v) => s + (v - mb) ** 2, 0));
  assert.ok(r > .7, `correlation ${r.toFixed(2)}`);
  assert.ok(pos.every((p) => likeness(p).every((v) => v >= 0 && v <= 255)));
});
