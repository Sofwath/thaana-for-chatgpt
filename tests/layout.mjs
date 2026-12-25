import {layout} from '../lens/documents.mjs';
import assert from 'node:assert/strict';
const cell=(text,x,y)=>({text,bbox:{x0:x,x1:x+20,y0:y,y1:y+12}});
const lines=[cell('total',200,0),cell('island',0,0),cell('type',100,0),
 cell('1',200,40),cell('Vaadhoo',0,40),cell('city',100,20),cell('2',200,20),cell('Male',0,20)];
assert.deepEqual(layout(lines).cells,[['island','type','total'],['Male','city','2'],['Vaadhoo','','1']]);
assert.deepEqual(layout(lines,true).cells.at(-1),['1','','Vaadhoo']);
assert.equal(layout([cell('Name: Sam',0,0)]).fields[0].value,'Sam');
assert.equal(layout([]).tsv,'');
// A right-to-left cell keeps embedded Latin words and digit groups in reading order.
const word=(text,x)=>({text,bbox:{x0:x,x1:x+66,y0:0,y1:12}});
const mixed=words=>layout([{text:'',bbox:{x0:0,x1:600,y0:0,y1:12},words}],true).tsv;
assert.equal(mixed([word('ނަން',450),word('Ministry',240),word('of',310),word('Education',380),word('ގައި',170)]),'ނަން Ministry of Education ގައި');
assert.equal(mixed([word('އަދަދު',440),word('25',300),word('000',370),word('ރުފިޔާ',230)]),'އަދަދު 25 000 ރުފިޔާ');
assert.equal(mixed([word('ދިވެހި',500),word('ރާއްޖެ',430)]),'ދިވެހި ރާއްޖެ');
// A clock time or a web address is not a form field. A label before a time still is.
assert.deepEqual(layout([cell('ގަޑި 10:30 ގައި',0,0),cell('https://example.org/a',0,40)]).fields,[]);
assert.equal(layout([cell('ގަޑި: 10:30',0,0)]).fields[0].value,'10:30');
import {analyzeRaster,readingOrder} from '../lens/structure.mjs';
const image={data:new Uint8ClampedArray(200*200*4).fill(255),width:200,height:200};
for(let y=0;y<200;y++)for(let x=0;x<200;x++){
 const i=(y*200+x)*4;
 if([10,90,180].includes(x)||[20,90,170].includes(y))image.data.fill(0,i,i+3);
 if(Math.abs(Math.hypot(x-130,y-130)-20)<2)image.data.set([190,0,30],i);
}
const parsed=analyzeRaster(image,[cell('A',20,30),cell('B',110,30),cell('C',20,115)],true);
assert.deepEqual(parsed.tables[0].rows,[['B','A'],['','C']]);
assert.equal(parsed.stamps.length,1);
assert.deepEqual(readingOrder([cell('a',0,1),cell('b',160,2),cell('c',0,30),cell('d',160,31)],200,true),[1,3,0,2]);
assert.throws(()=>analyzeRaster({...image,width:0},[]));
// One pixel of skew must not put the left cell first on a right-to-left row.
assert.deepEqual(readingOrder([cell('LEFT',0,100),cell('RIGHT',160,101)],200,true),[1,0]);
// A right column that starts left of the page centre is still a column.
const col=(x,y,w)=>({text:'',bbox:{x0:x,x1:x+w,y0:y,y1:y+12}});
assert.deepEqual(readingOrder([col(92,0,100),col(0,1,80),col(92,30,100),col(0,31,80),col(92,60,100),col(0,61,80)],200,true),[0,2,4,1,3,5]);
// Three columns have no single gutter and are read row by row.
assert.deepEqual(readingOrder([cell('a',0,0),cell('b',90,0),cell('c',180,0),cell('d',0,30),cell('e',90,30),cell('f',180,30)],200),[0,1,2,3,4,5]);
// A ruled table is read row by row, right to left, while its cells keep their rows.
const ruled=analyzeRaster(image,[cell('A',20,30),cell('B',110,30),cell('C',20,115),cell('D',110,115)],true);
assert.equal(ruled.readingText,'B\nA\nD\nC');
assert.deepEqual(ruled.tables[0].rows,[['B','A'],['D','C']]);
// A PDF text layer as pdf.js reports it for a page printed by a browser: one glyph per
// item in visual order, each fili a separate zero-width item, extra zero-width spaces.
import {textLines,trustedText} from '../lens/documents.mjs';
import {readFileSync} from 'node:fs';
const glyphs=JSON.parse(readFileSync(new URL('./pdf_text_items.json',import.meta.url),'utf8'));
const read=textLines(glyphs,[2,0,0,-2,0,1584]);
assert.deepEqual(read.map(l=>l.text),['ދިވެހިރާއްޖޭގެ ސަރުކާރު','އަދަދު 000 25 ރުފިޔާ Ministry of Education ގައި','މިއީ ދެވަނަ ސަފު، ތިންވަނަ ބައި؟','English line 2026']);
assert.ok(read.every(l=>l.bbox.x0<l.bbox.x1&&l.bbox.y0<l.bbox.y1&&l.words.length));
assert.equal(trustedText(read,true),true);
// Latin letters behind Thaana shapes, a page number alone and stray marks all fall back to OCR.
const fake=text=>[{text}];
assert.equal(trustedText(fake('Dhivehi raajjeyge sarukaaru'),true),false);
assert.equal(trustedText(fake('Dhivehi raajjeyge sarukaaru'),false),true);
assert.equal(trustedText(fake('12'),false),false);
assert.equal(trustedText(fake('ދިވެހިރާއްޖޭގެ ިސަރުކާރު'),true),false);
assert.equal(trustedText(fake('ދިވެހިރާއްޖޭގެ \ufffd ސަރުކާރު'),true),false);
assert.deepEqual(parsed.tables[0].spans,[]);
const merged={...image,data:image.data.slice()};
for(let y=21;y<90;y++)merged.data.fill(255,(y*200+90)*4,(y*200+90)*4+3);
assert.deepEqual(analyzeRaster(merged,[]).tables[0].spans,[{row:0,column:0,rowSpan:1,colSpan:2}]);
const vertical={...image,data:image.data.slice()};
for(let x=11;x<90;x++)vertical.data.fill(255,(90*200+x)*4,(90*200+x)*4+3);
assert.deepEqual(analyzeRaster(vertical,[],true).tables[0].spans,[{row:0,column:1,rowSpan:2,colSpan:1}]);
