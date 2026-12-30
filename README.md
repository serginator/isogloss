# Isogloss

An island where one language slowly becomes many.

**Open it here: <https://serginator.js.org/isogloss/>**

One boat lands. Its people speak an invented language of 100 words. For 2,000 years, families build new villages, sounds change, neighbours copy each other, and words die. You can press any village and see the full life of any word, step by step, back to the first boat. You can also hear it.

An *isogloss* is a line on a map between two ways to say the same thing.

## Open it on your computer

- Double-click `dist/isogloss.html`. It is one file.
- Or run `npm start` and open <http://localhost:8177>.

There are no dependencies. The page loads two fonts from Google Fonts, and it also works without them.

## Things to try

1. Press **Play** and look at the borders. A thick border is hard to talk across.
2. Press the name of a sound change in the history of a word. The map shows where that change stopped.
3. Set **Colour shows** to “Origin of this word” and choose *water*.
4. Look for a village that gave up its language. Its name still comes from the old one.
5. Add `#island-7` to the address. Each number is a different island, and it is always the same one.

## How it works

| File | Purpose |
| --- | --- |
| `src/phon.js` | Sounds, spelling, and the distance between two words |
| `src/laws.js` | The sound laws. Each one happened in a real language |
| `src/lexicon.js` | The 100 meanings, the first language, and how lost words are replaced |
| `src/island.js` | Land, rivers, places to live, and the cost of travel |
| `src/history.js` | The simulation |
| `src/colour.js` | Turns likeness of speech into likeness of colour |
| `src/voice.js` | A small speech synthesiser, made from formulas |
| `src/map.js`, `src/app.js` | The page |

Three rules hold for every word:

- **A law is blind.** It looks only at sounds, so it changes every word that fits.
- **Order matters.** The same two laws in a different order give different words.
- **Nothing is decoration.** The tests replay each word from its origin and must get the same form.

A change crosses to a neighbour only while the two villages still understand each other. This one rule makes dialects become languages: less understanding means less copying, and less copying means less understanding.

## Limits

- “The same language” means that two villages understand at least 55 words in 100, directly or through a chain. I chose that number.
- I set the speed of change by hand, so that 2,000 years usually give between 1 and 20 languages.
- There is no grammar, tone, writing or war.

## Commands

```bash
npm test                      # all tests
SEEDS=4,5,6 npm test          # the history tests on other islands
npm run build                 # write dist/isogloss.html
```

## License

[MIT](LICENSE)
