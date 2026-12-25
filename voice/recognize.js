// Dedicated worker. All model resources are packaged with the extension.
'use strict';
importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./', location.href).href;

function decode({data, dims}, {tokens, blank}, duration) {
  const [batch, frames, width] = dims;
  if (batch !== 1 || width !== tokens.length) throw Error('vocabulary');
  const words=[];
  let previous=blank, word=null;
  for (let frame = 0; frame < frames; frame++) {
    const offset = frame * width;
    let best = 0;
    for (let i = 1; i < width; i++) {
      if (data[offset+i] > data[offset+best]) best = i;
    }
    const token = tokens[best];
    if (best !== previous && best !== blank && token && !token.startsWith('<') && !token.startsWith('[')) {
      if(token==='|')word=null;
      else {
        if(!word){
          word={text:'',start:duration*frame/frames,end:0};
          words.push(word);
        }
        word.text+=token;
      }
    }
    if(word&&best!==blank)word.end=duration*(frame+1)/frames;
    previous = best;
  }
  return {words,text:words.map(w=>w.text).join(' ')};
}

let resources;
onmessage = async ({data: samples}) => {
  try {
    let sum = 0, squares = 0;
    for (const x of samples) { sum += x; squares += x*x; }
    const mean = sum/samples.length;
    const variance = squares/samples.length - mean*mean;
    if (!(variance > 1e-6)) return postMessage({error:'quiet'});
    const scale = Math.sqrt(variance + 1e-7);
    for (let i=0; i<samples.length; i++) samples[i] = (samples[i]-mean)/scale;
    resources ??= Promise.all([fetch("recognition.json").then(r=>r.json()),
      ort.InferenceSession.create(new URL("recognition.onnx",location.href).href,{executionProviders:["wasm"]})]);
    const [vocab,session]=await resources;
    const input = new ort.Tensor('float32',samples,[1,samples.length]);
    const {logits} = await session.run({samples:input});
    const result = decode(logits,vocab,samples.length/16000);
    postMessage(/[ހ-ޥ]/u.test(result.text) ? result : {error:'quiet'});
  } catch (error) {
    console.warn('Dictation engine failed',error.name,String(error.message).slice(0,180));
    postMessage({error:'model'});
  }
};
