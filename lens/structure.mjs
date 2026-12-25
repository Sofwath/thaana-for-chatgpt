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
// Lines are grouped into rows by vertical overlap, so a pixel of skew does not change
// the order inside a row. Two text columns are read one after the other only when the
// page has exactly one clear vertical gutter. Lines inside `grid` (a ruled table) are
// always read row by row.
export function readingOrder(lines,width,rtl=false,grid=null){
  const boxes=lines.map((l,i)=>({...l.bbox,i})).sort((a,b)=>(a.y0+a.y1)-(b.y0+b.y1));
  const rows=[];
  for(const b of boxes){
    const row=rows.at(-1),mid=(b.y0+b.y1)/2;
    if(row&&mid<row.y1&&mid>row.y0-(b.y1-b.y0)/2){row.items.push(b);row.y1=Math.max(row.y1,(row.y1+b.y1)/2);}
    else rows.push({y0:b.y0,y1:b.y1,items:[b]});
  }
  const sorted=rows.flatMap(r=>r.items.sort((a,b)=>rtl?b.x1-a.x1:a.x0-b.x0));
  const inGrid=b=>grid&&(b.x0+b.x1)/2>grid.x0&&(b.x0+b.x1)/2<grid.x1&&(b.y0+b.y1)/2>grid.y0&&(b.y0+b.y1)/2<grid.y1;
  const narrow=sorted.filter(b=>b.x1-b.x0<width*.55&&!inGrid(b)).sort((a,b)=>a.x0-b.x0);
  const gaps=[];
  let edge=-Infinity;
  for(const b of narrow){
    if(b.x0-edge>=Math.max(8,width*.02)&&edge>-Infinity)gaps.push((edge+b.x0)/2);
    edge=Math.max(edge,b.x1);
  }
  const gutter=gaps.length===1&&gaps[0]>width*.25&&gaps[0]<width*.75?gaps[0]:null;
  const order=[],pending=[];
  function flush(){
    const left=pending.filter(b=>b.x1<=gutter),right=pending.filter(b=>b.x0>=gutter);
    const cols=gutter!==null&&left.length>=2&&right.length>=2;
    order.push(...(cols?(rtl?right.concat(left):left.concat(right)):pending).map(x=>x.i));
    pending.length=0;
  }
  for(const b of sorted){
    if(inGrid(b)||gutter!==null&&b.x0<gutter&&b.x1>gutter){flush();order.push(b.i);}else pending.push(b);
  }
  flush();return order;
}
// Join neighboring cells only across a near-absent interior rule.
// Reject nonrectangular shapes and never rewrite the raw rows.
function spanCandidates(image,xs,ys,rtl){
  const width=xs.length-1,height=ys.length-1;
  const parents=Array.from({length:width*height},(_,i)=>i);
  function root(i){
    while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}
    return i;
  }
  function missing(axis,start,end,vertical){
    if(end-start<12)return false;
    const inset=Math.max(3,Math.floor((end-start)*.1));
    let hits=0;
    for(let i=start+inset;i<end-inset;i++){
      for(let k=axis-1;k<=axis+1;k++){
        if(k<0||k>=(vertical?image.width:image.height))continue;
        const p=4*(vertical?i*image.width+k:k*image.width+i);
        const d=image.data;
        if(d[p+3]>128&&d[p]+d[p+1]+d[p+2]<420){hits++;break;}
      }
    }
    return hits/(end-start-2*inset)<.12;
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x;
    if(x&&missing(xs[x],ys[y],ys[y+1],true))parents[root(i)]=root(i-1);
    if(y&&missing(ys[y],xs[x],xs[x+1],false))parents[root(i)]=root(i-width);
  }
  const groups=new Map();
  for(let i=0;i<parents.length;i++){
    const key=root(i),r=Math.floor(i/width),c=i%width;
    const g=groups.get(key)||{top:r,left:c,right:c,bottom:r,count:0};
    g.left=Math.min(c,g.left);g.right=Math.max(c,g.right);g.bottom=r;g.count++;
    groups.set(key,g);
  }
  const spans=[];
  for(const {top,left,right,bottom,count} of groups.values()){
    const rowSpan=bottom-top+1,colSpan=right-left+1;
    if(count>1&&count===rowSpan*colSpan)
      spans.push({row:top,column:rtl?width-1-right:left,rowSpan,colSpan});
  }
  return spans;
}

export function analyzeRaster(image,lines,rtl=false){
  const {xs,ys,stamps}=inkRegions(image);
  const ruled=xs.length>=3&&ys.length>=3&&xs.length*ys.length<=4096;
  const order=readingOrder(lines,image.width,rtl,ruled?{x0:xs[0],x1:xs.at(-1),y0:ys[0],y1:ys.at(-1)}:null);
  const tables=[];
  if(ruled){
    const cells=ys.slice(1).map(()=>xs.slice(1).map(()=>[]));
    for(const line of lines){
      for(const word of line.words?.length?line.words:[line]){
        const b=word.bbox,x=(b.x0+b.x1)/2,y=(b.y0+b.y1)/2;
        const col=xs.findIndex(v=>v>x)-1,row=ys.findIndex(v=>v>y)-1;
        if(col>=0&&row>=0)cells[row][col].push(word.text.trim());
      }
    }
    const rows=cells.map(row=>(rtl?row.reverse():row).map(words=>words.join(' ')));
    tables.push({xs,ys,rows,spans:spanCandidates(image,xs,ys,rtl)});
  }
  return {stamps,tables,order,readingText:order.map(i=>lines[i].text.trim()).join('\n')};
}
export function analyzeCanvas(canvas,lines,rtl){
  const {width,height}=canvas;
  if(!width||!height||width*height>12000000)throw RangeError('Crop to 12 megapixels or fewer');
  return analyzeRaster(canvas.getContext('2d').getImageData(0,0,width,height),lines,rtl);
}
