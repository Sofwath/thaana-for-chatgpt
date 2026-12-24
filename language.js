// Local spelling suggestions. Longest digraph first, with a small exception list.
(() => {
  'use strict';
  const words = {
    dhivehi:'ދިވެހި', divehi:'ދިވެހި', raajje:'ރާއްޖެ', kihineh:'ކިހިނެއް',
    shukuriyyaa:'ޝުކުރިއްޔާ', shukuriyaa:'ޝުކުރިއްޔާ', maruhabaa:'މަރުޙަބާ',
    salaam:'ސަލާމް', salaamu:'ސަލާމު', assalaamu:'އައްސަލާމު', alaikum:'ޢަލައިކުމް',
    aharen:'އަހަރެން', aharennah:'އަހަރެންނަށް', ahannah:'އަހަންނަށް',
    konme:'ކޮންމެ', koh:'ކޮށް', eh:'އެއް', ehcheh:'އެއްޗެއް', dhoni:'ދޯނި', dhoani:'ދޯނި',
    male:'މާލެ', maaley:'މާލެ', raajjege:'ރާއްޖޭގެ', dhivehin:'ދިވެހިން',
    thaana:'ތާނަ', vaadhoo:'ވާދޫ', lanka:'ލަންކާ', gaafu:'ގާފު', dhaalu:'ދާލު',
    addu:'އައްޑޫ', miadhu:'މިއަދު', varah:'ވަރަށް', rangalhu:'ރަނގަޅު',
    ekamaku:'އެކަމަކު', konthaaku:'ކޮންތާކު', suvaalu:'ސުވާލު', javaabu:'ޖަވާބު',
    dhey:'ދޭ', hey:'ހޭ', noon:'ނޫން', aan:'އާނ', haalu:'ހާލު', haaluge:'ހާލުގެ',
    rashu:'ރަށު', rah:'ރަށް', rasheh:'ރަށެއް', reethi:'ރީތި', mas:'މަސް',
    maadhamaa:'މާދަމާ', masakkai:'މަސައްކަތް', beynun:'ބޭނުން', bunebala:'ބުނެބަލަ'
  };
  const consonants = {dh:'ދ',th:'ތ',sh:'ށ',lh:'ޅ',ch:'ޗ',ny:'ޏ',kh:'ޚ',gh:'ޣ',ng:'ނގ',
    b:'ބ',d:'ޑ',f:'ފ',g:'ގ',h:'ހ',j:'ޖ',k:'ކ',l:'ލ',m:'މ',n:'ނ',p:'ޕ',q:'ޤ',r:'ރ',s:'ސ',t:'ޓ',v:'ވ',w:'ވ',y:'ޔ',z:'ޒ'};
  const vowels = {aa:'ާ',ee:'ީ',ii:'ީ',oo:'ޫ',uu:'ޫ',ey:'ޭ',oa:'ޯ',a:'ަ',e:'ެ',i:'ި',o:'ޮ',u:'ު'};
  function convert(raw) {
    const word = raw.toLowerCase();
    if (Object.hasOwn(words,word)) return words[word];
    if (/^[A-Z]{2,}$/.test(raw) || /[a-z][A-Z]/.test(raw)) return raw;
    let out = '', pos = 0;
    function take(table) {
      for (const size of [2,1]) {
        const part = word.slice(pos,pos+size);
        if (Object.hasOwn(table,part)) { pos += part.length; return table[part]; }
      }
      return '';
    }
    while (pos < word.length) {
      const c = take(consonants), v = take(vowels);
      if (!c && !v) return raw;
      out += (c || 'އ') + (v || 'ް');
    }
    return out;
  }
  function transliterate(text) {
    return text.replace(/https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w.-]+|[\w]+/gi,
      token => /^[a-z]+$/i.test(token) ? convert(token) : token);
  }
  const tasks = {
    dv:['Translate to Dhivehi','ދިވެހިއަށް ތަރުޖަމާކުރޭ','Translate into natural written Dhivehi in Thaana.'],
    en:['Translate to English','އިނގިރޭސިއަށް ތަރުޖަމާކުރޭ','Translate into English. Return only the English translation.'],
    proof:['Proofread','ކުށްތައް އިސްލާހުކުރޭ','Correct spelling, vowel marks and grammar. Give the corrected text first, then explain changes briefly.'],
    summary:['Summarize','ޚުލާސާކުރޭ','Summarize the key points and separate decisions from open questions.'],
    formal:['Formal rewrite','ރަސްމީކޮށް ލިޔޭ','Rewrite in formal Maldivian usage without adding facts.'],
    casual:['Casual rewrite','އާދައިގެ ބަހުން ލިޔޭ','Rewrite in friendly everyday language.'],
    letter:['Official letter','ރަސްމީ ސިޓީ','Draft a formal Maldivian letter with salutation, subject, request and closing. Leave unknown details blank.'],
    minutes:['Meeting minutes','ޖަލްސާގެ ޔައުމިއްޔާ','Write minutes listing decisions, actions, owners and deadlines only where provided.'],
    slides:['Presentation outline','ޕްރެޒެންޓޭޝަން','Prepare a slide-by-slide outline with concise titles, speaker notes and visual suggestions.'],
    image:['Create an image','ފޮޓޯއެއް އުފެއްދާ','Generate an image with the following visual direction. Leave lettering out unless requested.'],
    extract:['Transcribe attachment','ފޮޓޯއިން ލިޔުމަށް','Transcribe the attached document exactly in its original script. Keep line breaks and mark unclear characters with [?]. Do not guess.']
  };
  const requests = {
    dv:'މި ލިޔުން ފަސޭހަ ދިވެހިއަށް ތަރުޖަމާކުރޭ.',
    en:'މި ލިޔުން އިނގިރޭސިއަށް ތަރުޖަމާކުރޭ. އިނގިރޭސި ތަރުޖަމާ އެކަނި ދޭ.',
    proof:'އިމްލާއާއި ގަވާއިދުގެ ކުށްތައް އިސްލާހުކުރޭ. ފުރަތަމަ އިސްލާހުކުރި ލިޔުން ދީފައި ބަދަލުތައް ކުރުކޮށް ބަޔާންކުރޭ.',
    summary:'މުހިންމު ނުކުތާތައް ޚުލާސާކޮށް، ނިންމުންތަކާއި ނުނިމޭ ކަންކަން ވަކިކޮށް ދައްކާ.',
    formal:'އިތުރު މަޢުލޫމާތެއް ނުލާ ރަސްމީ ބަހުން އަލުން ލިޔޭ.',
    casual:'އާދައިގެ ވާހަކަދައްކާ ބަހުން އަލުން ލިޔޭ.',
    letter:'ސުރުޚީއާއި، ސަލާމާއި، އެދުމާއި ނިންމުން ހިމަނައި ރަސްމީ ސިޓީއެއް ލިޔޭ. ނޭނގޭ ތަންތަން ހުސްކޮށް ބާއްވާ.',
    minutes:'ނިންމުންތަކާއި، ކުރަންޖެހޭ ކަންކަމާއި، ޒިންމާދާރު ފަރާތްތަކާއި ތާރީޚުތައް ހިމަނައި ޖަލްސާގެ ޔައުމިއްޔާ ލިޔޭ. ދީފައިވާ މަޢުލޫމާތު އެކަނި ބޭނުންކުރޭ.',
    slides:'ކޮންމެ ސްލައިޑަކަށް ސުރުޚީއަކާއި، ކިޔައިދޭނެ ނުކުތާތަކާއި ފޮޓޯއެއްގެ ޚިޔާލެއް ހިމަނައި ޕްރެޒެންޓޭޝަނެއް ރާވާ.',
    image:'ތިރީގައިވާ ތަފްސީލަށް ފޮޓޯއެއް އުފެއްދާ. އެދިފައި ނުވާނަމަ އަކުރު ނުލާތި.',
    extract:'އެޓޭޗްކޮށްފައިވާ ލިޔުން އަސްލުގައި ހުރިގޮތަށް ޓައިޕްކުރޭ. ސަފުތައް ބަދަލުނުކުރާތި. ކިޔަން ނޭނގޭ ތަންތަނުގައި [?] ލާ.'
  };
  function prompt(task,text,fields=[],dv=false) {
    const parts = [dv ? requests[task] : tasks[task][2]];
    if (!['image','extract','en'].includes(task)) parts.push(dv ? 'ދިވެހިން ތާނަ އަކުރުން ލިޔޭ. ނަންތަކާއި ތާރީޚުތަކާއި އަދަދުތަކާއި ލިންކްތަކާއި ކޯޑު ބަދަލުނުކުރާތި.' : 'Write in Dhivehi using Thaana. Preserve names, dates, numbers, links and code.');
    return [...parts,...fields,text].filter(Boolean).join('\n\n');
  }
  globalThis.StudioLanguage = {tasks,prompt,transliterate,words};
})();
