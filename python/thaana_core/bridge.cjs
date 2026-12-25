const api=require('./index.cjs');
const rows=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
if(!Array.isArray(rows)||rows.length>500)throw Error('Expected up to 500 calls');
const result=rows.map(row=>{
  if(!Array.isArray(row)||typeof row[0]!=='string'||!Object.hasOwn(api,row[0])||['create','glossary'].includes(row[0]))throw Error('Unknown operation');
  return api[row[0]](...row.slice(1));
});
process.stdout.write(JSON.stringify(result));
