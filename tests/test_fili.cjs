'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib');
require('../fili/engine');
require('../settings');
const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(__dirname+'/../fili/model.json.gz')));
const engine=createFili(data);
test('Fili model size and valid spellings',()=>{
  assert.equal(data[0].length-1,94916);
  assert.equal(data[3].length,1153023);
  for (const word of data[0].slice(1))assert.equal(engine.predict(word,'','',true),undefined);
});
test('Modes default safely',()=>{
  for(const value of ['off',undefined,{},true])assert.equal(ThaanaSettings.normalize({typingMode:value}).typingMode,'standard');
  for(const typingMode of ['smart','fast'])assert.equal(ThaanaSettings.normalize({typingMode}).typingMode,typingMode);
});
test('Fili works with partial marks and neighbors',()=>{
  assert.equal(engine.predict('ދިވހި','','').pick,'ދިވެހި');
  assert.equal(engine.predict('ރއޖ','','').pick,'');
  assert.equal(engine.predict('ރއޖ','','',true).pick,'ރާއްޖެ');
  assert.equal(engine.predict('ވނ','','އަހަރު',true).pick,'ވަނަ');
  assert.equal(engine.predict('ވނ','','ޖެހޭނީ',true).pick,'ވާން');
  assert.equal(engine.predict('ވނ','','',true).pick,'');
});
test('Smart Latin pair previews require two resolved spellings',()=>{
  assert.equal(engine.pair('ދވހ','ރއޖ'),'ދިވެހި ރާއްޖެ');
  assert.equal(engine.pair('މހރ','ވނ'),'މިހާރު ވަނީ');
  assert.equal(engine.pair('ދިވެހި','ރއޖ'),'');
  assert.equal(engine.pair('ދވހ','ކކކކކކކކކ'),'');
});
