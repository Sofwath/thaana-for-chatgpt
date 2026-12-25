# Thaana Core · 1.0.0-rc.8

From the extracted RC8 Agent Kit run `npm install ./thaana-core-1.0.0-rc.8.tgz`. See [Agent setup](AGENT_GUIDE.md) for Python and MCP.

Build Dhivehi search, typing, spelling review and text conversion into a website, Node service or editor. The JavaScript SDK has zero runtime package dependencies. The [Chrome extension](https://github.com/Sofwath/thaana-for-chatgpt/tree/qa/thaana-toolkit-1.0) is a separate application.

[Agent setup and tool contracts](AGENT_GUIDE.md)

[Localization, JSON checks, React and WebAssembly](INTEGRATIONS.md) · [API reference](API.md) · [Integration recipes](RECIPES.md) · [Data and limitations](DATA.md) · [Examples](examples/)

## Try it without installing anything

Extract the SDK ZIP and open a terminal in the folder containing `thaana-core`. With Node 20 or later, run

```sh
node thaana-core/examples/node.mjs
node thaana-core/cli.cjs fili 'ދވހ ރއޖ'
```

The second command prints **ދިވެހި ރާއްޖެ**.

For the local browser playground, run the command below and open [the playground](http://127.0.0.1:8080/examples/browser.html). Stop the server with Ctrl+C.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory thaana-core
```

## Install in an existing project

This is a local preview. No npm registry name is reserved or published. Copy the extracted `thaana-core` directory to `vendor/thaana-core` in your project and keep it there.

```sh
npm install ./vendor/thaana-core --ignore-scripts
```

### Node ESM and TypeScript

```js
import { transliterate, restoreFili, toLatin } from 'thaana-core';

const text = transliterate('dhivehi raajje'); // ދިވެހި ރާއްޖެ
console.log(restoreFili('ދވހ ރއޖ') === text); // true
console.log(toLatin(text)); // dhivehi raajje
```

### CommonJS

```js
const t = require('thaana-core');
console.log(t.spellcheck('ދިވހި')[0].fix); // ދިވެހި
```

### Browser or web worker

Copy `browser.mjs` and `fili/model.json.gz` into the same public directory structure as the ZIP. Inside an ES module served from that directory use

```js
import basic, { loadFili } from './browser.mjs';
console.log(basic.transliterate('dhivehi'));
const t = await loadFili(new URL('./fili/model.json.gz', import.meta.url));
console.log(t.restoreFili('ދވހ ރއޖ'));
```

With a bundler import from `thaana-core/browser` and pass the deployed model URL explicitly. Cache the promise once per worker. For classic scripts load `thaana.js` and use `globalThis.Thaana` with the same loader. ES modules keep helpers private. No extension installation or API key is needed.

### Unicode only

```js
import { searchKey, graphemes } from 'thaana-core/unicode';
console.log(searchKey('ދިވެހި ٢٠٢٦')); // ދވހ 2026
console.log(graphemes('ދިވެހި')); // ['ދި', 'ވެ', 'ހި']
```

### CLI

The local executable is `node_modules/.bin/thaana`. Pass one command and text, or pipe UTF-8 to stdin. Objects and arrays print as JSON. Text prints with one final newline. Unknown commands set exit code 2. A spelling finding is data and does not change the exit code.

| Commands | Functions in the same order |
|---|---|
| thaana, latin, keys, script | transliterate, toLatin, keyboardText, detectScript |
| fili, check, validate, tokens | restoreFili, spellcheck, validate, tokenize |
| amount, places, dives, modern | amountToWords, searchPlaces, toDives, fromDives |

## Build and verify from the repository

Use the repository root. Python 3.10+, Node 20+, npm and TypeScript 5.9 are needed for all packaging checks. The build requires no downloads. The test installs the packed tarball offline into a temporary consumer project.

```sh
python3 tests/build_core.py
python3 tests/check_core.py
```

Use the generated ZIP as the package. Files in the source tree under core/ are build inputs. The repository also has Chrome, OCR, speech and Mac checks documented in its workflow files. The SDK cannot directly record audio, recognize images, speak or contact a language model.

## JavaScript and TypeScript extraction

Install TypeScript in the consuming project and run `npx --no-install thaana-extract src/page.tsx src/app.js > en.json`. The command parses syntax trees without executing source. It extracts literal t, translate and gettext calls, including property calls, static JSX text and selected accessibility attributes. Dynamic keys are reported on stderr. Review unrelated functions with the same names and split JSX strings. Use the Python catalog tools to sync and audit translated keys.
