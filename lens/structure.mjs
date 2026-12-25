// Image coordinates use half-open boxes. All detections are review candidates.
function bands(runs){
  const out=[];
  for(const x of runs)if(!out.length||x-out.at(-1).end>2)out.push({start:x,end:x});else out.at(-1).end=x;
  return out.map(b=>Math.round((b.start+b.end)/2));
}
export function inkRegions({data,width:w,height:h}){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0||w*h>12000000||data.length!==w*h*4)throw RangeError('Invalid or oversized RGBA image');
  const xrun=new Int32Array(w),longest=new Int32Array(w),horizontal=[];
  const unit=Math.max(4,Math.ceil(Math.min(w,h)/100)),stride=Math.ceil(w/unit);
  const mask=new Uint32Array(stride*Math.ceil(h/unit));
  for(let y=0;y<h;y++){
    let run=0,max=0;
    for(let x=0;x<w;x++){
      const i=4*(y*w+x),r=data[i],g=data[i+1],b=data[i+2];
      const dark=data[i+3]>128&&r+g+b<420;
      run=dark?run+1:0;max=Math.max(max,run);
      xrun[x]=dark?xrun[x]+1:0;longest[x]=Math.max(longest[x],xrun[x]);
      if(data[i+3]>128&&Math.max(r,b)-g>42&&Math.abs(r-b)>32)mask[Math.floor(y/unit)*stride+Math.floor(x/unit)]++;
    }
    if(max>=Math.max(24,w*.3))horizontal.push(y);
  }
  const ys=bands(horizontal),xs=bands([...longest.keys()].filter(x=>longest[x]>=Math.max(20,h*.18)));
  const stamps=[];
  for(let i=0;i<mask.length;i++){
    if(mask[i]<2)continue;
    const stack=[i];let xmin=w,ymin=h,xmax=0,ymax=0,pixels=0;
    while(stack.length){
      const j=stack.pop();
      if(mask[j]<2)continue;
      pixels+=mask[j];mask[j]=0;
      const x=j%stride,y=Math.floor(j/stride);
      xmin=Math.min(xmin,x*unit);ymin=Math.min(ymin,y*unit);
      xmax=Math.max(xmax,(x+1)*unit);ymax=Math.max(ymax,(y+1)*unit);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const k=j+dy*stride+dx;
        if(x+dx>=0&&x+dx<stride&&mask[k]>=2)stack.push(k);
      }
    }
    const a=xmax-xmin,b=ymax-ymin,ratio=pixels/(a*b);
    if(a>=unit*4&&b>=unit*4&&a/b>.45&&a/b<2.3&&ratio>.025&&ratio<.76)
      stamps.push({x0:xmin,y0:ymin,x1:Math.min(w,xmax),y1:Math.min(h,ymax)});
  }
  return {xs,ys,stamps};
}
export function readingOrder(lines,width,rtl=false){
  const sorted=lines.map((l,i)=>({...l.bbox,i})).sort((a,b)=>a.y0-b.y0||(rtl?b.x1-a.x1:a.x0-b.x0));
  const order=[],pending=[];
  function flush(){
    const left=pending.filter(b=>b.x1<=width*.51),right=pending.filter(b=>b.x0>=width*.49&&!left.includes(b));
    const cols=left.length>=2&&right.length>=2&&left.length+right.length===pending.length;
    order.push(...(cols?(rtl?right.concat(left):left.concat(right)):pending).map(x=>x.i));
    pending.length=0;
  }
  for(const b of sorted){
    if(b.x0<width*.49&&b.x1>width*.51){flush();order.push(b.i);}else pending.push(b);
  }
  flush();return order;
}
export function analyzeRaster(image,lines,rtl=false){
  const {xs,ys,stamps}=inkRegions(image);
  const order=readingOrder(lines,image.width,rtl);
  const tables=[];
  if(xs.length>=3&&ys.length>=3&&xs.length*ys.length<=4096){
    const cells=ys.slice(1).map(()=>xs.slice(1).map(()=>[]));
    for(const line of lines){
      for(const word of line.words?.length?line.words:[line]){
        const b=word.bbox,x=(b.x0+b.x1)/2,y=(b.y0+b.y1)/2;
        const col=xs.findIndex(v=>v>x)-1,row=ys.findIndex(v=>v>y)-1;
        if(col>=0&&row>=0)cells[row][col].push(word.text.trim());
      }
    }
    const rows=cells.map(row=>(rtl?row.reverse():row).map(words=>words.join(' ')));
    tables.push({xs,ys,rows});
  }
  return {stamps,tables,order,readingText:order.map(i=>lines[i].text.trim()).join('\n')};
}
export function analyzeCanvas(canvas,lines,rtl){
  const {width,height}=canvas;
  if(!width||!height||width*height>12000000)throw RangeError('Crop to 12 megapixels or fewer');
  return analyzeRaster(canvas.getContext('2d').getImageData(0,0,width,height),lines,rtl);
}
