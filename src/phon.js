// Sounds. A word is an array of tokens, one token per sound.
// Consonant token: its IPA letter ("t", "tʃ").
// Vowel token: optional stress mark ', the letter, optional ~ (nasal), optional : (long). Example: "'a~:".
// Diphthongs are a vowel plus a glide ("a","j"). Geminates are two equal tokens.

// letter: [place 0 lips .. 1 throat, manner, voiced]
export const CONSONANTS = {
  p: [0, 'stop', 0], b: [0, 'stop', 1], t: [.35, 'stop', 0], d: [.35, 'stop', 1],
  k: [.75, 'stop', 0], g: [.75, 'stop', 1], 'ʔ': [1, 'stop', 0],
  pf: [.05, 'affr', 0], ts: [.35, 'affr', 0], dz: [.35, 'affr', 1], 'tʃ': [.5, 'affr', 0], 'dʒ': [.5, 'affr', 1],
  'ɸ': [0, 'fric', 0], 'β': [0, 'fric', 1], f: [.08, 'fric', 0], v: [.08, 'fric', 1],
  'θ': [.28, 'fric', 0], 'ð': [.28, 'fric', 1], s: [.35, 'fric', 0], z: [.35, 'fric', 1],
  'ʃ': [.5, 'fric', 0], 'ʒ': [.5, 'fric', 1], x: [.75, 'fric', 0], 'ɣ': [.75, 'fric', 1], h: [1, 'fric', 0],
  m: [0, 'nasal', 1], n: [.35, 'nasal', 1], 'ɲ': [.6, 'nasal', 1], 'ŋ': [.75, 'nasal', 1],
  l: [.35, 'lateral', 1], 'ʎ': [.6, 'lateral', 1], r: [.35, 'rhotic', 1],
  j: [.6, 'glide', 1], w: [.6, 'glide', 1],
};
// letter: [height 0 low .. 1 high, back 0 front .. 1 back, round]
export const VOWELS = {
  i: [1, 0, 0], y: [1, 0, 1], u: [1, 1, 1], e: [.66, 0, 0], 'ø': [.66, 0, 1], o: [.66, 1, 1],
  'ə': [.5, .5, 0], 'ɛ': [.33, 0, 0], 'ɔ': [.33, 1, 1], a: [0, .5, 0],
};

const cache = new Map();
export function info(tok) {
  let x = cache.get(tok);
  if (x) return x;
  if (tok in CONSONANTS) {
    const [place, manner, voiced] = CONSONANTS[tok];
    x = { v: false, b: tok, place, manner, voiced: !!voiced };
  } else {
    const m = /^('?)(.)(~?)(:?)$/u.exec(tok);
    if (!m || !(m[2] in VOWELS)) throw new Error(`Unknown sound: ${JSON.stringify(tok)}`);
    const [height, back, round] = VOWELS[m[2]];
    x = { v: true, b: m[2], st: !!m[1], na: !!m[3], lo: !!m[4], height, back, round: !!round };
  }
  cache.set(tok, x);
  return x;
}
export const isV = (t) => t !== undefined && info(t).v;
export const isC = (t) => t !== undefined && !info(t).v;
export const manner = (t) => (t === undefined ? '' : info(t).manner || 'vowel');
export const vowel = (b, { st = false, na = false, lo = false } = {}) => (st ? "'" : '') + b + (na ? '~' : '') + (lo ? ':' : '');
/** The same vowel with some properties changed. */
export const alter = (t, change) => { const x = info(t); return vowel(change.b ?? x.b, { st: x.st, na: x.na, lo: x.lo, ...change }); };

/** Make every word pronounceable again after a change. Part of each law, so a replay gives the same result. */
export function tidy(w) {
  let out = [];
  for (const t of w) {
    const p = out[out.length - 1];
    if (p !== undefined && isC(t) && p === t && (out.length === 1 || out[out.length - 2] === t)) continue; // no geminate at the start, no triples
    if (p !== undefined && isV(t) && isV(p) && info(t).b === info(p).b) { // a+a -> long a
      const x = info(p), y = info(t);
      out[out.length - 1] = vowel(x.b, { st: x.st || y.st, na: x.na || y.na, lo: true });
      continue;
    }
    out.push(t);
  }
  while (out.length > 1 && isC(out.at(-1)) && out.at(-1) === out.at(-2)) out.pop();
  // Break up clusters that are too long.
  let run = 0; const fixed = [];
  out.forEach((t, i) => {
    run = isC(t) ? run + 1 : 0;
    if (run === 4) { fixed.push('ə'); run = 1; }
    fixed.push(t);
  });
  out = fixed;
  if (!out.some(isV)) out.splice(1, 0, "'ə");
  if (!out.some((t) => isV(t) && info(t).st)) { const i = out.findIndex(isV); out[i] = alter(out[i], { st: true }); }
  return out;
}

const NASAL = { a: 'ã', e: 'ẽ', i: 'ĩ', o: 'õ', u: 'ũ', y: 'ỹ' };
export const ipa = (w) => {
  const many = w.filter(isV).length > 1;
  let s = w.map((t) => {
    const x = info(t);
    if (!x.v) return x.b;
    return (many && x.st ? '\u0001' : '') + (x.na ? NASAL[x.b] || x.b + '\u0303' : x.b) + (x.lo ? 'ː' : '');
  });
  // Put the stress mark before the consonant that starts the stressed syllable.
  const i = s.findIndex((c) => c[0] === '\u0001');
  if (i >= 0) {
    s[i] = s[i].slice(1);
    let k = i;
    if (k > 0 && isC(w[k - 1])) k--;
    if (k > 0 && isC(w[k - 1]) && ['l', 'r', 'j', 'w'].includes(w[k]) && ['stop', 'fric'].includes(manner(w[k - 1]))) k--;
    if (k === 1 && isC(w[0])) k = 0;
    s.splice(k, 0, 'ˈ');
  }
  return s.join('');
};

const SPELL = {
  'ʔ': '’', 'tʃ': 'ch', 'dʒ': 'j', 'ʃ': 'sh', 'ʒ': 'zh', 'θ': 'th', 'ð': 'dh', x: 'kh', 'ɣ': 'gh', 'ɸ': 'ph', 'β': 'bh',
  'ŋ': 'ng', 'ɲ': 'ny', 'ʎ': 'ly', j: 'y',
};
const SPELL_V = { 'ə': 'ĕ', 'ɛ': 'è', 'ɔ': 'ò', y: 'ü', 'ø': 'ö' };
const LONG = { a: 'ā', e: 'ē', i: 'ī', o: 'ō', u: 'ū' };
/** A plain spelling for readers who do not know the phonetic alphabet. */
export const spell = (w) => w.map((t) => {
  const x = info(t);
  if (!x.v) return SPELL[x.b] || x.b;
  if (x.na) return NASAL[x.b] || (SPELL_V[x.b] || x.b) + 'ñ';
  if (x.lo) return LONG[x.b] || (SPELL_V[x.b] || x.b).repeat(2);
  return SPELL_V[x.b] || x.b;
}).join('');
export const capital = (s) => { const i = s.search(/\p{L}/u); return i < 0 ? s : s.slice(0, i) + s[i].toUpperCase() + s.slice(i + 1); };

// ---- Distance between words: a weighted edit distance, 0 (same) to 1 (nothing shared) ----
const MANNER_AT = { stop: 0, affr: .3, fric: .55, nasal: 1.4, lateral: 1.6, rhotic: 1.75, glide: 2.2 };
export function soundCost(a, b) {
  if (a === b) return 0;
  const x = info(a), y = info(b);
  let c;
  if (x.v !== y.v) {
    const [vow, con] = x.v ? [x, y] : [y, x];
    c = (con.b === 'j' && vow.height > .6 && !vow.back) || (con.b === 'w' && vow.height > .6 && vow.back) ? .35 : 1;
  } else if (x.v) {
    c = .45 * Math.abs(x.height - y.height) + .35 * Math.abs(x.back - y.back) + (x.round !== y.round ? .12 : 0)
      + (x.lo !== y.lo ? .1 : 0) + (x.na !== y.na ? .12 : 0) + (x.st !== y.st ? .06 : 0);
  } else {
    c = .12 + .55 * Math.abs(x.place - y.place) + .4 * Math.min(1, Math.abs(MANNER_AT[x.manner] - MANNER_AT[y.manner])) + (x.voiced !== y.voiced ? .12 : 0);
  }
  return Math.min(1, c);
}
// Each sound gets a number, so that costs can sit in one flat table.
const number = new Map(), letters = [], codes = new WeakMap(), costs = new Float64Array(256 * 256).fill(-1);
function encode(w) {
  let c = codes.get(w);
  if (!c) codes.set(w, c = Uint8Array.from(w, (t) => { let n = number.get(t); if (n === undefined) { n = letters.push(t) - 1; number.set(t, n); } return n; }));
  return c;
}
const costOf = (i, j) => { const k = i * 256 + j; let c = costs[k]; if (c < 0) c = costs[k] = soundCost(letters[i], letters[j]); return c; };
const GAP = .62;
let row = new Float64Array(64);
export function wordDistance(a, b) {
  if (a === b) return 0;
  const p = encode(a), q = encode(b), n = a.length, m = b.length;
  if (m + 1 > row.length) row = new Float64Array(2 * m + 2);
  for (let j = 0; j <= m; j++) row[j] = j * GAP;
  for (let i = 1; i <= n; i++) {
    let diag = row[0];
    row[0] = i * GAP;
    for (let j = 1; j <= m; j++) {
      const up = row[j];
      row[j] = Math.min(up + GAP, row[j - 1] + GAP, diag + costOf(p[i - 1], q[j - 1]));
      diag = up;
    }
  }
  return Math.min(1, row[m] / Math.max(n, m));
}
