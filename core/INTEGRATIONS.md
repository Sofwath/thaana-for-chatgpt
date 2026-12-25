# Localize a web app

Install the extracted SDK as described in README.md. The three subpaths below are ES modules with TypeScript declarations.

## Start with a text field

```html
<textarea id="message" lang="en" dir="auto"></textarea>
```

```js
import {bindInput,mapInput} from 'thaana-core/localize';
const keyboard = bindInput(document.querySelector('#message'));
console.log(mapInput('divehi')); // ދިވެހި
keyboard.setLayout('typewriter');
keyboard.setLayout('phonetic-hh');
keyboard.setLayout(null); // suspend and restore original lang and dir
keyboard.setLayout('phonetic');
keyboard.destroy(); // remove listener when unmounting
```

Use bindInput once per native textarea, text or search field. It handles cancelable single-character insertText beforeinput events, replaces selections and emits input. Native Thaana, IME composition, paste, browser shortcuts and noncancelable input pass through. Native undo behavior can vary. Use your editor's transaction system in rich-text editors. mapInput converts literal keyboard characters including punctuation throughout a string. Apply it to selected keyboard text only. Use keyboardText for simple URL and email protection or transliterate for Latin words. Layouts follow [JTK](JTK-LICENSE.md). The default is phonetic.

## Translate messages and catch missing translations

```js
import {labels,audit,translator,formatDate,formatMVR} from 'thaana-core/localize';
const en = {greeting:'Hello {name}', 'islands.one':'{count} island', 'islands.other':'{count} islands'};
const dv = {greeting:'ސަލާމް {name}', 'islands.one':'{count} ރަށް', 'islands.other':'{count} ރަށް'};
if (audit(en,dv).length) throw Error(JSON.stringify(audit(en,dv)));
const t = translator(en,dv,'dv-MV');
document.documentElement.lang='dv';
document.documentElement.dir='rtl';
document.querySelector('h1').textContent=t('greeting',{name:'Sam'});
console.log(t('islands',{count:2}), formatDate(new Date()), formatMVR(1250.5));
console.log(labels['New chat']);
```

Use flat string dictionaries. The default target is labels, keyed by English UI strings. Use source keys identical to the English labels for that mode. The default locale is dv. Other languages outside dv and dv-* select the English source. Switch both lang and dir when switching languages. Prefer CSS margin-inline-start and text-align:start. Keep email addresses, code and URLs in bdi or isolated LTR spans. Use textContent, never inject HTML.

Audit returns key and kind for missing, extra, placeholders and bidi issues. Check it in CI. Replace named values like {name} with strings or numbers. Each substitution gets directional isolation. Unknown keys return the ID. Missing or invalid translations fall back to the source. Missing arguments throw. Numeric count selects a .one or .other key via Intl.PluralRules. Use a runtime with dv plural data. Nested ICU expressions, automatic translation and rich markup are outside this formatter. formatDate accepts a Date and uses Maldives local time and Gregorian months. formatMVR accepts finite numbers for display, with Latin digits and two decimals. Keep monetary calculations in integer laari.

## Controlled React editor

```jsx
import {useState} from 'react';
import {ThaanaEditor} from 'thaana-core/react';
export function Message(){
  const [value,setValue]=useState('divehi');
  return <ThaanaEditor value={value} onChange={setValue} mode="keyboard" label="Message" />;
}
```

React 18+ is an optional peer. The component previews and waits for acceptance before replacing the field. Use mode="latin" for whole-word suggestions. For custom components use useThaana(value,mode). Spread onCompositionStart and onCompositionEnd onto your field and disable acceptance while composing is true. Read preview for the proposed output.

## WebAssembly

```js
import {createStripper} from 'thaana-core/wasm';
const strip = await createStripper();
console.log(strip('ދިވެހި')); // ދވހ
```

One instance reuses linear memory. The embedded WebAssembly kernel removes U+07A6 through U+07B0. Free the function reference after a large batch. Environments that block WebAssembly can import stripFili from thaana-core/unicode. The WAT source is included. No speedup is assumed.

## Check nested JSON catalogs

Use `inspectCatalog` from `thaana-core/localize` for a read-only check of parsed JSON objects. The existing `audit` and `translator` functions still accept flat dictionaries.

```js
import {inspectCatalog} from 'thaana-core/localize';
const previous = {account: {action: 'Save'}};
const source = {account: {action: 'Delete'}};
const target = {account: {action: 'ސޭވްކުރޭ'}};
const report = inspectCatalog(source, target, previous);
console.log(report.issues); // [{path:'/account/action',kind:'changed'}]
```

Supply the previous source only when comparing revisions. A changed message stays flagged until you review its translation and advance the baseline. The tool never edits catalogs.

| Field | Meaning |
| --- | --- |
| total | Number of source strings |
| clean | Source strings without detected issues. Extra target keys are reported separately. |
| issues | One entry per finding, including multiple findings for the same path |
| path | JSON Pointer. A slash in a key becomes ~1 and a tilde becomes ~0. A dot stays literal. |
| kind | missing, extra, changed, placeholders, bidi or mark |

Run the following from the extracted SDK directory.

```sh
node examples/check-catalog.mjs en.json dv.json
node examples/check-catalog.mjs en.json dv.json previous-en.json
```

Exit code 0 means no issues, 1 means review the JSON report and 2 means the files or arguments were invalid. Reports omit message values. Paths can still contain sensitive information. For a visual review, choose **Check JSON** in the offline handbook and save a report before editing again.

Use objects with unique keys and string leaves. Empty groups contribute zero messages. Arrays, nulls, other scalar values and objects nested beyond 64 levels are rejected. Duplicate keys collapse during standard JSON parsing. The check compares simple named braces, double braces, dollar variables and common printf tokens by count. It does not parse ICU expressions or verify positional meaning, grammar or translation accuracy. Review directional controls and detached or repeated fili manually.
