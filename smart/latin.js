'use strict';
globalThis.SmartLatin=(()=>{
  const [lex,contexts,english]=LatinData;
  const protectedKeys=new Set([...english,...'zoom whatsapp slack email meeting meetings deadline link call phone send update invoice file chatgpt claude apple google code app website online video office laptop project client docs today tomorrow hello yes no thanks'.split(' ')]);
  const aliases={
    miyadhu:'މިއަދު',miadhu:'މިއަދު',varahh:'ވަރަށް',varah:'ވަރަށް',rajje:'ރާއްޖެ',
    raajje:'ރާއްޖެ',divehi:'ދިވެހި',dhivehi:'ދިވެހި',dhuvaheh:'ދުވަހެއް',
    dhoniakee:'ދޯނިއަކީ',dhoaniakee:'ދޯނިއަކީ',dhoniyakee:'ދޯނިއަކީ',
    mashuni:'މަސްހުނި',mashuniakee:'މަސްހުނިއަކީ',dhuvas:'ދުވަސް',
    dhaanan:'ދާނަން',onnaane:'އޮންނާނެ',dhanan:'ދާނަން',maaley:'މާލެ',
    maleah:'މާލެއަށް',maaleah:'މާލެއަށް',maadhama:'މާދަމާ',maadhamaa:'މާދަމާ'
  };
  const conditional=new Set('mi gai ga eh ah ge mas bas kon koh alun koba noon hey male rah mee rey'.split(' '));
  const safeSpace=new Set(['dhivehi','divehi','miadhu','miyadhu','raajje','varahh','maadhama','maadhamaa','dhoniakee','mashuniakee']);
  const get=(obj,k)=>Object.hasOwn(obj,k)?obj[k]:undefined;
  function choice(key,left,right,personal,hasContext){
    if(!/^[a-z]{2,32}$/.test(key))return key;
    if(Object.hasOwn(personal,key))return personal[key]||key;
    if(key==='male' && (!hasContext || right!=='ah'))return key;
    if(key==='noon' && (!hasContext || /^(at|by|before|after|until|around)$/.test(left)))return key;
    if(conditional.has(key)?!hasContext:protectedKeys.has(key))return key;
    return get(aliases,key)||get(contexts,key+'<'+left)||get(contexts,key+'>'+right)||
      get(StudioLanguage.words,key)||get(lex,key)||key;
  }
  // Quotes, brackets and sentence punctuation around a word stay in place. A token
  // with anything else inside it (an address, a path, code) is left alone.
  const edges=/^([("'\u201c\u2018\[]*)(.*?)([)\]"'\u201d\u2019.,!?;:\u060c\u061b\u061f]*)$/su;
  function convert(text,personal={}){
    const matches=[...text.matchAll(/\S+/gu)];
    const parts=matches.map(m=>m[0].match(edges));
    const words=parts.map(p=>p[2]);
    const signal=words.some(k=>/^[ހ-ޱ]+$/u.test(k)||choice(k,'','',personal,false)!==k);
    // Neighbours count as context only inside one clause.
    const left=i=>i>0&&!parts[i-1][3]&&!parts[i][1]?words[i-1]:'';
    const right=i=>i+1<words.length&&!parts[i][3]&&!parts[i+1][1]?words[i+1]:'';
    const results=words.map((k,i)=>choice(k,left(i),right(i),personal,signal));
    let out='',pos=0;
    for(let i=0;i<matches.length;i++){
      const m=matches[i],k=words[i],lead=parts[i][1];
      let value=results[i],last=i;
      if(signal && ['male','maale','maaley'].includes(k) && right(i)==='ah' &&
        !Object.hasOwn(personal,k) && !Object.hasOwn(personal,'ah')){
        value='މާލެއަށް';last=i+1;
      }
      out+=text.slice(pos,m.index)+lead+value+parts[last][3];
      pos=matches[last].index+matches[last][0].length;
      i=last;
    }
    return out+text.slice(pos);
  }
  function amount(raw){
    const s=raw.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
    const m=s.match(/^(?:(MVR|USD) +)?(0|[1-9]\d{0,5}|[1-9]\d{0,2},\d{3})(?:\.(\d{1,2}))?(%)?$/i);
    if(!m || (m[1]&&m[4]))return '';
    const code=m[1]?.toUpperCase(),n=Number(m[2].replace(',',''));
    const say=n=>ThaanaSpeech.normalize(String(n)).trim();
    function spell(n){
      if(n<100)return say(n);
      const scale=n>=1000?1000:100,q=Math.floor(n/scale),r=n%scale;
      const head=q===1?(scale===100?'':'އެއް'):q===2?'ދެ':spell(q);
      return head+(scale===100?'ސަތޭކަ':'ހާސް')+(r?' '+spell(r):'');
    }
    let out=spell(n);
    if(code){
      const minor=Number((m[3]||'').padEnd(2,'0'));
      out+=code==='MVR'?' ރުފިޔާ':' އެމެރިކާ ޑޮލަރު';
      if(minor)out+=' އަދި '+spell(minor)+(code==='MVR'?' ލާރި':' ސެންޓް');
    }else if(m[3])out+=' ޕޮއިންޓް '+[...m[3]].map(say).join(' ');
    return out+(m[4]?' އިންސައްތަ':'');
  }
  function preview(left,personal){
    const money=left.match(/(?:^|\s)((?:(?:MVR|USD) +)?[0-9٠-٩۰-۹][0-9٠-٩۰-۹,.]*%?)$/i)?.[1];
    if(money){
      const value=amount(money);
      return value?{raw:money,value,label:'Numbers'}:null;
    }
    // Only edit a contiguous suffix. Never include punctuation, addresses or markup.
    const punctuation=left.match(/[?!.،,؟]$/u)?.[0]||'';
    const tail=left.slice(0,left.length-punctuation.length).split(/[\r\n]/).at(-1).split(/[ \u00a0]/u).slice(-9);
    let i=tail.length;
    while(i>0 && /^[a-zA-Zހ-ޱ0-9]{1,36}$/u.test(tail[i-1]))i--;
    const raw=tail.slice(i).join(' ');
    if(!raw || !/[a-z]$/u.test(raw))return null;
    const value=convert(raw,personal);
    if(value===raw)return null;
    const ending=punctuation==='?' && /[ހ-ޱ]$/.test(value)?'؟':punctuation;
    return {raw:left.slice(-raw.length-punctuation.length),value:value+ending,label:'Smart Latin',
      auto:!punctuation && safeSpace.has(raw)&&!Object.hasOwn(personal,raw)};
  }
  return {convert,preview,amount};
})();
