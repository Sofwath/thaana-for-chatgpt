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
