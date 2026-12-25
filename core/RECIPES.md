# Integration recipes

All snippets use ES modules. Set up the local package using [the quick start](README.md). When working in a browser use the [browser loader](API.md) for the five model functions.

## Search without requiring the correct fili

```js
import {searchKey} from 'thaana-core/unicode';
const rows = ['ދިވެހި', 'ރާއްޖެ'].map(text => ({text,key:searchKey(text)}));
const term = searchKey('ދވހ');
console.log(rows.filter(row => row.key.includes(term)).map(row => row.text));
```

Store both the original and a non-unique key. A search match is not evidence that the two words mean the same thing. Rebuild search keys when normalization changes.

## Compose mixed Dhivehi and English

```js
import {transliterate, preview} from 'thaana-core';
const names = {vaadhoo:'ވާދޫ', zoom:''};
console.log(transliterate('maadhama vaadhoo Zoom meeting', names));
const left = 'dhivehi raajje';
const hint = preview(left, names);
if (hint && left.endsWith(hint.raw)) {
  console.log(left.slice(0, -hint.raw.length) + hint.value);
}
```

Use only the text before the caret. Hide the hint if the caret, selection, text or active field changes. Avoid password, authentication and payment fields. Let the editor handle composition, navigation and modifier shortcuts. Do not map a pasted Thaana string as Latin keystrokes.

## Review without overwriting a new draft

```js
import {spellcheck, applyEdits} from 'thaana-core';
const before = '📌 ދިވހި';
const issue = spellcheck(before)[0];
function accept(current, suggestion) {
  if (current !== before || suggestion.fix === null) return current;
  return applyEdits(current, [suggestion]);
}
console.log(accept(before, issue));
```

Offsets include the two UTF-16 units of the emoji. Recompute issues after each change. A stale check against the raw span alone cannot catch every change to context.

## Preview a phrase in a browser worker

Serve the worker below as worker.mjs next to browser.mjs and the fili directory. Construct it with `new Worker('./worker.mjs', {type:'module'})`. Ignore replies with an outdated request id. Terminate the worker to release the model.

```js
import {loadFili} from './browser.mjs';
const model = loadFili(new URL('./fili/model.json.gz', import.meta.url));
self.onmessage = async ({data:{id,text}}) => {
  try {
    const t = await model;
    self.postMessage({id, hint:t.predictMarks(text)});
  } catch {
    self.postMessage({id, hint:null, error:'model unavailable'});
  }
};
```

Render suggested marks in a separate layer until accepted. Offsets refer to the original base letters. Use the full returned value to accept a prediction without recalculating positions.

## Render text safely in a UI

Use `<bdi dir="auto" lang="dv">` and set textContent to the stored value. Use a font with Thaana coverage, enough vertical line spacing and a tested fallback. For plain strings in logs or notifications, use isolate() on each variable field. Keep control characters out of the stored source.

## Convert captions without changing cue times

```js
import {parseCaptions, formatCaptions, toLatin} from 'thaana-core';
const srt = '1\n00:00:00,000 --> 00:00:01,500\nދިވެހި';
const rows = parseCaptions(srt);
console.log(formatCaptions(rows.map(r => ({...r,text:toLatin(r.text)})), 'vtt'));
```

Only the text is transformed. Treat caption text as untrusted. Do not use it as markup. To recognize a recording, use the extension's subtitle workspace.

## Troubleshooting

| Symptom | Check |
|---|---|
| restoreFili is undefined | The browser default is the basic object. Use the resolved result of loadFili. |
| Failed fetch or HTML instead of JSON | Check the model URL, HTTP status, server fallback routes, CORS and CSP. Use HTTP locally instead of double-clicking the HTML. |
| Browser missing DecompressionStream | Serve decoded JSON from your own build or pass parsed model data to create. |
| Empty preview or unchanged text | Check capitalization, punctuation, existing marks, word length and dictionary coverage. Abstention is expected. |
| Extra symbols or clipped vowels | Verify font coverage and line height. Count graphemes for display truncation. |
| Installed package missing model | Ensure the model is deployed as a separate asset and included in serverless packaging. |
| TypeScript cannot find exports | Use NodeNext or Bundler resolution with a recent TypeScript. Install the extracted SDK folder, not the extension folder. |
