// Explicit, top-frame activation. No page scanning or automatic site access.
(async () => {
  if (window !== top || !/^https?:$/.test(location.protocol) ||
      ['chatgpt.com','chat.openai.com'].includes(location.hostname)) return;
  if (globalThis.thaanaBar) return globalThis.thaanaBar.show();
  const host=document.createElement('div');
  host.id='thaana-anywhere';
  host.style.cssText='position:fixed;inset:auto 12px 12px auto;z-index:2147483646';
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>
    div{display:flex;align-items:center;gap:7px;background:#123e35;color:white;border-radius:15px;padding:9px;box-shadow:0 4px 16px #0003;font:14px system-ui}
    button,select{border:none;border-radius:8px;padding:7px;background:white;color:#123e35;font:inherit;cursor:pointer}
    button{background:#255e51;color:white}button:focus-visible,select:focus-visible{outline:2px solid #ffd474}
    @media(max-width:440px){div{max-width:84vw;flex-wrap:wrap}}
  </style><div><b>ތާނަ</b><select aria-label="Writing mode">
  <option value="latin">Smart Latin</option><option value="ghost">Fili Ghost</option>
  <option value="fast">Fast Thaana</option><option value="smart">Smart Fili</option>
  <option value="standard">Phonetic</option></select>
  <button title="Pause typing">Pause</button><button title="Move toolbar">↕</button><button title="Close and stop typing">×</button></div>`;
  const select=root.querySelector('select'), [pause,move,close]=root.querySelectorAll('button');
  const key='thaanaMode:'+location.origin;
  let running=false;
  const secret=new WeakSet();
  function target(){
    if(!running || !host.isConnected)return null;
    const e=document.activeElement;
    // A password field stays excluded after a show-password control turns it into text.
    if(e?.type==='password')secret.add(e);
    if(e && secret.has(e))return null;
    if(!e || !(e.matches('textarea,input[type=text],input:not([type]),input[type=search]') ||
          e.isContentEditable && e!==document.body))return null;
    if(e.disabled||e.readOnly||e.closest('code,pre,[inert],[aria-disabled=true],[aria-readonly=true],[data-1p-ignore],.monaco-editor,.cm-editor,.CodeMirror')||
       e.form?.querySelector('input[type=password]')||e.closest('form')?.querySelector('input[type=password]'))return null;
    const meta=['type','autocomplete','name','id','aria-label','placeholder','inputmode'].map(k=>e.getAttribute(k)||'').join(' ');
    if(/(?:^|[^a-z])(?:pass|pwd|ssn|mfa|2fa|totp|code|answer)(?:$|[^a-z])|api.?key|private.?key|seed|phrase|recovery|captcha|passw|passcode|password|one.time|otp|security.code|credit|card|cc-|cvc|cvv|iban|account|secret|token|pin\b|login|user.name|username|e.?mail|phone|numeric|decimal|tel\b|url\b|verification|auth.code/i.test(meta)||
       /disc|circle|square/.test(getComputedStyle(e).webkitTextSecurity))return null;
    return e;
  }
  const inline=ThaanaInline.attach({getComposer:target,enabled:()=>!!target(),mode:()=>select.value,personal:()=>({})});
  ThaanaKeyboard.attach(document,{isEnabled:()=>running&&select.value!=='latin',resolveTarget:event=>{
    const field=target();
    return field && (event.target===field || field.contains(event.target)) ? field : null;
  }});
  function enable(on){
    running=on;
    pause.textContent=on?'Pause':'Resume';
    pause.title=on?'Pause typing':'Resume typing';
    inline.reset();
  }
  const show=()=>{document.documentElement.append(host);enable(true);};
  globalThis.thaanaBar={show};
  const privateTab=chrome.extension.inIncognitoContext;
  const prefs=privateTab?{}:await chrome.storage.local.get([key]);
  if([...select.options].some(o=>o.value===prefs[key]))select.value=prefs[key];
  // Keep personal spellings inside the extension and trusted ChatGPT origin.
  select.onchange=()=>{inline.reset();if(!privateTab)chrome.storage.local.set({[key]:select.value});};
  pause.onclick=()=>enable(!running);
  close.onclick=()=>{enable(false);host.remove();};
  move.onclick=()=>host.style.inset=host.style.top==='12px'?'auto 12px 12px auto':'12px 12px auto auto';
  window.addEventListener('pagehide',close.onclick);
  show();
})();
