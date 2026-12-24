'use strict';
// Dedicated worker. No chat text is ever included in a network request.
importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths=new URL('./',location.href).href;
const url='https://huggingface.co/mohamedrayyan/mms-tts-dhivehi-onnx/resolve/27340d41636f62a30a9030f5981c9687fdea5e23/mms-tts-div-finetuned-md-f01.onnx';
const hash='7807eca0f74e787687098b029910b8a3471e7976b1766a2fef0cecdb4b0772a5';
const size=114247128, key=url+'?sha256='+hash;
let model, vocab;
async function prepare(install) {
  if(model)return;
  const store=await caches.open('thaana-voice-1');
  let response=await store.match(key);
  const fresh=!response;
  if(fresh&&!install)throw Error('missing');
  if(fresh)response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
  if(!response.ok)throw Error('download');
  const data=new Uint8Array(size), reader=response.body.getReader();
  let total=0, percent=-1;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    if(total+value.length>size){await reader.cancel();throw Error('size');}
    data.set(value,total);
    total+=value.length;
    if(fresh&&percent!==Math.floor(100*total/size)){
      percent=Math.floor(100*total/size);
      postMessage({percent});
    }
  }
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  if(total!==size||Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')!==hash){
    await store.delete(key);
    throw Error('integrity');
  }
  vocab=await (await fetch('vocab.json')).json();
  const candidate=await ort.InferenceSession.create(data,{executionProviders:['wasm']});
  if(!['input_ids','attention_mask'].every(k=>candidate.inputNames.includes(k))||!candidate.outputNames.includes('waveform'))throw Error('model');
  if(fresh)await store.put(key,new Response(data));
  model=candidate;
}
async function synthesize(text){
  const ids=[0];
  for(const ch of text)if(vocab[ch]!==undefined)ids.push(vocab[ch],0);
  if(ids.length<3||ids.length>321)throw Error('text');
  const tensor=values=>new ort.Tensor('int64',BigInt64Array.from(values,BigInt),[1,ids.length]);
  const {waveform}=await model.run({input_ids:tensor(ids),attention_mask:tensor(ids.map(()=>1))});
  const samples=waveform.data;
  if(!samples.length||!samples.every(Number.isFinite)||!samples.some(x=>Math.abs(x)>0.00001))throw Error('empty');
  const pcm=new Int16Array(samples.length+2880);
  for(let i=0;i<samples.length;i++)pcm[i]=Math.round(Math.max(-1,Math.min(1,samples[i]))*32767);
  return pcm;
}
self.onmessage=async ({data})=>{
  try{
    if(data.action==='remove'){await caches.delete('thaana-voice-1');postMessage({removed:true});return;}
    if(data.action==='status'){postMessage({installed:!!await caches.match(key,{cacheName:'thaana-voice-1'})});return;}
    await prepare(data.action==='install');
    if(data.action==='speak'){
      const pcm=await synthesize(data.text);
      postMessage({pcm},[pcm.buffer]);
    }else postMessage({ready:true});
  }catch(error){postMessage({error:error.message});}
};
