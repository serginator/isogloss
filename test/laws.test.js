import test from 'node:test';
import assert from 'node:assert/strict';
import { LAW, LAWS, applyLaw } from '../src/laws.js';
import { ipa, spell, wordDistance, info, isV } from '../src/phon.js';
import { makeRng } from '../src/rng.js';

const w = (s) => s.split(' ');
const run = (s, ...ids) => ids.reduce((x, id) => applyLaw(LAW[id], x), w(s)).join(' ');

test('laws reproduce their real examples', () => {
  assert.equal(run("w 'i: t a", 'voicing', 'wtov'), "v 'i: d a");               // vita > vida
  assert.equal(run("k r 'e d e r e", 'spirant', 'fade', 'apocope'), "k r 'e: r"); // credere > creer
  assert.equal(run("h 'u n d", 'devoice'), "h 'u n t");                          // Hund
  assert.equal(run("p 'a t e r", 'grimm'), "f 'a θ e r");                        // pater ~ father
  assert.equal(run("d 'e k e m", 'grimm'), "t 'e x e m");                        // decem ~ ten
  assert.equal(run("t a ŋ 'a t a", 'polynesian'), "k a n 'a k a");               // tangata > kanaka
  assert.equal(run("p 'a n a", 'ptof', 'phtoh'), "h 'a n a");                    // pana > hana
  assert.equal(run("m 'u: s i", 'umlaut', 'unround', 'apocope', 'greatshift'), "m 'a j s"); // mice
  assert.equal(run("h 'u: s", 'greatshift'), "h 'a w s");                        // house
  assert.equal(run("'o k t o", 'assim'), "'o t t o");                            // otto
  assert.equal(run("'a k w a", 'kwtop'), "'a p a");                              // apă
  assert.equal(run("n 'o k t e", 'ktjt'), "n 'o j t e");
  assert.equal(run("b 'ɔ n", 'nasalise'), "b 'ɔ~");                              // bon
  assert.equal(run("b r 'i d", 'metath'), "b 'i r d");                           // bird
  assert.equal(run("θ 'u n o r", 'thstop'), "t 'u n o r");
  assert.equal(run("θ 'u n r", 'epenstop'), "θ 'u n d r");                       // thunder
  assert.equal(run("k 'a r", 'rloss'), "k 'a:");                                 // car
  assert.equal(run("t 'a b u l a", 'syncope', 'reduce'), "t 'a b l ə");          // table
  assert.equal(run("s k 'o l a", 'prothesis'), "e s k 'o l a");                  // escuela
  assert.equal(run("p 'e t r a", 'breaking', 'midmerge'), "p j 'e t r a");       // pietra
});

test('the order of two laws matters', () => {
  // Umlaut needs the final i. If the i is lost first, the vowel never moves.
  assert.equal(run("k 'a t i", 'umlaut', 'lower', 'apocope'), "k 'e t");
  assert.equal(run("k 'a t i", 'apocope', 'umlaut'), "k 'a t");
});

test('every law keeps words valid, on many random words', () => {
  const rng = makeRng(7);
  const C = ['p', 't', 'k', 'b', 'd', 'g', 's', 'm', 'n', 'ŋ', 'l', 'r', 'j', 'w', 'h', 'x', 'θ', 'tʃ', 'ʔ', 'ɣ', 'β', 'ʎ'], V = ['a', 'e', 'i', 'o', 'u', 'a:', 'i:', 'o~', 'ə', 'ɛ', 'y'];
  for (let n = 0; n < 3000; n++) {
    let word = [], syl = 1 + rng.int(3), st = rng.int(syl);
    for (let s = 0; s < syl; s++) { if (rng.chance(.9)) word.push(rng.pick(C)); word.push((s === st ? "'" : '') + rng.pick(V)); if (rng.chance(.4)) word.push(rng.pick(C)); }
    for (let k = 0; k < 25; k++) {
      word = applyLaw(rng.pick(LAWS), word);
      word.forEach(info); // throws on an unknown sound
      assert.ok(word.some(isV), 'has a vowel');
      assert.equal(word.filter((t) => isV(t) && info(t).st).length, 1, `one stress in ${word.join(' ')}`);
      assert.ok(ipa(word) && spell(word));
    }
  }
});

test('each law changes at least one shape of word', () => {
  const samples = ["p 'a t i", "'a l b a", "k n 'e s i", "h 'a: r", "'e b o d", "w 'o k t e", "a z 'o~", "j 'i t t u", "p l 'u: n i a", "s t 'a m r o", "θ 'ɛ ð ə", "tʃ 'y ɣ a", "ʃ 'ɔ x", "n j 'a ʎ a", "ʔ 'a ŋ", "t j 'o ɸ e", "'a j t", "g w 'e l a", "b r 'i d", "k 'a n p a", "k 'e s a d i", "'a s e b a l a", "m 'e: n o", "x 'a l e"];
  for (const l of LAWS) assert.ok(samples.some((s) => run(s, l.id) !== s), `${l.id} never fires`);
});

test('distance is symmetric, zero for equal words, and small for small changes', () => {
  const a = w("p 'a t e r"), b = w("f 'a θ e r"), c = w("m 'i l u");
  assert.equal(wordDistance(a, w("p 'a t e r")), 0);
  assert.ok(Math.abs(wordDistance(a, b) - wordDistance(b, a)) < 1e-12);
  assert.ok(wordDistance(a, b) < .3 && wordDistance(a, c) > .5);
});
