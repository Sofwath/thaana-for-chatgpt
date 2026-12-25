// Standalone, deterministic functions. No DOM, Chrome, network or storage.
(() => {
  'use strict';
  const mark=/[ަ-ް]/u;
  const unit=/[ހ-ޥޱ][ަ-ް]?/gu;
  const letters=['h','sh','n','r','b','lh','k','','v','m','f','dh','th','l','g','ny','s','d','z','t','y','p','j','ch','tt','h','kh','z','z','sh','s','dh','t','z',"'",'gh','q','w'];
  const vowels=['a','aa','i','ee','u','oo','e','ey','o','oa',''];
  function latin(text){
    return text.replace(/[ހ-ޱ]+/gu,word=>{
      const units=word.match(unit)||[];
      if(units.join('')!==word)return word;
      return units.map((u,i)=>{
        const consonant=c=>c==='ޱ'?'n':letters[c.charCodeAt(0)-0x780];
        const next=units[i+1];
        if(u==='އް'||u==='ށް'){
          const following=next?consonant(next[0]):'';
          return following.length===1?following:'h';
        }
        if(u==='ތް')return 'iy';
        return consonant(u[0])+(u[1]?vowels[u.charCodeAt(1)-0x7a6]:'');
      }).join('');
    }).replaceAll('،',',').replaceAll('؟','?');
  }
  // A prediction may only add combining marks. Never change a typed character.
  function added(raw,value){
    let j=0;
    const marks=[];
    for(const c of value){
      if(c===raw[j]){j++;continue;}
      if(!j || !mark.test(c) || !/[ހ-ޥޱ]/u.test(raw[j-1]) || mark.test(raw[j]||'') ||
         marks.at(-1)?.index===j-1)return null;
      marks.push({index:j-1,base:raw[j-1],mark:c});
    }
    return j===raw.length?marks:null;
  }
  function ghost(engine,text,right=''){
    if(!/^[ހ-ޱ]{1,36}(?: [ހ-ޱ]{1,36}){0,7}$/u.test(text) || !/^[ހ-ޱ]{0,36}$/u.test(right))return null;
    const words=text.split(' '),out=words.slice();
    for(let i=0;i<words.length;i++){
      const result=engine.predict(words[i],words[i-1]||'',words[i+1]||right,true);
      if(result?.pick && added(words[i],result.pick))out[i]=result.pick;
    }
    for(let i=0;i+1<words.length;i++){
      if(out[i]!==words[i])continue;
      const pair=engine.pair(words[i],words[i+1]);
      if(pair && added(words[i]+' '+words[i+1],pair)){
        const [a,b]=pair.split(' ');
        if(b===out[i+1])out[i]=a;
      }
    }
    // Revisit one missing mark only when a restored neighbour adds strong evidence.
    // Freeze the first pass so these extra suggestions cannot reinforce each other.
    const resolved=out.slice();
    for(let i=0;i<words.length;i++){
      if(out[i]!==words[i] || (resolved[i-1]===words[i-1] && resolved[i+1]===words[i+1]))continue;
      const alt=engine.predict(words[i],resolved[i-1]||'',resolved[i+1]||right,true);
      if(alt?.pick.length===words[i].length+1 && alt.evidence>=8 && alt.share>=.95 &&
         added(words[i],alt.pick))out[i]=alt.pick;
    }
    const value=out.join(' '),marks=added(text,value);
    if(!marks?.length)return null;
    return {value,marks,current:out.at(-1)===words.at(-1)?'':out.at(-1)};
  }
  function glossary(labels={}){
    const entries={...labels,'Government of Maldives':'ދިވެހިރާއްޖޭގެ ސަރުކާރު','Ministry of Education':'ތަޢުލީމު ވުޒާރާ',
      'Important announcement':'މުހިންމު އިޢުލާނެއް','Announcement':'އިޢުލާން','Notice':'އިޢުލާން','School':'ސްކޫލް',
      'Welcome':'މަރުޙަބާ','Thank you':'ޝުކުރިއްޔާ','Maldives':'ދިވެހިރާއްޖެ','Dhivehi':'ދިވެހި',
      'Date':'ތާރީޚް','Time':'ގަޑި','Location':'ތަން','Breakfast':'ހެނދުނުގެ ނާސްތާ','Lunch':'މެންދުރުގެ ކެއުން',
      'Dinner':'ރޭގަނޑުގެ ކެއުން','Water':'ފެން','Tea':'ސައި','Coffee':'ކޮފީ','Menu':'މެނޫ','Price':'އަގު','Total':'ޖުމްލަ'};
    const dv=new Map(),en=new Map();
    for(const [key,value] of Object.entries(entries)){
      dv.set(key.toLowerCase(),value);en.set(value,key);
    }
    return (s,target)=>target==='latin'?latin(s):target==='dv'?dv.get(s.trim().toLowerCase())||s:
      target==='en'?en.get(s.trim())||s:s;
  }
  globalThis.ThaanaCore=Object.freeze({latin,added,ghost,glossary});
  if(typeof module!=='undefined' && module.exports)module.exports=globalThis.ThaanaCore;
})();
