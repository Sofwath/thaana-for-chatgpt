'use strict';
(()=>{
  const selector='[data-message-author-role="assistant"]';
  const buttons=new Map();
  const turns='[data-turn="assistant"],[data-turn-role="assistant"],[data-testid^="conversation-turn-"],article';
  function replies(){
    const found=new Map();
    for(const node of document.querySelectorAll(selector+','+turns)){
      if(node.closest('[hidden],[inert],[aria-hidden=true],[data-turn="user"],[data-message-author-role="user"]'))continue;
      if(!node.matches(selector)&&node.querySelector('[data-message-author-role="user"]'))continue;
      if(!node.matches(selector)&&!node.matches('[data-turn="assistant"],[data-turn-role="assistant"]')&&!node.querySelector(selector))continue;
      const turn=node.closest(turns)||node;
      if(!turn.getClientRects().length||turn.closest('.markdown,pre,code'))continue;
      const answer=turn.matches(selector)?turn:([...turn.querySelectorAll(selector)].filter(m=>m.getClientRects().length).at(-1)||turn);
      if(answer===turn&&!turn.matches(selector)&&!turn.querySelector('.markdown,.prose'))continue;
      found.set(turn,answer);
    }
    return found;
  }
  globalThis.thaanaReadLatest=()=>{
    const item=[...replies().values()].at(-1);
    if(!item)return false;
    const text=read(item);
    if(!text)return false;
    listen(item,text);
    return true;
  };
  let enabled=false,timer;
  function read(message) {
    const blocks=[...message.querySelectorAll('.markdown')];
    if(!blocks.length&&!message.matches(selector))blocks.push(...message.querySelectorAll('.prose'));
    return (blocks.length?blocks:[message]).map(block=>{
      const copy=block.cloneNode(true);
      copy.querySelectorAll('button,pre,code,svg,script,style,[hidden],[aria-hidden=true],[data-thaana-root]').forEach(n=>n.remove());
      copy.querySelectorAll('p,br,li,tr,h1,h2,h3,h4').forEach(n=>n.after('\n'));
      return copy.textContent;
    }).join('\n').trim();
  }
  let ready=false,menuSource=null;
  chrome.runtime.sendMessage({type:'VOICE_AVAILABLE'}).then(value=>{ready=value===true;}).catch(()=>{});
  chrome.runtime.onMessage.addListener(msg=>{
    if(msg.type==='VOICE_AVAILABLE_CHANGED')ready=msg.ready===true;
  });
  function owner(control){
    const turn=control.closest('article,[data-testid^="conversation-turn-"],[data-turn]');
    if(!turn||control.closest('.markdown,pre,code,[contenteditable=true]'))return null;
    const messages=turn.querySelectorAll(selector);
    return messages.length===1?messages[0]:replies().get(turn)||null;
  }
  async function listen(message,text){
    try{
      const result=await chrome.runtime.sendMessage({type:'THAANA_LISTEN',text});
      if(!result?.ok)throw Error();
    }catch{
      const button=buttons.get(message);
      if(button)button.textContent='Open Writing studio · Last reply';
    }
  }
  // Capture only an explicit Read aloud action for an unambiguous Thaana reply.
  // ChatGPT may render its overflow menu outside the originating conversation turn.
  // Some menu libraries open on pointer-down and consume the trigger click.
  window.addEventListener('pointerdown',event=>{
    if(!event.isTrusted||!enabled||!ready)return;
    const trigger=event.target.closest?.('[aria-haspopup="menu"],button');
    if(!trigger||trigger.closest('[role=menu]'))return;
    const message=owner(trigger);
    menuSource=message?{control:trigger,message,time:Date.now()}:null;
  },true);
  window.addEventListener('click',event=>{
    if(!event.isTrusted||!enabled||!ready||event.button!==0)return;
    const control=event.target.closest?.('button,[role=menuitem],[role=button]');
    if(!control||control.closest('[data-thaana-root]')){menuSource=null;return;}
    const name=[control.getAttribute('aria-label'),control.title,control.getAttribute('data-testid'),control.textContent]
      .flatMap(x=>(x||'').split(' · ')).map(x=>x.replace(/[\u200e\u200f]/g,'').trim());
    let message=owner(control);
    const fromMenu=control.matches('[role=menuitem]')||!!control.closest('[role=menu]');
    const action=name.some(s=>/^(?:read aloud|އަޑުން ކިޔާދޭ|(?:message-)?read-aloud(?:-button)?|voice-play-turn-action-button|read-aloud-turn-action-button)$/i.test(s));
    if(!action){
      menuSource=message&&(control.getAttribute('aria-haspopup')==='menu'||name.some(s=>/more|އިތުރު/i.test(s)))?
        {message,control,time:Date.now()}:null;
      return;
    }
    if(!message&&fromMenu&&!control.closest('article,[data-testid^="conversation-turn-"],[data-turn]')){
      const menu=control.closest('[role=menu]');
      const id=menu?.getAttribute('aria-labelledby');
      if(id)message=owner(document.getElementById(id)||control);
      if(!message&&(!id||!document.getElementById(id))&&menuSource&&Date.now()-menuSource.time<30000&&
        owner(menuSource.control)===menuSource.message)message=menuSource.message;
    }
    menuSource=null;
    if(!message?.isConnected)return;
    const text=read(message);
    if(!/[ހ-ޥޱ]/.test(text))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    listen(message,text);
    if(fromMenu)control.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));
  },true);
  function refresh(){
    const targets=enabled?replies():new Map();
    const anchors=new Map([...targets].map(([turn,message])=>[message,turn]));
    for(const [message,button] of buttons){
      const turn=anchors.get(message);
      if(!turn||!button.isConnected||(turn===message?button.previousElementSibling!==message:button.parentElement!==turn)){
        button.remove();buttons.delete(message);
      }
    }
    if(!enabled)return;
    for(const [turn,message] of targets){
      if(buttons.has(message))continue;
      const button=document.createElement('button');
      button.type='button';
      button.dataset.thaanaRoot='voice';
      button.className='thaana-voice-read';
      button.title='Read in Dhivehi';
      button.setAttribute('aria-label','Read in Dhivehi');
      button.textContent='🔊  އަޑުއަހާ · Read in Dhivehi';
      button.onclick=async e=>{
        if(!e.isTrusted||!message.isConnected)return;
        listen(message,read(message));
      };
      if(turn===message)message.after(button);
      else turn.append(button);
      buttons.set(message,button);
    }
  }
  new MutationObserver(()=>{
    if(enabled&&!timer)timer=setTimeout(()=>{timer=0;refresh();},150);
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-message-author-role','data-turn','data-turn-role','hidden','aria-hidden','inert']});
  function apply(prefs){enabled=prefs.enabled;refresh();}
  ThaanaSettings.read().then(apply);
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&changes.thaanaSettings)apply(ThaanaSettings.normalize(changes.thaanaSettings.newValue));
  });
})();
