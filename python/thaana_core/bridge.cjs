const api={...require('./index.cjs'),reviewDraft:(text,options)=>require('./writing.cjs')(text,options).issues};

function evaluate(line){
  const rows=JSON.parse(line);
  if(!Array.isArray(rows)||rows.length>500)throw Error('Expected up to 500 calls');
  return rows.map(row=>{
    if(!Array.isArray(row)||typeof row[0]!=='string'||!Object.hasOwn(api,row[0])||
       ['create','glossary'].includes(row[0]))throw Error('Unknown operation');
    return api[row[0]](...row.slice(1));
  });
}

if(process.argv[2]==='--stdio'){
  const input=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity});
  input.on('line',line=>{
    try{process.stdout.write(JSON.stringify(evaluate(line))+'\n');}
    catch{process.stdout.write('null\n');}
  });
}else{
  process.stdout.write(JSON.stringify(evaluate(require('node:fs').readFileSync(0,'utf8'))));
}
