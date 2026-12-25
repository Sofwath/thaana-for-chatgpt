const asset=name=>new URL(name,import.meta.url).href;
function request(file,message,progress){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(asset('voice/'+file));
    const timer=setTimeout(()=>end(new Error('timeout')),180000);
    function end(error,data){
      clearTimeout(timer);
      worker.terminate();
      if(error)reject(error);else resolve(data);
    }
    worker.onerror=()=>end(new Error('worker'));
    worker.onmessage=({data})=>{
      if(data.percent!==undefined){progress?.(data.percent);return;}
      end(data.error?new Error(data.error):null,data);
    };
    worker.postMessage(message);
  });
}
export async function transcribe(samples){
  if(!(samples instanceof Float32Array)||!samples.length||samples.length>480000||!samples.every(Number.isFinite))
    throw new RangeError('Expected up to 30 seconds of 16 kHz mono PCM');
  return (await request('recognize.js',samples)).text;
}
export async function voiceStatus(){return (await request('engine.js',{action:'status'})).installed;}
export async function installVoice(progress){await request('engine.js',{action:'install'},progress);}
export async function removeVoice(){await request('engine.js',{action:'remove'});}
export async function speak(text){
  if(typeof text!=='string'||!text.trim()||text.length>400)throw new RangeError('Expected 1 to 400 characters');
  return (await request('engine.js',{action:'speak',text})).pcm;
}
async function openOCR(language){
  if(!['div','eng','div+eng','eng+div','ara','tam','sin'].includes(language))throw new RangeError('Unsupported OCR language');
  const engine=globalThis.Tesseract;
  if(!engine)throw new Error('Include ocr/tesseract.min.js first');
  return engine.createWorker(language,1,{
    workerPath:asset('ocr/worker.min.js'),corePath:asset('ocr/tesseract-core-lstm.wasm.js'),
    langPath:asset('ocr/').slice(0,-1),workerBlobURL:false,cacheMethod:'none'});
}
export async function recognize(image,language='div',oneLine=false){
  if(!(image instanceof Blob||image instanceof HTMLCanvasElement))throw new TypeError('Use a local file or canvas');
  const task=await openOCR(language);
  try{
    if(oneLine)await task.setParameters({tessedit_pageseg_mode:'7'});
    const {data}=await task.recognize(image,{}, {text:true,blocks:true});
    const {tableText}=await import('./documents.mjs');
    const lines=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines)).filter(l=>l.text.trim());
    return {text:data.text,confidence:data.confidence,
      lines:lines.map(({bbox,text,confidence})=>({bbox,text,confidence})),
      tsv:tableText(lines,['ara','div'].includes(language))};
  }finally{await task.terminate();}
}

// Reuse a single OCR worker across all PDF pages.
export async function recognizePDF(file,language='div',progress=()=>{},signal){
  if(!(file instanceof Blob))throw new TypeError('Expected a PDF file');
  if(signal?.aborted)throw new Error('Cancelled');
  const {scanPDF}=await import('./documents.mjs');
  const task=await openOCR(language);
  try{return await scanPDF(file,task,progress,()=>Boolean(signal?.aborted));}
  finally{await task.terminate();}
}
