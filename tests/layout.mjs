import {layout} from '../lens/documents.mjs';
import assert from 'node:assert/strict';
const cell=(text,x,y)=>({text,bbox:{x0:x,x1:x+20,y0:y,y1:y+12}});
const lines=[cell('total',200,0),cell('island',0,0),cell('type',100,0),
 cell('1',200,40),cell('Vaadhoo',0,40),cell('city',100,20),cell('2',200,20),cell('Male',0,20)];
assert.deepEqual(layout(lines).cells,[['island','type','total'],['Male','city','2'],['Vaadhoo','','1']]);
assert.deepEqual(layout(lines,true).cells.at(-1),['1','','Vaadhoo']);
assert.equal(layout([cell('Name: Sam',0,0)]).fields[0].value,'Sam');
assert.equal(layout([]).tsv,'');
