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

test('Fili worker shares a local load, retries failure and isolates typing modes',async()=>{
  const vm=require('node:vm');
  const id='fixture', sender={id,tab:{id:1},frameId:0,url:'https://chatgpt.com/'};
  const urls=[];
  let listener;
  const runtime={id,getURL:path=>'chrome-extension://fixture/'+path,
    onMessage:{addListener:fn=>{listener=fn;}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../fili/service.js'),'utf8'),{
    chrome:{runtime},createFili,Response,DecompressionStream,
    fetch:async url=>{
      urls.push(url);
      if(urls.length===1)return new Response(null,{status:404});
      return new Response(fs.readFileSync(__dirname+'/../fili/model.json.gz'));
    }
  });
  const base={type:'FILI_PREDICT',mode:'smart',left:'',raw:'ދިވހި',right:''};
  for(const extra of [{mode:'standard'},{raw:'abc'},{raw:'އ'.repeat(37)}])
    assert.equal(listener({...base,...extra},sender,assert.fail),false);
  assert.equal(listener(base,{...sender,id:'other'},assert.fail),false);
  assert.equal(urls.length,0);
  const ask=extra=>new Promise(resolve=>{
    assert.equal(listener({...base,...extra},sender,resolve),true);
  });
  assert.equal((await ask({})).unavailable,true);
  const results=await Promise.all([{}, {raw:'ރއޖ'}, {mode:'fast',raw:'ރއޖ'},
    {mode:'fast',raw:'ވނ',right:'އަހަރު'}, {mode:'fast',raw:'ވނ',right:'ޖެހޭނީ'},
    {mode:'fast',raw:'ވނ'}, {raw:'ދިވެހި'}].map(ask));
  assert.deepEqual(results.map(x=>x.pick),['ދިވެހި',undefined,'ރާއްޖެ','ވަނަ','ވާން',undefined,undefined]);
  assert.deepEqual(urls,Array(2).fill(runtime.getURL('fili/model.json.gz')));
});
