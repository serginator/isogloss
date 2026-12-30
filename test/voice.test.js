import test from 'node:test';
import assert from 'node:assert/strict';
import { synth, RATE, FORMANTS } from '../src/voice.js';
import { makeProto } from '../src/lexicon.js';
import { makeRng } from '../src/rng.js';

// Energy in a band, from a direct Fourier sum over a window.
function energy(x, lo, hi, from = 0, to = x.length) {
  let e = 0;
  for (let f = lo; f < hi; f += 40) { let re = 0, im = 0; for (let i = from; i < to; i++) { const h = .5 - .5 * Math.cos(2 * Math.PI * (i - from) / (to - from)), a = 2 * Math.PI * f * i / RATE; re += x[i] * h * Math.cos(a); im += x[i] * h * Math.sin(a); } e += re * re + im * im; }
  return e / ((hi - lo) / 40);
}
test('each vowel has its first two resonances in the right place', () => {
  for (const [v, [f1, f2]] of Object.entries(FORMANTS)) {
    const x = synth(["'" + v + ':'], { pitch: 100 }), from = Math.round(.08 * RATE), to = Math.round(.2 * RATE);
    const near2 = energy(x, f2 - 120, f2 + 120, from, to), valley = energy(x, f2 + 300, f2 + 500, from, to), low = energy(x, f1 - 100, f1 + 100, from, to), over = energy(x, 3200, 3400, from, to);
    assert.ok(near2 > valley, `${v}: second resonance`);
    assert.ok(low > 20 * over, `${v}: first resonance`);
  }
});
test('s is a high hiss, sh is lower, and p starts with silence', () => {
  const at = (w) => { const x = synth(w); return [x, Math.round(.03 * RATE), Math.round(.09 * RATE)]; };
  const [s, a, b] = at(['s', "'a"]), [h] = at(['ʃ', "'a"]);
  assert.ok(energy(s, 5500, 7500, a, b) > energy(s, 2500, 4000, a, b));
  assert.ok(energy(h, 2500, 4000, a, b) > energy(h, 6500, 8500, a, b));
  const p = synth(['p', "'a"]), rms = (f, t) => Math.sqrt(p.slice(f, t).reduce((q, v) => q + v * v, 0) / (t - f));
  assert.ok(rms(0, 1000) < .02 * rms(3000, 5000));
});
test('a whole vocabulary makes clean sound', () => {
  for (const w of makeProto(makeRng(5)).words) { const x = synth(w); assert.ok(x.every(Number.isFinite)); assert.ok(x.length > .1 * RATE && x.length < 2 * RATE); assert.ok(Math.abs(x.at(-1)) < .06, `${w.join(' ')} ends with a click: ${x.at(-1)}`); }
});
