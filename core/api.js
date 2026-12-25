// Browser entry point after loading the language modules. Node uses index.cjs.
(() => {
  'use strict';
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
  function restoreFili(engine,text) {
    return text.replace(/https?:\/\/\S+|`[^`]*`|\S+@\S+|[ހ-ޱ]+(?: [ހ-ޱ]+){0,7}/gu,
      raw=>ThaanaCore.ghost(engine,raw)?.value||raw);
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
  const api=Object.freeze({...ThaanaScripts,create,detectScript,spellcheck,keyboardText,toLatin:ThaanaCore.latin,
    transliterate:(text,personal={})=>SmartLatin.convert(text,personal),
    numberToWords:value=>ThaanaSpeech.normalize(String(value)).trim()});
  globalThis.Thaana=api;
})();
