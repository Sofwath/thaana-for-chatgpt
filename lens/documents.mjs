import {analyzeCanvas} from './structure.mjs';
export async function scanPDF(file,task,onProgress,cancelled,details=false,rtl=false){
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
      const {data}=await task.recognize(canvas,{}, {text:true,blocks:details});
      const lines=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines)).filter(l=>l.text.trim());
      const widgets=[];
      if(details)for(const a of await page.getAnnotations()){
        if(!["Widget","Stamp"].includes(a.subtype)||!a.rect)continue;
        const [x,y,u,v]=viewport.convertToViewportRectangle(a.rect);
        widgets.push({kind:a.subtype,name:a.fieldName||"",fieldType:a.fieldType||"",bbox:{x0:Math.min(x,u),y0:Math.min(y,v),x1:Math.max(x,u),y1:Math.max(y,v)}});
      }
      const text=data.text.trim()||'[No text detected on page '+i+']';
      pages.push(details?{page:i,width:canvas.width,height:canvas.height,text,
        lines:lines.map(({text,bbox,confidence})=>({text,bbox,confidence})),
        ...layout(lines,rtl),...analyzeCanvas(canvas,lines,rtl),widgets}:text);
      length+=text.length+2;
      if(length>30000)throw Error('More than 30,000 characters. Split the PDF and retry.');
      page.cleanup();canvas.width=canvas.height=1;
    }
    return details?pages:pages.join('\n\n');
  }finally{await job.destroy();}
}
// Words sorted left to right, returned in reading order for a right-to-left line.
// A run of Latin words or digit groups inside the line still reads left to right.
function logical(words){
  const out=[];
  let run=[];
  for(const w of [...words].reverse()){
    if(/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u.test(w.text)){out.push(...run.reverse(),w);run=[];}
    else run.push(w);
  }
  return out.concat(run.reverse());
}
// Estimate recurring column positions from whitespace across the entire crop.
export function layout(lines,rtl=false){
  const rows=[],fields=[];
  for(const line of lines){
    const b=line.bbox;
    const match=line.text.trim().match(/^(.{1,90}?)\s*[:：]\s*(.+)$/u);
    // A clock time or a web address is not a label and a value.
    if(match&&!/^[^:：]*[:：](?:\/\/|(?<=\d[:：])\d)/u.test(line.text))fields.push({label:match[1].trim(),value:match[2].trim(),bbox:b});
    const words=(line.words||[]).filter(w=>w.text.trim()&&w.bbox);
    if(!b)continue;
    const mid=(b.y0+b.y1)/2,h=Math.max(1,b.y1-b.y0);
    let row=rows.find(x=>Math.abs(x.mid-mid)<Math.min(x.h,h)*.45);
    if(!row){row={mid,h,words:[]};rows.push(row);}
    row.words.push(...(words.length?words:[line]));
  }
  rows.sort((a,b)=>a.mid-b.mid);
  const anchors=[];
  for(const row of rows){
    row.words.sort((a,b)=>a.bbox.x0-b.bbox.x0);
    row.cells=[];
    let right=-Infinity;
    for(const w of row.words){
      if(w.bbox.x0-right>Math.max(6,.8*row.h))row.cells.push([]);
      row.cells.at(-1).push(w);right=w.bbox.x1;
    }
    if(row.cells.length<2)continue;
    for(const group of row.cells){
      const x=rtl?group.at(-1).bbox.x1:group[0].bbox.x0;
      const anchor=anchors.find(a=>Math.abs(x-a.x)<row.h*.75);
      if(anchor)anchor.count++;
      else anchors.push({x,count:1});
    }
  }
  const columns=anchors.filter(a=>a.count>=2).sort((a,b)=>a.x-b.x);
  const cells=rows.map(row=>{
    const out=Array(columns.length>=2?columns.length:0).fill('');
    for(const [i,words] of row.cells.entries()){
      const x=rtl?words.at(-1).bbox.x1:words[0].bbox.x0;
      let col=i;
      if(columns.length>=2){
        col=0;
        for(let j=1;j<columns.length;j++)if(Math.abs(columns[j].x-x)<Math.abs(columns[col].x-x))col=j;
      }
      const value=(rtl?logical(words):words).map(w=>w.text.trim()).join(' ');
      out[col]=out[col]?(rtl?value+' '+out[col]:out[col]+' '+value):value;
    }
    return rtl?out.reverse():out;
  });
  return {cells,fields,tsv:cells.map(row=>row.join('\t')).join('\n')};
}
export function tableText(lines,rtl){return layout(lines,rtl).tsv;}
