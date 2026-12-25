// Browser entry point after loading the language modules. Node uses index.cjs.
(() => {
  'use strict';
  // A starter list of common place spellings. Users choose what to insert.
  const places={
    maale:'މާލެ',hulhumale:'ހުޅުމާލެ',vilimale:'ވިލިމާލެ',addu:'އައްޑޫ',fuvahmulah:'ފުވައްމުލައް',
    vaadhoo:'ވާދޫ',kondey:'ކޮނޑޭ',thinadhoo:'ތިނަދޫ',maafushi:'މާފުށި',dhiffushi:'ދިއްފުށި',
    thilafushi:'ތިލަފުށި',thulusdhoo:'ތުލުސްދޫ',hithadhoo:'ހިތަދޫ',gan:'ގަން',hulhule:'ހުޅުލެ',
    dhidhdhoo:'ދިއްދޫ',ukulhas:'އުކުޅަސް',rasdhoo:'ރަސްދޫ',thoddoo:'ތޮއްޑޫ',naifaru:'ނައިފަރު',
    kudahuvadhoo:'ކުޑަހުވަދޫ',eydhafushi:'އޭދަފުށި',villingili:'ވިލިނގިލި',funadhoo:'ފުނަދޫ',
    hulhudhoo:'ހުޅުދޫ',meedhoo:'މީދޫ',maradhoo:'މަރަދޫ',feydhoo:'ފޭދޫ'
  };
  function searchPlaces(query=''){
    const key=query.toLowerCase().trim().replace(/[ަ-ް]/gu,'');
    return Object.entries(places).filter(([name,value])=>name.includes(key)||value.replace(/[ަ-ް]/gu,'').includes(key));
  }
  function detectScript(text) {
    const dv=/\p{Script=Thaana}/u.test(text), latin=/\p{Script=Latin}/u.test(text);
    return dv && latin ? 'mixed' : dv ? 'thaana' : latin ? 'latin' : 'other';
  }
  function spellcheck(text, formal=false) {
    const masked=text.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`|(?:https?:\/\/|www\.)\S+|\S+@\S+/g,s=>' '.repeat(s.length));
    const flags=StudioLanguage.review(masked).map(issue=>{
      if(issue.kind==='repeat'){
        const start=masked.slice(issue.start).match(/^\s*/)[0].length+issue.start;
        return {...issue,start,end:start+issue.raw.length};
      }
      return issue;
    });
    return flags.concat(StudioLanguage.grammar(masked,formal)).sort((a,b)=>a.start-b.start);
  }
  // A run of Thaana words may be any length and may be separated by several spaces
  // or tabs. Decode eight words at a time. Windows overlap by two words so that a word at
  // the end of one window is tried again with its neighbours. The separators are written back unchanged.
  function restoreFili(engine,text) {
    // Separate protected spans before grouping phrases. Otherwise the first
    // word in an address can be consumed by the preceding Thaana phrase.
    const protectedSpan=/(```[\s\S]*?(?:```|$)|`[^`\n]*(?:`|$)|(?:https?:\/\/|www\.)\S+|[^\s@]{1,64}@[^\s@]+|\{\{?[\p{L}\p{M}\d_]+\}?\}|[\p{L}\p{M}\d_]{37,}|[\p{L}\p{M}\d_]*[a-z\d_][\p{L}\p{M}\d_]*)/giu;
    return text.split(protectedSpan).map((part,index)=>index%2?part:part.replace(/[ހ-ޱ]+(?:[ \t]+[ހ-ޱ]+)*/gu,raw=>{
      const gaps=raw.match(/[ \t]+/g)||[],words=raw.split(/[ \t]+/),out=words.slice();
      for(let i=0;i<words.length;i+=6){
        const to=Math.min(words.length,i+8);
        const value=ThaanaCore.ghost(engine,out.slice(i,to).join(' '),words[to]||'')?.value;
        if(value)value.split(' ').forEach((w,k)=>{out[i+k]=w;});
        if(to===words.length)break;
      }
      return out.map((w,i)=>w+(gaps[i]||'')).join('');
    })).join('');
  }
  function keyboardText(text) {
    return text.replace(/https?:\/\/\S+|\S+@\S+|[A-Za-z]/g,key=>key.length===1?
      ThaanaKeyboard.mapEvent({key,shiftKey:key===key.toUpperCase()})||key:key);
  }
  function create(model) {
    const engine=createFili(model);
    return Object.freeze({...api,restoreFili:text=>restoreFili(engine,text),
      predictMarks:(text,right)=>ThaanaCore.ghost(engine,text,right)});
  }
  const api=Object.freeze({...ThaanaScripts,searchPlaces,create,detectScript,spellcheck,keyboardText,toLatin:ThaanaCore.latin,
    transliterate:(text,personal={})=>SmartLatin.convert(text,personal),
    // 1e21 prints in exponent form. Reading its digits aloud would be a wrong number.
    numberToWords:value=>typeof value==='number'&&/e/.test(String(value))?'':ThaanaSpeech.normalize(String(value)).trim()});
  globalThis.Thaana=api;
})();
