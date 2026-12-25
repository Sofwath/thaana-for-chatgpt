// Keep suggestions out of the host editor. Recheck the caret before any edit.
(() => {
  'use strict';
  function attach({getComposer,enabled,personal,auto=()=>false,remember=()=>{},mode=()=>"standard"}) {
    const host=document.createElement('div');
    host.id='thaana-inline';
    host.setAttribute('data-thaana-root','inline');
    const shadow=host.attachShadow({mode:'open'});
    const style=document.createElement('style');
    style.textContent=`
       :host{all:initial;display:block;position:fixed!important;inset:auto;margin:0!important;padding:0!important;border:0!important;height:50px!important;transform:none!important;
        z-index:2147483646;color-scheme:light dark;direction:rtl;transition:none}
      section{box-sizing:border-box;width:100%;height:50px;scrollbar-width:none;overflow-y:hidden!important}
      button,span{flex:none} button:last-child{margin-inline-start:auto;position:sticky;left:0;background:Canvas!important}
      section{display:flex;align-items:center;gap:4px;border-radius:15px;background:light-dark(#fff,#202a27);
        padding:5px;box-shadow:0 3px 18px #061a1826;border:1px solid #73998b66;overflow:auto}
      button{font:16px/1.8 "Thaana Local",sans-serif;cursor:pointer;white-space:nowrap;border:0;
        background:light-dark(#edf6f1,#263e36);color:light-dark(#144d3a,#d0f6e7);border-radius:10px;padding:3px 10px}
      button:hover,button:focus-visible{background:#18604e;color:white}
      button:last-child{background:transparent;color:CanvasText;font:18px system-ui}
    `;
    const row=document.createElement('section');
    row.dir='rtl';row.lang='dv';
    row.setAttribute('role','toolbar');
    // Read the offered word and its key aloud: Tab would otherwise change the text unannounced.
    const live=document.createElement('div');
    live.lang='dv';
    live.setAttribute('aria-live','polite');
    live.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    row.setAttribute('aria-label','ބަސްތައް · Thaana suggestions');
    shadow.append(style,row,live);
    let composing=false,timer,active=null,dismissed=null;
    let frame=0,undo=null,ink=null,accepted=0,said;
    function close(){
      cancelAnimationFrame(frame);
      frame=0;
      ink?.remove();ink=null;
      host.remove();
      clearTimeout(said);live.textContent='';
      active=null;
    }
    function read() {
      const box=document.activeElement;
      if (!enabled() || composing || !box || box!==getComposer()) return null;
      let node=box,offset,content;
      if(box instanceof HTMLTextAreaElement || box instanceof HTMLInputElement){
        if(box.selectionStart!==box.selectionEnd)return null;
        offset=box.selectionStart;content=box.value;
      } else {
        const sel=getSelection();
        if(!sel?.isCollapsed || !box.contains(sel.anchorNode))return null;
        node=sel.anchorNode;offset=sel.anchorOffset;
        if(node.nodeType!==3 || node.parentElement.closest('pre,code,a,[contenteditable=false]'))return null;
        content=node.data;
      }
      const left=content.slice(0,offset);
      if(/[a-zA-Zހ-ޱ0-9_]/.test(content[offset]||'') || (left.match(/`/g)||[]).length%2)return null;
      if(mode()==='latin' && content[offset] && !/[\s؟!،,.;:)]/u.test(content[offset]))return null;
      if(mode()==='latin' && /^[.,][\p{L}\d]/u.test(content.slice(offset,offset+2)))return null;
      const preview=mode()==='latin'?SmartLatin.preview(left,personal()):null;
      const prefix=preview?.raw||left.match(/(?:^|[\s(،,؟])([a-zA-Z]+|[ހ-ޱ]+)$/)?.[1]||'';
      if(!prefix && !/\s$/.test(left))return null;
      return {box,node,offset,prefix,left,content,preview,mode:mode()};
    }
    const same=(a,b)=>a && b && a.mode===b.mode && a.node===b.node && a.offset===b.offset && a.content===b.content;
    // Track the outer composer, including its send controls, even during layout shifts.
    // Anchor one edge on each axis. Changing candidates must never stretch the host.
    function position(){
      if(!active)return;
      const box=active.box;
      if(!box.isConnected || document.activeElement!==box){close();return;}
      ink?.position();
      const field=box.getBoundingClientRect();
      const form=box.closest('form,[data-testid="composer"]')?.getBoundingClientRect();
      const r=form && form.height>=field.height && form.height<=field.height+180 ? form : field;
      const width=document.documentElement.clientWidth;
      const left=Math.max(8,Math.round(r.left)),right=Math.min(width-8,Math.round(r.right));
      const above=Math.floor(r.top)-58,below=Math.ceil(r.bottom)+8;
      const y=above>=8 ? above : below;
      const visible=right-left>=90 && r.bottom>0 && r.top<innerHeight && y>=8 && y+50<=innerHeight-8;
      // Only the composer determines geometry. No measurement of the bar or its text.
      const set=(key,value)=>{
        if(host.style.getPropertyValue(key)!==value)host.style.setProperty(key,value,'important');
      };
      set('width',Math.max(0,right-left)+'px');
      set('left',left+'px');
      set('top',y+'px');
      set('right','auto');
      set('bottom','auto');
      set('visibility',visible?'visible':'hidden');
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;position();});
    }
    function accept(state,word,automatic=false){
      if(!same(state,read())){close();return;}
      const {node,offset,prefix,box}=state;
      const start=offset-prefix.length;
      close();
      if(node===box)box.setSelectionRange(start,offset);
      else {
        const range=document.createRange();
        range.setStart(node,start);range.setEnd(node,offset);
        const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
      }
      if(!ThaanaKeyboard.insertAtSelection(box,word)){
        if(node===box)box.setSelectionRange(offset,offset);
        else if(node.isConnected && node.data===state.content)getSelection().collapse(node,offset);
        return false;
      }
      dismissed=read();
      if(state.ghost && !automatic && word===state.ghost.value)accepted+=state.ghost.marks.length;
      if(!automatic && state.mode==='latin' && /^[a-z]{2,32}$/.test(prefix) && /^[ހ-ޱ]{2,36}$/u.test(word))
        remember(prefix,word);
      return true;
    }
    async function lookup(state) {
      if(state.mode==='ghost')return FiliGhost.lookup(state);
      const raw=state.prefix;
      if(state.mode==='standard' || !/^[ހ-ޱ]{2,36}$/u.test(raw))return null;
      const before=state.left.slice(0,-raw.length);
      const left=before.match(/(?:^|[^ހ-ޱ])([ހ-ޱ]{1,36})[ \t]+$/u)?.[1]||'';
      const right=state.content.slice(state.offset).match(/^[ \t]+([ހ-ޱ]{1,36})(?![ހ-ޱ])/u)?.[1]||'';
      try {
        const pair=state.mode==='latin' && !right && left.length>1 && before.endsWith(left+' ');
        const result=await chrome.runtime.sendMessage({type:'FILI_PREDICT',pair,mode:state.mode==='latin'?'fast':state.mode,raw,left,right});
        if(pair && result?.both){
          state.prefix=left+' '+raw;
          return result.both;
        }
        return result?.pick || null;
      } catch { return null; }
    }
    let request=0;
    async function refresh(){
      const token=++request;
      const state=read();
      if(!state || same(dismissed,state)){close();return;}
      dismissed=null;
      if(same(active,state))return;
      if(active)close();
      const pick=state.preview?.value || (state.mode==='standard'?null:await lookup(state));
      if(token!==request || !same(state,read()) || same(dismissed,state))return;
      const latin=state.mode==='latin' && /[a-z0-9٠-٩۰-۹%]/i.test(state.prefix);
      let list=state.prefix.includes(' ') || latin && (!pick || !/^[a-z]+$/.test(state.prefix)) ? [] : StudioLanguage.suggest(state.prefix,state.left.slice(0,state.offset-state.prefix.length),personal());
      if(pick)list=[pick,...list.filter(w=>w!==pick)].slice(0,3);
      const warning=StudioLanguage.grammar(state.left.slice(-180).trimEnd()).find(issue=>
        issue.end===state.left.slice(-180).trimEnd().length && ['tense','person'].includes(issue.kind));
      if(!list.length && !warning){close();return;}
      active=state;
      if(state.ghost)ink=FiliGhost.draw(state);
      row.replaceChildren();
      for(const word of [...list,'×']){
        const button=document.createElement('button');
        button.textContent=word;
        button.tabIndex=-1;
        if(word!=='×'){
          const shortcut='Alt+'+(row.childElementCount+1);
          button.setAttribute('aria-keyshortcuts',shortcut);
          button.title=shortcut;
          if(/^[ހ-ޱ]/.test(state.prefix) && !word.startsWith(state.prefix)){
            button.style.textDecoration='underline dotted';
            button.title='ރަނގަޅުކުރޭ · Suggested correction · '+shortcut;
          }
        }
        if(pick && word===pick){
          button.dataset.fili=state.mode;
          const label=state.ghost?'Fili Ghost · +'+state.ghost.marks.length:state.preview?.label || (state.mode==='smart'?'Smart Fili':'Fast Thaana');
          button.title=state.ghost?'Tab fills all · Space fills last word · '+accepted+' marks accepted this session':label+' · Tab · Alt+1';
          button.setAttribute('aria-keyshortcuts','Tab Alt+1');
          button.style.cssText='background:#145c4b;color:white';
          const tag=document.createElement('small');
          tag.textContent=label;
          tag.style.cssText='font:600 11px system-ui;margin-inline-start:8px;color:#b3f7da';
          button.append(tag);
        }
        button.onmousedown=e=>e.preventDefault();
        if(word==='×') button.setAttribute('aria-label','Dismiss');
        button.onclick=()=>{if(word==='×'){dismissed=state;close();}else accept(state,word);};
        row.append(button);
      }
      if(warning){
        const note=document.createElement('span');
        note.setAttribute('role','status');
        note.textContent=warning.kind==='tense'?'ޒަމާން ބަލާ':'ފަރާތް ބަލާ';
        note.title=warning.kind==='tense'?'Check time and tense':'Check who performs the action';
        note.style.cssText='white-space:nowrap;padding:4px 8px;font:14px/1.8 "Thaana Local",sans-serif;color:CanvasText';
        row.insertBefore(note,row.lastChild);
      }
      if(!host.isConnected)document.documentElement.append(host);
      row.scrollLeft=0;
      // Set the text after the region is in the page, or assistive technology ignores it.
      const spoken=list.length?list[0]+(pick&&list[0]===pick?' · Tab':' · Alt+1'):'';
      clearTimeout(said);said=setTimeout(()=>{if(active===state)live.textContent=spoken;},60);
      position();
    }
    document.addEventListener('focusout',()=>{undo=null;},true);
    document.addEventListener('input',()=>{undo=null;},true);
    document.addEventListener('selectionchange',()=>{if(undo && !same(undo.state,read()))undo=null;},true);
    function schedule(){if(active?.ghost && !same(active,read()))close();clearTimeout(timer);timer=setTimeout(refresh,40);}
    for(const name of ['input','selectionchange','focusin','focusout'])document.addEventListener(name,schedule,true);
    document.addEventListener('compositionstart',()=>{undo=null;composing=true;close();},true);
    document.addEventListener('compositionend',()=>{composing=false;schedule();},true);
    window.addEventListener('keydown',e=>{
      if(composing || e.isComposing)return;
      // A keystroke may have changed the draft during the refresh delay.
      if(e.key==='Escape'){
        dismissed=read();
        close();
        return;
      }
      const plain=!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
      if(plain && mode()==='ghost' && e.cancelable && !e.defaultPrevented){
        const last=undo;
        undo=null;
        if(e.key==='Backspace' && last && same(last.state,read()) && last.state.left.endsWith(last.value)){
          if(accept({...last.state,prefix:last.value},last.raw,true)){
            e.preventDefault();e.stopImmediatePropagation();return;
          }
        }
        if(e.key===' ' && !e.repeat && active?.ghost?.current && host.style.visibility==='visible' && same(active,read())){
          const raw=active.prefix.split(' ').at(-1), value=active.ghost.current;
          if(accept({...active,prefix:raw},value+' ',true)){
            accepted+=value.length-raw.length;
            const after=read();
            if(after && after.left.slice(-value.length-1,-1)===value)undo={state:after,raw,value:after.left.slice(-value.length-1)};
            e.preventDefault();e.stopImmediatePropagation();return;
          }
        }
      }
      if(plain && mode()==='latin' && auto() && !e.defaultPrevented && e.cancelable){
        const last=undo;
        undo=null;
        if(e.key==='Backspace' && last && same(last.state,read()) && last.state.left.endsWith(last.value)){
          if(accept({...last.state,prefix:last.value},last.raw,true)){
            e.preventDefault();e.stopImmediatePropagation();return;
          }
        }
        if(e.key===' ' && !e.repeat){
          const now=read();
          const raw=now?.left.match(/(?:^|\s)([a-z]+)$/)?.[1];
          const item=raw && SmartLatin.preview(raw,personal());
          if(item?.auto && !same(dismissed,now) && (!now.content[now.offset] || /\s/.test(now.content[now.offset]))){
            if(accept({...now,prefix:raw},item.value+' ',true)){
              const after=read();
              if(after && after.left.slice(-item.value.length-1,-1)===item.value && /\s$/.test(after.left))
                undo={state:after,raw,value:after.left.slice(-item.value.length-1)};
              e.preventDefault();e.stopImmediatePropagation();return;
            }
          }
        }
      }
      if(!active)return;
      const first=row.firstElementChild;
      if(e.key==='Tab' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey &&
          first?.dataset.fili && host.style.visibility==='visible' && same(active,read())){
        e.preventDefault();e.stopImmediatePropagation();first.click();return;
      }
      if(host.style.visibility==='visible' && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && /^Digit[123]$/.test(e.code) && same(active,read())){
        const b=row.children[Number(e.code.at(-1))-1];
        if(b?.hasAttribute('aria-keyshortcuts')){e.preventDefault();e.stopImmediatePropagation();b.click();}
      }
    },true);

    return {reset(){undo=null;request++;dismissed=null;close();schedule();}};
  }
  globalThis.ThaanaInline={attach};
})();
