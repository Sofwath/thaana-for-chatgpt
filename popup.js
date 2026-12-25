(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  let currentTab = null;
  for(const key of ['autoSpace','rememberChoices']){
    $(key).onchange=()=>ThaanaSettings.update({[key]:$(key).checked}).catch(()=>feedback('Unable to save.',true));
  }
  $('typingMode').onchange=async event=>{
    try { ThaanaSettings.renderMode(await ThaanaSettings.update({typingMode:event.target.value})); }
    catch { feedback('Unable to save typing mode.',true); }
  };
  function feedback(message, error = false) {
    $('feedback').textContent = message;
    $('feedback').dataset.error = String(error);
    $('feedback').hidden = false;
  }
  async function send(message) {
    if (!currentTab?.id || !globalThis.chrome?.tabs) throw new Error('Open a ChatGPT tab, refresh it, and try again.');
    try {
      const response = await chrome.tabs.sendMessage(currentTab.id, message);
      if (!response?.ok) throw new Error(response?.error || 'Refresh ChatGPT and try again.');
      return response;
    } catch (error) {
      if (/Receiving end|connection|message port/i.test(error.message)) throw new Error('Refresh your ChatGPT tab after installing, then try again.');
      throw error;
    }
  }
  async function checkTab() {
    if (!globalThis.chrome?.tabs) {
      $('status-text').textContent = 'Preview. Install the extension to connect to ChatGPT.';
      return;
    }
    [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const target = currentTab?.url && /^https:\/\/(chatgpt\.com|chat\.openai\.com)(\/|$)/.test(currentTab.url);
    if (!target) {
      $('status-text').replaceChildren();
      const note = document.createElement('span');
      note.textContent = 'Select Type on this tab above, or open ChatGPT. ';
      const link = document.createElement('a');
      link.href = 'https://chatgpt.com/'; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'Open ChatGPT';
      $('status-text').append(note, link);
      return;
    }
    try {
      const status = await send({ type: 'THAANA_GET_STATUS' });
      $('demoMode').disabled=typeof status.demo!=='boolean';
      $('demoMode').checked=!!status.demo;
      $('connection-status').dataset.connected = 'true';
      $('status-text').textContent = !status.enabled?'Connected · English mode': status.typingMode==='latin'?'Connected · Smart Latin':!status.composerFound?'ސުވާލު ލިޔާ ތަން ނުފެނުނު. ވާހަކައެއް ހުޅުވާ.':status.keyboardActive?'ގުޅިފައި · ތާނަ ކީބޯޑު އޮން':'ގުޅިފައި · އިނގިރޭސި ކީބޯޑު';
    } catch (error) { $('status-text').textContent = error.message; }
  }
  $('demoMode').onchange=async event=>{
    try{const result=await send({type:'THAANA_DEMO',enabled:event.target.checked});event.target.checked=result.demo;}
    catch(error){event.target.checked=false;feedback(error.message,true);}
  };
  function render(prefs){
    localizeTools(prefs.enabled);
    ThaanaSettings.renderMode(prefs);
    for(const key of ['enabled','keyboardEnabled','suggestionsEnabled','addReplyInstruction']) $(key).checked=prefs[key];
    $('suggestionsEnabled').disabled=!prefs.enabled;
    $('keyboardEnabled').disabled=!prefs.enabled || prefs.typingMode==='latin';
    $('keyboardEnabled').checked=prefs.enabled && prefs.typingMode!=='latin' && prefs.keyboardEnabled;
    $('mode-description').textContent=prefs.enabled?'އިނގިރޭސިއަށް ބަދަލުވުމަށް އޮފްކުރޭ.':'English · Switch on for Dhivehi';
  }
  for(const key of ['keyboardEnabled','suggestionsEnabled','addReplyInstruction']) $(key).onchange=()=>ThaanaSettings.update({[key]:$(key).checked}).catch(()=>feedback('Unable to save.',true));
  globalThis.chrome?.storage?.onChanged.addListener((changes,area)=>{
    if(area==='local'&&changes[ThaanaSettings.STORAGE_KEY]){render(ThaanaSettings.normalize(changes[ThaanaSettings.STORAGE_KEY].newValue));setTimeout(checkTab,100);}
  });
  $('enabled').addEventListener('change', async (event) => {
    try {
      await ThaanaSettings.update({ enabled: event.target.checked });
      render(await ThaanaSettings.read());
      await checkTab();
    } catch { feedback('Could not save the setting. Please try again.', true); }
  });
  $('open-studio').onclick = async () => {
    try {
      await chrome.sidePanel.open({windowId: currentTab.windowId});
      window.close();
    } catch {
      feedback('Open ChatGPT in Chrome 116+ and try again.', true);
    }
  };
  $('open-tools').addEventListener('click', async () => {
    try {
      const current = await ThaanaSettings.read();
      if (!current.showToolbar) await ThaanaSettings.update({ showToolbar: true });
      await send({ type: 'THAANA_TOGGLE_PANEL' });
      window.close();
    } catch (error) { feedback(error.message, true); }
  });
  async function insert(text) {
    try { await send({ type: 'THAANA_INSERT_TEXT', text }); feedback('Added to your ChatGPT draft. Review it, then press Send.'); }
    catch (error) { feedback(error.message, true); }
  }
  $('add-instruction').addEventListener('click', () => insert(ThaanaData.INSTRUCTIONS));
  $('translate-reply').addEventListener('click', () => insert('Translate your last reply into natural Dhivehi using Thaana. Preserve its meaning, formatting, links, code, and quoted text. If a technical term is clearer in English, keep it in English.'));
  $('open-settings').addEventListener('click', (event) => {
    if (globalThis.chrome?.runtime?.openOptionsPage) { event.preventDefault(); chrome.runtime.openOptionsPage(); }
  });
  (async () => {
    try {
      const settings = await ThaanaSettings.read();
      render(settings);

      await checkTab();
    } catch { feedback('Could not load preferences. Reopen this popup to try again.', true); }
  })();
})();
(()=>{
  const error=message=>{
    const el=document.getElementById('feedback');
    el.hidden=false;el.textContent=message;el.dataset.error='true';
  };
  document.getElementById('lensOpen').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('lens.html')});
  document.getElementById('lensCapture').onclick=async()=>{
    try{
      const active=async()=>(await chrome.tabs.query({currentWindow:true,active:true}))[0];
      const tab=await active();
      if(!/^https?:\/\//.test(tab?.url||''))throw Error();
      const image=await chrome.tabs.captureVisibleTab(tab.windowId,{format:'png'});
      const check=await active();
      if(check?.id!==tab.id || check.url!==tab.url || image.length>25000000)throw Error();
      if(!await chrome.runtime.sendMessage({type:'OPEN_LENS',image}))throw Error();
    }catch{error('Capture unavailable. Open Lens and choose an image or paste text.');}
  };
})();
