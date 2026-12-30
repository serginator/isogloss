import { simulateSteps, life, STEP, TICKS } from './history.js';
import { LAWS } from './laws.js';
import { CONCEPTS, C, join } from './lexicon.js';
import { ipa, spell, capital, wordDistance } from './phon.js';
import { layout, likeness, oklab } from './colour.js';
import { makeMap } from './map.js';
import { synth, RATE } from './voice.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FIRST_SEED = 16, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let world = null, map = null, colours = null, pins = [], timer = 0, audio = null, run = 0;
const view = { tick: TICKS, village: 0, word: C.star, mode: 'likeness', letters: 'spell', law: -1 };

const say = (f) => (view.letters === 'ipa' ? ipa(f) : spell(f));
const w = (f) => `<span class="w">${esc(say(f))}</span>`;
const year = (t) => (t * STEP).toLocaleString('en-US');
const frame = () => world.frames[view.tick];
const nameAt = (v, t = view.tick) => { let k = t; while (k < TICKS && !world.frames[k].names[v]) k++; const n = world.frames[k].names[v]; return n ? capital(spell(n.form)) : ''; };
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const wordName = (c) => `“${CONCEPTS[c]}”`;

// Colours for the origins of one word. The most common origin comes first, and stays the same colour through time.
const HUES = [[.86, .075, 1.45], [.8, .1, 3.9], [.82, .1, .45], [.83, .1, 2.5], [.78, .1, 5.3], [.88, .1, 1.85], [.76, .08, 4.6], [.8, .09, .95]].map(([L, c, h]) => oklab(L, c * Math.cos(h), c * Math.sin(h)));
const REST = [186, 190, 184], originKey = (n) => n.roots.join('+');
const origins = new Map();
function originColours(c) {
  if (origins.has(c)) return origins.get(c);
  const count = new Map(); for (const f of world.frames) for (const l of f.lex) if (l) count.set(originKey(l[c]), (count.get(originKey(l[c])) || 0) + 1);
  const m = new Map([...count].sort((a, b) => b[1] - a[1]).map(([k], i) => [k, HUES[i] || REST]));
  origins.set(c, m); return m;
}

function paint() {
  const f = frame(), S = world.S, css = getComputedStyle($('atlas')), sea = css.backgroundColor, u = (a, b) => f.under[a * S + b];
  const change = view.law >= 0 ? world.changes[view.law] : null, has = (v) => change.when[v] >= 0 && change.when[v] <= view.tick;
  const oc = originColours(view.word);
  const col = f.lex.map((l, v) => {
    if (!l) return null;
    if (change) return has(v) ? [247, 178, 160] : [226, 229, 216];
    if (view.mode === 'origin') return oc.get(originKey(l[view.word])) || REST;
    if (view.mode === 'follow') { const x = u(v, view.village); return oklab(.6 + .33 * x, .02 - .03 * x, .015 + .1 * x * x); }
    return likeness(colours[view.tick][v]);
  });
  map.draw(col, (a, b) => {
    if (a < 0 || b < 0 || !f.lex[a] || !f.lex[b]) return null;
    if (change) return has(a) !== has(b) ? [4, '#c8231a'] : [.7, 'rgba(13,28,26,.22)'];
    if (view.mode === 'origin') return originKey(f.lex[a][view.word]) !== originKey(f.lex[b][view.word]) ? [2.6, 'rgba(13,28,26,.8)'] : [.6, 'rgba(13,28,26,.22)'];
    const d = 1 - u(a, b); return [.5 + 6 * d ** 1.6, `rgba(13,28,26,${(.2 + .7 * d).toFixed(2)})`];
  }, sea);

  // Labels. The chosen village is placed first. A label that would cover another one is hidden.
  const box = $('stage').getBoundingClientRect(), used = [], order = pins.map((_, i) => i).sort((a, b) => (b === view.village) - (a === view.village) || world.settled[a] - world.settled[b]);
  for (const i of order) {
    const b = pins[i], l = f.lex[i]; b.hidden = !l; if (!l) continue;
    const [x, y] = map.place(world.island.sites[i]), form = say(l[view.word].form), name = nameAt(i);
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.setProperty('--halo', `rgb(${col[i]})`);
    b.innerHTML = `<i></i><b>${esc(form)}</b><small>${esc(name)}</small>`; b.setAttribute('aria-label', `${name}: ${form}`);
    b.className = 'pin' + (i === view.village ? ' on' : '') + (change && change.origin === i ? ' born' : '');
    const small = box.width < 600, wide = Math.max(form.length * (small ? 7 : 8.2), small && i !== view.village ? 0 : name.length * 7) * (i === view.village ? 1.2 : 1) + 6, r = [x - wide / 2, y - 6, x + wide / 2, y + (small ? 24 : 38)];
    if (used.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) b.classList.add('quiet'); else used.push(r);
  }
}

function captions() {
  const f = frame(), live = f.lex.filter(Boolean).length, n = f.languages.count, change = view.law >= 0 ? world.changes[view.law] : null;
  $('when').textContent = 'Year ' + year(view.tick); $('year').value = view.tick; $('year').setAttribute('aria-valuetext', 'Year ' + year(view.tick));
  $('lead').textContent = view.tick === 0 ? 'One boat lands on an empty island. Its people all speak one language.' : `${plural(live, 'village')}, ${plural(n, 'language')}.` + (n === 1 && live > 8 ? ' Every village still understands its neighbours.' : '');
  let note;
  if (change) {
    const got = change.when.filter((t) => t >= 0 && t <= view.tick).length, law = LAWS[change.law];
    note = view.tick < change.start ? `${law.name} starts in year ${year(change.start)}.` : `${law.name}: ${law.what}. It began near ${nameAt(change.origin)} in year ${year(change.start)}. ${plural(got, 'village has', 'villages have')} it now.`;
  } else if (view.mode === 'origin') note = `The word for ${wordName(view.word)} has ${plural(new Set(f.lex.filter(Boolean).map((l) => originKey(l[view.word]))).size, 'origin')} here. Each colour is one origin.`;
  else if (view.mode === 'follow') note = `Bright land understands ${nameAt(view.village)}. Dark land does not.`;
  else note = 'Near colours mean near speech. A thick border is hard to talk across.';
  $('note').textContent = note; $('clear').hidden = !change;
}

function showCurve() {
  const s = $('curve'), W = s.clientWidth, H = 42; if (!world || !W) return;
  const top = Math.max(4, ...world.frames.map((f) => f.languages.count)), pad = 11, X = (t) => pad + (W - 2 * pad) * t / TICKS, Y = (n) => H - (H - 8) * n / top;
  let d = `M${X(0)},${H}`; world.frames.forEach((f, t) => { d += `L${X(t)},${Y(f.languages.count)}`; }); d += `L${X(TICKS)},${H}Z`;
  const end = world.frames.at(-1).languages.count;
  s.innerHTML = `<path d="${d}" fill="#eaf5ef" opacity=".32"/><text x="${X(TICKS) - 4}" y="${Y(end) - 4}" text-anchor="end" fill="#eaf5ef" font-size="13">${plural(end, 'language')}</text>`;
}

function lifeRows(n) {
  const steps = life(n);
  return steps.map((x, i) => {
    let text = '';
    if (x.kind === 'root') text = `<p>A word of the first language.</p>`;
    if (x.kind === 'law') { const l = LAWS[world.changes[x.change].law]; text = `<button data-law="${x.change}" aria-pressed="${view.law === x.change}">${esc(l.name)}</button><p>${esc(capital(l.what))}.</p><p class="real">${esc(l.real)}.</p>`; }
    if (x.kind === 'loan') text = `<p>Taken from the people of ${esc(nameAt(x.from, x.tick))}.${gone(x)}</p>`;
    if (x.kind === 'compound') text = `<p>A new word, made from “${CONCEPTS[x.parts[0].concept]}” ${w(x.parts[0].form)} and “${CONCEPTS[x.parts[1].concept]}” ${w(x.parts[1].form)}.${gone(x)}</p>`;
    if (x.kind === 'little') text = `<p>From “${CONCEPTS[x.parts[0].concept]}” ${w(x.parts[0].form)} with “small” ${w(x.parts[1].form)} added.${gone(x)}</p>`;
    if (x.kind === 'shift') text = `<p>The word for “${CONCEPTS[x.parts[0].concept]}” took this meaning too.${gone(x)}</p>`;
    return `<li><time>${year(x.tick)}</time><div><span class="f">${esc(say(x.form))}</span>${text}</div></li>`;
  }).reverse().join('');
}
const gone = (x) => (x.lost ? ` It replaced ${w(x.lost.form)}.` : '');

function villageText() {
  const v = view.village, f = frame(), L = f.lex[v];
  if (!L) return `<h2>Nobody lives here yet</h2><p>People arrive in year ${year(world.settled[v])}.</p>`;
  const first = world.names[v], [a, b] = first.pair, now = f.names[v], fresh = join(L[a].form, L[b].form);
  const clear = wordDistance(now.form, fresh) < .3, S = world.S;
  const kin = [...Array(S).keys()].filter((j) => j !== v && f.lex[j] && f.languages.of[j] === f.languages.of[v]);
  const near = kin.sort((p, q) => f.under[v * S + q] - f.under[v * S + p]);
  const others = [...Array(S).keys()].filter((j) => f.lex[j] && f.languages.of[j] !== f.languages.of[v]).sort((p, q) => world.island.travel[v][p] - world.island.travel[v][q]);
  const shift = world.shifts.filter((s) => s.village === v && s.tick <= view.tick).at(-1);
  let out = `<h2>${esc(nameAt(v))}</h2><p>${world.parent[v] < 0 ? 'The first boat landed here.' : `Built in year ${year(world.settled[v])} by people from ${esc(nameAt(world.parent[v]))}.`} `;
  out += near.length ? `Its language is also spoken in ${plural(near.length, 'other village')}. The nearest speech is in ${esc(nameAt(near[0]))}.` : live(f) > 1 ? 'No other village speaks its language.' : '';
  if (others.length) { const o = others[0]; out += ` People here understand ${Math.round(100 * f.under[v * S + o])} words in 100 from ${esc(nameAt(o))}.`; }
  out += `</p><p>The name began as ${w(first.form)}, “${CONCEPTS[a]} ${CONCEPTS[b]}”. `;
  out += clear ? 'People still hear that meaning in it.' : `Nobody hears that now. Today those words are ${w(L[a].form)} and ${w(L[b].form)}.`;
  out += '</p>';
  if (shift) out += `<p>In year ${year(shift.tick)}, the people here gave up their old language for that of ${esc(nameAt(shift.to))}.${say(shift.last[view.word].form) === say(L[view.word].form) ? '' : ` They used to say ${w(shift.last[view.word].form)} for ${wordName(view.word)}.`} The name of the village comes from the old language.</p>`;
  const n = L[view.word];
  return out + `<div class="now"><div><span>${wordName(view.word)}</span><br><strong>${esc(say(n.form))}</strong></div><button id="hear">Hear it</button></div><ol>${lifeRows(n)}</ol>`;
}
const live = (f) => f.lex.filter(Boolean).length;

const TABLE = 'one two three four five water fire star stone eye mother name'.split(' ').map((c) => C[c]);
function table() {
  const f = frame(), S = world.S, groups = Array.from({ length: f.languages.count }, () => []);
  f.lex.forEach((l, i) => { if (l) groups[f.languages.of[i]].push(i); });
  groups.sort((a, b) => b.length - a.length);
  // The village that the rest of its language understands best stands for the language.
  const best = groups.slice(0, 9).map((g) => [g.reduce((m, i) => { const s = g.reduce((t, j) => t + f.under[i * S + j], 0); return s > m[1] ? [i, s] : m; }, [g[0], -1])[0], g.length]);
  $('table').innerHTML = `<thead><tr><th></th><th>First language<small>year 0</small></th>${best.map(([v, n]) => `<th>${esc(nameAt(v))}<small>${plural(n, 'village')}</small></th>`).join('')}</tr></thead><tbody>${TABLE.map((c) => {
    const root = world.frames[0].lex.find(Boolean)[c], keys = [originKey(root)];
    const cells = best.map(([v]) => { const n = f.lex[v][c], k = originKey(n); if (!keys.includes(k)) keys.push(k); return `<td><button data-v="${v}" data-c="${c}" style="background:rgb(${HUES[keys.indexOf(k)] || REST})">${esc(say(n.form))}</button></td>`; }).join('');
    return `<tr><th>${CONCEPTS[c]}</th><td><span style="background:rgb(${HUES[0]})">${esc(say(root.form))}</span></td>${cells}</tr>`;
  }).join('')}</tbody>`;
}

let slow = 0;
function show({ quick = false } = {}) {
  if (!world) return;
  paint(); captions(); $('village').innerHTML = villageText();
  clearTimeout(slow); if (quick) slow = setTimeout(table, 250); else table();
}

function hear() {
  const L = frame().lex[view.village]; if (!L) return;
  try {
    audio ||= new (self.AudioContext || self.webkitAudioContext)(); audio.resume();
    const v = view.village, x = synth(L[view.word].form, { pitch: 95 + (v * 37) % 110, size: 1 + ((v * 37) % 110) / 700 }), b = audio.createBuffer(1, x.length, RATE);
    b.copyToChannel(x, 0); const s = audio.createBufferSource(); s.buffer = b; s.connect(audio.destination); s.start();
  } catch { $('hear').textContent = 'No sound here'; }
}
function play(on = !timer) {
  clearInterval(timer); timer = 0;
  if (on) { if (view.tick >= TICKS) view.tick = 0; if (!frame().lex[view.village]) view.village = world.frames[0].lex.findIndex(Boolean); timer = setInterval(() => { if (view.tick >= TICKS) return play(false); view.tick++; return show({ quick: true }); }, calm ? 400 : 130); show({ quick: true }); }
  $('play').setAttribute('aria-label', timer ? 'Pause' : 'Play'); $('playicon').setAttribute('d', timer ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z');
}

async function start(seed) {
  const mine = ++run; play(false); world = null; $('wait').hidden = false; $('pins').innerHTML = ''; origins.clear(); view.law = -1;
  const pause = () => new Promise((r) => { setTimeout(r); }), steps = simulateSteps(seed);
  await pause();
  let r = steps.next(), mark = performance.now();
  while (!r.done) { if (performance.now() - mark > 40) { $('wait').textContent = `Year ${year(r.value)}`; await pause(); if (mine !== run) return; mark = performance.now(); } r = steps.next(); }
  world = r.value; colours = layout(world.frames, world.S, world.parent); map = makeMap($('map'), world.island, world.island.territory);
  // Open on a village with a good story: one that changed its language, or else the word with the longest life.
  const end = world.frames.at(-1).lex; view.tick = TICKS;
  const tale = (v) => life(end[v][view.word]).length + (world.shifts.some((s) => s.village === v) ? 3 : 0);
  view.village = end.map((_, v) => v).sort((a, b) => tale(b) - tale(a))[0];
  $('pins').innerHTML = world.island.sites.map((_, i) => `<button class="pin" data-v="${i}"></button>`).join(''); pins = [...$('pins').children];
  $('wait').hidden = true; $('seed').textContent = `This is island ${seed}.`;
  map.fit(); showCurve(); show();
}

$('word').innerHTML = CONCEPTS.map((c, i) => `<option value="${i}">${c}</option>`).join(''); $('word').value = view.word;
$('word').onchange = (e) => { view.word = +e.target.value; show(); };
$('mode').onchange = (e) => { view.mode = e.target.value; view.law = -1; show(); };
$('letters').onchange = (e) => { view.letters = e.target.value; show(); };
$('year').oninput = (e) => { play(false); view.tick = +e.target.value; show({ quick: true }); };
$('play').onclick = () => world && play();
$('clear').onclick = () => { view.law = -1; show(); };
$('pins').onclick = (e) => { const b = e.target.closest('.pin'); if (b) { view.village = +b.dataset.v; show(); $('panel').scrollTop = 0; } };
$('village').onclick = (e) => {
  if (e.target.id === 'hear') return hear();
  const b = e.target.closest('[data-law]'); if (!b) return undefined;
  const id = +b.dataset.law; view.law = view.law === id ? -1 : id; show();
  $('village').querySelector(`[data-law="${id}"]`)?.focus({ preventScroll: true });
  if (innerWidth <= 940) $('stage').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  return undefined;
};
$('table').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; view.village = +b.dataset.v; view.word = +b.dataset.c; $('word').value = view.word; view.law = -1; show(); $(innerWidth <= 940 ? 'panel' : 'atlas').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
const fromHash = () => { const m = /^#island-(\d{1,9})$/.exec(location.hash); return m ? +m[1] : FIRST_SEED; };
$('again').onclick = () => { const s = 1 + Math.floor(Math.random() * 99999); location.hash = `island-${s}`; scrollTo({ top: 0 }); };
addEventListener('hashchange', () => start(fromHash()));
const sized = new ResizeObserver(() => { if (world) { map.fit(); showCurve(); paint(); } }); sized.observe($('stage'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => world && paint());
const themed = new MutationObserver(() => world && paint()); themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
start(fromHash());
