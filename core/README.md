# Thaana Core 1.0 RC 1

Unzip and try in Node 20 or later. No packages to install.

```js
const t = require('./thaana-core');
console.log(t.transliterate('dhivehi raajje'));
console.log(t.restoreFili('ދވހ ރއޖ'));
console.log(t.spellcheck('ދިވހި'));
console.log(t.toLatin('ދިވެހި'));
console.log(t.detectScript('ދިވެހި Zoom'));
console.log(t.numberToWords(1250));
console.log(t.keyboardText('divehi'));
console.log(t.searchPlaces("ވދ"));
console.log(t.toDives('ތާނަ'));
```

For a browser, serve the extracted directory and load thaana.js as a classic script. Use globalThis.Thaana for all functions except restoreFili and predictMarks, which need the model.

```js
const response = await fetch('./fili/model.json.gz');
const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
const t = Thaana.create(await new Response(stream).json());
console.log(t.predictMarks('ދވހ ރއޖ'));
```

Serve the gzip file as raw bytes without an HTTP Content-Encoding header. The bundle installs global helpers, so load it once. It contains no Chrome API dependencies. The browser font is separate. Script conversion returns value and warnings. It approximates modern spellings and cannot recover all vowel distinctions or historical conjuncts. Check every suggestion. See fili/NOTICE.md and THIRD_PARTY_NOTICES.md for data sources and license terms.
