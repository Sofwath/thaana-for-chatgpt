// Local spelling suggestions. Longest digraph first, with a small exception list.
(() => {
  'use strict';
  const words = {
    badhalu:'ބަދަލު', badhalukurey:'ބަދަލުކުރޭ', badhalukoh:'ބަދަލުކޮށް',
    maadhama:'މާދަމާ', gaathah:'ގާތަށް', ufaaveri:'އުފާވެރި',
    baajjaveri:'ބާއްޖަވެރި', heyo:'ހެޔޮ', dhivehinge:'ދިވެހިންގެ',
    raees:'ރައީސް', raeesge:'ރައީސްގެ', thaarikhu:'ތާރީޚު',
    thareekhu:'ތާރީޚު', thaareekhu:'ތާރީޚު', dhivehibas:'ދިވެހިބަސް',
    bodu:'ބޮޑު', kudhi:'ކުދި', kuda:'ކުޑަ',
    bodah:'ބޮޑަށް', faseyha:'ފަސޭހަ', kurukoh:'ކުރުކޮށް', dheynan:'ދޭނަން',
    sittee:'ސިޓީ', siteeeh:'ސިޓީއެއް', foteh:'ފޮތެއް', foiy:'ފޮތް',
    gothah:'ގޮތަށް', huri:'ހުރި', hama:'ހަމަ', nulai:'ނުލައި',
    adhadhu:'އަދަދު', kihaa:'ކިހާ', reethikoh:'ރީތިކޮށް', irah:'އިރަށް',

    mi:"މި",
    mee:"މީ",
    mihen:"މިހެން",
    ehen:"އެހެން",
    dhen:"ދެން",
    dhenme:"ދެންމެ",
    ehenveema:"އެހެންވީމާ",
    adhi:"އަދި",
    ves:"ވެސް",
    viyyaa:"ވިއްޔާ",
    vanee:"ވަނީ",
    vaane:"ވާނެ",
    kuranee:"ކުރަނީ",
    kurun:"ކުރުން",
    kurey:"ކުރޭ",
    kure:"ކުރެ",
    kureema:"ކުރީމަ",
    kurevvey:"ކުރެއްވޭ",
    kuran:"ކުރަން",
    kurin:"ކުރިން",
    kohfa:"ކޮށްފަ",
    kohdhey:"ކޮށްދޭ",
    kohlaa:"ކޮށްލާ",
    dhee:"ދީ",
    dheeba:"ދީބަ",
    dheebala:"ދީބަލަ",
    dheyn:"ދޭން",
    hoadhaa:"ހޯދާ",
    hoadha:"ހޯދަ",
    balaalaa:"ބަލާލާ",
    balaa:"ބަލާ",
    buney:"ބުނޭ",
    bunelaa:"ބުނެލާ",
    kiyaadhey:"ކިޔާދޭ",
    kiyavaa:"ކިޔަވާ",
    liyaa:"ލިޔާ",
    liyey:"ލިޔޭ",
    liyun:"ލިޔުން",
    liyumeh:"ލިޔުމެއް",
    liyefa:"ލިޔެފަ",
    liyedhey:"ލިޔެދޭ",
    sity:"ސިޓީ",
    sitee:"ސިޓީ",
    rasmee:"ރަސްމީ",
    tharujamaa:"ތަރުޖަމާ",
    tharujama:"ތަރުޖަމާ",
    dhivehiah:"ދިވެހިއަށް",
    dhivehiin:"ދިވެހިން",
    ingireysi:"އިނގިރޭސި",
    ingireysin:"އިނގިރޭސިން",
    ingireysiah:"އިނގިރޭސިއަށް",
    khulaasaa:"ޚުލާސާ",
    khulaasa:"ޚުލާސާ",
    mauloomaathu:"މަޢުލޫމާތު",
    mauloomaath:"މަޢުލޫމާތު",
    suaalu:"ސުވާލު",
    suvaaleh:"ސުވާލެއް",
    javaabeh:"ޖަވާބެއް",
    baheh:"ބަހެއް",
    bas:"ބަސް",
    bahun:"ބަހުން",
    bahuge:"ބަހުގެ",
    akuru:"އަކުރު",
    akurun:"އަކުރުން",
    thaanain:"ތާނައިން",
    thaanayah:"ތާނައަށް",
    fonuvaa:"ފޮނުވާ",
    fonuvva:"ފޮނުއްވަ",
    hadhaa:"ހަދާ",
    hadhadhey:"ހަދަދޭ",
    hadhanee:"ހަދަނީ",
    koba:"ކޮބަ",
    kobaitha:"ކޮބައިތަ",
    kobaa:"ކޮބާ",
    kihinaa:"ކިހިނާ",
    kihineiy:"ކިހިނެއް",
    kon:"ކޮން",
    konkahala:"ކޮންކަހަލަ",
    koniraku:"ކޮންއިރަކު",
    keehve:"ކީއްވެ",
    keeh:"ކީއް",
    koacheh:"ކޯޗެއް",
    kaaku:"ކާކު",
    ah:"އަށް",
    ga:"ގަ",
    gai:"ގައި",
    gaa:"ގައި",
    ge:"ގެ",
    magey:"މަގޭ",
    madu:"މަޑު",
    thibaa:"ތިބާ",
    thibaage:"ތިބާގެ",
    kaley:"ކަލޭ",
    kaleyge:"ކަލޭގެ",
    aharemen:"އަހަރެމެން",
    aharenge:"އަހަރެންގެ",
    alhugandu:"އަޅުގަނޑު",
    alhugandumen:"އަޅުގަނޑުމެން",
    alhuganduge:"އަޅުގަނޑުގެ",
    alhugandah:"އަޅުގަނޑަށް",
    alun:"އަލުން",
    ehenee:"އެހެނީ",
    fahareh:"ފަހަރެއް",
    fahun:"ފަހުން",
    fahugai:"ފަހުގައި",
    furathama:"ފުރަތަމަ",
    mihaaru:"މިހާރު",
    mihaa:"މިހާ",
    dhuvas:"ދުވަސް",
    dhuvahu:"ދުވަހު",
    ireh:"އިރެއް",
    iraku:"އިރަކު",
    gadi:"ގަޑި",
    gadin:"ގަޑިން",
    baavvaa:"ބާއްވާ",
    baavvan:"ބާއްވަން",
    hendhunu:"ހެނދުނު",
    hendhun:"ހެނދުން",
    mendhuru:"މެންދުރު",
    haveeru:"ހަވީރު",
    rey:"ރޭ",
    mirey:"މިރޭ",
    dhanee:"ދަނީ",
    dhama:"ދަމަ",
    dhan:"ދަން",
    annaanee:"އަންނާނީ",
    annanee:"އަންނަނީ",
    vaahaka:"ވާހަކަ",
    vaahakaeh:"ވާހަކައެއް",
    vaahakaige:"ވާހަކައިގެ",
    kandu:"ކަނޑު",
    kanduge:"ކަނޑުގެ",
    falhu:"ފަޅު",
    raajjeyge:"ރާއްޖޭގެ",
    raajjeygai:"ރާއްޖޭގައި",
    raajjeyga:"ރާއްޖޭގަ",
    raajjey:"ރާއްޖޭ",
    raajjein:"ރާއްޖެއިން",
    maleh:"މަލެއް",
    maale:"މާލެ",
    hulhumale:"ހުޅުމާލެ",
    hulhule:"ހުޅުލެ",
    fuvahmulah:"ފުވައްމުލައް",
    kondey:"ކޮނޑޭ",
    atollu:"އަތޮޅު",
    atholhu:"އަތޮޅު",
    rashuge:"ރަށުގެ",
    rashugai:"ރަށުގައި",
    rashah:"ރަށަށް",
    raajjeah:"ރާއްޖެއަށް",
    mashuni:"މަސްހުނި",
    roshi:"ރޮށި",
    masveriyaa:"މަސްވެރިޔާ",
    maafukurey:"މާފުކުރޭ",

    dhivehi:'ދިވެހި', divehi:'ދިވެހި', raajje:'ރާއްޖެ', kihineh:'ކިހިނެއް',
    shukuriyyaa:'ޝުކުރިއްޔާ', shukuriyaa:'ޝުކުރިއްޔާ', maruhabaa:'މަރުޙަބާ',
    salaam:'ސަލާމް', salaamu:'ސަލާމު', assalaamu:'އައްސަލާމު', alaikum:'ޢަލައިކުމް',
    aharen:'އަހަރެން', aharennah:'އަހަރެންނަށް', ahannah:'އަހަންނަށް',
    konme:'ކޮންމެ', koh:'ކޮށް', eh:'އެއް', ehcheh:'އެއްޗެއް', dhoni:'ދޯނި', dhoani:'ދޯނި',
    male:'މާލެ', maaley:'މާލެ', raajjege:'ރާއްޖޭގެ', dhivehin:'ދިވެހިން',
    thaana:'ތާނަ', vaadhoo:'ވާދޫ', lanka:'ލަންކާ', gaafu:'ގާފު', dhaalu:'ދާލު',
    addu:'އައްޑޫ', miadhu:'މިއަދު', varah:'ވަރަށް', rangalhu:'ރަނގަޅު',
    ekamaku:'އެކަމަކު', konthaaku:'ކޮންތާކު', suvaalu:'ސުވާލު', javaabu:'ޖަވާބު',
    dhey:'ދޭ', hey:'ހޭ', noon:'ނޫން', aan:'އާން', haalu:'ހާލު', haaluge:'ހާލުގެ',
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
  // Do not guess English spellings when the user mixes scripts.
  const ambiguous = new Set(['male','noon','hey','bas','ge','ga','ah','kon','mas','rah','eh','dhan','addu']);
  const tokenPattern = /```[\s\S]*?(?:```|$)|`[^`\n]*`|(?:https?:\/\/|www\.)\S+|[\w.+-]{1,128}@[\w.-]+|[@#][\w.-]+|[\w-]+(?:[./'’][\w-]+)+|[\p{L}\p{M}\d_]+/giu;
  function transliterate(text, policy='mixed', personal={}) {
    // Keep fenced code verbatim, even across lines.
    return text.split(/(```[\s\S]*?(?:```|$))/).map((block,index)=>{
      if (index%2) return block;
      return block.split(/(\r?\n)/).map(line=>{
        const tokens = line.match(tokenPattern) || [];
        const context = /[ހ-ޥ]/.test(line) || tokens.some(raw=>{
          const key=raw.toLowerCase();
          return Object.hasOwn(words,key) && !ambiguous.has(key) && !/^[A-Z]+$/.test(raw);
        });
        return line.replace(tokenPattern, raw=>{
          if (!/^[a-z]+$/i.test(raw) || /^[A-Z]{2,}$/.test(raw) || /[a-z][A-Z]/.test(raw)) return raw;
          const key=raw.toLowerCase();
          if (Object.hasOwn(personal,key)) return personal[key] || raw;
          if (policy==='mixed' && (!Object.hasOwn(words,key) || (ambiguous.has(key) && !context))) return raw;
          return convert(raw);
        });
      }).join('');
    }).join('');
  }

  // Flag only mechanical issues. Never invent missing vowels.
  const missingVowel = new Map();
  for (const word of new Set(Object.values(words))) {
    for (let i=1;i<word.length;i++) {
      if (!/[ަ-ް]/.test(word[i])) continue;
      const key=word.slice(0,i)+word.slice(i+1);
      // Don't propose a single correction when several words match.
      missingVowel.set(key,missingVowel.has(key)?null:word);
    }
  }
  function review(text) {
    const issues=[];
    const pattern=/```[\s\S]*?(?:```|$)|`[^`\n]*`|https?:\/\/\S+|[ހ-ޱ]+/gu;
    let prev;
    for (const match of text.matchAll(pattern)) {
      const raw=match[0], start=match.index;
      if (!/^[ހ-ޱ]/.test(raw)) continue;
      const add=(kind,fix,at=start)=>issues.push({kind,raw,start:at,end:start+raw.length,fix});
      if (prev && prev.raw===raw && /^[ \t]+$/.test(text.slice(prev.end,start))) add('repeat','',prev.end);
      if (/^[ަ-ް]/.test(raw)) add('orphan',null);
      else if (/([ަ-ް])\1/.test(raw)) add('double',raw.replace(/([ަ-ް])\1+/g,'$1'));
      else if (/[ަ-ް]{2}/.test(raw)) add('marks',null);
      else if (/(?!ނ[ގދޑ])[ހ-ޥ](?![ަ-ް])/.test(raw)) add('missing',missingVowel.get(raw) || null);
      prev={raw,end:start+raw.length};
    }
    return issues;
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
  globalThis.StudioLanguage = {tasks,prompt,transliterate,words,review};
})();
