'use strict';
globalThis.ThaanaDictation = {attach(t) {
  const $ = id => document.getElementById('dict'+id);
  const panel = document.getElementById('dictation');
  const messages = {
    waiting:['Allow microphone access in Chrome.','މައިކަށް ހުއްދަ ދޭ.'],
    denied:['Microphone unavailable. Check permission or choose audio.','މައިކަށް ހުއްދަ ދޭ ނުވަތަ އަޑު ފައިލެއް ހޮވާ.'],
    busy:['Transcribing on this device…','މި ޑިވައިސްގައި ލިޔެމުން…'],
    quiet:['No clear speech detected. Try again.','އަޑު ސާފެއް ނޫން. އަލުން ކުރޭ.'],
    format:['Choose a playable clip of 0.5–20 seconds, up to 5 MB.','ސިކުންތު 0.5–20 އާއި 5 MB އަށް ވުރެ ކުޑަ ފައިލެއް ހޮވާ.'],
    model:['Dictation failed. Check that the dictation model is installed.','އަޑުން ލިޔުމުގެ މޮޑެލް އިންސްޓޯލްކޮށްފައިވޭތޯ ބަލާ.'],
    review:['Check the words before adding them.','އިތުރުކުރުމުގެ ކުރިން ލިޔުން ބަލާ.'],
    full:['Draft too long. Shorten it first.','ލިޔުން ކުރުކުރޭ.']
  };
  let state='idle', note='', serial=0, recorder, worker, timer, seconds=0;
  function paint() {
    const live=state==='recording', review=state==='review';
    $('Title').textContent=t('🎙 Dictate in Dhivehi','🎙 އަޑުން ލިޔޭ');
    $('Help').textContent=t('Speak for up to 20 seconds. Audio stays on this device.','20 ސިކުންތަށް ވާހަކަ ދައްކާ. އަޑު މި ޑިވައިސްގައި ބާއްވާނެ.');
    $('Record').textContent=live?t('Stop and transcribe','ހުއްޓާލާ ލިޔޭ'):t('Record','ރެކޯޑުކުރޭ');
    $('Record').setAttribute('aria-pressed',String(live));
    $('Pick').textContent=t('Choose audio','އަޑު ފައިލެއް ހޮވާ');
    $('Cancel').textContent=t('Cancel','ހުއްޓާ');
    $('Text').setAttribute('aria-label',t('Transcript','ލިޔުން'));
    $('Add').textContent=t('Append to draft','ލިޔުމަށް އިތުރުކުރޭ');
    $('Discard').textContent=t('Discard','ފޮހެލާ');
    $('Record').hidden=state!=='idle'&&!live;
    $('Pick').hidden=state!=='idle';
    $('Review').hidden=!review;
    $('Cancel').hidden=review||state==='idle';
    $('Status').textContent=live?'● '+seconds+' / 20 s':note?t(...messages[note]):'';
  }
  function change(next,message='') { state=next; note=message; paint(); }
  function release(stream) { stream?.getTracks().forEach(track=>track.stop()); }
  function reset(message='') {
    serial++;
    clearInterval(timer);
    worker?.terminate(); worker=null;
    if (recorder) {
      recorder.onstop=null;
      if (recorder.state!=='inactive') recorder.stop();
      release(recorder.stream); recorder=null;
    }
    $('Timing').replaceChildren();$('Timing').hidden=true;
    $('Text').value='';
    change('idle',message);
  }
  async function transcribe(blob,id) {
    change('working','busy');
    if (!blob.size || blob.size>5000000) return reset('format');
    let samples;
    try {
      const decoder=new OfflineAudioContext(1,1,16000);
      const audio=await decoder.decodeAudioData(await blob.arrayBuffer());
      if (id!==serial) return;
      if (audio.duration<0.5 || audio.duration>20.25) return reset('format');
      samples=new Float32Array(audio.length);
      for(let c=0;c<audio.numberOfChannels;c++){
        const channel=audio.getChannelData(c);
        for(let i=0;i<samples.length;i++) samples[i]+=channel[i]/audio.numberOfChannels;
      }
    } catch { if(id===serial) reset('format'); return; }
    try {
      worker=new Worker('voice/recognize.js');
      worker.onerror=()=>{ if(id===serial) reset('model'); };
      worker.onmessage=({data})=>{
        if(id!==serial) return;
        reset(data.error);
        if(data.text){
          $('Text').value=data.text;
          $('Timing').replaceChildren();
          const words=data.words||[];
          $('Timing').hidden=!words.length;
          for(let i=0;i<words.length;i+=5){
            const group=words.slice(i,i+5);
            const button=document.createElement('button');
            button.type='button';
            button.textContent=group[0].start.toFixed(2)+'–'+group.at(-1).end.toFixed(2)+' s';
            const offset=words.slice(0,i).reduce((n,w)=>n+w.text.length+1,0);
            button.onclick=()=>{
              if($('Text').value!==data.text)return;
              $('Text').focus();
              $('Text').setSelectionRange(offset,offset+group.map(w=>w.text).join(' ').length);
            };
            $('Timing').append(button);
          }
          $('Text').oninput=()=>{$('Timing').hidden=$('Text').value!==data.text;};
          change('review','review');
        }
      };
      timer=setTimeout(()=>reset('model'),90000);
      worker.postMessage(samples,[samples.buffer]);
    } catch { reset('model'); }
  }
  function stop() {
    clearInterval(timer);
    change('working','busy');
    if(recorder.state!=='inactive') recorder.stop();
    release(recorder.stream);
  }
  $('Record').onclick=async()=>{
    if(state==='recording') return stop();
    if(state!=='idle') return;
    const id=++serial;
    change('waiting','waiting');
    let stream;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==serial) return release(stream);
      recorder=new MediaRecorder(stream);
      const chunks=[];
      recorder.ondataavailable=e=>chunks.push(e.data);
      recorder.onerror=()=>{ if(id===serial) reset('denied'); };
      recorder.onstop=()=>{
        if(id!==serial) return;
        clearInterval(timer); release(stream);
        const blob=new Blob(chunks,{type:recorder.mimeType});
        recorder=null;
        transcribe(blob,id);
      };
      recorder.start(); seconds=0; change('recording');
      const start=performance.now();
      timer=setInterval(()=>{
        seconds=Math.floor((performance.now()-start)/1000);
        if(seconds>=20) stop(); else paint();
      },250);
    } catch { release(stream); if(id===serial) reset('denied'); }
  };
  $('Pick').onclick=()=>$('File').click();
  $('File').onchange=()=>{
    const file=$('File').files[0]; $('File').value='';
    if(file && state==='idle') transcribe(file,++serial);
  };
  $('Add').onclick=()=>{
    const box=document.getElementById('source'), text=$('Text').value.trim();
    if(!text || state!=='review') return;
    const next=box.value+(box.value&&!/\s$/u.test(box.value)?' ':'')+text;
    if(next.length>box.maxLength) return change('review','full');
    box.value=next;
    box.dispatchEvent(new Event('input',{bubbles:true}));
    reset(); box.focus();
  };
  $('Discard').onclick=$('Cancel').onclick=()=>reset();
  const cancelActive=()=>{ if(!['idle','review'].includes(state)) reset(); };
  panel.ontoggle=()=>{if(!panel.open) cancelActive();};
  window.addEventListener('pagehide',()=>reset());
  return mode=>{panel.hidden=mode!=='write'; if(panel.hidden) cancelActive(); paint();};
}};
