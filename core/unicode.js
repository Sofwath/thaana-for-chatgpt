// No corpus, model, browser or I/O dependencies.
const letters=/[ހ-ޥޱ]/u;
const fili=/[ަ-ް]/u;
const bidi=/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
function hasThaana(s){return letters.test(s);}
function stripFili(s){return s.replace(/[ަ-ް]/gu,'');}
function normalizeDigits(s){return s.replace(/[٠-٩۰-۹]/gu,c=>String(c.charCodeAt(0)&15));}
function searchKey(s){
  return normalizeDigits(stripFili(s.normalize('NFC'))).replace(bidi,'').trim().toLowerCase().replace(/\s+/gu,' ');
}
function direction(s){
  for(const ch of s){
    if(!/\p{Letter}/u.test(ch))continue;
    if(/[ހ-ޥޱ]|\p{Script=Arabic}|\p{Script=Hebrew}/u.test(ch))return 'rtl';
    return 'ltr';
  }
  return 'auto';
}
function isolate(s){
  const clean=s.replace(bidi,'');
  return (direction(clean)==='rtl'?'\u2067':direction(clean)==='ltr'?'\u2066':'\u2068')+clean+'\u2069';
}
function tokenize(s){
  const pattern=/[ހ-ޱ]+|(?:(?![ހ-ޱ])[\p{L}\p{M}])+|\p{Nd}+|\s+|./gsu;
  return Array.from(s.matchAll(pattern),m=>{
    const raw=m[0],start=m.index;
    const type=/^[ހ-ޱ]/u.test(raw)?'thaana':/^\p{Nd}/u.test(raw)?'number':/^\s/u.test(raw)?'space':/^[\p{L}\p{M}]/u.test(raw)?'word':'symbol';
    return {type,raw,start,end:start+raw.length};
  });
}
let breaker;
function graphemes(s){
  breaker??=new Intl.Segmenter('dv',{granularity:'grapheme'});
  return Array.from(breaker.segment(s),x=>x.segment);
}
function validate(s){
  const flags=[];
  for(let i=0;i<s.length;i++){
    if(fili.test(s[i])&&!letters.test(s[i-1]||''))
      flags.push({start:i,end:i+1,raw:s[i],kind:fili.test(s[i-1]||'')?'extra-mark':'orphan'});
  }
  for(const m of s.matchAll(bidi))flags.push({start:m.index,end:m.index+1,raw:m[0],kind:'bidi-control'});
  return flags.sort((a,b)=>a.start-b.start);
}
function applyEdits(text,edits){
  let last=text.length;
  for(const {start,end,raw,fix} of [...edits].sort((a,b)=>b.start-a.start)){
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>last||
      typeof fix!=='string'||text.slice(start,end)!==raw||/[\uDC00-\uDFFF]/u.test(text[start])||
      /[\uDC00-\uDFFF]/u.test(text[end]))throw new RangeError('Stale, overlapping or invalid edit');
    text=text.slice(0,start)+fix+text.slice(end);last=start;
  }
  return text;
}
const unicode=Object.freeze({hasThaana,stripFili,normalizeDigits,searchKey,direction,isolate,tokenize,graphemes,validate,applyEdits});
