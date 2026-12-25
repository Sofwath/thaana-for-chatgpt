'use strict';
// Regressions from the independent review. Each case failed before its fix.
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../core/index.cjs');
test('transliteration keeps punctuation around a word and converts the word',()=>{
  for(const [raw,want] of [
    ['miyadhu varahh reethi dhuvaheh.','މިއަދު ވަރަށް ރީތި ދުވަހެއް.'],
    ['dhivehi, raajje','ދިވެހި, ރާއްޖެ'],
    ['"dhivehi" raajje','"ދިވެހި" ރާއްޖެ'],
    ['(maadhama) dhaanan!','(މާދަމާ) ދާނަން!'],
    ['Aharen dhanee male ah.','Aharen ދަނީ މާލެއަށް.']])assert.equal(T.transliterate(raw),want);
});
test('transliteration still leaves addresses, code, tags and joined tokens alone',()=>{
  for(const raw of ['see https://example.org/dhivehi.','a@dhivehi.com','`dhivehi`','@dhivehi','#miadhu','dhivehi:raajje','e.g.','the male at noon.','','.'])
    assert.equal(T.transliterate(raw),raw);
  assert.equal(T.transliterate('dhivehi\n\nraajje.'),'ދިވެހި\n\nރާއްޖެ.');
});
test('a word written twice on purpose is not offered for deletion',()=>{
  for(const s of ['ތަފާތު ތަފާތު ކަންކަން','އެކި އެކި ރަށްރަށް','ބޮޑެތި ބޮޑެތި'])
    assert.deepEqual(T.spellcheck(s).filter(f=>f.kind==='repeat'),[]);
  assert.equal(T.spellcheck('ދިވެހި ދިވެހި ރާއްޖެ')[0].kind,'repeat');
});
test('tense and person hints stay inside one clause',()=>{
  const kinds=s=>T.spellcheck(s).map(f=>f.kind);
  assert.deepEqual(kinds('މާދަމާ ދާން ހުރި މީހާ އިއްޔެ ދިޔައިން'),[]);
  assert.deepEqual(kinds('އަހަރެން ދާނެ ކަމަކަށް ނުވޭ'),[]);
  assert.deepEqual(kinds('އަހަރެން ދާނެ'),['person']);
  assert.deepEqual(kinds('އަހަރެން ދެން ދާނެ.'),['person']);
  assert.deepEqual(kinds('މާދަމާ ދިޔައިން'),['tense']);
  assert.deepEqual(kinds('އިއްޔެ މާލެ ދާނަން'),['tense']);
});
test('fili restore handles long runs, repeated spaces and tabs',()=>{
  assert.equal(T.restoreFili('ދވހ  ރއޖ'),'ދިވެހި  ރާއްޖެ');
  assert.equal(T.restoreFili('ދވހ\tރއޖ'),'ދިވެހި\tރާއްޖެ');
  assert.equal(T.restoreFili('ރއޖ \t ރއޖ\nރއޖ'),'ރާއްޖެ \t ރާއްޖެ\nރާއްޖެ');
  for(const n of [8,9,13,21]){
    const want=Array(n).fill('ދިވެހި ރާއްޖެ').join(' ');
    assert.equal(T.restoreFili(Array(n).fill('ދވހ ރއޖ').join(' ')),want);
    assert.equal(T.restoreFili('ރއޖ '+Array(n).fill('ދވހ ރއޖ').join(' ')),'ރާއްޖެ '+want);
  }
  for(const s of ['a@ރއޖ.com https://x/ރއޖ `ރއޖ`','ދިވެހި ރާއްޖެ',''])assert.equal(T.restoreFili(s),s);
});
test('subtitle import accepts cue settings, notes and one-digit hours',()=>{
  require('../media.js');
  const {parse}=ThaanaMedia;
  const vtt='WEBVTT\n\nNOTE made by hand\n\nSTYLE\n::cue{color:red}\n\n1\n00:00:01.000 --> 00:00:02.000 align:start position:10%\nދިވެހި\n';
  assert.deepEqual(parse(vtt),[{start:1000,end:2000,text:'ދިވެހި'}]);
  assert.deepEqual(parse('1\n1:00:01,000 --> 1:00:02,500\nރާއްޖެ\n'),[{start:3601000,end:3602500,text:'ރާއްޖެ'}]);
  for(const bad of ['1\n00:00:02.000 --> 00:00:01.000\nx\n','1\n00:00:01.000 -> 00:00:02.000\nx\n','1\n00:61:01.000 --> 00:62:02.000\nx\n'])
    assert.throws(()=>parse(bad));
});
test('typing on a tab skips revealed passwords and other secret fields',async()=>{
  const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
  const names=['pwd','pass','user_pass','ssn','answer','code','auth_code','recovery_phrase','private_key','mfa','api_key'];
  const html='<body>'+names.map(n=>'<input type=text name='+n+'>').join('')+
    '<input id=shown type=password name=field><input id=open type=text name=q><textarea id=note name=message></textarea></body>';
  const dom=new JSDOM(html,{url:'https://example.com/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,sent=[];
  w.chrome={extension:{inIncognitoContext:false},storage:{local:{get:async()=>({}),set:async()=>{}}},
    runtime:{id:'x',getURL:x=>x,sendMessage:async m=>{sent.push(m);return null;}}};
  for(const f of ['keyboard.js','corpus.js','language.js','voice/speech.js','smart/index.js','smart/latin.js','fili/ghost.js','inline.js','anywhere.js'])
    w.eval(fs.readFileSync(path.join(__dirname,'..',f),'utf8'));
  await new Promise(r=>setTimeout(r,50));
  const select=w.document.getElementById('thaana-anywhere').shadowRoot.querySelector('select');
  select.value='standard';select.onchange();
  const press=el=>{
    el.focus();
    const e=new w.KeyboardEvent('keydown',{key:'a',bubbles:true,cancelable:true,composed:true});
    el.dispatchEvent(e);return e.defaultPrevented;
  };
  for(const n of names)assert.equal(press(w.document.querySelector('[name='+n+']')),false,n);
  const shown=w.document.getElementById('shown');
  assert.equal(press(shown),false);
  shown.type='text';
  assert.equal(press(shown),false,'a revealed password stays excluded');
  assert.equal(press(w.document.getElementById('open')),true);
  assert.equal(press(w.document.getElementById('note')),true);
  assert.deepEqual(sent,[]);
  w.close();
});
test('exponent-form numbers are not read aloud as digits',()=>{
  assert.equal(T.numberToWords(1e21),'');
  assert.equal(T.numberToWords(1e-7),'');
  assert.equal(T.numberToWords(25),'ފަންސަވީސް');
});
test('the source-tree command line reports usage for a command it cannot run',()=>{
  const {spawnSync}=require('node:child_process');
  const run=(...args)=>spawnSync(process.execPath,[__dirname+'/../core/cli.cjs',...args],{encoding:'utf8'});
  const r=run('amount','MVR 5');
  assert.equal(r.status,2);
  assert.match(r.stderr,/^Usage: thaana </);
  assert.equal(run('fili','ދވހ ރއޖ').stdout.trim(),'ދިވެހި ރާއްޖެ');
});
