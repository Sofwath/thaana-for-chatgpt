(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {words,tasks,prompt,transliterate} = StudioLanguage;
  let dv = true, mode = 'write', phonetic = false, edited = false;
  const t = (en,dh) => dv ? dh : en;
  let renderMedia;
  const renderDictation = ThaanaDictation.attach(t);
  const labels = {
    mediaTitle:['Media, slides and subtitles','މީޑިއާ، ސްލައިޑު އަދި ސަބްޓައިޓަލް'],
    cueLabel:['Timed text','ގަޑިއާއެކު ލިޔުން'],
    transcript:['Edit in Write','އިސްލާހުކުރޭ'],
    probe:['Check tools and usage','ޓޫލުތަކާއި ބޭނުންކުރި އަދަދު ބަލާ'],
    mediaCancel:['Stop waiting','ހުއްޓާ'],
    localNote:['Requires the optional local companion. Run sends the selected file or text to this computer on port 48721. See setup in README.','މި ކޮމްޕިއުޓަރުގެ ކޮމްޕެނިއަން ބޭނުންވޭ. ފަށާލުމުން ހޮވި ފައިލު ނުވަތަ ލިޔުން ޕޯޓު 48721 އަށް ފޮނުވޭ.'],
    formalLabel:['Review formal language','ރަސްމީ ބަހުގެ ދަރަޖަ ބަލާ'],
    sourceNote:['Wiki entries are observed forms. Check the spelling and Latin key before saving.','ވިކިޕީޑިއާގެ ބަސްތަކުގެ އިމްލާއާއި ލެޓިން ސޭވްކުރުމުގެ ކުރިން ބަލާ.'],
    example:['Try an example','މިސާލެއް ބަލާ'],
    mixed:['Mixed · Keep unfamiliar words','މިކްސް · ނޭނގޭ ބަސް ބާއްވާ'],
    full:['Romanized Dhivehi · Convert all words','ލެޓިން · ހުރިހާ ބަހެއް ބަދަލުކުރޭ'],
    saveWord:['Save spelling','ސޭވްކުރޭ'],keepWord:['Keep Latin','ލެޓިނުން ބާއްވާ'],
    saved:['Personal words','އަމިއްލަ ބަސްތައް'],undo:['Undo','އެނބުރި ދާ'],
    answer:['Last reply','ފަހު ޖަވާބު'],continueWrite:['Edit in Write','އިސްލާހުކުރޭ'],continueAI:['Use in AI tools','އޭއައިއަށް ގެންދޭ'],
    heading:['Writing studio','ލިޔުމުގެ މަރުކަޒު'],write:['Write','ލިޔޭ'],convert:['Latin → ތާނަ','ތާނައަށް'],assist:['AI tools','އޭއައި'],
    label:['Your text','ލިޔުން'],selection:['Use selection','ހޮވި ލިޔުން ގެނޭ'],reset:['Clear','ފޮހެލާ'],
    insert:['Add to empty chat draft','ހުސް ޗެޓަށް އިތުރުކުރޭ'],copy:['Copy','ކޮޕީކުރޭ'],
    vocab:['Spelling list','ބަސްތައް'],privacy:['Check drafts before sending. Media tasks can send files to your local companion. PDF opens Print.','ފޮނުވުމުގެ ކުރިން ލިޔުން ބަލާލާ. PDF އަށް ޕްރިންޓު ހުޅުވޭނެ.']
  };
  const fields = {to:['Recipient','ލިބޭ ފަރާތް'],from:['Sender','ފޮނުވާ ފަރާތް'],subject:['Subject','ސުރުޚީ']};
  const styles = [['Photography','ފޮޓޯ'],['Illustration','ކުރެހުން'],['Watercolor','ފެންކުލަ']];
  const task = () => $('task').value;
  const text = () => $(mode === 'write' ? 'source' : 'output').value;
  function status(en,dh) { $('notice').textContent = t(en,dh); }
  const storageKey = 'thaanaPersonalWords';
  let personal = {}, undo = null;
  const keyValid = k => /^[a-z]{1,40}$/.test(k) && !Object.hasOwn(Object.prototype,k);
  const spellingValid = value => /^[ހ-ޱ]{1,80}$/u.test(value);
  const formLabels = {
    sessionKey:['Companion session key','ކޮމްޕެނިއަން ކީ'],
    latin:['Latin spelling','ލެޓިން އަކުރު'],
    spelling:['Preferred Thaana spelling','ތާނަ އަކުރު'],
    policy:['Conversion mode','ބަދަލުކުރާ ގޮތް']
  };
  function button(parent,label,fn) {
    const b=document.createElement('button');
    b.textContent=label;
    b.onclick=fn;
    parent.append(b);
  }
  async function readWords() {
    if (!ThaanaSettings.available()) return personal;
    const saved=(await chrome.storage.local.get(storageKey))[storageKey] || {};
    return Object.fromEntries(Object.entries(saved).filter(([k,v])=>
      keyValid(k) && typeof v==='string' && (v==='' || spellingValid(v))).slice(0,500));
  }
  async function changeWord(key,value) {
    const msg=$('wordStatus');
    if (!keyValid(key) || (value!==null && value!=='' && !spellingValid(value))) {
      msg.textContent=t('Use one Latin word and one Thaana spelling.','ލެޓިން އަދި ތާނަ އަކުރުން އެންމެ ބަހެއް ލިޔޭ.');
      return;
    }
    try {
      const next={...await readWords()};
      if (value===null) delete next[key]; else next[key]=value;
      if (Object.keys(next).length>500) {
        msg.textContent=t('Limit reached (500).','500 ބަސް ހަމަވެއްޖެ.');
        return;
      }
      if (ThaanaSettings.available()) await chrome.storage.local.set({[storageKey]:next});
      personal=next;
      $('latin').value=$('spelling').value=$('search').value='';
      dictionary();
      if (!edited) generate(); else $('refresh').hidden=false;
      msg.textContent=value===null?t('Removed.','ފޮހެލެވިއްޖެ.'):
        ThaanaSettings.available()?t('Saved on this device.','މި ޑިވައިސްގައި ސޭވްކުރެވިއްޖެ.'):t('Preview only.','މި ޕްރިވިއުގައި އެކަނި.');
    } catch { msg.textContent=t('Could not save.','ސޭވް ނުކުރެވުނު.'); }
  }
  $('saveWord').onclick=()=>changeWord($('latin').value.trim().toLowerCase(),$('spelling').value.trim() || '!');
  $('keepWord').onclick=()=>changeWord($('latin').value.trim().toLowerCase(),'');
  const reasons = {
    tense:['Check time and tense','ވަގުތާއި ޒަމާން ބަލާ'],
    person:['Check who performs the action','ކަންކުރާ ފަރާތް ބަލާ'],
    question:['Question mark?','ސުވާލު ނިޝާން؟'],
    register:['Formal alternative','ރަސްމީ ބަހުން'],
    double:['Repeated mark','ފިލި ދެފަހަރު'],
    marks:['Check vowel marks','ފިލިތައް ބަލާ'],
    orphan:['Detached mark','އަކުރެއް ނެތް ފިލި'],
    missing:['Check missing mark','ފިލި މަދުތޯ ބަލާ'],
    repeat:['Repeated word','ބަސް ދެފަހަރު']
  };
  function checkWriting() {
    const box=mode==='write'?$('source'):$('output');
    if (undo && (undo.box!==box || undo.after!==box.value)) undo=null;
    const issues=mode==='assist'?[]:StudioLanguage.review(box.value).concat(StudioLanguage.grammar(box.value,$("formalCheck").checked));
    $('styleCheck').hidden=mode==='assist';
    $('checks').hidden=mode==='assist' || (!issues.length && !undo);
    $('undo').hidden=!undo;
    $('checksTitle').textContent=t('Review','ބަލާލާ')+' · '+issues.length;
    const list=$('findings');
    list.replaceChildren();
    for (const issue of issues.slice(0,24)) {
      const row=document.createElement('div'), word=document.createElement('bdi'), label=document.createElement('span');
      word.textContent=issue.raw;
      label.textContent=t(...reasons[issue.kind]);
      row.append(word,label);
      button(row,t('Find','ހޯދާ'),()=>{box.focus(); box.setSelectionRange(issue.start,issue.end);});
      if (issue.fix!==null) button(row,issue.fix || t('Remove','ފޮހެލާ'),()=>{
        const before=box.value, wasEdited=edited;
        box.setRangeText(issue.fix,issue.start,issue.end,'end');
        undo={before,after:box.value,box,wasEdited};
        if (mode==='convert') edited=true;
        checkWriting();
      });
      list.append(row);
    }
  }
  $('formalCheck').onchange=checkWriting;
  $('undo').onclick=()=>{
    if (!undo) return;
    undo.box.value=undo.before;
    edited=undo.wasEdited;
    undo=null;
    checkWriting();
  };
  function transfer(next) {
    const value=$('output').value;
    if (!value.trim() || value.length>14500) return status('Use 1–14,500 characters.','އަކުރު 1–14,500 ބޭނުންކުރޭ.');
    $('source').value=value;
    mode=next;
    render(); generate();
    $('source').focus();
  }
  $('continueWrite').onclick=()=>transfer('write');
  $('continueAI').onclick=()=>transfer('assist');
  function dictionary(limit=60) {
    const q = $('search').value.trim().toLowerCase();
    $('matches').replaceChildren();
    for (const [latin,word,origin] of StudioLanguage.entries(personal)) {
      if(origin==='variant' && !word.includes(q))continue;
      if (!latin.includes(q) && !word.includes(q)) continue;
      if ($('matches').childElementCount >= limit) {
        button($('matches'),t('Show more','އިތުރަށް ދައްކާ'),()=>dictionary(limit+60));
        break;
      }
      const row = document.createElement('div');
      for (const part of [latin,word || t('Keep Latin','ލެޓިނުން ބާއްވާ')]) {
        const item = document.createElement('bdi');
        item.textContent = part;
        row.append(item);
      }
      if (origin==='personal') button(row,t('Remove','ފޮހެލާ'),()=>changeWord(latin,null));
      if(origin==='wiki'||origin==='variant'){
        const note=document.createElement('small');
        note.textContent=origin==='variant'?t('Wiki · conflicting spelling','ވިކި · ތަފާތު އިމްލާ'):t('Wiki','ވިކި');
        row.append(note);
        button(row,t('Review','ބަލާލާ'),()=>{
          $('latin').value=latin;
          $('spelling').value=word;
          $('spelling').focus();
        });
      }
      $('matches').append(row);
    }
  }
  function generate() {
    $("refresh").hidden = true;
    $('notice').textContent = '';
    const input = $('source').value;
    $('example').hidden=mode!=='convert' || !!input;
    const params = [];
    if (task()==='letter') {
      for (const id of Object.keys(fields)) {
        if ($(id).value.trim()) params.push(t(...fields[id])+' — '+$(id).value);
      }
    }
    if (task()==='image') params.push($('ratio').value+' · '+$('style').selectedOptions[0].textContent);
    $('output').value = mode==='convert' ? transliterate(input,$('policy').value,personal) :
      input.trim() || task()==='extract' ? prompt(task(),input,params,dv) : '';
    edited = false;
    checkWriting();
  }
  function render() {
    renderMedia?.();
    renderDictation(mode);
    document.documentElement.lang = dv?'dv':'en';
    document.documentElement.dir = dv?'rtl':'ltr';
    $('lang').textContent = dv?'English':'ދިވެހި';
    for (const [id,pair] of Object.entries(labels)) $(id).textContent = t(...pair);
    for (const [id,pair] of Object.entries({...fields,search:['Search','ހޯދާ']})) {
      $(id).placeholder = t(...pair);
      $(id).setAttribute('aria-label',t(...pair));
    }
    for (const id of ['write','convert','assist']) $(id).setAttribute('aria-pressed',String(id===mode));
    $('task').setAttribute('aria-label',t('Task','މަސައްކަތް'));
    $('ratio').setAttribute('aria-label',t('Aspect ratio','ނިސްބަތް'));
    $('style').setAttribute('aria-label',t('Style','ސްޓައިލް'));
    for (const option of $('task').options) option.textContent = t(...tasks[option.value]);
    for (const option of $('style').options) option.textContent = t(...styles[option.index]);
    for (const [id,pair] of Object.entries(formLabels)) {
      $(id).setAttribute('aria-label',t(...pair));
      if (id!=='policy') $(id).placeholder=t(...pair);
    }
    $('example').hidden=mode!=='convert' || !!$('source').value;
    $('transfer').hidden=$('policy').hidden=mode!=='convert';
    $('tools').hidden = mode!=='assist';
    $('letter').hidden = task()!=='letter';
    $('visual').hidden = task()!=='image';
    $('review').hidden = mode==='write';
    $('keyboard').hidden = mode==='convert';
    $('dictionary').hidden = mode!=='convert';
    $('keyboard').textContent = phonetic?'ތާނަ ✓':'ABC';
    $('keyboard').setAttribute('aria-pressed',String(phonetic));
    $('keyboard').setAttribute('aria-label',t('Phonetic keyboard','ތާނަ ކީބޯޑު'));
    $('result').textContent = mode==='convert' ? t('Suggested spelling','ތާނަ އަކުރު') : t('Editable ChatGPT prompt','އިސްލާހުކުރެވޭ ސުވާލު');
    if (mode==='convert' && $('dictionary').open) dictionary();
    checkWriting();
    $('hint').textContent = mode==='convert' ? t('Try mixing Dhivehi and English. Review names before sending.','dhivehi raajje ލިޔެބަލާ. ނަންތަކާއި އިނގިރޭސި ބަސްތައް ބަލާލާ.') :
      mode==='write' ? t('Switch ABC to Thaana and type divehi → ދިވެހި','ތާނަ ހޮވާފައި divehi ލިޔެބަލާ.') :
      task()==='extract' ? t('Attach the scan in ChatGPT before sending.','ފޮނުވުމުގެ ކުރިން ޗެޓަށް ފޮޓޯ އިތުރުކުރޭ.') :
      t('Prepare a prompt here. ChatGPT generates the answer after you send it.','ސުވާލު ތައްޔާރުކޮށް ޗެޓުން ފޮނުވާ.');
  }
  for (const [key,[en]] of Object.entries(tasks)) $('task').add(new Option(en,key));
  for (const [en] of styles) $('style').add(new Option(en,en));
  const confirmChange = () => !edited || confirm(t('Replace your edited preview?','ބަދަލުކުރި ލިޔުން ފޮހެލަންވީތަ؟'));
  for (const id of ['write','convert','assist']) $(id).onclick = () => {
    if (mode===id || !confirmChange()) return;
    mode = id;
    render(); generate();
  };
  $('output').oninput = () => { edited = true; $('notice').textContent=''; checkWriting(); };
  for (const id of ['source','to','from','subject','task','style','ratio','policy']) {
    const el = $(id);
    el.oninput = () => {
      if (edited) {
        status('Preview edited. Use Refresh to rebuild it.','ލިޔުން އަލުން ހަދާ.');
        $('refresh').hidden = false;
      } else generate();
      if (id==='task') render();
    };
  }
  $('example').onclick=()=>{
    if ($('source').value || !confirmChange()) return;
    $('source').value='mi PDF file translate koh dhey';
    generate();
  };
  $('refresh').onclick = () => { if (confirmChange()) generate(); };
  $('dictionary').ontoggle=()=>dictionary();
  $('search').oninput = () => dictionary();
  $('lang').onclick = () => { dv = !dv; render(); if (!edited) generate(); };
  $('keyboard').onclick = () => { phonetic = !phonetic; render(); $('source').focus(); };
  ThaanaKeyboard.attach(window,{isEnabled:()=>phonetic && mode!=='convert',
    resolveTarget:e=>['source','to','from','subject'].includes(e.target.id)?e.target:null});
  $('reset').onclick = () => {
    if ((edited || ['source','to','from','subject'].some(id=>$(id).value)) &&
        !confirm(t('Clear this draft and its preview?','ލިޔުން ފޮހެލަންވީތަ؟'))) return;
    for (const id of ['source','to','from','subject']) $(id).value='';
    generate();
  };
  async function chat(type,value) {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if (!/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(tab?.url)) throw Error();
    return chrome.tabs.sendMessage(tab.id,{type,text:value});
  }
  async function importText(type) {
    try {
      const {text} = await chat(type);
      if (!text || text.length>14500) throw Error();
      if ($('source').value && !confirm(t('Replace your text?','ލިޔުން ބަދަލުކުރަންވީތަ؟'))) return;
      if (!confirmChange()) return;
      if (type==='STUDIO_ANSWER') {
        mode='write';
        render();
      }
      $('source').value=text; generate();
    } catch {
      if (type==='STUDIO_ANSWER') return status('Open a chat with a reply of up to 14,500 characters.','ޖަވާބެއް ހުރި ޗެޓެއް ހުޅުވާ.');
      status('Select up to 14,500 characters in ChatGPT.','ޗެޓުން އަކުރު 14,500 އަށް ވުރެ މަދުކޮށް ހޮވާ.'); }
  };
  $('selection').onclick=()=>importText('THAANA_SELECTION');
  $('answer').onclick=()=>importText('STUDIO_ANSWER');
  for (const id of ['copy','insert','pdf','docx','txt']) $(id).onclick = async () => {
    const value = text();
    if (id==='insert' && !$('refresh').hidden &&
        !confirm(t('Source changed. Insert the visible preview as written?','މިހާރު ފެންނަ ލިޔުން ޗެޓަށް އިތުރުކުރަންވީތަ؟'))) return;
    if (!value.trim()) return status('Enter text first.','ފުރަތަމަ ލިޔެލާ.');
    try {
      if (id==='insert') {
        if (!(await chat('STUDIO_DRAFT',value))?.ok) throw Error();
        status('Added. Review in ChatGPT before sending.','އިތުރުކޮށްފި. ފޮނުވުމުގެ ކުރިން ބަލާލާ.');
      } else if (id==='copy') {
        await navigator.clipboard.writeText(value);
        status('Copied.','ކޮޕީކޮށްފި.');
      } else if (id==='pdf') {
        $('paper').textContent=value;
        await document.fonts.ready;
        window.print();
        $('paper').textContent='';
      } else {
        const a = document.createElement('a');
        a.href=URL.createObjectURL(id==='docx'?StudioExport.docx(value):new Blob([value],{type:'text/plain;charset=utf-8'}));
        a.download='Thaana.'+id; a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }
    } catch {
      status('Check ChatGPT for an empty draft or copy the text manually.','ޗެޓުގެ ލިޔާ ތަން ހުސްތޯ ބަލާ. ނުވަތަ ލިޔުން ކޮޕީކުރޭ.');
    }
  };
  if (!ThaanaSettings.available()) {
    $('answer').hidden = $('insert').hidden = $('selection').hidden = true;
    labels.privacy = ['Local preview. Install the extension to add prompts to ChatGPT.','ޗެޓަށް ސުވާލު އިތުރުކުރަން އެކްސްޓެންޝަން އިންސްޓޯލްކުރޭ.'];
  }
  renderMedia=ThaanaMedia.attach({t,read:text,write:value=>{
    if(value.length>14500){
      status('Over 14,500 characters. Split the text before importing.','އަކުރު 14,500 އަށް ވުރެ ގިނަ.');
      return false;
    }
    if(($('source').value||edited)&&!confirm(t('Replace the draft and preview?','ލިޔުން ބަދަލުކުރަންވީތަ؟')))return false;
    $('source').value=value;
    mode='write'; render(); generate(); $('source').focus();
    return true;
  }});
  render(); generate();
  readWords().then(saved=>{
    personal=saved;
    dictionary();
    if (mode==='convert' && !edited) generate();
  }).catch(()=>status('Cannot load saved words.','ސޭވްކުރި ބަސްތައް ނުގެނެވުނު.'));
  ThaanaSettings.read().then(p => { dv=p.enabled; phonetic=dv && p.keyboardEnabled; render(); });
})();
