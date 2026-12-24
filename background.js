'use strict';
importScripts('settings.js','fili/engine.js','fili/service.js');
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
    for(const [id,title] of [['studio','ތާނަ · Writing studio'],['listen','Read in Dhivehi · އަޑުއަހާ']]){
      chrome.contextMenus.create({id,title,contexts:['selection'],
        documentUrlPatterns:chrome.runtime.getManifest().host_permissions});
    }
  });
});
chrome.contextMenus.onClicked.addListener((info,tab) => {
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
