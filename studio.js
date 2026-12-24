(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {words,tasks,prompt,transliterate} = StudioLanguage;
  let dv = true, mode = 'write', phonetic = false, edited = false;
  const t = (en,dh) => dv ? dh : en;
  const labels = {
    heading:['Writing studio','ލިޔުމުގެ މަރުކަޒު'],write:['Write','ލިޔޭ'],convert:['Latin → ތާނަ','ތާނައަށް'],assist:['AI tools','އޭއައި'],
    label:['Your text','ލިޔުން'],selection:['Use selection','ހޮވި ލިޔުން ގެނޭ'],reset:['Clear','ފޮހެލާ'],
    insert:['Add to empty chat draft','ހުސް ޗެޓަށް އިތުރުކުރޭ'],copy:['Copy','ކޮޕީކުރޭ'],
    vocab:['Spelling list','ބަސްތައް'],privacy:['Check the draft before sending in ChatGPT. Text stays in this panel until you share it. PDF opens Print.','ފޮނުވުމުގެ ކުރިން ލިޔުން ބަލާލާ. PDF އަށް ޕްރިންޓު ހުޅުވޭނެ.']
  };
  const fields = {to:['Recipient','ލިބޭ ފަރާތް'],from:['Sender','ފޮނުވާ ފަރާތް'],subject:['Subject','ސުރުޚީ']};
  const styles = [['Photography','ފޮޓޯ'],['Illustration','ކުރެހުން'],['Watercolor','ފެންކުލަ']];
  const task = () => $('task').value;
  const text = () => $(mode === 'write' ? 'source' : 'output').value;
  function status(en,dh) { $('notice').textContent = t(en,dh); }
  function dictionary() {
    const q = $('search').value.trim().toLowerCase();
    $('matches').replaceChildren();
    for (const [latin,word] of Object.entries(words)) {
      if (!latin.includes(q) && !word.includes(q)) continue;
      const row = document.createElement('div');
      for (const part of [latin,word]) {
        const item = document.createElement('bdi');
        item.textContent = part;
        row.append(item);
      }
      $('matches').append(row);
    }
  }
  function generate() {
    $("refresh").hidden = true;
    $('notice').textContent = '';
    const input = $('source').value;
    const params = [];
    if (task()==='letter') {
      for (const id of Object.keys(fields)) {
        if ($(id).value.trim()) params.push(t(...fields[id])+' — '+$(id).value);
      }
    }
    if (task()==='image') params.push($('ratio').value+' · '+$('style').selectedOptions[0].textContent);
    $('output').value = mode==='convert' ? transliterate(input) :
      input.trim() || task()==='extract' ? prompt(task(),input,params,dv) : '';
    edited = false;
  }
  function render() {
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
    $('hint').textContent = mode==='convert' ? t('Try “dhivehi raajje”. Check names and English words.','dhivehi raajje ލިޔެބަލާ. ނަންތަކާއި އިނގިރޭސި ބަސްތައް ބަލާލާ.') :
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
  $('output').oninput = () => { edited = true; };
  for (const id of ['source','to','from','subject','task','style','ratio']) {
    const el = $(id);
    el.oninput = () => {
      if (edited) {
        status('Preview edited. Use Refresh to rebuild it.','ލިޔުން އަލުން ހަދާ.');
        $('refresh').hidden = false;
      } else generate();
      if (id==='task') render();
    };
  }
  $('refresh').onclick = () => { if (confirmChange()) generate(); };
  $('search').oninput = dictionary;
  $('lang').onclick = () => { dv = !dv; render(); if (!edited) generate(); };
  $('keyboard').onclick = () => { phonetic = !phonetic; render(); $('source').focus(); };
  ThaanaKeyboard.attach(window,{isEnabled:()=>phonetic && mode!=='convert',
    resolveTarget:e=>['source','to','from','subject'].includes(e.target.id)?e.target:null});
  $('reset').onclick = () => {
    if (!confirmChange()) return;
    for (const id of ['source','to','from','subject']) $(id).value='';
    generate();
  };
  async function chat(type,value) {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if (!/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(tab?.url)) throw Error();
    return chrome.tabs.sendMessage(tab.id,{type,text:value});
  }
  $('selection').onclick = async () => {
    try {
      const {text} = await chat('THAANA_SELECTION');
      if (!text || text.length>14500) throw Error();
      if ($('source').value && !confirm(t('Replace your text?','ލިޔުން ބަދަލުކުރަންވީތަ؟'))) return;
      if (!confirmChange()) return;
      $('source').value=text; generate();
    } catch { status('Select up to 14,500 characters in ChatGPT.','ޗެޓުން އަކުރު 14,500 އަށް ވުރެ މަދުކޮށް ހޮވާ.'); }
  };
  for (const id of ['copy','insert','pdf','docx','txt']) $(id).onclick = async () => {
    const value = text();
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
    $('insert').hidden = $('selection').hidden = true;
    labels.privacy = ['Local preview. Install the extension to add prompts to ChatGPT.','ޗެޓަށް ސުވާލު އިތުރުކުރަން އެކްސްޓެންޝަން އިންސްޓޯލްކުރޭ.'];
  }
  dictionary();
  render(); generate();
  ThaanaSettings.read().then(p => { dv=p.enabled; phonetic=dv && p.keyboardEnabled; render(); });
})();
