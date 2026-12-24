// Optional Writing Studio tools. No network calls on load or file selection.
(() => {
  'use strict';
  const endpoint='http://127.0.0.1:48721';
  const $=id=>document.getElementById(id);
  const stamp=ms=>{
    const pad=n=>String(n).padStart(2,'0');
    return pad(Math.floor(ms/3600000))+':'+pad(Math.floor(ms/60000)%60)+':'+pad(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0');
  };
  function millis(value){
    const m=/^(?:(\d{2,3}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(value);
    if(!m)throw Error();
    return ((Number(m[1]||0)*60+Number(m[2]))*60+Number(m[3]))*1000+Number(m[4]);
  }
  function parse(raw){
    return raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/^WEBVTT[^\n]*\n/,'').trim().split(/\n[ \t]*\n+/).map(block=>{
      const lines=block.split('\n');
      if(!lines[0].includes('-->'))lines.shift();
      const range=/^(\S+)\s+-->\s+(\S+)\s*$/.exec(lines.shift());
      if(!range)throw Error();
      const start=millis(range[1]),end=millis(range[2]),text=lines.join('\n').trim();
      if(start>=end||!text)throw Error();
      return {start,end,text};
    });
  }
  function format(rows,type){
    let last=-1;
    if(!rows.length)throw Error();
    const ts=n=>type==='srt'?stamp(n).replace('.',','):stamp(n);
    return (type==='vtt'?'WEBVTT\n\n':'')+rows.map(({start,end,text},i)=>{
      if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||start<last||end<=start||end>=3600000000||!text.trim()||/\n\s*\n|-->/.test(text))throw Error();
      last=start;
      return (type==='srt'?(i+1)+'\n':'')+ts(start)+' --> '+ts(end)+'\n'+text.trim();
    }).join('\n\n')+'\n';
  }
  function download(blob,ext){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download='Thaana.'+ext;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  function attach({read,write,t}){
    const menu=$('mediaTask'),file=$('mediaFile'),editor=$('captions'),notice=$('mediaStatus');
    const label=(en,dv)=>notice.textContent=t(en,dv);
    const tasks={
      captions:['Edit subtitles','ސަބްޓައިޓަލް'],
      transcribe:['Audio → Thaana','އަޑުން ލިޔުމަށް'],
      speakers:['Transcribe by speaker','ވާހަކަދައްކާ ފަރާތްތައް ވަކިކުރޭ'],
      ocr:['Scan → text','ފޮޓޯއިން ލިޔުމަށް'],
      slides:['Text → PowerPoint','ލިޔުމުން ސްލައިޑަށް'],
      video:['Text → silent MP4','ލިޔުމުން ވީޑިއޯއަށް'],
      voice:['Read aloud on device','އަޑުއަހާ']
    };
    const hints={
      captions:['Open a plain SRT or WebVTT file, or enter timed cues. Blank line between cues.','SRT ނުވަތަ WebVTT ފައިލެއް ހުޅުވާ.'],
      slides:['Use the text above. Separate slides with a blank line. Title up to 65 characters, then up to six short lines of 83 characters each.','މަތީ ލިޔުމުން ސްލައިޑު ހަދާ. ސްލައިޑުތަކުގެ ދެމެދު ހުސް ސަފެއް ބާއްވާ.'],
      video:['Use a short visual description above. Local CogVideoX requires CUDA. Keep this panel open.','މަތީ ބައިގައި މަންޒަރު ބަޔާންކުރޭ. CUDA ބޭނުންވޭ.'],
      ocr:['Choose a PNG, JPEG or WebP scan up to 32 MB. Check the result against the original.','PNG، JPEG ނުވަތަ WebP ފައިލެއް ހޮވާ. 32 MB އަށް.'],
      voice:['Uses only an installed local Dhivehi voice.','ޑިވައިސްގައި ހުރި ދިވެހި އަޑެއް ބޭނުންކުރޭ.'],
      transcribe:['Choose audio up to 30 minutes and 32 MB. Check timestamps and speaker labels.','30 މިނިޓާއި 32 MB އަށް އޯޑިއޯ ހޮވާ.']
    };
    for(const key of Object.keys(tasks))menu.add(new Option('',key));
    let busy=false,controller;
    function render(){
      const k=menu.value;
      for(const o of menu.options)o.textContent=t(...tasks[o.value]);
      const audio=['speakers','transcribe'].includes(k);
      $('mediaHint').textContent=t(...(hints[k]||hints.transcribe));
      $('pairing').hidden=['captions','voice'].includes(k);
      $('cueTools').hidden=!audio&&k!=='captions';
      file.hidden=!audio&&!['captions','ocr'].includes(k);
      file.accept=audio?'audio/*':k==='ocr'?'image/png,image/jpeg,image/webp':'.srt,.vtt';
      $('mediaRun').textContent=k==='captions'?t('Open file','ހުޅުވާ'):k==='voice'?t('Play','އަޑުއަހާ'):t('Run locally','ފަށާ');
      $('mediaCancel').hidden=!busy&&k!=='voice';
      menu.disabled=file.disabled=$('mediaRun').disabled=$('probe').disabled=busy;
      editor.readOnly=busy;
    }
    menu.onchange=()=>{file.value='';notice.textContent='';render();};
    function replaceCues(value){
      if(!editor.value.trim()||confirm(t('Replace the current subtitles?','ސަބްޓައިޓަލް ބަދަލުކުރަންވީތަ؟')))editor.value=value;
    }
    const invalid=()=>label('Check cue order, timestamps and text. Use plain SRT or WebVTT.','ގަޑިއާއި ލިޔުން ބަލާ. SRT / WebVTT');
    for(const ext of ['srt','vtt','transcript'])$(ext).onclick=()=>{
      try{
        const rows=parse(editor.value);
        const value=format(rows,ext);
        if(ext==='transcript')write(rows.map(r=>r.text).join('\n'));
        else download(new Blob([value],{type:'text/plain;charset=utf-8'}),ext);
      }catch{invalid();}
    };
    $('mediaCancel').onclick=()=>{
      controller?.abort();
      if(menu.value==='voice')window.speechSynthesis?.cancel();
    };
    async function run(probe){
      if(busy)return;
      const k=probe?'status':menu.value, selected=file.files[0], original=read();
      notice.textContent='';
      if(k==='voice'){
        const voice=window.speechSynthesis?.getVoices().find(v=>v.localService&&/^(dv|div)(-|_|$)/i.test(v.lang));
        if(!voice)return label('No local Dhivehi voice found.','ދިވެހި އަޑެއް ނުފެނުނު.');
        if(!original.trim())return label('Enter text first.','ލިޔުމެއް އިތުރުކުރޭ.');
        const speech=new SpeechSynthesisUtterance(original);
        speech.voice=voice;speech.lang=voice.lang;
        speech.onerror=()=>label('Playback stopped.','ހުއްޓިއްޖެ.');
        window.speechSynthesis.cancel();window.speechSynthesis.speak(speech);return;
      }
      if(!probe&&!file.hidden&&(!selected||!selected.size||selected.size>(k==='captions'?2:32)*1024*1024))
        return label('Choose a file within the limit (2 MB for subtitles).','ފައިލެއް ހޮވާ. SRT / VTT 2 MB އަށް.');
      if(k==='captions'){
        try{replaceCues(format(parse(await selected.text()),'srt'));}catch{invalid();}
        return;
      }
      if(!probe&&file.hidden&&!original.trim())return label('Enter text above.','މަތީގައި ލިޔޭ.');
      const key=$('sessionKey').value.trim();
      if(!key)return label('Start the local companion and enter its session key.','ކޮމްޕެނިއަން ފަށާފައި ކީ ލާ.');
      busy=true;controller=new AbortController();render();
      label('Working locally…','މަސައްކަތް ކުރަނީ…');
      try{
        if(!await chrome.permissions.request({origins:[endpoint.replace(':48721','')+'/*']}))throw Error();
        const r=await fetch(endpoint+'/v1/'+k,{method:probe?'GET':'POST',credentials:'omit',cache:'no-store',
          redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+key},
          body:probe?undefined:file.hidden?original:selected});
        if(r.status===401)return label('Check your session key.','ކީ ބަލާ.');
        if(r.status===409)return label('Busy. Try again shortly.','ފަހުން އަލުން ބަލާ.');
        if(r.status===422)return label('Check file format or slide length.','ފައިލާއި ސްލައިޑުގެ ދިގުމިން ބަލާ.');
        if(!r.ok)throw Error();
        if(probe){
          const {tools,completed}=await r.json();
          notice.textContent=Object.keys(tasks).filter(id=>tools[id]).map(id=>t(...tasks[id])+' ('+completed[id]+')').join(' · ')||t('No tools configured','ޓޫލެއް ނެތް');
          return;
        }
        if(k==='slides'||k==='video'){
          const blob=await r.blob();
          if(!blob.size||!blob.type.startsWith(k==='slides'?'application/vnd.openxmlformats-officedocument.presentationml.presentation':'video/mp4'))throw Error();
          download(blob,k==='slides'?'pptx':'mp4');
        }else if(k==='ocr'){
          const {text}=await r.json();
          if(!text?.trim())throw Error();
          if(!write(text))return label('Text unchanged. Check length or retry.','ލިޔުން ބަދަލުނުވޭ.');
        }else replaceCues(format((await r.json()).segments,'srt'));
        label('Ready for review.','ބަލާލަން ތައްޔާރު.');
      }catch{
        if(controller.signal.aborted)label('Disconnected. Local processing may continue.','ގުޅުން ކެނޑިއްޖެ.');
        else label('Check companion, permissions and model setup.','ކޮމްޕެނިއަން، ހުއްދަ އަދި މޮޑެލް ބަލާ.');
      }finally{busy=false;controller=null;render();}
    }
    $('probe').onclick=()=>run(true);
    $('mediaRun').onclick=()=>run(false);
    return render;
  }
  globalThis.ThaanaMedia={attach,parse,format};
})();
