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
  return (await transcribeTimed(samples)).text;
}
export async function transcribeTimed(samples){
  if(!(samples instanceof Float32Array)||!samples.length||samples.length>480000||!samples.every(Number.isFinite))
    throw new RangeError('Expected up to 30 seconds of 16 kHz mono PCM');
  return request('recognize.js',samples);
}
export async function voiceStatus(){return (await request('engine.js',{action:'status'})).installed;}
export async function installVoice(progress){await request('engine.js',{action:'install'},progress);}
export async function removeVoice(){await request('engine.js',{action:'remove'});}
export async function speak(text){
  if(typeof text!=='string'||!text.trim()||text.length>400)throw new RangeError('Expected 1 to 400 characters');
  return (await request('engine.js',{action:'speak',text})).pcm;
}
async function openOCR(language){
  if(!['div','eng','div+eng','eng+div','ara','tam','sin','dvhand'].includes(language))throw new RangeError('Unsupported OCR language');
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
    if(language==='dvhand')await task.setParameters({tessedit_pageseg_mode:'13'});
    else if(oneLine)await task.setParameters({tessedit_pageseg_mode:'7'});
    const {data}=await task.recognize(image,{}, {text:true,blocks:true});
    const {layout}=await import('./documents.mjs');
    const lines=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines)).filter(l=>l.text.trim());
    return {text:data.text,confidence:data.confidence,
      lines:lines.map(({bbox,text,confidence})=>({bbox,text,confidence})),
      ...layout(lines,['ara','div','dvhand'].includes(language))};
  }finally{await task.terminate();}
}

// Reuse a single OCR worker across all PDF pages.
export function recognizePDF(file,language,progress,signal){return documentScan(file,language,progress,signal,false);}
export function analyzePDF(file,language,progress,signal){return documentScan(file,language,progress,signal,true);}
async function documentScan(file,language='div',progress=()=>{},signal,details){
  if(!(file instanceof Blob))throw new TypeError('Expected a PDF file');
  if(language==='dvhand')throw new RangeError('Handwriting requires one cropped image line');
  if(signal?.aborted)throw new Error('Cancelled');
  const {scanPDF}=await import('./documents.mjs');
  const task=await openOCR(language);
  try{return await scanPDF(file,task,progress,()=>Boolean(signal?.aborted),details,['ara','div','dvhand'].includes(language));}
  finally{await task.terminate();}
}

// Each track starts at time zero and contains one separately recorded participant.
export async function transcribeTracks(tracks){
  if(!Array.isArray(tracks)||!tracks.length||tracks.length>16)throw new RangeError('Expected 1–16 tracks');
  const names=new Set(),words=[];
  for(const {speaker,samples} of tracks){
    if(typeof speaker!=='string'||!speaker.trim()||names.has(speaker))throw new TypeError('Use distinct track labels');
    names.add(speaker);
    if(!(samples instanceof Float32Array)||!samples.length)throw new TypeError('Expected mono Float32Array');
    for(let start=0;start<samples.length;){
      let end=Math.min(start+320000,samples.length);
      if(end<samples.length){
        let lowest=Infinity;const limit=end;
        for(let i=end-32000;i<=limit-1600;i+=800){
          let power=0;
          for(let j=i;j<i+1600;j++)power+=samples[j]**2;
          if(power<lowest){lowest=power;end=i+800;}
        }
      }
      try{
        const result=await transcribeTimed(samples.slice(start,end));
        for(const w of result.words)words.push({speaker,text:w.text,start:w.start+start/16000,end:w.end+start/16000});
      }catch(e){if(e.message!=='quiet')throw e;}
      start=end;
    }
  }
  return words.sort((a,b)=>a.start-b.start);
}

// Analyze a rendered page without rerunning recognition.
export {analyzeRaster,analyzeCanvas,readingOrder} from './structure.mjs';
