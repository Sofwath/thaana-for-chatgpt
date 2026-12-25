// Index plausible readings by consonant sequence. Never edit the source.
export function createReviewer([words,freq]){
  const key=s=>s.replace(/[ަ-ް]/gu,'');
  const known=new Set(words),byBase=new Map();
  for(let i=1;i<words.length;i++){
    if(freq[i]<5)continue;
    const k=key(words[i]);
    if(!byBase.has(k))byBase.set(k,[]);
    byBase.get(k).push(i);
  }
  return text=>{
    const edits=[];
    for(const m of text.matchAll(/[ހ-ޱ]{5,}/gu)){
      const raw=m[0];
      if(known.has(raw)||raw.length>40)continue;
      const candidates=byBase.get(key(raw))||[];
      const choices=[];
      for(const i of candidates){
        const fix=words[i];
        if(fix.length!==raw.length)continue;
        let distance=0;
        for(let j=0;j<raw.length;j++)distance+=+(fix[j]!==raw[j]);
        if(distance===1)choices.push({fix,count:freq[i]});
      }
      choices.sort((a,b)=>b.count-a.count);
      if(choices.length&&choices[0].count>=4*(choices[1]?.count||1))
        edits.push({raw,start:m.index,end:m.index+raw.length,fix:choices[0].fix});
    }
    return edits;
  };
}
