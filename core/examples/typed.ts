import t, {type Issue, type Edit} from 'thaana-core';
import {graphemes} from 'thaana-core/unicode';
const text='ދިވހި';
const issues:Issue[]=t.spellcheck(text);
const edit=issues.find((x):x is Issue & Edit=>x.fix!==null);
if(edit)console.log(graphemes(t.applyEdits(text,[edit])));
