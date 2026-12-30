// Join everything into one HTML file that opens with a double click.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const order = ['rng', 'phon', 'laws', 'lexicon', 'island', 'history', 'colour', 'voice', 'map', 'app'];
// Each module becomes a function, so names in different files cannot collide.
const has = {};
const js = order.map((m) => {
  const src = read(`src/${m}.js`), names = [...src.matchAll(/^export (?:const|function\*?|class) (\w+)/gm)].map((x) => x[1]);
  for (const x of src.matchAll(/^export \{ (.+?) \};/gm)) names.push(...x[1].split(', '));
  has[m] = new Set(names);
  for (const [, n, f] of src.matchAll(/^import \{(.+?)\} from '\.\/(\w+)\.js';/gm)) for (const x of n.split(',')) { const name = x.trim().split(' as ')[0]; if (!has[f]?.has(name)) throw new Error(`${m}.js needs ${name}, but the build does not see it in ${f}.js`); }
  const body = src.replace(/^import \{(.+?)\} from '\.\/(\w+)\.js';/gm, (_, n, f) => `const {${n.replace(/ as /g, ': ')}} = M.${f};`).replace(/^export \{.+\};\n/gm, '').replace(/^export /gm, '');
  return `M.${m} = (() => {\n${body}\nreturn { ${names.join(', ')} };\n})();`;
}).join('\n');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="src/style.css">', () => `<style>\n${read('src/style.css')}</style>`)
  .replace('<script type="module" src="src/app.js"></script>', () => `<script>\n{ const M = {};\n${js}\n}\n</script>`);
if (/src="src|href="src|^import /m.test(html)) throw new Error('A file was not joined');
mkdirSync(new URL('dist', import.meta.url), { recursive: true });
writeFileSync(new URL('dist/isogloss.html', import.meta.url), html);
console.log(`dist/isogloss.html ${(html.length / 1024).toFixed(0)} KB`);
