// Keep suggestions out of the host editor. Recheck the caret before any edit.
(() => {
  'use strict';
  function attach({getComposer,enabled,personal}) {
    const host=document.createElement('div');
    host.id='thaana-inline';
    host.setAttribute('data-thaana-root','inline');
    const shadow=host.attachShadow({mode:'open'});
    const style=document.createElement('style');
    style.textContent=`
       :host{all:initial;display:block;position:fixed;inset:auto;width:max-content;height:auto;
        z-index:2147483646;color-scheme:light dark;direction:rtl;transition:none}
      section{box-sizing:border-box;max-width:inherit;scrollbar-width:thin}
      button,span{flex:none}
      section{display:flex;align-items:center;gap:4px;border-radius:15px;background:light-dark(#fff,#202a27);
        padding:5px;box-shadow:0 3px 18px #061a1826;border:1px solid #73998b66;overflow:auto}
      button{font:16px/1.8 "Thaana Local",sans-serif;cursor:pointer;white-space:nowrap;border:0;
        background:light-dark(#edf6f1,#263e36);color:light-dark(#144d3a,#d0f6e7);border-radius:10px;padding:3px 10px}
      button:hover,button:focus-visible{background:#18604e;color:white}
      button:last-child{background:transparent;color:CanvasText;font:18px system-ui}
    `;
    const row=document.createElement('section');
    row.dir='rtl';
    row.setAttribute('aria-label','ބަސްތައް · Thaana suggestions');
    shadow.append(style,row);
    let composing=false,timer,active=null,dismissed=null;
    let frame=0;
    function close(){
      cancelAnimationFrame(frame);
      frame=0;
      host.remove();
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
      const prefix=left.match(/(?:^|[\s(،,؟])([a-zA-Z]+|[ހ-ޱ]+)$/)?.[1]||'';
      if(!prefix && !/\s$/.test(left))return null;
      return {box,node,offset,prefix,left,content};
    }
    const same=(a,b)=>a && b && a.node===b.node && a.offset===b.offset && a.content===b.content;
    // Track the outer composer, including its send controls, even during layout shifts.
    // Anchor one edge on each axis. Changing candidates must never stretch the host.
    function position(){
      if(!active)return;
      const box=active.box;
      if(!box.isConnected || document.activeElement!==box){close();return;}
      const field=box.getBoundingClientRect();
      const form=box.closest('form,[data-testid="composer"]')?.getBoundingClientRect();
      const r=form && form.height>=field.height && form.height<=field.height+180 ? form : field;
      const edge=8, gap=8, width=document.documentElement.clientWidth;
      const left=Math.max(edge,r.left),right=Math.min(width-edge,r.right);
      const maxWidth=Math.floor(Math.min(440,right-left));
      if(maxWidth<90 || r.bottom<0 || r.top>innerHeight){close();return;}
      const set=(key,value)=>{if(host.style[key]!==value)host.style[key]=value;};
      set('maxWidth',maxWidth+'px');
      set('right',Math.round(width-right)+'px');
      const height=host.offsetHeight;
      const below=Math.ceil(r.bottom)+gap;
      const above=Math.floor(r.top)-gap-height;
      const y=below+height<=innerHeight-edge ? below : above;
      set('visibility',y<edge?'hidden':'visible');
      set('top',Math.max(edge,y)+'px');
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;position();});
    }
    function accept(state,word){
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
      }
      dismissed=read();
    }
    function refresh(){
      const state=read();
      if(!state || same(dismissed,state)){close();return;}
      dismissed=null;
      if(same(active,state))return;
      const list=StudioLanguage.suggest(state.prefix,state.left.slice(0,state.offset-state.prefix.length),personal());
      const warning=StudioLanguage.grammar(state.left.slice(-180).trimEnd()).find(issue=>
        issue.end===state.left.slice(-180).trimEnd().length && ['tense','person'].includes(issue.kind));
      if(!list.length && !warning){close();return;}
      active=state;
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
      if(!host.isConnected)document.body.append(host);
      row.scrollLeft=0;
      position();
    }
    function schedule(){clearTimeout(timer);timer=setTimeout(refresh,40);}
    for(const name of ['input','selectionchange','focusin','focusout'])document.addEventListener(name,schedule,true);
    document.addEventListener('compositionstart',()=>{composing=true;close();},true);
    document.addEventListener('compositionend',()=>{composing=false;schedule();},true);
    window.addEventListener('keydown',e=>{
      if(!active || composing || e.isComposing)return;
      if(e.key==='Escape'){dismissed=active;close();return;}
      if(e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && /^Digit[123]$/.test(e.code) && same(active,read())){
        const b=row.children[Number(e.code.at(-1))-1];
        if(b?.hasAttribute('aria-keyshortcuts')){e.preventDefault();e.stopImmediatePropagation();b.click();}
      }
    },true);

    return {reset(){dismissed=null;close();schedule();}};
  }
  globalThis.ThaanaInline={attach};
})();
