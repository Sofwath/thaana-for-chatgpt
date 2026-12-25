// Usage: node examples/check-catalog.mjs en.json dv.json [previous-en.json]
import {readFile} from 'node:fs/promises';
import {inspectCatalog} from '../localize.mjs';

const paths=process.argv.slice(2);
try {
  if(paths.length<2||paths.length>3)throw Error('Expected en.json dv.json [previous-en.json]');
  const data=await Promise.all(paths.map(async path=>
    JSON.parse((await readFile(path,'utf8')).replace(/^\uFEFF/,''))));
  const report=inspectCatalog(...data);
  console.log(JSON.stringify(report,null,2));
  if(report.issues.length)process.exitCode=1;
} catch(error) {
  console.error(error instanceof SyntaxError?'Invalid JSON':error.message);
  process.exitCode=2;
}
