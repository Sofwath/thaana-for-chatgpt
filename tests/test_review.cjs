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
test('recognition pieces end at a pause, or overlap when there is none',()=>{
  require('../media.js');
  const {chunks}=ThaanaMedia;
  const tone=n=>Float32Array.from({length:n},(_,i)=>Math.sin(i*.3)*.3);
  // No pause in 25 seconds: one second of overlap and a join in the middle of it.
  assert.deepEqual(chunks(tone(400000)),[{start:0,end:160000,from:0,to:152000},
    {start:144000,end:304000,from:152000,to:296000},{start:288000,end:400000,from:296000,to:400000}]);
  // A pause at 9.0 to 9.2 seconds: cut inside it, no overlap.
  const paused=tone(320000);paused.fill(0,144000,147200);
  const [a,b]=chunks(paused);
  assert.ok(a.end>=144000&&a.end<=147200&&a.to===a.end&&b.start===a.end&&b.from===a.end);
  assert.deepEqual(chunks(tone(8000)),[{start:0,end:8000,from:0,to:8000}]);
  assert.deepEqual(chunks(new Float32Array(0)),[]);
});
test('cues follow word times, seven words or five seconds at most',()=>{
  const {cues,format}=ThaanaMedia;
  const words=Array.from({length:10},(_,i)=>({text:'w'+i,start:i*.5,end:i*.5+.4}));
  words.push({text:'late',start:9,end:9.4});
  const rows=cues(words);
  assert.deepEqual(rows,[{start:0,end:3400,text:'w0 w1 w2 w3 w4 w5 w6'},{start:3500,end:4900,text:'w7 w8 w9'},{start:9000,end:9400,text:'late'}]);
  assert.match(format(rows,'srt'),/00:00:03,500 --> 00:00:04,900\nw7 w8 w9/);
  assert.deepEqual(cues([{text:'a',start:1,end:1},{text:'b',start:1,end:1}]).map(r=>r.end>r.start),[true]);
  assert.deepEqual(cues([]),[]);
});

test('speech keeps abbreviations, money, ranges and the name ligature',()=>{
  require('../voice/speech.js');
  const {split}=global.ThaanaSpeech;
  assert.deepEqual(split('ހއ. ދިއްދޫ އަދި ގދ. ތިނަދޫ'),['ހާ އަލިފު ދިއްދޫ އަދި ގާފު ދާލު ތިނަދޫ']);
  assert.deepEqual(split('ޑރ. އަޙްމަދު'),['ޑޮކްޓަރު އަޙްމަދު']);
  assert.deepEqual(split('އޭނާ ދިޔައީ ކ. މާލެއަށް. ދެން އައީ.'),['އޭނާ ދިޔައީ ކާފު މާލެއަށް','ދެން އައީ']);
  assert.deepEqual(split('ރ. 1,500 ދައްކާ'),['ހާސް ފަސް ސަތޭކަ ރުފިޔާ ދައްކާ']);
  assert.deepEqual(split('MVR 500.25'),['ފަސް ސަތޭކަ ރުފިޔާ ފަންސަވީސް ލާރި']);
  assert.deepEqual(split('Rf. 0.50'),['ފަންސާސް ލާރި']);
  assert.deepEqual(split('$20 ދައްކާ'),['ވިހި ޑޮލަރު ދައްކާ']);
  assert.deepEqual(split('١٬٥٠٠ ރުފިޔާ'),split('1,500 ރުފިޔާ'));
  assert.deepEqual(split('١٫٥'),split('1.5'));
  assert.deepEqual(split('3-5 ދުވަސް'),['ތިން އިން ފަސް ދުވަސް']);
  assert.deepEqual(split('10-12-2026'),split('10/12/2026'));
  assert.deepEqual(split('-5 ޑިގްރީ'),['މައިނަސް ފަސް ޑިގްރީ']);
  assert.deepEqual(split('ޢަބްދުﷲ'),['ޢަބްދުއްލާހު']);
  assert.deepEqual(split('ﷲ'),['އައްލާހު']);
});
