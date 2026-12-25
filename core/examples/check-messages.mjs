import {readFile} from 'node:fs/promises';
import {auditICU,readYAML} from '../messages.mjs';

async function catalog(path){
  const text=await readFile(path,'utf8');
  const data=/\.ya?ml$/i.test(path)?readYAML(text):JSON.parse(text);
  if(/\.arb$/i.test(path))return Object.fromEntries(Object.entries(data).filter(([k])=>!k.startsWith('@')));
  return data;
}
try{
  if(process.argv.length!==4)throw Error('Expected source and translation paths');
  const issues=auditICU(await catalog(process.argv[2]),await catalog(process.argv[3]));
  console.log(JSON.stringify(issues,null,2));
  if(issues.length)process.exitCode=1;
}catch{
  console.error('Provide two valid JSON, Flutter ARB or YAML catalogs');
  process.exitCode=2;
}
