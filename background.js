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
