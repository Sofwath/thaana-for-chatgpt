import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const prior=new Set(Object.keys(globalThis));
const esm=await import('thaana-core'),t=esm.default,cjs=require('thaana-core');
const web=await import('thaana-core/browser'),u=await import('thaana-core/unicode');
const args={
  findAtolls:["haa"],findIslands:["vaadhoo"],adminTerms:["city"],recoverLegacy:["ihevid","visual"],morphology:["ރަށުގެ"],reviewSentence:["ރަށު ގެ"],
  normalizeDigits:['١۲3'],searchKey:['ދިވެހި ٢٠٢٦'],hasThaana:['ތާނަ'],stripFili:['ދިވެހި'],
  direction:['23 ދިވެހި'],isolate:['ދިވެހި'],tokenize:['abcދިވެހި123 📌'],graphemes:['ދިވެހި'],
  validate:['ިދިި'],applyEdits:['ދިވހި',[{raw:'ދިވހި',start:0,end:5,fix:'ދިވެހި'}]],
  detectScript:['ދިވެހި Zoom'],spellcheck:['ދިވހި'],toLatin:['ދިވެހި'],transliterate:['dhivehi raajje'],
  keyboardText:['divehi'],mapKey:['d'],toDives:['ތާނަ'],fromDives:['𑤛𑤰𑤟'],numberToWords:[1250],
  amountToWords:['MVR 500.25'],suggest:['ދިވެ'],nextWords:['ދިވެހި ރާއްޖޭގެ'],preview:['dhivehi'],
  normalizeSpeech:['ގަޑި 12'],splitSpeech:['ދިވެހި ރާއްޖެ',8],searchPlaces:['ވދ'],
  parseCaptions:['1\n00:00:01,000 --> 00:00:02,000\nތާނަ'],formatCaptions:[[{start:1,end:100,text:'ތާނަ'}],'srt'],
  restoreFili:['ދވހ ރއޖ'],predictMarks:['ދވހ ރއޖ'],candidates:['ދިވހި'],known:['ދިވެހި'],reviewFili:['ދިވހި']
};
assert.deepEqual(Object.keys(t).sort(),[...Object.keys(args),'create','glossary'].sort());
const bytes=fs.readFileSync(require.resolve('thaana-core/fili/model.json.gz'));
const fetch0=globalThis.fetch;
let full;
try{
  globalThis.fetch=async()=>new Response(bytes);
  full=await web.loadFili('test');
  globalThis.fetch=async()=>new Response('',{status:404});
  await assert.rejects(web.loadFili('missing'),/404/);
}finally{globalThis.fetch=fetch0;}
const docs=fs.readFileSync('node_modules/thaana-core/API.md','utf8');
for(const key of Object.keys(t)){
  assert.ok(docs.includes('`'+key+'('),key);
  assert.equal(typeof esm[key],'function',key);
  assert.equal(typeof full[key],'function',key);
  assert.equal(typeof cjs[key],'function',key);
  if(key in args)assert.deepEqual(esm[key](...args[key]),full[key](...args[key]),key);
}
assert.equal(t.glossary()('Welcome','dv'),'މަރުޙަބާ');
assert.equal(t.restoreFili('ދވހ ރއޖ'),'ދިވެހި ރާއްޖެ');
assert.equal(t.nextWords('ދިވެހި ރާއްޖޭގެ')[0],'ގައުމީ');
assert.equal(t.searchKey(...args.searchKey),'ދވހ 2026');
assert.deepEqual(t.graphemes('ދިވެހި'),['ދި','ވެ','ހި']);
assert.deepEqual(t.tokenize(...args.tokenize).map(x=>x.type),['word','thaana','number','space','symbol']);
assert.equal(t.validate('ިދިި').length,2);
assert.equal(t.normalizeDigits('١۲3'),'123');
assert.throws(()=>t.applyEdits('📌',[{raw:'📌'[0],start:0,end:1,fix:''}]),RangeError);
assert.throws(()=>t.applyEdits('x',args.applyEdits[1]),RangeError);
assert.throws(()=>t.splitSpeech('ދިވެހި',0),RangeError);
assert.throws(()=>t.formatCaptions([],'txt'));
for(const key of Object.keys(u.default))assert.deepEqual(u[key](...args[key]),t[key](...args[key]));
assert.deepEqual(Object.keys(globalThis).filter(k=>!prior.has(k)),[]);
const isolated=vm.createContext({});
vm.runInContext(fs.readFileSync('node_modules/thaana-core/thaana.js','utf8'),isolated);
assert.deepEqual(Object.keys(isolated),['Thaana']);
assert.equal(isolated.Thaana.toLatin('ދިވެހި'),'dhivehi');
console.log('41 API contracts, Unicode subset, documentation, ESM, CommonJS and classic isolation passed');
assert.equal(t.findAtolls().length,21);
assert.equal(t.findIslands().length,1560);
assert.equal(t.findIslands().filter(x=>!x.name).length,429);
assert.equal(t.findIslands('Vaadhoo','gdh')[0].dv,'ވާދޫ');
assert.equal(t.findIslands('ވދ').some(x=>x.name==='Vaadhoo'),true);
assert.equal(t.recoverLegacy('2026 ihevid','visual').value,'ދިވެހި 2026');
assert.throws(()=>t.recoverLegacy('ދ','logical'));
assert.equal(t.morphology('ރަށުގެ')[0].stem,'ރަށު');
assert.ok(t.reviewSentence('ރަށު ގެ').some(x=>x.fix==='ރަށުގެ'));
const {createStripper}=await import('thaana-core/wasm');
const strip=await createStripper();
for(const s of ['','ދިވެހި','📌ހްޱަ'.repeat(18000),'\ufeffތަ'])assert.equal(strip(s),t.stripFili(s));
const loc=await import('thaana-core/localize');
assert.ok(Object.keys(loc.labels).length>200);
assert.equal(loc.mapInput('divehi'),'ދިވެހި');
assert.equal(loc.mapInput('a','phonetic-hh'),'އ');
assert.equal(loc.mapInput('p','typewriter'),'ހ');
assert.equal(loc.mapInput('ދިވެހި 123'),'ދިވެހި 123');
assert.deepEqual(loc.audit({a:'{x}',b:'B',c:'C'},{a:'{z}',c:'\u202e',d:'D'}).map(x=>x.kind),['placeholders','missing','bidi','extra']);
const tr=loc.translator({a:'{x}', 'n.one':'one','n.other':'other'},{a:'{z}'});
assert.equal(tr('a',{x:'ހ\u2069'}),'\u2068ހ\u2069');
assert.throws(()=>tr('a'));
assert.equal(tr('n',{count:1}),'one');
assert.equal(tr('n',{count:2}),'other');
assert.equal(loc.formatDate(new Date('2026-12-31T20:00Z')),'1 ޖެނުއަރީ 2027');
assert.ok(loc.formatMVR(1000).includes('1,000.00'));

const {inspectCatalog}=await import('thaana-core/localize');
const source={'a.b':'{n} {n}',a:{b:'%1$s'},name:'{{name}}',button:'Show',brand:'ދިވެހި'};
const target={'a.b':'{n}',a:{b:'%1$s'},name:'{name}',button:'ަ\u202e',brand:'ދިވެހި'};
assert.deepEqual(inspectCatalog(source,target,{button:'Share'}),{
  total:5,clean:2,issues:[
    {path:'/a.b',kind:'placeholders'},{path:'/name',kind:'placeholders'},
    {path:'/button',kind:'changed'},{path:'/button',kind:'bidi'},{path:'/button',kind:'mark'}
  ]
});
const special=JSON.parse('{"__proto__":{"x/y~z":"hello"}}');
assert.deepEqual(inspectCatalog(special,{}).issues,[{path:'/__proto__/x~1y~0z',kind:'missing'}]);
for(const invalid of [[],null,3,{key:[]},{a:{b:false}},'string'])assert.throws(()=>inspectCatalog(invalid,{}),TypeError);
assert.deepEqual(inspectCatalog({a:'{x} %1$s'},{a:'%1$s {x}'}).issues,[]);
assert.equal(inspectCatalog({a:'${x}'},{a:'{x}'}).issues[0].kind,'placeholders');
// Format, printf and ICU arguments are compared; a price is not an argument.
const kinds=(s,t)=>inspectCatalog({k:s},{k:t}).issues.map(i=>i.kind).join();
for(const s of ['%ld files','%(name)s left','{} left','{0:.2f} MVR','%lu bytes']){
  assert.equal(kinds(s,'ފައިލް'),'placeholders',s);
  assert.equal(kinds(s,'ފައިލް '+s.split(' ')[0]),'',s);
}
assert.equal(kinds('Costs $5 today','އަގަކީ 5 ޑޮލަރު'),'');
assert.equal(kinds('{count, plural, one {{count} file} other {{count} files}}','{count, plural, other {{count} ފައިލް}}'),'');
assert.equal(kinds('{count, plural, one {# file} other {# files}}','{count} ފައިލް'),'placeholders');
// A draft that is one unbroken run, or has no spaces around an address, is reviewed in linear time.
{
  const {reviewDraft}=await import('thaana-core/writing');
  const began=Date.now();
  reviewDraft('a'.repeat(100000));reviewDraft('ދ'.repeat(30000));
  assert.ok(Date.now()-began<2000,'reviewDraft took '+(Date.now()-began)+' ms');
  assert.equal(reviewDraft('me a@b.mv now').issues.length,0);
}

// A protected span must neither receive marks nor suppress adjacent repairs.
for(const span of ['ދިވހި@test.mv','www.example.mv/ދިވހި','https://test.mv/ދިވހި',
                   'ID_ދިވހި','{ދިވހި}','ދ'.repeat(80),'`ދިވހި`','```\nދިވހި\n```']){
  assert.equal(t.restoreFili('ދިވހި '+span+' ދިވހި'),'ދިވެހި '+span+' ދިވެހި');
}
