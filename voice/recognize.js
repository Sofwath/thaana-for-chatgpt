// Dedicated worker. All model resources are packaged with the extension.
'use strict';
importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./', location.href).href;

function decode({data, dims}, {tokens, blank}) {
  const [batch, frames, width] = dims;
  if (batch !== 1 || width !== tokens.length) throw Error('vocabulary');
  let previous = blank, text = '';
  for (let frame = 0; frame < frames; frame++) {
    const offset = frame * width;
    let best = 0;
    for (let i = 1; i < width; i++) {
      if (data[offset+i] > data[offset+best]) best = i;
    }
    const token = tokens[best];
    if (best !== previous && best !== blank && token && !token.startsWith('<') && !token.startsWith('[')) {
      text += token === '|' ? ' ' : token;
    }
    previous = best;
  }
  return text.replace(/\s+/g, ' ').trim();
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
    const text = decode(logits,vocab);
    postMessage(/[ހ-ޥ]/u.test(text) ? {text} : {error:'quiet'});
  } catch (error) {
    console.warn('Dictation engine failed',error.name,String(error.message).slice(0,180));
    postMessage({error:'model'});
  }
};
