'use strict';
// Regressions from the independent review. Each case failed before its fix.
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../core/index.cjs');
test('transliteration keeps punctuation around a word and converts the word',()=>{
  for(const [raw,want] of [
    ['miyadhu varahh reethi dhuvaheh.','މިއަދު ވަރަށް ރީތި ދުވަހެއް.'],
    ['dhivehi, raajje','ދިވެހި, ރާއްޖެ'],
    ['"dhivehi" raajje','"ދިވެހި" ރާއްޖެ'],
    ['(maadhama) dhaanan!','(މާދަމާ) ދާނަން!'],
    ['Aharen dhanee male ah.','Aharen ދަނީ މާލެއަށް.']])assert.equal(T.transliterate(raw),want);
});
test('transliteration still leaves addresses, code, tags and joined tokens alone',()=>{
  for(const raw of ['see https://example.org/dhivehi.','a@dhivehi.com','`dhivehi`','@dhivehi','#miadhu','dhivehi:raajje','e.g.','the male at noon.','','.'])
    assert.equal(T.transliterate(raw),raw);
  assert.equal(T.transliterate('dhivehi\n\nraajje.'),'ދިވެހި\n\nރާއްޖެ.');
});
test('a word written twice on purpose is not offered for deletion',()=>{
  for(const s of ['ތަފާތު ތަފާތު ކަންކަން','އެކި އެކި ރަށްރަށް','ބޮޑެތި ބޮޑެތި'])
    assert.deepEqual(T.spellcheck(s).filter(f=>f.kind==='repeat'),[]);
  assert.equal(T.spellcheck('ދިވެހި ދިވެހި ރާއްޖެ')[0].kind,'repeat');
});
test('tense and person hints stay inside one clause',()=>{
  const kinds=s=>T.spellcheck(s).map(f=>f.kind);
  assert.deepEqual(kinds('މާދަމާ ދާން ހުރި މީހާ އިއްޔެ ދިޔައިން'),[]);
  assert.deepEqual(kinds('އަހަރެން ދާނެ ކަމަކަށް ނުވޭ'),[]);
  assert.deepEqual(kinds('އަހަރެން ދާނެ'),['person']);
  assert.deepEqual(kinds('އަހަރެން ދެން ދާނެ.'),['person']);
  assert.deepEqual(kinds('މާދަމާ ދިޔައިން'),['tense']);
  assert.deepEqual(kinds('އިއްޔެ މާލެ ދާނަން'),['tense']);
});
test('fili restore handles long runs, repeated spaces and tabs',()=>{
  assert.equal(T.restoreFili('ދވހ  ރއޖ'),'ދިވެހި  ރާއްޖެ');
  assert.equal(T.restoreFili('ދވހ\tރއޖ'),'ދިވެހި\tރާއްޖެ');
  assert.equal(T.restoreFili('ރއޖ \t ރއޖ\nރއޖ'),'ރާއްޖެ \t ރާއްޖެ\nރާއްޖެ');
  for(const n of [8,9,13,21]){
    const want=Array(n).fill('ދިވެހި ރާއްޖެ').join(' ');
    assert.equal(T.restoreFili(Array(n).fill('ދވހ ރއޖ').join(' ')),want);
    assert.equal(T.restoreFili('ރއޖ '+Array(n).fill('ދވހ ރއޖ').join(' ')),'ރާއްޖެ '+want);
  }
  for(const s of ['a@ރއޖ.com https://x/ރއޖ `ރއޖ`','ދިވެހި ރާއްޖެ',''])assert.equal(T.restoreFili(s),s);
});
