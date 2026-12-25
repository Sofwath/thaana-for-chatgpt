const asset=name=>new URL(name,import.meta.url).href;
// One worker per engine stays open while it is in use, so the model loads once. It is
// closed after 30 seconds without a request, and at once after a failure or timeout.
// Requests to one engine run one at a time.
const engines=new Map();
function request(file,message,progress){
  const slot=engines.get(file)??{queue:Promise.resolve(),worker:null,idle:0};
  engines.set(file,slot);
  const run=()=>new Promise((resolve,reject)=>{
    clearTimeout(slot.idle);
    const worker=slot.worker??=new Worker(asset('voice/'+file));
    const close=()=>{worker.terminate();if(slot.worker===worker)slot.worker=null;};
    const timer=setTimeout(()=>end(new Error('timeout'),null,true),180000);
    function end(error,data,broken){
      clearTimeout(timer);
      worker.onmessage=worker.onerror=null;
      if(broken)close();else slot.idle=setTimeout(close,30000);
      if(error)reject(error);else resolve(data);
    }
    worker.onerror=()=>end(new Error('worker'),null,true);
    worker.onmessage=({data})=>{
      if(data.percent!==undefined){progress?.(data.percent);return;}
      end(data.error?new Error(data.error):null,data);
    };
    worker.postMessage(message);
  });
  const result=slot.queue.then(run,run);
  slot.queue=result.catch(()=>{});
  return result;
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
// The voice reads Thaana letters and marks only, at most 160 in one pass. Longer text
// is spoken in pieces cut at spaces and joined into one recording.
export async function speak(text){
  if(typeof text!=='string'||!text.trim()||text.length>400)throw new RangeError('Expected 1 to 400 characters');
  if(!/[\u0780-\u07a5]/u.test(text))throw new RangeError('Expected Thaana text. Spell out numbers and other scripts first');
  const parts=[];
  let rest=text.trim();
  while(rest.length>150){
    let at=rest.lastIndexOf(' ',150);
    if(at<50){at=150;while(at>1&&/[\u07a6-\u07b0]/u.test(rest[at]))at--;}
    parts.push(rest.slice(0,at));rest=rest.slice(at).trim();
  }
  parts.push(rest);
  const audio=[];
  for(const part of parts)if(/[\u0780-\u07a5]/u.test(part))audio.push((await request('engine.js',{action:'speak',text:part})).pcm);
  if(audio.length===1)return audio[0];
  const pcm=new Int16Array(audio.reduce((n,a)=>n+a.length,0));
  let at=0;
  for(const a of audio){pcm.set(a,at);at+=a.length;}
  return pcm;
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
    // A piece ends at a pause in its last two seconds. With no pause the next piece
    // starts one second early and each keeps the words on its own side of the join.
    for(let start=0,from=0;start<samples.length;){
      let end=Math.min(start+320000,samples.length),to=end,next=end;
      if(end<samples.length){
        let lowest=Infinity,total=0,count=0,at=end;
        for(let i=end-32000;i<=end-1600;i+=800){
          let power=0;
          for(let j=i;j<i+1600;j++)power+=samples[j]**2;
          total+=power;count++;
          if(power<lowest){lowest=power;at=i+800;}
        }
        if(lowest<total/count*.05)end=to=next=at;
        else{next=end-16000;to=end-8000;}
      }
      try{
        const result=await transcribeTimed(samples.slice(start,end));
        for(const w of result.words){
          const word={speaker,text:w.text,start:w.start+start/16000,end:w.end+start/16000},mid=(word.start+word.end)/2;
          if(mid>=from/16000&&mid<to/16000)words.push(word);
        }
      }catch(e){if(e.message!=='quiet')throw e;}
      from=to;start=next;
    }
  }
  return words.sort((a,b)=>a.start-b.start);
}

// Analyze a rendered page without rerunning recognition.
export {analyzeRaster,analyzeCanvas,readingOrder} from './structure.mjs';
