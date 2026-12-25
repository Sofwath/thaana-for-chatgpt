import {analyzeCanvas} from './structure.mjs';
// A page whose own text layer reads as text in the expected script is taken from that
// layer, which is exact. Every other page is drawn and recognised. Pass textLayer=false
// to recognise every page, for example when stamps or scanned inserts carry text.
export async function scanPDF(file,task,onProgress,cancelled,details=false,rtl=false,textLayer=true){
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
      let lines=null;
      if(textLayer)try{
        const found=textLines((await page.getTextContent()).items,viewport.transform);
        if(trustedText(found,rtl))lines=found;
      }catch{}
      const source=lines?'text':'ocr';
      let canvas=null,recognised='';
      if(!lines||details){
        canvas=document.createElement('canvas');
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        if(cancelled())throw Error('Cancelled');
      }
      if(lines)recognised=lines.map(l=>l.text).join('\n');
      else{
        const {data}=await task.recognize(canvas,{}, {text:true,blocks:details});
        lines=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines)).filter(l=>l.text.trim());
        recognised=data.text;
      }
      const widgets=[];
      if(details)for(const a of await page.getAnnotations()){
        if(!["Widget","Stamp"].includes(a.subtype)||!a.rect)continue;
        const [x,y,u,v]=viewport.convertToViewportRectangle(a.rect);
        widgets.push({kind:a.subtype,name:a.fieldName||"",fieldType:a.fieldType||"",bbox:{x0:Math.min(x,u),y0:Math.min(y,v),x1:Math.max(x,u),y1:Math.max(y,v)}});
      }
      const text=recognised.trim()||'[No text detected on page '+i+']';
      pages.push(details?{page:i,width:canvas.width,height:canvas.height,text,source,
        lines:lines.map(({text,bbox,confidence})=>({text,bbox,confidence})),
        ...layout(lines,rtl),...analyzeCanvas(canvas,lines,rtl),widgets}:text);
      length+=text.length+2;
      page.cleanup();if(canvas)canvas.width=canvas.height=1;
      // Keep the pages already read. The caller decides whether to show them.
      if(length>30000){
        pages.pop();
        throw Object.assign(Error('More than 30,000 characters. Split the PDF and retry.'),
          {pages:details?pages:pages.join('\n\n'),stoppedAt:i,total:doc.numPages});
      }
    }
    return details?pages:pages.join('\n\n');
  }finally{await job.destroy();}
}
// Rebuild reading-order lines from a PDF text layer. `items` come from pdf.js
// getTextContent and `transform` is the viewport transform. A PDF stores glyphs in
// visual order and often one glyph per item, with each fili as its own zero-width
// item, so marks are first attached to the letter they sit on.
const strong=/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u;
const marks=/^[\u07a6-\u07b0\u064b-\u0652\u0670]+\s*$/u;
export function textLines(items,transform=[1,0,0,1,0,0]){
  const [A,B,C,D,E,F]=transform,rows=[];
  // pdf.js adds zero-width spaces of its own between glyphs. Only drawn spaces count.
  const glyphs=items.filter(it=>it.str&&(it.str.trim()||it.width>.05*Math.hypot(it.transform[0],it.transform[1]))).map((it,n)=>{
    const [a,b,c,d,e,f]=it.transform,x=A*e+C*f+E,y=B*e+D*f+F;
    const h=Math.hypot(A*c+C*d,B*c+D*d)||1,w=it.width*Math.hypot(A,B);
    return {n,str:it.str,x0:x,x1:x+w,y,h,mark:marks.test(it.str)};
  });
  for(const g of glyphs){
    let row=rows.find(r=>Math.abs(r.y-g.y)<Math.min(r.h,g.h)*.5);
    if(!row)rows.push(row={y:g.y,h:g.h,items:[]});
    row.items.push(g);
  }
  rows.sort((a,b)=>a.y-b.y);
  return rows.map(row=>{
    const base=row.items.filter(g=>!g.mark),solid=base.filter(g=>g.str.trim());
    for(const m of row.items.filter(g=>g.mark)){
      const on=g=>g&&m.x0>=g.x0-row.h*.2&&m.x0<=g.x1+row.h*.2;
      const next=solid.find(g=>g.n>m.n),prev=solid.findLast(g=>g.n<m.n);
      const host=on(next)?next:on(prev)?prev:solid.find(on);
      if(!host)return null;
      host.str+=m.str.trim();
    }
    const rtl=solid.filter(g=>strong.test(g.str)).length*2>=solid.filter(g=>/[\p{L}\p{N}]/u.test(g.str)).length;
    base.sort((a,b)=>rtl?b.x1-a.x1||a.x0-b.x0:a.x0-b.x0||a.x1-b.x1);
    // Runs that read the other way (Latin and digits in a Thaana line) keep their own order.
    const kind=base.map(g=>strong.test(g.str)?'R':/[\p{L}\p{N}]/u.test(g.str)?'L':'N'),other=rtl?'L':'R';
    for(let i=0;i<base.length;){
      if(kind[i]!==other){i++;continue;}
      let j=i,end=i;
      while(j<base.length&&kind[j]!==(rtl?'R':'L')){if(kind[j]===other)end=j;j++;}
      base.splice(i,end-i+1,...base.slice(i,end+1).reverse());
      i=end+1;
    }
    let text='',edge=null;
    const words=[];
    for(const g of base){
      const gap=edge!==null&&(rtl&&strong.test(g.str)?edge.x0-g.x1:Math.abs(g.x0-edge.x1)<Math.abs(edge.x0-g.x1)?g.x0-edge.x1:edge.x0-g.x1);
      if(gap>row.h*.25&&!/\s$/.test(text)&&!/^\s/.test(g.str))text+=' ';
      if(g.str.trim()){
        if(!words.length||/\s$/.test(text))words.push({text:'',bbox:{x0:g.x0,x1:g.x1,y0:g.y-g.h,y1:g.y}});
        const w=words.at(-1);
        w.text+=g.str.trim();w.bbox.x0=Math.min(w.bbox.x0,g.x0);w.bbox.x1=Math.max(w.bbox.x1,g.x1);
        edge=g;
      }
      text+=g.str;
    }
    text=text.replace(/\s+/gu,' ').trim();
    if(!text)return null;
    const bbox={x0:Math.min(...words.map(w=>w.bbox.x0)),x1:Math.max(...words.map(w=>w.bbox.x1)),y0:row.y-row.h,y1:row.y};
    return {text,bbox,confidence:100,words};
  }).filter(Boolean);
}
// Trust the text layer only when it reads as text in the expected script. Older
// Thaana fonts store Latin letters behind Thaana shapes, and those pages need OCR.
export function trustedText(lines,rtl){
  const text=lines.map(l=>l.text).join('\n'),letters=text.match(/\p{L}/gu)||[];
  if(letters.length<12||/[\ufffd\ue000-\uf8ff\u0000-\u0008]/u.test(text))return false;
  if(/(?:^|[^\u0780-\u07a5\u07b1])[\u07a6-\u07b0]|[\u07a6-\u07b0]{2}/u.test(text))return false;
  return !rtl||letters.filter(c=>strong.test(c)).length*2>=letters.length;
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
