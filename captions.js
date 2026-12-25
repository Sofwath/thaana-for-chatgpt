'use strict';
(() => {
  const $=id=>document.getElementById(id),box=$('captions'),note=text=>$('note').textContent=text;
  let job;
  function release(j){
    j.timers?.forEach(clearTimeout);
    j.live?.forEach(r=>{r.onstop=null;if(r.state==='recording')r.stop();});
    j.stream?.getTracks().forEach(t=>t.stop());
    j.worker?.terminate();
    clearTimeout(j.timeout);
  }
  function finish(j,message){
    if(job!==j)return;
    job=null;release(j);
    $('share').disabled=$('file').disabled=box.readOnly=false;
    $('stop').disabled=true;note(message);
  }
  function begin(){
    if(job||box.value.trim()&&!confirm('Replace the current subtitles?'))return;
    box.value='';box.readOnly=true;
    $('share').disabled=$('file').disabled=true;$('stop').disabled=false;
    note('Preparing local captions…');
    job={rows:[],chain:Promise.resolve(),pending:0};
    return job;
  }
  async function decode(blob){
    if(!blob.size||blob.size>32000000)throw Error('Choose audio up to 32 MB.');
    const audio=await new OfflineAudioContext(1,1,16000).decodeAudioData(await blob.arrayBuffer());
    if(audio.duration>301||audio.duration<.2)throw Error('Choose a clip of up to five minutes.');
    const mono=new Float32Array(audio.length);
    for(let c=0;c<audio.numberOfChannels;c++){
      const ch=audio.getChannelData(c);
      for(let i=0;i<mono.length;i++)mono[i]+=ch[i]/audio.numberOfChannels;
    }
    return mono;
  }
  async function caption(j,samples,start,end,span){
    if(job!==j||samples.length<4000)return;
    const w=j.worker??=new Worker('voice/recognize.js');
    const data=await new Promise((resolve,reject)=>{
      j.timeout=setTimeout(()=>reject(Error('Speech model timed out.')),90000);
      w.onmessage=e=>resolve(e.data);
      w.onerror=()=>reject(Error('Local model unavailable.'));
      w.postMessage(samples,[samples.buffer]);
    });
    clearTimeout(j.timeout);
    if(job!==j)return;
    if(data.error==='model')throw Error('Could not run the local model.');
    if(!data.text)return;
    // Keep the words whose middle falls in this piece's own span, then cue by word time.
    const words=(data.words||[]).map(w=>({text:w.text,start:w.start+start/1000,end:w.end+start/1000}))
      .filter(w=>!span||(w.start+w.end)/2>=span[0]&&(w.start+w.end)/2<span[1]);
    if(data.words?.length){
      j.words=(j.words||[]).concat(words);
      j.rows=ThaanaMedia.cues(j.words);
    }else j.rows.push({start,end,text:data.text});
    if(!j.rows.length)return;
    box.value=ThaanaMedia.format(j.rows,'srt');
    box.scrollTop=box.scrollHeight;
  }
  const complete=j=>finish(j,j.rows.length?'Review the words and cue boundaries before export.':'No speech recognized.');
  $('file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';
    if(!f)return;
    const j=begin();if(!j)return;
    try{
      const audio=await decode(f);
      for(const {start,end,from,to} of ThaanaMedia.chunks(audio)){
        if(job!==j)break;
        note('Transcribing '+Math.floor(start/16000)+' of '+Math.ceil(audio.length/16000)+' seconds…');
        await caption(j,audio.slice(start,end),start/16,Math.round(end/16),[from/16000,to/16000]);
      }
      complete(j);
    }catch(e){finish(j,e.message);}
  };
  // Each recorder overlaps the next by one second, so no audio falls between two
  // pieces. A word heard in both is kept by the piece whose span holds its middle.
  function record(j,start){
    const chunks=[],r=j.recorder=new MediaRecorder(new MediaStream(j.stream.getAudioTracks()));
    const live=j.live??=new Set(),timers=j.timers??=new Set();
    let next=null;
    live.add(r);
    r.ondataavailable=e=>chunks.push(e.data);
    r.onerror=()=>finish(j,'Recording interrupted.');
    r.onstop=()=>{
      live.delete(r);
      if(job!==j)return;
      const end=Math.round(performance.now()-j.started);
      // A successor cut short by Stop has too little audio to read: this piece keeps its tail.
      if(next!==null&&end-next<1000)next=null;
      const span=[start?start/1000+.5:0,next===null?Infinity:next/1000+.5];
      if(++j.pending>4)return finish(j,'Speech recognition fell behind. Try a shorter recording.');
      j.chain=j.chain.then(async()=>{
        if(job!==j||end-start<500)return;
        const data=await decode(new Blob(chunks,{type:r.mimeType}));
        await caption(j,data,start,end,span);
      }).catch(e=>finish(j,e.message)).finally(()=>j.pending--);
      if(live.size)return;
      j.stream.getTracks().forEach(t=>t.stop());
      note('Finishing subtitles…');j.chain.then(()=>complete(j));
    };
    const later=(run,ms)=>{const t=setTimeout(()=>{timers.delete(t);if(job===j&&r.state==='recording')run();},ms);timers.add(t);};
    r.start();
    later(()=>{
      const now=Math.round(performance.now()-j.started);
      if(j.stopping||now>=300000||!j.stream.active)return r.stop();
      try{record(j,next=now);}catch{return finish(j,'Recording interrupted.');}
      later(()=>r.stop(),1000);
    },8000);
  }
  function stop(){
    const j=job;if(!j)return;
    if(j.live?.size&&!j.stopping){
      j.stopping=true;
      for(const r of [...j.live])if(r.state==='recording')r.stop();
      j.stream.getTracks().forEach(t=>t.stop());
    }else finish(j,'Stopped. Completed captions remain available.');
  }
  $('stop').onclick=stop;
  $('share').onclick=async()=>{
    const j=begin();if(!j)return;
    try{
      j.stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:true});
      if(job!==j){release(j);return;}
      const video=j.stream.getVideoTracks()[0],audio=j.stream.getAudioTracks()[0];
      if(!audio||video?.getSettings().displaySurface!=='browser')return finish(j,'Select a browser tab with Share tab audio enabled.');
      for(const track of [audio,video])track.onended=()=>{if(job===j&&!j.stopping)stop();};
      video.enabled=false;
      note('Sharing tab audio. Captions arrive in roughly eight-second chunks. Stop to review.');
      j.started=performance.now();record(j,0);
    }catch{finish(j,'Tab audio unavailable or cancelled.');}
  };
  window.addEventListener('pagehide',()=>{if(job)finish(job,'Stopped.');});
  for(const id of ['srt','vtt','transcript','copyDraft'])$(id).onclick=()=>{
    try{
      const rows=ThaanaMedia.parse(box.value);
      const timed=ThaanaMedia.format(rows,id==='vtt'?'vtt':'srt');
      const text=rows.map(r=>r.text).join('\n');
      if(id==='copyDraft'){
        const draft=$('source');
        if(text.length>draft.maxLength)return note('Transcript exceeds the draft limit.');
        if(draft.value&&!confirm('Replace the draft?'))return;
        draft.value=text;draft.dispatchEvent(new Event('input'));draft.focus();return;
      }
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([id==='transcript'?text:timed],{type:'text/plain;charset=utf-8'}));
      a.download='thaana.'+(id==='transcript'?'txt':id);a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    }catch{note('Check the cue times, text and order.');}
  };
})();
