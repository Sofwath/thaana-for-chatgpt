import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ThaanaEditor} from './thaana-core/react.mjs';
import assert from 'node:assert/strict';
const html=renderToStaticMarkup(h(ThaanaEditor,{value:'divehi',onChange:()=>{}}));
assert.match(html,/ދިވެހި/);
assert.match(html,/divehi/);

import {useMessages} from './thaana-core/react.mjs';
import {auditICU,compileMessage,readYAML} from './thaana-core/messages.mjs';
import {reviewDraft,applyReviewed} from './thaana-core/writing.mjs';
function Example(){
  const t=useMessages({hello:'Hello'},{hello:'ސަލާމް'});
  return h('p',{dir:'rtl'},t('hello'));
}
assert.match(renderToStaticMarkup(h(Example)),/ސަލާމް/);
const pattern='{n, plural, =0 {None} one {One} other {# {noun}}}';
assert.equal(compileMessage(pattern,'en')({n:2,noun:'pages'}),'2 pages');
assert.equal(compileMessage('{name}')({name:'ތާނަ'}),'ތާނަ');
assert.deepEqual(auditICU({x:pattern},{x:pattern}),[]);
for(const p of [pattern.replace('noun','thing'),pattern.replace('=0 {None}',''),pattern.replace('n,','k,')])
  assert.equal(auditICU({x:pattern},{x:p})[0].kind,'arguments');
assert.equal(auditICU({x:pattern},{x:'{n, plural, one {x}}'})[0].kind,'target-syntax');
assert.deepEqual(readYAML('home:\n  name: ތާނަ'),{home:{name:'ތާނަ'}});
for(const data of ['x: a\nx: b','x: 123','x: &x abc\ny: *x','- item'])assert.throws(()=>readYAML(data));
assert.throws(()=>readYAML('group: {label: one, "label": two}'),SyntaxError);
assert.deepEqual(readYAML('a: {x: one}\nb: {x: two}'),{a:{x:'one'},b:{x:'two'}});
assert.equal(readYAML('__proto__: ok').__proto__,'ok');
const large=Array.from({length:40000},(_,i)=>'key'+i+': label').join('\n');
assert.equal(Object.keys(readYAML(large)).length,40000);
assert.throws(()=>readYAML(large+'\nkey0: repeated'),SyntaxError);
const text='😀 Divehi ރަށުގެ https://test.test/Divehi `Divehi` މަގޭ ތާނަabc';
const review=reviewDraft(text,{formal:true,terms:{divehi:'Dhivehi'}});
const terms=review.issues.filter(i=>i.kind==='term');
assert.equal(terms.length,1);
assert.equal(applyReviewed(text,terms),text.replace('Divehi','Dhivehi'));
assert.throws(()=>applyReviewed('x'+text,terms));
assert.throws(()=>applyReviewed(text,terms.concat(terms)));
assert.ok(review.issues.some(i=>i.kind==='register'));
assert.ok(review.issues.some(i=>i.kind==='mixed'));
assert.ok(review.words.some(w=>w.analyses.some(a=>a.role==='possessive')));
assert.equal(reviewDraft('މާދަމާ ދިޔައިން').issues.some(x=>x.kind==='tense'),true);
