'use strict';
(()=>{
  const selector='[data-message-author-role="assistant"]';
  const buttons=new Map();
  let enabled=false,timer;
  function read(message) {
    const blocks=[...message.querySelectorAll('.markdown')];
    return (blocks.length?blocks:[message]).map(block=>{
      const copy=block.cloneNode(true);
      copy.querySelectorAll('button,pre,code,svg,script,style,[hidden],[aria-hidden=true],[data-thaana-root]').forEach(n=>n.remove());
      copy.querySelectorAll('p,br,li,tr,h1,h2,h3,h4').forEach(n=>n.after('\n'));
      return copy.textContent;
    }).join('\n').trim();
  }
  function refresh(){
    for(const [message,button] of buttons){
      if(!enabled||!message.isConnected||!message.matches(selector)||button.previousElementSibling!==message){
        button.remove();buttons.delete(message);
      }
    }
    if(!enabled)return;
    for(const message of document.querySelectorAll(selector)){
      if(buttons.has(message))continue;
      const button=document.createElement('button');
      button.type='button';
      button.dataset.thaanaRoot='voice';
      button.className='thaana-voice-read';
      button.title='Read in Dhivehi';
      button.setAttribute('aria-label','Read in Dhivehi');
      button.textContent='🔊  އަޑުއަހާ';
      button.onclick=async e=>{
        if(!e.isTrusted||!message.isConnected)return;
        try{
          const result=await chrome.runtime.sendMessage({type:'THAANA_LISTEN',text:read(message)});
          if(!result?.ok)throw Error();
        }catch{button.textContent='Open Writing studio · Last reply';}
      };
      message.after(button);buttons.set(message,button);
    }
  }
  new MutationObserver(()=>{
    if(enabled&&!timer)timer=setTimeout(()=>{timer=0;refresh();},150);
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-message-author-role']});
  function apply(prefs){enabled=prefs.enabled;refresh();}
  ThaanaSettings.read().then(apply);
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&changes.thaanaSettings)apply(ThaanaSettings.normalize(changes.thaanaSettings.newValue));
  });
})();
