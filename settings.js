/* Shared local preferences. No chat text is stored. */
(() => {
  'use strict';
  const STORAGE_KEY = 'thaanaSettings';
  // A new opt-in key deliberately ignores the old default-on replyLanguageEnabled.
  const DEFAULTS = Object.freeze({
    typingMode: 'standard', autoSpace:false, rememberChoices:false, enabled: true, keyboardEnabled: true, suggestionsEnabled: true, addReplyInstruction: false,
    translateUI: true, styleMessages: true, showToolbar: true,
    showEnglishHints: true, fontScale: 1.08, dictionaryOverrides: Object.freeze({})
  });
  const booleanKeys = ['autoSpace','rememberChoices','enabled', 'keyboardEnabled', 'suggestionsEnabled', 'addReplyInstruction', 'translateUI', 'styleMessages', 'showToolbar', 'showEnglishHints'];
  function normalize(raw) {
    const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const value = { ...DEFAULTS, dictionaryOverrides: {} };
    for (const key of booleanKeys) {
      if (Object.prototype.hasOwnProperty.call(input, key) && typeof input[key] === 'boolean') value[key] = input[key];
    }
    if (typeof input.fontScale === 'number' && Number.isFinite(input.fontScale)) value.fontScale = Math.max(1, Math.min(1.3, input.fontScale));
    if (['smart','fast','latin','ghost'].includes(input.typingMode)) value.typingMode = input.typingMode;
    const overrides = input.dictionaryOverrides;
    if (overrides && typeof overrides === 'object' && !Array.isArray(overrides)) {
      for (const [key, text] of Object.entries(overrides).slice(0, 400)) {
        if (!key.trim() || key.length > 160 || ['__proto__', 'constructor', 'prototype'].includes(key)) continue;
        if (typeof text !== 'string' || text.length > 400 || !text.trim()) continue;
        value.dictionaryOverrides[key.trim()] = text.trim();
      }
    }
    return value;
  }
  let previewSettings = normalize({});
  let pending = Promise.resolve();
  const available = () => typeof chrome !== 'undefined' && !!chrome.storage?.local;
  async function read() {
    if (!available()) return normalize(previewSettings);
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    return normalize(stored[STORAGE_KEY]);
  }
  function update(patch) {
    const task = pending.catch(() => {}).then(async () => {
      const current = await read();
      const proposed = typeof patch === 'function' ? await patch(current) : patch;
      const safePatch = proposed && typeof proposed === 'object' ? proposed : {};
      const next = normalize({ ...current, ...safePatch });
      if (available()) await chrome.storage.local.set({ [STORAGE_KEY]: next });
      else previewSettings = next;
      return next;
    });
    pending = task;
    return task;
  }
  function reset() { return update(normalize({})); }
  function renderMode(prefs) {
    const select=document.getElementById("typingMode");
    select.value=prefs.typingMode;
    for(const key of ['autoSpace','rememberChoices']){
      document.getElementById(key).checked=prefs[key];
    }
    document.getElementById('latinOptions').hidden=prefs.typingMode!=='latin';
    select.disabled=!prefs.enabled || !prefs.suggestionsEnabled;
    document.getElementById("filiHelp").textContent=select.disabled ? "Turn on Dhivehi and Suggestions to use Fili." : {
      ghost:"Type dvh rwj. Tab fills all suggested marks. Space accepts one word. Escape hides them.",
      latin:"Type Latin and English together. Tab accepts the preview. Try miadhu varah reethi or MVR 500.",
      standard:"Original suggestions · Fili off",
      smart:"One missing mark · ދިވހި → ދިވެހި",
      fast:"Fill multiple marks · ރއޖ → ރާއްޖެ"
    }[prefs.typingMode];
  }
  globalThis.ThaanaSettings = Object.freeze({ STORAGE_KEY, DEFAULTS, renderMode, normalize, read, update, reset, available });
})();
