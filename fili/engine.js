// Fili 0.3. Scores rank compatible spellings, never overwrite typed marks.
globalThis.createFili = model => {
  const [words, freq, start, targets, counts] = model;
  const ids=new Map(), groups=new Map();
  const key=w=>w.replace(/[ަ-ް]/gu,'');
  const chunks=w=>w.match(/[ހ-ޥޱ][ަ-ް]?/gu)||[];
  for(let i=1;i<words.length;i++){
    const w=words[i], k=key(w);
    ids.set(w,i);
    if(!groups.has(k)) groups.set(k,[]);
    groups.get(k).push(i);
  }
  function choices(w){
    if(!w || w.length>36)return [];
    if(ids.has(w))return [ids.get(w)];
    const parts=chunks(w),group=groups.get(key(w));
    if(!group||parts.join('')!==w)return [];
    return group.filter(i=>{
      const candidate=chunks(words[i]);
      return parts.every((p,j)=>candidate[j].startsWith(p));
    });
  }
  const candidates=raw=>ids.has(raw)?[]:choices(raw).map(i=>words[i]);
  function edge(i,j){
    let lo=start[i],hi=start[i+1];
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(targets[mid]<j)lo=mid+1;else hi=mid;
    }
    return lo<start[i+1]&&targets[lo]===j?counts[lo]:0;
  }
  function predict(raw,left,right,explore=false,context=true){
    if(ids.has(raw))return;
    const possible=choices(raw);
    if(!possible.length)return;
    const l=context?choices(left).slice(0,8):[],r=context?choices(right).slice(0,8):[];
    const rows=possible.map(i=>{
      const n=freq[i]||1;
      let a=0,b=0;
      for(const x of l)a+=edge(x,i);
      for(const x of r)b+=edge(i,x);
      return {w:words[i],n,a,b};
    });
    const sum=rows.reduce((s,x)=>s+x.n,0);
    const A=rows.reduce((s,x)=>s+x.a,0),B=rows.reduce((s,x)=>s+x.b,0);
    for(const x of rows){
      const prior=x.n/sum;
      const score=(v,total)=>(v+6*prior)/(total+6);
      x.mass=score(x.a,A)*score(x.b,B)/Math.max(prior,0.00001)**0.85;
    }
    rows.sort((a,b)=>b.mass-a.mass);
    const best=rows[0], share=best.mass/rows.reduce((s,x)=>s+x.mass,0);
    const one=best.w.length===raw.length+1;
    const evidence=best.a+best.b;
    const threshold=one ? (explore ? .78 : .94) : .84;
    let pick='',reason='Choose a spelling';
    if((one||explore)&&share>=threshold&&(one||best.n>=25||evidence>=8)){
      pick=best.w;
      reason=rows.length===1?'Dictionary':evidence?'Context':'Frequency';
    }
    // Retain the two v0.2 teaching examples as explicit overrides.
    if(context && raw==='ދވހ' && (left==='ހުކުރު'||right==='ރާއްޖެ')){
      pick=left==='ހުކުރު'?'ދުވަހު':'ދިވެހި'; reason='Phrase example';
    }
    return {raw,options:rows.map(x=>x.w),pick,reason,evidence,share};
  }
  function review(text,explore=false,context=true){
    const tokens=[...text.matchAll(/[ހ-ޱ]+/gu)],out=[];
    for(const [i,t] of tokens.entries()){
      const prev=tokens[i-1],next=tokens[i+1],start=t.index,end=start+t[0].length;
      const l=prev&&/^[ \t]+$/u.test(text.slice(prev.index+prev[0].length,start))?prev[0]:'';
      const r=next&&/^[ \t]+$/u.test(text.slice(end,next.index))?next[0]:'';
      const x=predict(t[0],l,r,explore,context);
      if(x)out.push({...x,start,end});
    }
    return out;
  }
  function apply(text,edits){
    let last=text.length;
    for(const {start,end,raw,pick} of [...edits].sort((a,b)=>b.start-a.start)){
      if (!pick) continue;
      if(start<0 || end>last || text.slice(start,end)!==raw || !candidates(raw).includes(pick)) throw Error('Review the updated text.');
      text=text.slice(0,start)+pick+text.slice(end);
      last=start;
    }
    return text;
  }
  // Offer a pair only when both words resolve and the earlier word changes.
  function pair(left,raw){
    if(!left || !raw || ids.has(left))return '';
    const b=predict(raw,left,'',true)?.pick || raw;
    if(!ids.has(b))return '';
    const a=predict(left,'',raw,true)?.pick;
    if(a && ids.has(a))return a+' '+b;
    // The established country-name example can resolve once the next word is marked.
    const example=predict(left,'',b,true);
    return example?.reason==='Phrase example' && example.pick ? example.pick+' '+b : '';
  }
  return {candidates,review,apply,predict,pair,known:word=>ids.has(word)};
};
