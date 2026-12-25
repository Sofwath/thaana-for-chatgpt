import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ThaanaEditor} from './thaana-core/react.mjs';
import assert from 'node:assert/strict';
const html=renderToStaticMarkup(h(ThaanaEditor,{value:'divehi',onChange:()=>{}}));
assert.match(html,/ދިވެހި/);
assert.match(html,/divehi/);
