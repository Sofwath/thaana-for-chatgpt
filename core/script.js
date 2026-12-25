// Modern spelling to a limited, literal Dives Akuru transcription.
// https://www.unicode.org/L2/L2018/18016r-dives-akuru.pdf
(() => {
  const base=0x11900, cp=n=>String.fromCodePoint(base+n);
  const letters='ހށނރބޅކވމފދތލގޏސޑޒޓޔޕޖޗޱ';
  const glyphs=[45,42,31,39,34,46,12,41,36,32,29,27,40,14,21,44,24,47,22,38,33,19,17,26];
  const independent=[0,1,2,3,4,5,6,6,9,9];
  const signs=[null,48,49,50,51,52,53,53,56,56,61];
  const mark=i=>String.fromCharCode(0x7a6+i);
  function transcribe(text,reverse=false){
    const warnings=new Set(),chars=Array.from(text.normalize('NFC'));
    let value='';
    const warn=()=>warnings.add('Long and short E or O may coincide. Check the original.');
    for(let i=0;i<chars.length;i++){
      const ch=chars[i],next=chars[i+1]?.codePointAt(0);
      if(!reverse){
        const k=letters.indexOf(ch),v=next-0x7a6;
        if((k>=0||ch==='އ')&&v>=0&&v<=10){
          i++;
          if(v===7||v===9)warn();
          if(v===10)warnings.add('Sukun is rendered literally. Review consonant clusters.');
          value+=ch==='އ'&&v!==10?cp(independent[v]):cp(k<0?37:glyphs[k])+(v?cp(signs[v]):'');
          continue;
        }
        if(/[ހ-ޱ]/u.test(ch))warnings.add('Unmarked or unsupported letters are preserved.');
      }else{
        const code=ch.codePointAt(0)-base,k=glyphs.indexOf(code),v=independent.indexOf(code);
        const accent=signs.indexOf(next-base);
        if(v===6||v===8||accent===6||accent===8)warn();
        if(v>=0){value+='އ'+mark(v);continue;}
        if(k>=0||code===37&&accent===10){
          if(accent===10)warnings.add('Review final consonants.');
          value+=(k<0?'އ':letters[k])+mark(Math.max(accent,0));
          if(accent>0)i++;
          continue;
        }
        if(code>=0&&code<96)warnings.add('Unsupported historical signs are preserved.');
      }
      value+=ch;
    }
    return {value,warnings:[...warnings]};
  }
  globalThis.ThaanaScripts={toDives:text=>transcribe(text),fromDives:text=>transcribe(text,true)};
})();
