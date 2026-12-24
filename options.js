(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const toggles = ['enabled','keyboardEnabled','suggestionsEnabled','addReplyInstruction', 'translateUI', 'styleMessages', 'showToolbar', 'showEnglishHints'];
  let state = ThaanaSettings.normalize({});
  let feedbackTimer;
  for(const key of ['autoSpace','rememberChoices']){
    $(key).onchange=()=>ThaanaSettings.update({[key]:$(key).checked}).catch(()=>feedback('Unable to save.',true));
  }
  $('typingMode').onchange=async event=>{
    try { ThaanaSettings.renderMode(await ThaanaSettings.update({typingMode:event.target.value})); }
    catch { feedback('Unable to save typing mode.',true); }
  };
  function feedback(message, error = false) {
    clearTimeout(feedbackTimer);
    $('feedback').textContent = message; $('feedback').dataset.error = String(error); $('feedback').hidden = false;
    feedbackTimer = setTimeout(() => { $('feedback').hidden = true; }, 5000);
  }
  async function showLearned(){
    if(!ThaanaSettings.available())return;
    const {latinChoices={}}=await chrome.storage.local.get('latinChoices');
    const root=$('learnedList');
    root.replaceChildren();
    for(const [key,value] of Object.entries(latinChoices)){
      const item=document.createElement('div');
      item.textContent=key+' → '+value+' ';
      const remove=document.createElement('button');
      remove.textContent='Forget';
      remove.onclick=()=>chrome.runtime.sendMessage({type:'LATIN_FORGET',key});
      item.append(remove);root.append(item);
    }
    if(!root.childElementCount)root.textContent='No saved choices';
  }
  $('forgetAll').onclick=()=>chrome.runtime.sendMessage({type:'LATIN_FORGET',key:null});
  showLearned();
  function renderPreferences() {
    localizeTools(state.enabled);
    ThaanaSettings.renderMode(state);
    $('glossary-search').placeholder=state.enabled?'ލަފްޒެއް ހޯދާ…':'Find a word or label…';
    for (const key of toggles) $(key).checked = state[key];
    $('fontScale').value = state.fontScale;
    renderFont(state.fontScale);
  }
  function renderFont(value) {
    $('fontScale-value').textContent = `${Math.round(value * 100)}%`;
    $('font-preview').style.fontSize = `${25 * value}px`;
  }
  async function persist(patch, notify = true) {
    try {
      state = await ThaanaSettings.update(patch);
      if (notify) feedback('Saved. Open ChatGPT tabs will update.');
      return true;
    } catch { feedback('Could not save your preferences. Please try again.', true); return false; }
  }
  function renderGlossary() {
    const query = $('glossary-search').value.trim().toLocaleLowerCase();
    const entries = Object.entries(ThaanaData.UI).filter(([key, value]) => !query || `${key} ${value} ${state.dictionaryOverrides[key] || ''}`.toLocaleLowerCase().includes(query));
    $('glossary-count').textContent = state.enabled ? `ލަފްޒުތައް ${Object.keys(ThaanaData.UI).length} · ބަދަލުތައް ${Object.keys(state.dictionaryOverrides).length}` : `${Object.keys(ThaanaData.UI).length} interface labels · ${Object.keys(state.dictionaryOverrides).length} personal edits`;
    const fragment = document.createDocumentFragment();
    for (const [english, dhivehi] of entries) {
      const row = document.createElement('tr');
      const source = document.createElement('td'); source.textContent = english;
      const target = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'text'; input.className = 'translation-input'; input.lang = 'dv'; input.dir = 'rtl'; input.maxLength = 400;
      input.value = state.dictionaryOverrides[english] || dhivehi;
      input.setAttribute('aria-label', `Dhivehi translation for ${english}`);
      input.dataset.custom = String(Object.prototype.hasOwnProperty.call(state.dictionaryOverrides, english));
      input.addEventListener('change', async () => {
        const text = input.value.trim();
        if (await persist((latest) => {
          const overrides = { ...latest.dictionaryOverrides };
          if (!text || text === dhivehi) delete overrides[english];
          else overrides[english] = text;
          return { dictionaryOverrides: overrides };
        }, false)) {
          input.value = state.dictionaryOverrides[english] || dhivehi;
          input.dataset.custom = String(Object.prototype.hasOwnProperty.call(state.dictionaryOverrides, english));
          $('glossary-status').textContent = `Saved wording for “${english}”.`;
          $('glossary-count').textContent = state.enabled ? `ލަފްޒުތައް ${Object.keys(ThaanaData.UI).length} · ބަދަލުތައް ${Object.keys(state.dictionaryOverrides).length}` : `${Object.keys(ThaanaData.UI).length} interface labels · ${Object.keys(state.dictionaryOverrides).length} personal edits`;
        }
      });
      target.append(input); row.append(source, target); fragment.append(row);
    }
    if (!entries.length) {
      const row = document.createElement('tr'), cell = document.createElement('td');
      cell.colSpan = 2; cell.textContent = state.enabled?'މި ލަފްޒެއް ނުފެނުނު.':'No matching labels. Try another word.'; row.append(cell); fragment.append(row);
    }
    $('glossary-body').replaceChildren(fragment);
  }
  $('instructions').value = ThaanaData.INSTRUCTIONS;
  for (const key of toggles) $(key).addEventListener('change', () => { persist({ [key]: $(key).checked }); });
  $('fontScale').addEventListener('input', () => renderFont(Number($('fontScale').value)));
  $('fontScale').addEventListener('change', () => { persist({ fontScale: Number($('fontScale').value) }); });
  $('copy-instructions').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(ThaanaData.INSTRUCTIONS); feedback('Copied. Add this alongside your existing Custom Instructions in ChatGPT.'); }
    catch {
      $('instructions').focus(); $('instructions').select();
      feedback('The instructions are selected. Press ⌘C on Mac or Ctrl+C to copy.');
    }
  });
  $('glossary-search').addEventListener('input', renderGlossary);
  $('reset-glossary').addEventListener('click', async () => {
    if (await persist({ dictionaryOverrides: {} }, false)) { renderGlossary(); $('glossary-status').textContent = 'Restored the bundled glossary.'; }
  });
  $('export-settings').addEventListener('click', async () => {
    try {
      const settings = await ThaanaSettings.read();
      const contents = JSON.stringify({ format: 'thaana-for-chatgpt', version: 1, settings }, null, 2);
      const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'Thaana_Preferences.json';
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      feedback('Exported your preferences and glossary edits.');
    } catch { feedback('Could not export preferences. Please try again.', true); }
  });
  $('import-settings').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async () => {
    const file = $('import-file').files[0];
    if (!file) return;
    try {
      if (file.size > 250000) throw new Error('Choose a Thaana preferences file smaller than 250 KB.');
      const data = JSON.parse(await file.text());
      if (data.format !== 'thaana-for-chatgpt' || data.version !== 1 || !data.settings || Array.isArray(data.settings) || typeof data.settings !== 'object') throw new Error('This is not a supported Thaana preferences export.');
      const normalized = ThaanaSettings.normalize(data.settings);
      if (await persist(normalized, false)) { renderPreferences(); renderGlossary(); feedback('Imported your preferences.'); }
    } catch (error) { feedback(error instanceof SyntaxError ? 'This file is not valid JSON.' : error.message, true); }
    finally { $('import-file').value = ''; }
  });
  if (globalThis.chrome?.storage?.onChanged) chrome.storage.onChanged.addListener((changes, area) => {
    if(area==='local' && changes.latinChoices)showLearned();
    if (area !== 'local' || !changes[ThaanaSettings.STORAGE_KEY]) return;
    state = ThaanaSettings.normalize(changes[ThaanaSettings.STORAGE_KEY].newValue);
    renderPreferences();
    if (!document.activeElement?.classList.contains('translation-input')) renderGlossary();
  });
  (async () => {
    try { state = await ThaanaSettings.read(); renderPreferences(); renderGlossary(); }
    catch { feedback('Could not load preferences. Reload this page to try again.', true); }
  })();
})();
