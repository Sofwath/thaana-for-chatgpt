'use strict';
(()=>{
  const $=id=>document.getElementById('voice'+id);
  const t=(en,dv)=>document.documentElement.lang==='dv'?dv:en;
  const panel=document.getElementById('reader'), audio=new Audio();
  const {split,wav}=ThaanaSpeech;
  let worker,installed=false,installing=false,waiting=null,job=null,source=null;
  const status=s=>{$('Status').textContent=s;};
  let companionKey='',pendingAudio=null;
  function connect(key){
    if(companionKey===(key||''))return;
    if(job||installing)stop();
    companionKey=key||'';
    status(companionKey?t('Companion connected · Read aloud','ކޮމްޕެނިއަން ގުޅިއްޖެ.'):t('Disconnected','ގުޅުން ކެނޑިއްޖެ.'));
    render();
  }
  const sessionReady=chrome.storage.session.get('companionVoiceKey').then(s=>connect(s.companionVoiceKey));
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='session'&&changes.companionVoiceKey)connect(changes.companionVoiceKey.newValue);
  });
  $('Forget').onclick=()=>{
    document.getElementById('sessionKey').value='';
    chrome.storage.session.remove('companionVoiceKey');
  };
  async function companionPart(j,text){
    const controller=pendingAudio=new AbortController();
    const timer=setTimeout(()=>controller.abort(),90000);
    try{
      const result=await fetch('http://127.0.0.1:48721/v1/tts',{
        method:'POST',body:text,headers:{Authorization:'Bearer '+companionKey},
        credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal
      });
      if(job!==j)return;
      if(!result.ok||result.headers.get('Content-Type')?.split(';')[0]!=='audio/wav')throw Error();
      const bytes=await result.arrayBuffer();
      if(job!==j)return;
      // The local helper writes canonical 16 kHz mono PCM using Python wave.
      const view=new DataView(bytes);
      if(bytes.byteLength<=44||view.getUint32(0)!==0x52494646||view.getUint32(8)!==0x57415645||
         view.getUint16(20,true)!==1||view.getUint16(22,true)!==1||view.getUint32(24,true)!==16000||
         view.getUint16(34,true)!==16||view.getUint32(36)!==0x64617461||
         view.getUint32(40,true)!==bytes.byteLength-44)throw Error();
      const samples=new Int16Array(bytes,44),pcm=new Int16Array(samples.length+2880);
      pcm.set(samples);
      receive({pcm});
    }catch{
      if(j!==job)return;
      stop();
      status(t('Companion unavailable. Keep Terminal running and test the current key in Media again.',
        'ކޮމްޕެނިއަން ނުގުޅޭ. މީޑިއާއިން ކީ އަލުން ބަލާ.'));
    }finally{
      clearTimeout(timer);
      if(pendingAudio===controller)pendingAudio=null;
    }
  }
  function render(){
    $('Linked').hidden=!companionKey;
    $('Setup').hidden=installed||!!companionKey;
    $('Info').textContent=t('One download from Hugging Face · 114 MB. Personal, noncommercial use. Text stays in Chrome. Latin words are skipped.','ހަމައެކަނި އެއްފަހަރު 114 MB ޑައުންލޯޑުކުރޭ. ވިޔަފާރީ ނޫން ބޭނުމަށް. ލެޓިން އަކުރު ނުކިޔާނެ.');
    $('Install').textContent=t('Download Dhivehi voice','ދިވެހި އަޑު ޑައުންލޯޑުކުރޭ');
    $('Install').disabled=installing;
    $('Cancel').hidden=!installing;
    $('Controls').hidden=!installed&&!companionKey;
    $('Remove').hidden=!installed||!!companionKey;
    $('Remove').textContent=t('Remove offline voice','އަޑު ފޮހެލާ');
    $('Read').textContent=t('Read draft','ލިޔުން ކިޔާ');
    $('Sample').textContent=t('Test voice','އަޑު ބަލާ');
    $('Pause').textContent=job?.paused?t('Resume','ފަށާ'):job?.done?t('Replay','އަލުން ކިޔާ'):t('Pause','މަޑުކުރޭ');
    $('Pause').disabled=$('Stop').disabled=!job;
    $('Stop').textContent=t('Stop','ހުއްޓާ');
    $('Save').disabled=!job||job.parts.length!==job.chunks.length;
    $('Save').title=t('Download full WAV at original speed','ވޭވް ފައިލް ޑައުންލޯޑުކުރޭ');
    $('Progress').hidden=!installing&&!job;
  }
  function release(){
    audio.onended=audio.onerror=null;
    audio.pause();audio.removeAttribute('src');audio.load();
    if(source)URL.revokeObjectURL(source);
    source=null;
  }
  function terminate(){worker?.terminate();worker=null;}
  function stop(){
    pendingAudio?.abort();
    if(installing||(job?.busy&&!companionKey))terminate();
    installing=false;waiting=null;job=null;release();
    $('Preview').hidden=true;$('Preview').textContent='';
    $('Progress').value=0;
    status(t('Stopped.','ހުއްޓިއްޖެ.'));render();
  }
  function fail(reason){
    const setup=installing||reason==='missing'||reason==='integrity';
    stop();terminate();
    if(setup){installed=false;chrome.storage.session.remove('offlineVoiceReady');}
    status(setup?t('Download failed or missing. Check your connection and free space, then retry.','ޑައުންލޯޑު ނުވި. އަލުން ބަލާ.'):t('Voice could not play. Retry or reinstall the offline voice.','އަޑު ނުއެހޭ. އަލުން ބަލާ.'));
    render();
  }
  function request(action,text){
    if(!worker){
      const current=worker=new Worker('voice/engine.js');
      current.onerror=()=>{if(worker===current)fail('worker');};
      current.onmessage=({data})=>{if(worker===current)receive(data);};
    }
    worker.postMessage({action,text});
  }
  function receive(data){
    if(data.error)return fail(data.error);
    if(data.percent!=null){$('Progress').value=data.percent;return;}
    if(data.removed){chrome.storage.session.remove("offlineVoiceReady");terminate();installed=false;status(t('Offline voice removed.','އަޑު ފޮހެލިއްޖެ.'));render();return;}
    if(data.installed!=null&&installing)return;
    if(data.installed!=null||data.ready){
      installed=!!(data.installed||data.ready);
      chrome.storage.session.set({offlineVoiceReady:installed});
      if(data.ready)installing=false;
      if(!installing&&!job&&!companionKey)status(installed?t('Ready offline · 16 kHz','އިންޓަނެޓް ނެތަސް އަޑުއެހޭނެ.'):t('Download once to listen.','އަޑުއެހުމަށް ޑައުންލޯޑުކުރޭ.'));
      render();
      if(installed&&waiting!==null)start(waiting);
      return;
    }
    if(!job||!data.pcm)return;
    job.busy=false;
    job.parts.push(data.pcm);
    $('Progress').value=100*job.parts.length/job.chunks.length;
    render();advance();
  }
  function play(){
    const current=job,url=source;
    audio.playbackRate=parseFloat($('Speed').value);
    audio.play().catch(()=>{
      if(current!==job||source!==url||job.paused)return;
      job.paused=true;status(t('Press Resume to listen.','ފަށާ އަށް ފިތާ.'));render();
    });
  }
  function advance(){
    const j=job;
    if(!j||j.paused)return;
    if(j.index===j.chunks.length){
      j.done=true;status(t('Finished · WAV ready','ނިމިއްޖެ · WAV'));render();return;
    }
    if(!source){
      const label=(j.index+1)+' / '+j.chunks.length;
      $('Preview').hidden=false;$('Preview').textContent=j.chunks[j.index];
      if(j.parts[j.index]){
        status(t('Playing ','ކިޔަނީ ')+label);
        source=URL.createObjectURL(wav([j.parts[j.index]]));
        audio.src=source;
        audio.onended=()=>{if(j===job){release();j.index++;advance();}};
        audio.onerror=()=>{if(j===job)fail('decode');};
        play();
      }else status(t('Preparing ','ތައްޔާރުކުރަނީ ')+label);
    }
    if(!j.busy&&j.parts.length<j.chunks.length&&j.parts.length<=j.index+1){
      j.busy=true;
      const text=j.chunks[j.parts.length];
      if(companionKey)companionPart(j,text);
      else request('speak',text);
    }
  }
  function start(raw){
    panel.open=true;panel.scrollIntoView({block:'nearest'});
    if(!installed&&!companionKey){
      waiting=raw;
      if(!installing)status(t('Download the voice to read this passage.','އަޑުއެހުމަށް ޑައުންލޯޑުކުރޭ.'));
      return;
    }
    stop();
    if(raw.length>30000){status(t('Select up to 30,000 characters at a time.','30,000 އަކުރަށް ހޮވާ.'));return;}
    const chunks=split(raw);
    if(!chunks.length){status(t('Select Thaana text or numbers to read.','ތާނަ ނުވަތަ ނަންބަރު ހޮވާ.'));return;}
    if(chunks.length>500){status(t('Select a shorter passage.','ކުރު ބައެއް ހޮވާ.'));return;}
    if(window.speechSynthesis?.speaking)window.speechSynthesis.cancel();
    document.getElementById('ttsPlayer').pause();
    job={parts:[],chunks,index:0,paused:false,busy:false,done:false};
    render();advance();
  }
  $('Install').onclick=()=>{
    installing=true;$('Progress').value=0;
    status(t('Downloading and checking voice…','ޑައުންލޯޑުކުރަނީ…'));render();
    request('install');
  };
  $('Read').onclick=()=>start(document.querySelector('#write[aria-pressed=true]')?document.getElementById('source').value:document.getElementById('output').value);
  $('Sample').onclick=()=>start('ވެދުން ސަލާމް. ދޯނިއަކީ ކޮބާ؟');
  $('Cancel').onclick=$('Stop').onclick=stop;
  $('Pause').onclick=()=>{
    if(!job)return;
    if(job.done){job.index=0;job.done=false;advance();}
    else if(job.paused){
      job.paused=false;
      if(source){status(t('Playing','ކިޔަނީ'));play();}
      advance();
    }else{job.paused=true;audio.pause();status(t('Paused','މަޑުކޮށްފައި'));}
    render();
  };
  $('Speed').onchange=()=>{audio.playbackRate=parseFloat($('Speed').value);};
  $('Save').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(wav(job.parts));
    a.download='Thaana.wav';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  $('Remove').onclick=()=>{stop();terminate();installed=false;render();request('remove');};
  panel.addEventListener('toggle',()=>{
    if(!panel.open&&!installing)waiting=null;
  });
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('pagehide',()=>{stop();terminate();});
  document.getElementById('media').addEventListener('click',e=>{
    if(job&&['testVoice','mediaRun'].includes(e.target.id))stop();
  },true);
  async function collect(){
    await sessionReady;
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab)return;
    const item=await chrome.runtime.sendMessage({type:'VOICE_PULL',windowId:tab.windowId,tabId:tab.id});
    if(item)start(item.text);
  }
  chrome.runtime.onMessage.addListener(msg=>{if(msg.type==='VOICE_WAITING')collect().catch(()=>{});});
  render();request('status');collect().catch(()=>{});
})();
