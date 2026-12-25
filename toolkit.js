'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const src=$('source'), out=$('output'), status=s=>$('status').textContent=s;
  let engine, previous=null, personal={};
  const hints={repeat:'Repeated word',missing:'Missing fili',double:'Repeated mark',marks:'Conflicting marks',
    orphan:'Unattached mark',tense:'Check tense',register:'Formal wording',person:'Check subject and verb',question:'Check question mark'};
  function review(){
    const text=src.value, issues=Thaana.spellcheck(text,$('formal').checked);
    $('summary').textContent=issues.length?issues.length+' possible issues. Click a correction to apply or a hint to select.':'No rule matches. Check names and meaning yourself.';
    $('issues').replaceChildren();
    for(const item of issues.slice(0,50)){
      const {raw,kind,start,end,fix}=item;
      const b=document.createElement('button');
      b.dataset.kind=kind;
      b.textContent=(hints[kind]||kind)+' · '+raw+(fix===null?'':' → '+(fix||'Remove'));
      b.onclick=()=>{
        if(src.value!==text)return review();
        if(fix===null){src.focus();src.setSelectionRange(start,end);return;}
        const left=text.slice(0,start);
        edit((kind==='repeat'?left.trimEnd():left)+fix+text.slice(end));
      };
      $('issues').append(b);
    }
  }
  function edit(next){
    if(next.length>src.maxLength)return status('Draft exceeds 30,000 characters.');
    previous=src.value;src.value=next;$('undo').disabled=false;out.value='';review();
    status('Draft updated. Undo restores the previous draft.');
  }
  src.oninput=()=>{previous=null;$('undo').disabled=true;out.value='';review();};
  $('formal').onchange=review;
  $('undo').onclick=()=>{if(previous!==null){src.value=previous;src.oninput();status('Restored.');}};
  $('clear').onclick=()=>{src.value='';src.oninput();status('Cleared.');};
  $('apply').onclick=()=>{if(out.value)edit(out.value);};
  $('copy').onclick=async()=>{
    if(!out.value)return;
    try{await navigator.clipboard.writeText(out.value);status('Copied.');}
    catch{out.select();status('Press Ctrl+C or ⌘C.');}
  };
  for(const [id,fn] of [['historic',Thaana.toDives],['modern',Thaana.fromDives]]){
    $(id).onclick=()=>{
      const result=fn(src.value);out.value=result.value;
      status(result.warnings.join(' ')||'Literal script preview. Check the spelling.');
    };
  }
  const actions={
    latin:s=>Thaana.transliterate(s,personal),roman:Thaana.toLatin,keys:Thaana.keyboardText,
    numbers:s=>s.replace(/https?:\/\/\S+|\S+@\S+|\b\d+(?:\.\d+)?%?/g,x=>/^\d/.test(x)?Thaana.numberToWords(x):x),
    fili:s=>engine.restoreFili(s)
  };
  for(const [id,fn] of Object.entries(actions))$(id).onclick=async()=>{
    const text=src.value;
    if(!text)return status('Enter some text first.');
    try{
      if(id==='fili'&&!engine){
        $('fili').disabled=true;status('Opening the local Fili model…');
        const response=await fetch('fili/model.json.gz');
        const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
        engine=Thaana.create(await new Response(stream).json());
        if(text!==src.value)return;
      }
      out.value=fn(text);
      status(out.value===text?'No changes suggested.':'Review the preview before applying.');
    }catch{status('Could not load the local model. Check the extension files.');}
    finally{$('fili').disabled=false;}
  };
  $('place').oninput=()=>{
    const hits=Thaana.searchPlaces($('place').value);
    $('matches').replaceChildren();
    for(const [latin,word] of hits.slice(0,8)){
      const button=document.createElement('button');
      button.textContent=latin+' · '+word;
      button.onclick=()=>edit(src.value+(src.value&&!/\s$/.test(src.value)?' ':'')+word);
      $('matches').append(button);
    }
    if(!hits.length)$('matches').textContent='No matches in this starter list.';
  };
  $('place').oninput();
  const report=s=>$('wordsStatus').textContent=s;
  function show(words){
    personal=words;
    $('words').replaceChildren();
    for(const [key,value] of Object.entries(words)){
      const b=document.createElement('button');
      b.textContent=key+' · '+value+' ×';b.title='Remove '+key;
      b.onclick=()=>save({},key);$('words').append(b);
    }
    report(Object.keys(words).length+' words saved. Click a word to remove it.');
  }
  async function save(entries,remove){
    if(!entries||typeof entries!=='object'||Array.isArray(entries)||
      Object.entries(entries).some(([k,v])=>!/^[a-z]{2,32}$/.test(k)||k==='constructor'||typeof v!=='string'||!/^[ހ-ޱ]{2,36}$/u.test(v)))
      return report('Use 2–32 Latin letters and 2–36 Thaana characters per word.');
    const {latinChoices={}}=await chrome.storage.local.get('latinChoices');
    const merged={...latinChoices,...entries};
    if(remove)delete merged[remove];
    if(Object.keys(merged).length>200)return report('Limit exceeded. Remove a word first.');
    await chrome.storage.local.set({latinChoices:merged});show(merged);
  }
  $('add').onclick=()=>save({[$('key').value.trim().toLowerCase()]:$('word').value.trim()});
  $('import').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file||file.size>65536)return report('Choose a JSON file up to 64 KB.');
    try{await save(JSON.parse(await file.text()));}catch{report('Invalid JSON.');}
  };
  $('export').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(personal,null,2)],{type:'application/json'}));
    a.download='thaana-words.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  chrome.storage.local.get('latinChoices').then(data=>show(data.latinChoices||{}));
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&changes.latinChoices)show(changes.latinChoices.newValue||{});
  });
  review();
})();
