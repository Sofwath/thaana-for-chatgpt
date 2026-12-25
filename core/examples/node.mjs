import thaana from 'thaana-core';
import { searchKey } from 'thaana-core/unicode';
const text = thaana.transliterate('dhivehi raajje');
console.log({text, key:searchKey(text), predicted:thaana.restoreFili('ދވހ ރއޖ')});
const draft = 'ދިވހި';
const [issue] = thaana.spellcheck(draft);
// In a real editor, wait for the writer to accept this one suggestion.
if (issue?.fix) console.log(thaana.applyEdits(draft,[issue]));
