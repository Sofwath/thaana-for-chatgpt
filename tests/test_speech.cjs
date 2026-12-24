'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
require('../voice/speech.js');
const {split,normalize,wav}=global.ThaanaSpeech;
test('Dhivehi dates, leap days and invalid dates',()=>{
  assert.equal(normalize('24/12/2026'),normalize('2026-12-24'));
  assert.match(normalize('٢٤/١٢/٢٠٢٦'),/ޑިސެމްބަރު ސައުވީސް/);
  assert.match(normalize('29/02/2024'),/ފެބްރުއަރީ/);
  assert.doesNotMatch(normalize('29/02/2023'),/ފެބްރުއަރީ/);
});
test('money, decimals, percentages, long IDs, leading zeroes',()=>{
  assert.equal(normalize('1,000'),normalize('1000'));
  assert.match(normalize('2026'),/ދެހާސް ސައްބީސް/);
  assert.equal(normalize('007'),'ސުން ސުން ހަތް');
  assert.match(normalize('-1.05%'),/މައިނަސް އެއް ޕޮއިންޓް ސުން ފަސް އިންސައްތަ/);
  assert.equal(normalize('1234567').split(' ').length,7);
});
test('no URLs, English, blank chunks or cut vowel marks',()=>{
  assert.deepEqual(split('https://example.com/123 hello!'),[]);
  const text=('ދިވެހި '.repeat(210)+'ދި'.repeat(300)).trim();
  const chunks=split(text);
  assert.ok(chunks.length>10);
  assert.ok(chunks.every(c=>c.length<=112&&!/^[ަ-ް]/.test(c)));
  assert.equal(chunks.join('').replaceAll(' ',''),text.replaceAll(' ',''));
});
test('WAV framing has one header and accounts for every PCM block',async()=>{
  const blob=wav([new Int16Array(100),new Int16Array(222)]);
  const h=Buffer.from(await blob.arrayBuffer());
  assert.equal(h.toString('ascii',0,4),'RIFF');
  assert.equal(h.readUInt32LE(24),16000);
  assert.equal(h.readUInt32LE(40),644);
  assert.equal(h.readUInt32LE(4),h.length-8);
  assert.equal(h.length,688);
});
test('voice worker maps Thaana to int64 IDs with VITS blanks and masks',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
  const script=fs.readFileSync(path.join(__dirname,'../voice/engine.js'),'utf8');
  const env={URL,location:{href:'https://example.invalid/voice/engine.js'},self:{},
    importScripts(){},ort:{env:{wasm:{}},Tensor:class{constructor(type,data,dims){Object.assign(this,{type,data,dims});}}},
    vocabulary:require('../voice/vocab.json'),fake:{run(args){this.args=args;return {waveform:{data:new Float32Array(1)}};}}};
  vm.runInNewContext(script+';model=fake;vocab=vocabulary;self.test=synthesize;',env);
  await assert.rejects(env.self.test('ދިވެހި'),/empty/);
  assert.deepEqual(Array.from(env.fake.args.input_ids.data,Number),[0,17,0,7,0,10,0,2,0,14,0,7,0]);
  assert.equal(env.fake.args.input_ids.type,'int64');
  assert.deepEqual(Array.from(env.fake.args.input_ids.dims),[1,13]);
  assert.deepEqual(Array.from(env.fake.args.attention_mask.data,Number),Array(13).fill(1));
});
