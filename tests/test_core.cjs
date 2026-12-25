'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib');
require('../fili/engine');
const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(__dirname+'/../fili/model.json.gz')));
const engine=createFili(data);
const {ghost,added,latin,glossary}=require('../core/thaana');
test('short phrases produce marks at the original offsets',()=>{
  const raw='ދވހ ރއޖ';
  const result=ghost(engine,raw);
  assert.equal(result.value,'ދިވެހި ރާއްޖެ');
  assert.deepEqual(result.marks.map(m=>m.index),[0,1,2,4,5,6]);
  assert.equal(ghost(engine,'މއދ ވރށ ރތ ދވހއ').value,'މިއަދު ވަރަށް ރީތި ދުވަހެއް');
});
test('manual marks and consonants survive predictions',()=>{
  assert.equal(added('ދިވހ','ދިވެހި').length,2);
  for(const s of ['ދަވެހި','ދިވެމި','ދިވެެހި','ދވހ'])assert.equal(added('ދިވހ',s),null);
  assert.equal(ghost(engine,'ދިވެހި'),null);
});
test('no mixed identifiers, punctuation or overlong contexts',()=>{
  for(const s of ['ރއޖ@gmail.com','42','ރއޖ\nރއޖ','ރއޖ '.repeat(8)+'ރއޖ'])assert.equal(ghost(engine,s),null);
});
test('Latin rendering retains surrounding text and numbers',()=>{
  assert.equal(latin('ދިވެހި ރާއްޖެ 2026 / Zoom'),'dhivehi raajje 2026 / Zoom');
});
test('offline glossary only replaces complete known lines',()=>{
  const t=glossary();
  assert.equal(t('welcome','dv'),'މަރުޙަބާ');
  assert.equal(t('މަރުޙަބާ','en'),'Welcome');
  assert.equal(t('welcome back','dv'),'welcome back');
});
const api=require('../core/index.cjs');
test('standalone library protects supplied marks and links',()=>{
  assert.equal(api.restoreFili('ދވހ ރއޖ https://example.com/ރއޖ'),'ދިވެހި ރާއްޖެ https://example.com/ރއޖ');
  assert.equal(api.transliterate('dhivehi raajje'),'ދިވެހި ރާއްޖެ');
  assert.equal(api.keyboardText('divehi'),'ދިވެހި');
  assert.equal(api.detectScript('ދިވެހި 2026'),'thaana');
  assert.equal(api.detectScript('ދިވެހި Zoom'),'mixed');
  assert.equal(api.numberToWords(1250),'ހާސް ދެސަތޭކަ ފަންސާސް');
});
test('issues preserve original offsets and exclude code and links',()=>{
  const text='ދިވެހި ދިވެހި https://example.org/ރއޖ `ދވހ` ދިވހި';
  const flags=api.spellcheck(text);
  assert.deepEqual(flags.map(f=>f.kind),['repeat','missing']);
  for(const f of flags)assert.equal(text.slice(f.start,f.end),f.raw);
});
test('literal Dives Akuru pairs, lossy marks and unknown characters',()=>{
  const raw='ކަ ތާނަ އު ދިވެހި ފަ ޕަ';
  const out=api.toDives(raw);
  assert.equal(out.value.codePointAt(0),0x1190c);
  assert.equal(api.fromDives(out.value).value,raw);
  assert.ok(api.toDives('ރޭ').warnings.length);
  assert.equal(api.toDives('އި ޢ 2026').value.slice(-6),'ޢ 2026');
});
test('search the place list in either script without forcing a change',()=>{
  assert.deepEqual(api.searchPlaces('Vaadhoo'),[['vaadhoo','ވާދޫ']]);
  assert.ok(api.searchPlaces('ވދ').some(([key])=>key==='vaadhoo'));
  assert.deepEqual(api.searchPlaces('ކޮނޑޭ'),[['kondey','ކޮނޑޭ']]);
});
