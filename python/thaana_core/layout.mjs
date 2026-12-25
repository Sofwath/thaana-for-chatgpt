// Stdin contains a JSON header, newline, then the original rendered RGBA pixels.
import {readFileSync} from 'node:fs';
import {layout} from './documents.mjs';
import {analyzeRaster} from './structure.mjs';
const data=readFileSync(0);
const offset=data.indexOf(10);
const [lines,width,height,rtl]=JSON.parse(data.subarray(0,offset).toString('utf8'));
const {tables,order,readingText,stamps}=analyzeRaster({width,height,data:data.subarray(offset+1)},lines,rtl);
const {cells,fields}=layout(lines,rtl);
process.stdout.write(JSON.stringify({order,cells:tables[0]?.rows??cells,fields,
  spans:tables[0]?.spans??[],ruled:tables.length>0,stamps,text:readingText}));
