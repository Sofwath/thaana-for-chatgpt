export async function scanPDF(file,task,onProgress,cancelled){
  if(file.size>25000000)throw Error('Choose a PDF below 25 MB.');
  const pdf=await import('./pdf/pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf/pdf.worker.min.mjs',import.meta.url).href;
  const job=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,
    standardFontDataUrl:new URL('./pdf/standard_fonts/',import.meta.url).href,
    useSystemFonts:false,disableFontFace:true,maxImageSize:25000000,stopAtErrors:true});
  try{
    const doc=await job.promise;
    if(doc.numPages>25)throw Error('Split this PDF into sections of 25 pages or fewer.');
    const pages=[];
    let length=0;
    for(let i=1;i<=doc.numPages;i++){
      if(cancelled())throw Error('Cancelled');
      onProgress(i,doc.numPages);
      const page=await doc.getPage(i),unit=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:Math.min(2.25,2600/Math.max(unit.width,unit.height))});
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      if(cancelled())throw Error('Cancelled');
      const {data}=await task.recognize(canvas);
      pages.push(data.text.trim()||'[No text detected on page '+i+']');
      length+=pages.at(-1).length+2;
      if(length>30000)throw Error('More than 30,000 characters. Split the PDF and retry.');
      page.cleanup();canvas.width=canvas.height=1;
    }
    return pages.join('\n\n');
  }finally{await job.destroy();}
}
export function tableText(items,rtl){
  return items.map(line=>{
    const words=(line.words||[]).filter(w=>w.text.trim()).sort((a,b)=>a.bbox.x0-b.bbox.x0);
    if(!words.length)return line.text.trim();
    const gap=Math.max(6,(line.bbox.y1-line.bbox.y0)*0.8);
    const cells=[''];
    for(const [i,w] of words.entries()){
      if(i&&w.bbox.x0-words[i-1].bbox.x1>gap)cells.push('');
      const last=cells.length-1;
      cells[last]=(rtl?w.text+' '+cells[last]:cells[last]+' '+w.text).trim();
    }
    return (rtl?cells.reverse():cells).join('\t');
  }).join('\n');
}
