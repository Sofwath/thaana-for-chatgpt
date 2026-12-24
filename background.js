'use strict';
importScripts('settings.js','core/thaana.js','fili/engine.js','fili/service.js');
async function updateBadge() {
  const settings = await ThaanaSettings.read();
  await chrome.action.setBadgeText({ text: settings.enabled ? 'DV' : '' });
  await chrome.action.setBadgeBackgroundColor({ color: '#174e45' });
}
chrome.runtime.onInstalled.addListener(async () => {
  const settings = await ThaanaSettings.read();
  await chrome.storage.local.set({ [ThaanaSettings.STORAGE_KEY]: settings });
  await updateBadge();
});
chrome.runtime.onStartup.addListener(() => { updateBadge().catch(() => {}); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[ThaanaSettings.STORAGE_KEY]) updateBadge().catch(() => {});
});

// The selection stays on the page until the user imports it.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({id:'lens',title:'Thaana Lens · ތާނަ',contexts:['selection'],documentUrlPatterns:['https://*/*','http://*/*']});
    for(const [id,title] of [['studio','ތާނަ · Writing studio'],['listen','Read in Dhivehi · އަޑުއަހާ']]){
      chrome.contextMenus.create({id,title,contexts:['selection'],
        documentUrlPatterns:chrome.runtime.getManifest().host_permissions});
    }
  });
});
chrome.contextMenus.onClicked.addListener((info,tab) => {
  if(info.menuItemId==='lens')openLens({text:(info.selectionText||'').slice(0,30000)}).catch(()=>{});
  if(info.menuItemId==='studio')chrome.sidePanel.open({windowId:tab.windowId});
  if(info.menuItemId==='listen')listen(tab,info.selectionText).catch(()=>{});
});

// Keep text in memory only until the correct window's studio collects it.
const pendingVoice=new Map();
async function listen(tab,text){
  const windowId=tab.windowId, item={text,tabId:tab.id};
  const opening=chrome.sidePanel.open({windowId});
  pendingVoice.set(windowId,item);
  function clear(){if(pendingVoice.get(windowId)===item)pendingVoice.delete(windowId);}
  setTimeout(clear,12000);
  try{await opening;}catch(error){clear();throw error;}
  chrome.runtime.sendMessage({type:'VOICE_WAITING',windowId}).catch(()=>{});
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return false;
  if(msg?.type==='VOICE_PULL'&&sender.url===chrome.runtime.getURL('studio.html')){
    const item=pendingVoice.get(msg.windowId);
    if(item&&msg.tabId===item.tabId){
      pendingVoice.delete(msg.windowId);
      reply(item);
    }else reply(null);
    return false;
  }
  if(msg?.type!=='THAANA_LISTEN'||!sender.tab||sender.frameId!==0||
     !/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(sender.url||'')||
     typeof msg.text!=='string')return false;
  listen(sender.tab,msg.text).then(()=>reply({ok:true}),()=>reply({ok:false}));
  return true;
});

// Open the native side panel directly from a trusted click in the floating tools.
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(message?.type!=='THAANA_OPEN_STUDIO' || sender.id!==chrome.runtime.id ||
     !sender.tab || !/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(sender.url||''))return false;
  chrome.sidePanel.open({windowId:sender.tab.windowId})
    .then(()=>respond({ok:true}),()=>respond({ok:false}));
  return true;
});

// Only a boolean leaves the extension. Session storage is restricted to trusted contexts.
async function readerReady(){
  const state=await chrome.storage.session.get(['companionVoiceKey','offlineVoiceReady']);
  return !!(state.companionVoiceKey||state.offlineVoiceReady);
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg?.type!=='VOICE_AVAILABLE'||sender.id!==chrome.runtime.id||!sender.tab)return false;
  readerReady().then(reply,()=>reply(false));
  return true;
});
chrome.storage.onChanged.addListener(async(changes,area)=>{
  if(area!=='session'||!(changes.companionVoiceKey||changes.offlineVoiceReady))return;
  const ready=await readerReady();
  const tabs=await chrome.tabs.query({url:chrome.runtime.getManifest().host_permissions});
  for(const tab of tabs)chrome.tabs.sendMessage(tab.id,{type:'VOICE_AVAILABLE_CHANGED',ready}).catch(()=>{});
});

// Serialize preference writes from multiple tabs. Never save a sentence.
let latinWrites=Promise.resolve();
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
  if(sender.id!==chrome.runtime.id || !['LATIN_LEARN','LATIN_FORGET'].includes(m?.type))return false;
  const forget=m.type==='LATIN_FORGET';
  if(forget ? sender.url!==chrome.runtime.getURL('options.html') :
     (!sender.tab || sender.tab.incognito || !/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(sender.url)))return false;
  const {key,word}=m;
  if(!(forget&&key===null) && (typeof key!=='string'||!/^[a-z]{2,32}$/.test(key)||key==='constructor'))return false;
  if(!forget && (typeof word!=='string'||!/^[ހ-ޱ]{2,36}$/u.test(word)))return false;
  latinWrites=latinWrites.then(async()=>{
    const prefs=await ThaanaSettings.read();
    if(!forget && !(prefs.enabled && prefs.typingMode==='latin' && prefs.rememberChoices && prefs.suggestionsEnabled))return;
    const {latinChoices={}}=await chrome.storage.local.get('latinChoices');
    delete latinChoices[key];
    if(!forget)latinChoices[key]=word;
    await chrome.storage.local.set({latinChoices:key===null?{}:Object.fromEntries(Object.entries(latinChoices).slice(-200))});
  }).then(()=>respond(true),()=>respond(false));
  return true;
});

// One-use handoff. No text or screenshot in URLs, logs or persistent storage.
const lensPending=new Map();
async function openLens(payload){
  const token=crypto.randomUUID();
  lensPending.set(token,payload);
  setTimeout(()=>lensPending.delete(token),30000);
  await chrome.tabs.create({url:chrome.runtime.getURL('lens.html#'+token)});
}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
  if(sender.id!==chrome.runtime.id)return false;
  if(m?.type==='OPEN_LENS' && sender.url===chrome.runtime.getURL('popup.html')){
    openLens({image:m.image||'',text:m.text||''}).then(()=>respond(true),()=>respond(false));return true;
  }
  if(sender.url?.split('#')[0]!==chrome.runtime.getURL('lens.html'))return false;
  if(m?.type==='TAKE_LENS'){
    const data=lensPending.get(m.token);
    lensPending.delete(m.token);respond(data||{});return false;
  }
  if(m?.type==='LENS_READ' && sender.tab && typeof m.text==='string' && m.text.length<=30000){
    listen(sender.tab,m.text).then(()=>respond(true),()=>respond(false));return true;
  }
  return false;
});
