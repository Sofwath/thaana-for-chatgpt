'use strict';
importScripts('settings.js');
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
  chrome.contextMenus.removeAll(() => chrome.contextMenus.create({
    id:'studio', title:'ތާނަ · Writing studio', contexts:['selection'],
    documentUrlPatterns:chrome.runtime.getManifest().host_permissions
  }));
});
chrome.contextMenus.onClicked.addListener((info,tab) => {
  if (info.menuItemId === 'studio') chrome.sidePanel.open({windowId:tab.windowId});
});

// Open the native side panel directly from a trusted click in the floating tools.
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(message?.type!=='THAANA_OPEN_STUDIO' || sender.id!==chrome.runtime.id ||
     !sender.tab || !/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(sender.url||''))return false;
  chrome.sidePanel.open({windowId:sender.tab.windowId})
    .then(()=>respond({ok:true}),()=>respond({ok:false}));
  return true;
});
