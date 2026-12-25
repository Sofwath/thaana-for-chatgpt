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
    const m=/^(?:(\d{1,3}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(value);
    if(!m)throw Error();
    return ((Number(m[1]||0)*60+Number(m[2]))*60+Number(m[3]))*1000+Number(m[4]);
  }
  function parse(raw){
    return raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/^WEBVTT[^\n]*\n/,'').trim().split(/\n[ \t]*\n+/)
      .filter(block=>!/^(?:NOTE|STYLE|REGION)(?:[ \t\n]|$)/.test(block)).map(block=>{
      const lines=block.split('\n');
      if(!lines[0].includes('-->'))lines.shift();
      const range=/^(\S+)\s+-->\s+(\S+)(?:[ \t]+\S.*)?[ \t]*$/.exec(lines.shift());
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
  async function poster(file,source){
    const canvas=$('posterPreview');
    canvas.hidden=true;
    if(!source.trim()||source.length>350)throw Error();
    const bitmap=await createImageBitmap(file);
    try{
      const W=1080,H=1350;
      canvas.width=W;canvas.height=H;
      const ctx=canvas.getContext('2d');
      const scale=Math.max(W/bitmap.width,H/bitmap.height);
      const w=bitmap.width*scale,h=bitmap.height*scale;
      ctx.fillStyle='#102c29';ctx.fillRect(0,0,W,H);
      ctx.drawImage(bitmap,(W-w)/2,(H-h)/2,w,h);
      await document.fonts.load('60px Thaana','ދިވެހި');
      const lines=[];
      for(const [i,line] of source.trim().split(/\r?\n/).entries()){
        const size=i===0?66:43, font=size+'px Thaana,system-ui';
        ctx.font=font;
        let row='';
        const rtl=/^[^a-zA-Zހ-ޱ]*[ހ-ޱ]/.test(line);
        const push=()=>lines.push({row,font,rtl,height:size*1.95});
        for(const word of line.trim().split(/\s+/)){
          if(ctx.measureText(word).width>930)throw Error();
          const next=row?row+' '+word:word;
          if(ctx.measureText(next).width>930){push();row=word;}else row=next;
        }
        push();
      }
      let top=H-80-lines.reduce((sum,l)=>sum+l.height,0);
      if(top<150)throw Error();
      const grad=ctx.createLinearGradient(0,top-150,0,H);
      grad.addColorStop(0,'rgba(0,20,27,0)');grad.addColorStop(150/(H-top+150),'rgba(0,20,27,.76)');
      grad.addColorStop(1,'rgba(0,20,27,.94)');
      ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#80ebcd';ctx.fillRect(75,top-15,930,5);
      ctx.fillStyle='white';ctx.textBaseline='middle';
      for(const l of lines){
        ctx.font=l.font;ctx.direction=l.rtl?'rtl':'ltr';ctx.textAlign=l.rtl?'right':'left';
        ctx.fillText(l.row,l.rtl?1005:75,top+l.height/2);
        top+=l.height;
      }
      canvas.hidden=false;
    }finally{bitmap.close();}
  }
  function attach({read,write,t}){
    const menu=$('mediaTask'),file=$('mediaFile'),editor=$('captions'),notice=$('mediaStatus');
    const label=(en,dv)=>notice.textContent=t(en,dv);
    const tasks={
      poster:['Photo + Thaana → poster','ފޮޓޯއާއި ތާނައިން ޕޯސްޓަރު'],
      pdf:['PDF → text','ޕީޑީއެފް ލިޔުމަށް'],
      captions:['Edit subtitles','ސަބްޓައިޓަލް'],
      transcribe:['Audio → Thaana','އަޑުން ލިޔުމަށް'],
      speakers:['Transcribe by speaker','ވާހަކަދައްކާ ފަރާތްތައް ވަކިކުރޭ'],
      ocr:['Scan → text','ފޮޓޯއިން ލިޔުމަށް'],
      slides:['Text → PowerPoint','ލިޔުމުން ސްލައިޑަށް'],
      video:['Text → silent MP4','ލިޔުމުން ވީޑިއޯއަށް'],
      tts:['Dhivehi voice · Companion','ދިވެހި އަޑު · ކޮމްޕެނިއަން'],
      voice:['Read aloud on device','އަޑުއަހާ']
    };
    const hints={
      poster:['Choose a photo. Use the first line above as the title. Up to 350 characters. Preview a 1080 × 1350 center crop on this device.','ފޮޓޯއެއް ހޮވާ. ފުރަތަމަ ސަފަކީ ސުރުޚީ. 350 އަކުރަށް.'],
      pdf:['Choose up to 20 pages. Scanned pages need a local vision model.','20 ސަފުހާއަށް. ސްކޭންކުރި ސަފުހާތަކަށް ވިޝަން މޮޑެލެއް ބޭނުންވޭ.'],
      captions:['Open a plain SRT or WebVTT file, or enter timed cues. Blank line between cues.','SRT ނުވަތަ WebVTT ފައިލެއް ހުޅުވާ.'],
      slides:['Use the text above. Separate slides with a blank line. Title up to 65 characters, then up to six short lines of 83 characters each.','މަތީ ލިޔުމުން ސްލައިޑު ހަދާ. ސްލައިޑުތަކުގެ ދެމެދު ހުސް ސަފެއް ބާއްވާ.'],
      video:['Use a short visual description above. Local CogVideoX needs CUDA or experimental Apple GPU support. Keep this panel open.','މަތީ ބައިގައި މަންޒަރު ބަޔާންކުރޭ. CUDA / MPS ބޭނުންވޭ.'],
      ocr:['Choose a PNG, JPEG or WebP scan up to 32 MB. Check the result against the original.','PNG، JPEG ނުވަތަ WebP ފައިލެއް ހޮވާ. 32 MB އަށް.'],
      tts:['Use Test voice or enter up to 400 characters above. A successful test connects Read aloud for this Chrome session.','ކޮމްޕެނިއަން --voice އާއެކު ފަށާ. 400 އަކުރަށް ލިޔޭ.'],
      voice:['Uses only an installed local Dhivehi voice.','ޑިވައިސްގައި ހުރި ދިވެހި އަޑެއް ބޭނުންކުރޭ.'],
      transcribe:['Choose audio up to 30 minutes and 32 MB. Check timestamps and speaker labels.','30 މިނިޓާއި 32 MB އަށް އޯޑިއޯ ހޮވާ.']
    };
    for(const key of Object.keys(tasks))menu.add(new Option('',key));
    menu.value="captions";
    let busy=false,controller;
    const localVoices=()=>window.speechSynthesis?.getVoices().filter(v=>v.localService&&/^(dv|div)(-|_|$)/i.test(v.lang))||[];
    let speaking=null;
    const sample='ވެދުން ސަލާމް. ދޯނިއަކީ ކޮބާ؟';
    function stopSpeech(){
      if(!speaking)return;
      speaking=null;
      window.speechSynthesis?.cancel();
      label('Stopped.','ހުއްޓިއްޖެ.');
    }
    function speak(value){
      const choice=$('voiceChoice').value;
      const voice=localVoices().find(v=>v.voiceURI===choice);
      if(!voice){
        voices();
        return label('Chrome has no local Dhivehi voice. No audio played. Open Dhivehi voice at the top of Writing studio.','މަތީގައި ހުރި އަޑުއަހާ ހޮވާ.');
      }
      if(!value.trim())return label('Enter text first.','ލިޔުމެއް އިތުރުކުރޭ.');
      stopSpeech();
      const utterance=new SpeechSynthesisUtterance(value);
      speaking=utterance;
      utterance.voice=voice;
      utterance.lang=voice.lang;
      label('Starting voice…','ފަށަނީ…');
      const finish=(en,dv)=>{
        if(speaking!==utterance)return;
        speaking=null;
        label(en,dv);
      };
      utterance.onstart=()=>{
        if(speaking===utterance)notice.textContent=t('Playing','ކިޔަނީ')+' · '+voice.name;
      };
      utterance.onend=()=>finish('Playback finished.','ކިޔާ ނިމިއްޖެ.');
      utterance.onerror=()=>finish('Voice playback failed. Try another local voice.','އަޑު ނުއެހޭ. އެހެން އަޑެއް ހޮވާ.');
      try{window.speechSynthesis.speak(utterance);}
      catch{utterance.onerror();}
    }
    const player=$('ttsPlayer');
    function discardAudio(){
      if(!player.hasAttribute('src'))return;
      player.pause();
      URL.revokeObjectURL(player.src);
      player.removeAttribute('src');
      player.load();
      player.hidden=true;
    }
    window.addEventListener('pagehide',discardAudio);
    $('testVoice').onclick=()=>menu.value==='tts'?run(false,sample):speak(sample);
    window.addEventListener('pagehide',stopSpeech);
    function voices(){
      const chooser=$('voiceChoice'),previous=chooser.value;
      chooser.replaceChildren();
      for(const voice of localVoices())chooser.add(new Option(voice.name,voice.voiceURI));
      if(!chooser.options.length)chooser.add(new Option(t('No local Dhivehi voice','ދިވެހި އަޑެއް ނެތް'),''));
      if(previous && [...chooser.options].some(o=>o.value===previous))chooser.value=previous;
    }
    window.speechSynthesis?.addEventListener('voiceschanged',()=>{if(menu.value==='voice')voices();});
    function render(){
      const k=menu.value;
      for(const o of menu.options)o.textContent=t(...tasks[o.value]);
      $('voiceChoice').hidden=k!=='voice';
      $('testVoice').hidden=k!=='voice'&&k!=='tts';
      $('testVoice').disabled=busy;
      $('testVoice').textContent=t('Test voice','އަޑު ބަލާ')+' · '+sample;
      if(k==='voice')$('mediaCancel').textContent=t('Stop','ހުއްޓާ');
      else $('mediaCancel').textContent=t('Stop waiting','ހުއްޓާ');
      if(k==='voice')voices();
      const audio=['speakers','transcribe'].includes(k);
      $('mediaHint').textContent=t(...(hints[k]||hints.transcribe));
      $('pairing').hidden=['captions','voice','poster'].includes(k);
      $('cueTools').hidden=!audio&&k!=='captions';
      file.hidden=!audio&&!['captions','ocr','pdf','poster'].includes(k);
      file.accept=audio?'audio/*':k==='pdf'?'application/pdf':['ocr','poster'].includes(k)?'image/png,image/jpeg,image/webp':'.srt,.vtt';
      $('posterTools').hidden=k!=='poster';
      $('mediaRun').textContent=k==='poster'?t('Preview poster','ޕޯސްޓަރު ބަލާ'):k==='captions'?t('Open file','ހުޅުވާ'):k==='voice'?t('Play','އަޑުއަހާ'):t('Run locally','ފަށާ');
      $('mediaCancel').hidden=!controller&&k!=='voice';
      menu.disabled=file.disabled=$('mediaRun').disabled=$('probe').disabled=busy;
      editor.readOnly=busy;
    }
    const clearPoster=()=>{$('posterPreview').hidden=true;$('png').hidden=true;$('posterPreview').width=1;};
    $('png').onclick=()=>$('posterPreview').toBlob(blob=>{if(blob)download(blob,'png');});
    file.onchange=clearPoster;
    menu.onchange=()=>{discardAudio();stopSpeech();clearPoster();file.value='';notice.textContent='';render();};
    function replaceCues(value){
      if(!editor.value.trim()||confirm(t('Replace the current subtitles?','ސަބްޓައިޓަލް ބަދަލުކުރަންވީތަ؟')))editor.value=value;
    }
    const invalid=()=>label('Check cue order, timestamps and text. Use plain SRT or WebVTT.','ގަޑިއާއި ލިޔުން ބަލާ. SRT / WebVTT');
    for(const ext of ['srt','vtt','transcript'])$(ext).onclick=()=>{
      try{
        const rows=parse(editor.value);
        const value=format(rows,ext);
        if(ext==='transcript'){
          const plain=rows.map(r=>r.text).join('\n');
          if(plain.length>14500)download(new Blob([plain],{type:'text/plain;charset=utf-8'}),'txt');
          else write(plain);
        }
        else download(new Blob([value],{type:'text/plain;charset=utf-8'}),ext);
      }catch{invalid();}
    };
    $('mediaCancel').onclick=()=>{
      controller?.abort();
      if(menu.value==='voice')stopSpeech();
    };
    async function run(probe,example){
      if(busy)return;
      const k=probe?'status':menu.value, selected=file.files[0], original=example??read();
      notice.textContent='';
      if(k==='voice')return speak(original);
      if(k==='tts'){
        discardAudio();
        if(!/[ހ-ޥޱ]/.test(original)||original.length>400)return label('Enter 1–400 characters including Thaana.','ތާނައިން 400 އަކުރަށް ލިޔޭ.');
      }
      if(!probe&&!file.hidden&&(!selected||!selected.size||selected.size>(k==='captions'?2:32)*1024*1024))
        return label('Choose a file within the limit (2 MB for subtitles).','ފައިލެއް ހޮވާ. SRT / VTT 2 MB އަށް.');
      if(k==='poster'){
        busy=true;render();
        try{await poster(selected,original);$('png').hidden=false;}
        catch{clearPoster();label('Check image or shorten text.','ފޮޓޯ ބަލާ ނުވަތަ ލިޔުން ކުރުކުރޭ.');}
        finally{busy=false;render();}
        return;
      }
      if(k==='captions'){
        busy=true;render();
        try{replaceCues(format(parse(await selected.text()),'srt'));}catch{invalid();}
        finally{busy=false;render();}
        return;
      }
      if(!probe&&file.hidden&&!original.trim())return label('Enter text above.','މަތީގައި ލިޔޭ.');
      const key=$('sessionKey').value.trim();
      if(!key)return label('Start the local companion and enter its session key.','ކޮމްޕެނިއަން ފަށާފައި ކީ ލާ.');
      busy=true;controller=new AbortController();render();
      label('Working locally…','މަސައްކަތް ކުރަނީ…');
      try{
        if(!await chrome.permissions.request({origins:['http://127.0.0.1/*']}))throw Error();
        const r=await fetch(endpoint+'/v1/'+k,{method:probe?'GET':'POST',credentials:'omit',cache:'no-store',
          redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+key},
          body:probe?undefined:file.hidden?original:selected});
        if(r.status===401)return label('Check your session key.','ކީ ބަލާ.');
        if(r.status===409)return label('Busy. Try again shortly.','ފަހުން އަލުން ބަލާ.');
        if(r.status===424)return label('Scanned or damaged text needs a local vision model. Draft unchanged.','ވިޝަން މޮޑެލެއް ބޭނުންވޭ.');
        if(k==='tts'&&!r.ok)return label('Restart the companion with --voice and check its model setup.','ކޮމްޕެނިއަން --voice އާއެކު އަލުން ފަށާ.');
        if(r.status===422&&['pdf','ocr'].includes(k))return label('Could not reliably read this document. Draft unchanged.','ލިޔުން ރަނގަޅަށް ކިޔާލެވޭކަށް ނުވޭ.');
        if(r.status===422)return label('Check file format or slide length.','ފައިލާއި ސްލައިޑުގެ ދިގުމިން ބަލާ.');
        if(!r.ok)throw Error();
        if(k==='tts'){
          const wav=await r.blob();
          if(wav.type!=='audio/wav'||wav.size<=44)throw Error();
          await chrome.storage.session.set({companionVoiceKey:key});
          player.src=URL.createObjectURL(wav);
          player.hidden=false;
          try{await player.play();label('Companion connected · Read aloud uses this voice for Dhivehi replies.','ކޮމްޕެނިއަން ގުޅިއްޖެ. ދިވެހި ޖަވާބު ކިޔާނީ މި އަޑުން.');}
          catch{label('Press Play on the audio player.','ޕްލޭ އަށް ފިތާ.');}
          return;
        }
        if(probe){
          const {tools,states={},completed}=await r.json();
          const stateLabels={
            off:t('Not configured','ސެޓްނުކުރެވޭ'),
            configured:t('Configured · check setup','ސެޓިންގްސް ބަލާ'),
            available:t('Available · untested','ލިބެން ހުރި · ތަޖުރިބާ ނުކުރާ'),
            succeeded:t('Ran successfully','ކާމިޔާބުވެއްޖެ')
          };
          notice.textContent=Object.keys(tasks).filter(id=>Object.hasOwn(tools,id)).map(id=>{
            const state=states[id]||(tools[id]?'configured':'off');
            return t(...tasks[id])+' — '+stateLabels[state]+' ('+completed[id]+')';
          }).join('\n')||t('No tools configured','ޓޫލެއް ނެތް');
          return;
        }
        if(k==='slides'||k==='video'){
          const blob=await r.blob();
          if(!blob.size||!blob.type.startsWith(k==='slides'?'application/vnd.openxmlformats-officedocument.presentationml.presentation':'video/mp4'))throw Error();
          download(blob,k==='slides'?'pptx':'mp4');
        }else if(k==='ocr'||k==='pdf'){
          const {text,ocrPages=[]}=await r.json();
          if(!text?.trim()||/[\ufffd\ue000-\uf8ff]|[()]cid:\d+[()]|(?<![ހ-ޥޱ])[ަ-ް]/u.test(text)){
            return label('Unreliable text. Draft unchanged. Check the scan or update the companion.','ލިޔުން ރަނގަޅަށް ކިޔާލެވޭކަށް ނުވޭ.');
          }
          if(text.length>14500){
            download(new Blob([text],{type:'text/plain;charset=utf-8'}),'txt');
            return label('Long document saved as TXT. The draft is unchanged.','ދިގު ލިޔުން TXT އަށް ސޭވްކޮށްފި.');
          }
          if(!write(text))return label('Text unchanged. Check length or retry.','ލިޔުން ބަދަލުނުވޭ.');
          if(ocrPages.length){
            notice.textContent=t('Check OCR on pages ','މި ސަފުހާތައް ބަލާ ')+ocrPages.join(', ');
            return;
          }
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
  // Split 16 kHz samples into pieces for recognition. A piece ends at the quietest
  // point in its last two seconds. When there is no pause the next piece starts one
  // second early, and `from` and `to` say which part of each piece to keep, so a word
  // at the join is read whole by one piece and is never cut or counted twice.
  function chunks(samples,limit=160000){
    const out=[];
    for(let start=0,from=0;start<samples.length;){
      let end=Math.min(start+limit,samples.length),to=end,next=end;
      if(end<samples.length){
        let lowest=Infinity,total=0,count=0,at=end;
        for(let i=end-32000;i<=end-1600;i+=800){
          let power=0;
          for(let j=i;j<i+1600;j++)power+=samples[j]**2;
          total+=power;count++;
          if(power<lowest){lowest=power;at=i+800;}
        }
        if(lowest<total/count*.05)end=to=next=at;
        else{next=end-16000;to=end-8000;}
      }
      out.push({start,end,from,to});
      from=to;start=next;
    }
    return out;
  }
  // Words with times in seconds become cues of at most seven words or five seconds.
  // A pause of more than 0.8 seconds starts a new cue.
  function cues(words){
    const rows=[];
    for(const w of words){
      const start=Math.round(w.start*1000),end=Math.max(start+1,Math.round(w.end*1000)),row=rows.at(-1);
      if(row&&row.count<7&&end-row.start<=5000&&start-row.end<=800){row.text+=' '+w.text;row.end=Math.max(row.end,end);row.count++;}
      else rows.push({start:row?Math.max(start,row.end):start,end:0,text:w.text,count:1}),rows.at(-1).end=Math.max(end,rows.at(-1).start+1);
    }
    return rows.map(({start,end,text})=>({start,end,text}));
  }
  globalThis.ThaanaMedia={attach,parse,format,chunks,cues};
})();
