'use strict';
const fs=require('node:fs');
for(const f of ['corpus','language','smart/index','smart/latin'])require('../'+f);
const pairs=JSON.parse(fs.readFileSync(process.argv[2]||'.latin-cache/evaluation10.json'));
for(const [name,run] of [['0.9',s=>StudioLanguage.transliterate(s,'mixed')],['0.10',s=>SmartLatin.convert(s)]]){
  let correct=0,total=0,offered=0,exact=0;
  for(const [a,b] of pairs){
    const value=run(a.join(' ')).split(' ');
    if(value.join(' ')===b.join(' '))exact++;
    for(let i=0;i<a.length;i++){
      if(!/^[a-z]+$/.test(a[i])||!/^([ހ-ޱ]+)$/.test(b[i]))continue;
      total++;
      if(value.length!==a.length)continue;
      if(value[i]!==a[i])offered++;
      if(value[i]===b[i])correct++;
    }
  }
  console.log({name,lines:pairs.length,exact,total,correct,offered,accuracy:correct/total});
}
