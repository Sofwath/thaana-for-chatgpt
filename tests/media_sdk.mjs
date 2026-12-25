// Media SDK behaviour that needs no model: worker reuse, speech limits and joins
// between recognition pieces. A stub stands in for the engine workers.
import assert from 'node:assert/strict';
const made=[],spoken=[];
const total=16000*45;
globalThis.Worker=class{
  constructor(url){made.push(String(url));}
  terminate(){this.closed=true;}
  postMessage(m){queueMicrotask(()=>{
    if(m instanceof Float32Array){
      // The ramp encodes where this piece starts. Report every half-second word inside it.
      const offset=Math.round(m[0]*total)/16000,words=[];
      for(let k=Math.ceil(offset*2);k*.5+.4<=offset+m.length/16000;k++)words.push({text:'w'+k,start:k*.5-offset,end:k*.5+.4-offset});
      this.onmessage({data:{text:'x',words}});
    }else if(m.action==='speak'){
      spoken.push(m.text);
      this.onmessage({data:{pcm:new Int16Array(m.text.length)}});
    }else this.onmessage({data:{installed:true}});
  });}
};
// Lay the modules out as the package does.
import {mkdtempSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)),kit=mkdtempSync(join(tmpdir(),'thaana-media-'));
for(const f of ['media-sdk/media.mjs','lens/structure.mjs','lens/documents.mjs'])copyFileSync(join(root,f),join(kit,f.split('/')[1]));
const m=await import(pathToFileURL(join(kit,'media.mjs')).href);
// One engine worker serves many requests, in order.
const short=await Promise.all([m.speak('ދިވެހި'),m.speak('ރާއްޖެ'),m.voiceStatus()]);
assert.equal(made.length,1);
assert.deepEqual(spoken,['ދިވެހި','ރާއްޖެ']);
assert.equal(short[0].length,6);
// Text over the engine limit is spoken in pieces cut at spaces and joined.
spoken.length=0;
const long=Array(40).fill('ދިވެހި').join(' ');
const pcm=await m.speak(long);
assert.ok(spoken.length>=2&&spoken.every(s=>s.length<=150&&!/^[\u07a6-\u07b0]/u.test(s)));
assert.equal(spoken.join(' '),long);
assert.equal(pcm.length,spoken.reduce((n,s)=>n+s.length,0));
spoken.length=0;
await m.speak('ދި'.repeat(200));
assert.ok(spoken.length>=3&&spoken.every(s=>s.length<=150&&!/^[\u07a6-\u07b0]/u.test(s)));
assert.equal(spoken.join(''),'ދި'.repeat(200));
// Nothing the voice can read is an explicit error, not an opaque engine failure.
await assert.rejects(()=>m.speak('2026 MVR'),RangeError);
await assert.rejects(()=>m.speak('ދ'.repeat(401)),RangeError);
// Speech with no pause: every word is reported once, in order, across the joins.
const ramp=Float32Array.from({length:total},(_,i)=>i/total);
const words=await m.transcribeTracks([{speaker:'A',samples:ramp}]);
assert.deepEqual(words.map(w=>w.text),Array.from({length:90},(_,k)=>'w'+k));
assert.ok(words.every((w,i)=>Math.abs(w.start-i*.5)<1e-3&&w.speaker==='A'));
assert.equal(made.length,2);
console.log('media SDK checks passed');
process.exit(0);
