// The vocabulary: 100 basic meanings, the ways a lost word can be replaced, and the first language.
import { tidy, isV, isC } from './phon.js';

export const CONCEPTS = `I you we one two three four five
water fire sun moon star stone river sea hill forest tree leaf root wind rain snow smoke ash night day path island
person man woman child mother father brother sister name
head eye ear nose mouth tooth tongue hand foot heart blood bone skin horn tail feather
dog fish bird snake goat louse egg
house door boat net pot knife rope salt honey milk bread meat seed
song word god dream
eat drink see hear know sleep die come go give say sing burn
big small long white black red new old good cold warm full dry sweet`.split(/\s+/);
export const C = Object.fromEntries(CONCEPTS.map((c, i) => [c, i]));

// Two words that can join to replace a lost one. The first is the describing word.
const COMPOUNDS = {
  water: ['good drink', 'river drink'], fire: ['warm god', 'burn small'], sun: ['day eye', 'day god', 'warm eye'], moon: ['night sun', 'night eye', 'white sun'],
  star: ['night fire', 'night seed', 'small moon'], stone: ['hill bone', 'old bone'], river: ['long water', 'go water'], sea: ['salt water', 'big water', 'old water'],
  hill: ['big stone', 'stone head'], forest: ['tree house', 'big tree', 'black tree'], tree: ['big root', 'leaf bone'], leaf: ['tree skin', 'tree feather', 'tree ear'],
  root: ['tree foot', 'tree tail'], wind: ['god song', 'go cold'], rain: ['god water', 'small water'], snow: ['white rain', 'cold feather', 'cold ash'],
  smoke: ['fire tail', 'fire feather'], ash: ['fire snow', 'old fire', 'fire bone'], night: ['black day', 'star day'], day: ['white night', 'sun path'],
  path: ['foot river', 'long foot'], island: ['sea stone', 'sea hill'], person: ['word man', 'fire child'], man: ['house father', 'big child'], woman: ['house mother', 'good mother'],
  child: ['small person', 'new person', 'milk person'], mother: ['milk woman', 'old sister'], father: ['old man', 'big brother'], brother: ['milk man', 'house child'], sister: ['milk child', 'house woman'],
  name: ['good word', 'person word'], head: ['eye pot', 'bone pot'], eye: ['see star', 'small sun'], ear: ['head leaf', 'hear leaf'], nose: ['mouth hill', 'head horn'],
  mouth: ['tooth door', 'bread door', 'word door'], tooth: ['mouth stone', 'eat bone'], tongue: ['mouth fish', 'word tail', 'salt knife'], hand: ['five root', 'give foot'], foot: ['go hand', 'path hand'],
  heart: ['blood pot', 'blood stone'], blood: ['red water', 'heart water'], bone: ['blood stone', 'white tree'], skin: ['bone house', 'meat leaf'], horn: ['goat knife', 'head tooth'],
  tail: ['dog rope', 'small rope'], feather: ['bird leaf', 'bird skin'], dog: ['house brother', 'tooth brother'], fish: ['water bird', 'net meat'], bird: ['wind child', 'feather person'],
  snake: ['long tail', 'path rope', 'cold rope'], goat: ['hill milk', 'horn dog'], louse: ['head seed', 'small skin'], egg: ['bird stone', 'bird seed', 'white stone'],
  house: ['fire skin', 'sleep boat'], door: ['house mouth', 'house eye'], boat: ['sea house', 'fish house', 'water tree'], net: ['fish rope', 'fish house'], pot: ['fire house', 'bread house'],
  knife: ['stone tooth', 'meat tooth'], rope: ['long skin', 'long root'], salt: ['sea snow', 'sea ash'], honey: ['sweet blood', 'tree milk', 'sweet water'], milk: ['white water', 'child water'],
  bread: ['fire seed', 'ash stone'], meat: ['goat bread', 'red bread'], seed: ['small egg', 'bread egg'], song: ['god word', 'long word'], word: ['mouth bird', 'tongue seed'],
  god: ['old father', 'night father', 'sea father'], dream: ['night song', 'sleep eye', 'sleep path'], eat: ['bread go', 'tooth give'], drink: ['water give', 'water eat'],
  see: ['eye go', 'eye give'], hear: ['ear give', 'ear go'], know: ['good see', 'old see'], sleep: ['night go', 'dream go'], die: ['long sleep', 'cold go'], come: ['house go', 'new go'],
  go: ['path give', 'foot give'], give: ['hand go', 'hand come'], say: ['word give', 'mouth go'], sing: ['song give', 'bird say'], burn: ['fire eat', 'fire go'],
  big: ['hill old', 'sea full'], small: ['new seed', 'louse seed'], long: ['path big', 'river big'], white: ['snow new', 'milk skin'], black: ['night skin', 'ash skin'], red: ['blood skin', 'blood new'],
  new: ['day white', 'leaf small'], old: ['long day', 'bone dry'], good: ['heart full', 'sweet full'], cold: ['snow full', 'wind full'], warm: ['sun full', 'fire good'], full: ['pot big', 'big good'],
  dry: ['ash old', 'salt old'], sweet: ['honey full', 'honey good'], three: ['two one'], four: ['two two'], five: ['hand full'], we: ['I you'],
};
export const compoundsOf = CONCEPTS.map((c) => (COMPOUNDS[c] || []).map((s) => s.split(' ').map((x) => C[x])).filter((p) => p.every((x) => x !== undefined)));

// A word can also slide from a near meaning, usually with "small" added, as Latin auricula ("little ear") became French oreille.
const NEAR = `sun:day day:sun moon:night star:fire stone:hill river:water sea:water hill:stone forest:tree tree:forest leaf:feather root:foot wind:cold rain:water snow:white smoke:ash ash:smoke
night:black path:river island:stone person:man man:father woman:mother child:small mother:woman father:man brother:child sister:woman name:word head:pot,horn eye:see ear:leaf,hear nose:horn
mouth:door,bone tooth:horn,bone tongue:word hand:foot foot:root heart:stone blood:red bone:horn skin:leaf horn:tooth tail:rope feather:leaf dog:goat fish:snake bird:feather snake:tail
goat:milk louse:seed egg:seed,stone house:door door:mouth boat:pot net:rope pot:head knife:tooth rope:tail salt:sea honey:sweet milk:honey bread:seed meat:bread seed:egg song:word word:name god:father
dream:sleep eat:tooth drink:water see:eye hear:ear know:see sleep:dream die:sleep,go come:go go:foot give:hand say:word sing:song burn:fire big:full small:child long:big white:snow,day black:night,ash
red:blood new:good old:father good:sweet cold:snow warm:fire full:big dry:ash sweet:honey`;
export const nearTo = CONCEPTS.map(() => []);
for (const item of NEAR.split(/\s+/)) { const [a, b] = item.split(':'); nearTo[C[a]] = b.split(',').map((x) => C[x]).filter((x) => x !== undefined); }

const PLACE_FIRST = 'white black red old new big small long cold good sweet dry stone goat bird fish snake salt honey star wind snow moon sun ash god two three horn mother father'.split(' ');
const PLACE_LAST = 'stone river hill forest tree house path door boat water island horn fire'.split(' ');
export const placePair = (rng) => { for (;;) { const a = C[rng.pick(PLACE_FIRST)], b = C[rng.pick(PLACE_LAST)]; if (a !== b) return [a, b]; } };

/** Join two words into one. The first keeps its stress. */
export const join = (a, b) => tidy([...a, ...b.map((t) => (isV(t) ? t.replace("'", '') : t))]);

const SHORT = new Set('I you we one two eat go come give die say'.split(' '));

/** Invent the first language: choose its sounds, then fill the vocabulary. */
export function makeProto(rng) {
  const stops = rng.pick([['p', 't', 'k'], ['p', 't', 'k', 'b', 'd', 'g'], ['p', 't', 'k', 'b', 'd', 'g'], ['p', 't', 'k', 'ʔ'], ['t', 'k', 'b', 'd', 'g']]);
  const cons = [...stops, 'm', 'n', ...rng.pick([['s'], ['s', 'h'], ['s', 'x']]), ...rng.pick([['l', 'r'], ['l', 'r'], ['r'], ['l']]), ...rng.pick([['j', 'w'], ['w'], ['j', 'w']]), ...(rng.chance(.5) ? ['ŋ'] : [])];
  const vows = rng.pick([['a', 'i', 'u'], ['a', 'e', 'i', 'o', 'u'], ['a', 'e', 'i', 'o', 'u'], ['a', 'e', 'i', 'u']]);
  const long = rng.chance(.55) ? .16 : 0;
  const clusters = rng.chance(.55) ? .14 : 0;
  const codas = rng.chance(.8) ? .3 : 0;
  const stress = rng.pick(['first', 'penult', 'penult']);
  const coda = ['n', 'm', 's', 'l', 'r', 't', 'k'].filter((c) => cons.includes(c));
  const cw = new Map(cons.map((c) => [c, rng.range(.4, 1.6)])), vw = new Map(vows.map((v) => [v, v === 'a' ? 1.7 : rng.range(.6, 1.3)]));
  const cPick = () => rng.weighted(cons, (c) => cw.get(c)), vPick = () => rng.weighted(vows, (v) => vw.get(v));
  const seen = new Set();
  const words = CONCEPTS.map((name) => {
    for (let guard = 0; ; guard++) {
      const n = SHORT.has(name) && guard < 40 ? rng.pick([1, 1, 2]) : rng.pick([2, 2, 2, 2, 3]);
      const st = stress === 'first' ? 0 : Math.max(0, n - 2);
      const w = [];
      for (let s = 0; s < n; s++) {
        if (s > 0 || rng.chance(.88)) {
          const c = cPick();
          if (clusters && rng.chance(clusters) && isC(c)) {
            const liquid = ['l', 'r'].filter((x) => cons.includes(x));
            if (c === 's') w.push('s', rng.pick(stops.filter((x) => x !== 'ʔ' && x !== 'b' && x !== 'd' && x !== 'g')));
            else if (stops.includes(c) && c !== 'ʔ' && (s === 0 || isV(w.at(-1)))) w.push(c, rng.pick(liquid));
            else w.push(c);
          } else w.push(c);
        }
        w.push((s === st ? "'" : '') + vPick() + (rng.chance(long) ? ':' : ''));
        if (rng.chance(s < n - 1 ? codas * .8 : codas)) w.push(rng.pick(coda));
      }
      const form = tidy(w), key = form.join(' ');
      if (seen.has(key) || form.length < 2) continue;
      seen.add(key);
      return form;
    }
  });
  return { words, cons, vows, stress, long: long > 0, clusters: clusters > 0, codas: codas > 0 };
}
