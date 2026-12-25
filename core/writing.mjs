import {reviewSentence,spellcheck,morphology} from './browser.mjs';

// Offsets are UTF-16 offsets in the original draft, including emoji and CRLF.
export function reviewDraft(text,{formal=false,terms={}}={}){
  if(typeof text!=='string'||text.length>100000)throw RangeError('Expected at most 100000 characters');
  const dictionary=new Map();
  for(const [name,preferred] of Object.entries(terms)){
    if(!/^[\p{L}\p{M}\p{N}_-]{1,80}$/u.test(name)||typeof preferred!=='string'||!preferred.trim()||preferred.length>160)
      throw TypeError('Use single-word terms and nonempty replacements');
    dictionary.set(name.toLowerCase(),preferred);
  }
  const issues=[],words=[];
  // Split at code and addresses so context never crosses a protected span.
  // An unbroken run of 200 characters is not a word. Checking one costs time that grows with its square.
  const skip=/```[\s\S]*?(```|$)|`[^`\n]*(?:`|$)|(?:https?:\/\/|www\.)\S+|[^\s@]{1,64}@[^\s@]{1,255}|\{\{?\w+\}?\}|\S{200,}/g;
  let pos=0;
  function review(end){
    const run=text.slice(pos,end);
    const hints=reviewSentence(run);
    if(formal)hints.push(...spellcheck(run,true).filter(x=>x.kind==='register'));
    for(const h of hints)issues.push({...h,start:pos+h.start,end:pos+h.end});
    for(const m of run.matchAll(/[\p{L}\p{N}\p{M}_-]+/gu)){
      const raw=m[0],start=pos+m.index,end=start+raw.length;
      const fix=dictionary.get(raw.toLowerCase());
      if(fix&&fix!==raw)issues.push({kind:'term',raw,start,end,fix});
      if(/[ހ-ޱ]/u.test(raw)){
        const analyses=morphology(raw);
        words.push({raw,start,end,analyses});
        if(/[a-z]/i.test(raw))issues.push({kind:'mixed',raw,start,end,fix:null});
      }
    }
  }
  for(const m of text.matchAll(skip)){review(m.index);pos=m.index+m[0].length;}
  review(text.length);
  return {issues:issues.sort((a,b)=>a.start-b.start),words};
}

export function applyReviewed(text,approved){
  const edits=[...approved].sort((a,b)=>a.start-b.start);
  let value='',cursor=0;
  for(const {start,end,raw,fix} of edits){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<cursor||end<=start||
       end>text.length||text.slice(start,end)!==raw||typeof fix!=='string')
      throw RangeError('Stale, overlapping or unresolved edit');
    value+=text.slice(cursor,start)+fix;cursor=end;
  }
  return value+text.slice(cursor);
}
