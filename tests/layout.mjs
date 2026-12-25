import {layout} from '../lens/documents.mjs';
import assert from 'node:assert/strict';
const cell=(text,x,y)=>({text,bbox:{x0:x,x1:x+20,y0:y,y1:y+12}});
const lines=[cell('total',200,0),cell('island',0,0),cell('type',100,0),
 cell('1',200,40),cell('Vaadhoo',0,40),cell('city',100,20),cell('2',200,20),cell('Male',0,20)];
assert.deepEqual(layout(lines).cells,[['island','type','total'],['Male','city','2'],['Vaadhoo','','1']]);
assert.deepEqual(layout(lines,true).cells.at(-1),['1','','Vaadhoo']);
assert.equal(layout([cell('Name: Sam',0,0)]).fields[0].value,'Sam');
assert.equal(layout([]).tsv,'');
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
assert.deepEqual(parsed.tables[0].spans,[]);
const merged={...image,data:image.data.slice()};
for(let y=21;y<90;y++)merged.data.fill(255,(y*200+90)*4,(y*200+90)*4+3);
assert.deepEqual(analyzeRaster(merged,[]).tables[0].spans,[{row:0,column:0,rowSpan:1,colSpan:2}]);
const vertical={...image,data:image.data.slice()};
for(let x=11;x<90;x++)vertical.data.fill(255,(90*200+x)*4,(90*200+x)*4+3);
assert.deepEqual(analyzeRaster(vertical,[],true).tables[0].spans,[{row:0,column:1,rowSpan:2,colSpan:1}]);
