// A small talking machine. It builds a voice from a buzz, some noise, and four resonances that move like a mouth.
import { info, isV } from './phon.js';

export const RATE = 22050;
export const FORMANTS = {
  i: [280, 2250, 2950], y: [280, 1850, 2350], u: [310, 850, 2250], e: [400, 2050, 2650], 'ø': [400, 1600, 2300], o: [430, 880, 2400],
  'ə': [500, 1450, 2500], 'ɛ': [570, 1850, 2550], 'ɔ': [590, 920, 2450], a: [760, 1350, 2550],
};
// Where the second and third resonance point for each place in the mouth.
const locus = (place) => (place < .1 ? [900, 2300] : place < .45 ? [1750, 2650] : place < .7 ? [2050, 2750] : place < .9 ? [1500, 2100] : null);
// Noise: centre, width, loudness.
const HISS = {
  s: [6500, 2200, .5], z: [6500, 2200, .32], 'ʃ': [3300, 1500, .5], 'ʒ': [3300, 1500, .32], f: [5200, 6000, .16], v: [5200, 6000, .09], 'θ': [6000, 6000, .15], 'ð': [6000, 6000, .07],
  x: [1700, 900, .3], 'ɣ': [1600, 900, .12], 'ɸ': [2200, 4500, .13], 'β': [2200, 4500, .06],
};
const BURST = { p: [900, 1500], b: [900, 1500], t: [4200, 2500], d: [4200, 2500], k: [1900, 900], g: [1900, 900], ts: HISS.s, dz: HISS.z, 'tʃ': HISS['ʃ'], 'dʒ': HISS['ʒ'], pf: HISS.f };

/** Turn a word into a list of short sound targets. */
export function score(w) {
  const out = [], many = w.filter(isV).length > 1;
  const add = (ms, f, o = {}) => out.push({ ms, f, voice: 0, breath: 0, hiss: 0, hc: 4000, hw: 2000, nasal: 0, glide: 30, stress: 0, ...o });
  w.forEach((t, i) => {
    const x = info(t);
    const nearV = [w[i + 1], w[i - 1]].find((s) => s !== undefined && isV(s)), around = nearV ? FORMANTS[info(nearV).b] : FORMANTS['ə'];
    if (x.v) {
      const ms = (x.b === 'ə' ? 75 : 105) * (x.lo ? 1.75 : 1) * (x.st && many ? 1.25 : 1) * (i === w.length - 1 ? 1.3 : 1);
      return add(ms, FORMANTS[x.b], { voice: x.st || !many ? 1 : .75, nasal: x.na ? .8 : 0, stress: x.st ? 1 : 0, glide: 45 });
    }
    const loc = locus(x.place), F = (f1) => [f1, loc ? .65 * loc[0] + .35 * around[1] : around[1], loc ? .6 * loc[1] + .4 * around[2] : around[2]];
    const twin = w[i + 1] === t; // first half of a double consonant: hold it
    if (x.manner === 'stop' || x.manner === 'affr') {
      add(twin ? 90 : 62, F(220), { voice: x.voiced ? .16 : 0, glide: 18 });
      if (twin || t === 'ʔ') return undefined;
      const [hc, hw] = BURST[t];
      if (x.manner === 'affr') return add(70, F(280), { hiss: HISS[{ ts: 's', dz: 'z', 'tʃ': 'ʃ', 'dʒ': 'ʒ', pf: 'f' }[t]][2], hc, hw, voice: x.voiced ? .3 : 0, glide: 6 });
      add(9, F(300), { hiss: .45, hc, hw, voice: x.voiced ? .3 : 0, glide: 2 });
      return x.voiced ? undefined : add(22, F(420), { breath: .18, glide: 12 });
    }
    if (t === 'h') return add(70, around, { breath: .3, glide: 25 });
    if (x.manner === 'fric') { const [hc, hw, hiss] = HISS[t]; return add(x.voiced ? 75 : 100, F(300), { hiss, hc, hw, voice: x.voiced ? .4 : 0, glide: 18 }); }
    if (x.manner === 'nasal') return add(75, [270, F(0)[1], 2400], { voice: .5, nasal: 1, glide: 14 });
    if (t === 'l') return add(65, [360, 1250, 2800], { voice: .6, glide: 18 });
    if (t === 'ʎ') return add(75, [300, 2050, 2900], { voice: .6, glide: 25 });
    if (t === 'r') { add(24, [400, 1400, 2300], { voice: .55, glide: 10 }); return add(20, [320, 1500, 2300], { voice: .08, glide: 6 }); }
    if (t === 'j') return add(65, [290, 2200, 2950], { voice: .7, glide: 45 });
    return add(65, [320, 750, 2250], { voice: .7, glide: 45 }); // w
  });
  return out;
}

function resonator() { // one resonance, unity gain at 0 Hz
  let a = 0, b = 0, c = 0, y1 = 0, y2 = 0;
  return { set(f, bw) { const r = Math.exp(-Math.PI * bw / RATE); c = -r * r; b = 2 * r * Math.cos(2 * Math.PI * f / RATE); a = 1 - b - c; }, run(x) { const y = a * x + b * y1 + c * y2; y2 = y1; y1 = y; return y; } };
}

/** Build the sound itself: samples from -1 to 1. */
export function synth(w, { pitch = 118, size = 1 } = {}) {
  const parts = score(w), total = parts.reduce((s, p) => s + p.ms, 0) + 90, N = Math.round(total * RATE / 1000), out = new Float32Array(N);
  const F = [resonator(), resonator(), resonator(), resonator()], hiss = resonator();
  let rand = 12345; const noise = () => { rand = (Math.imul(rand, 1103515245) + 12345) & 0x7fffffff; return rand / 0x3fffffff - 1; };
  let phase = 0, k = 0, begun = 0, last = 0, was = { f: parts[0].f, voice: 0, breath: 0, hiss: 0, nasal: 0, stress: 0 }, now = { ...was }, hx = 0;
  const silent = { ms: 1e9, f: parts.at(-1).f, voice: 0, breath: 0, hiss: 0, hc: 4000, hw: 2000, nasal: 0, glide: 45, stress: 0 };
  let f0 = pitch, hc = 0;
  for (let i = 0; i < N; i++) {
    const ms = i * 1000 / RATE;
    while (k < parts.length && ms - begun >= parts[k].ms) { begun += parts[k].ms; k++; was = { ...now }; }
    const p = parts[k] || silent;
    if (i % 32 === 0) {
      const u = Math.min(1, (ms - begun) / p.glide), e = u * u * (3 - 2 * u), mix = (a, b) => a + (b - a) * e;
      now = { f: p.f.map((v, j) => mix(was.f[j], v)), voice: mix(was.voice, p.voice), breath: mix(was.breath, p.breath), hiss: mix(was.hiss, p.hiss), nasal: mix(was.nasal, p.nasal), stress: mix(was.stress, p.stress) };
      F[0].set(now.f[0] * size, 65 + 110 * now.nasal); F[1].set(now.f[1] * size, 90 + 60 * now.nasal); F[2].set(now.f[2] * size, 140); F[3].set(3600 * size, 260);
      if (p.hiss && hc !== p.hc) { hc = p.hc; hiss.set(p.hc, p.hw); }
      f0 = pitch * (1.06 - .2 * ms / total + .17 * now.stress);
    }
    phase += f0 / RATE; if (phase >= 1) phase -= 1;
    const g = phase < .6 ? (phase / .6) ** 2 * (3 - 2 * phase / .6) : phase < .75 ? 1 - ((phase - .6) / .15) ** 2 : 0; // air through the vocal folds
    const buzz = (g - last) * 9; last = g;
    const n = noise();
    let y = buzz * now.voice + n * now.breath * .35;
    for (const r of F) y = r.run(y);
    const hs = hiss.run(n), hp = hs - hx; hx = hs; // the difference removes the low part of the noise
    out[i] = y * (1 - .35 * now.nasal) + hp * now.hiss * (p.voice && p.hiss ? .6 + .4 * now.voice : 1) * .6;
  }
  let peak = 1e-6; for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < N; i++) out[i] *= .8 / peak;
  return out;
}
