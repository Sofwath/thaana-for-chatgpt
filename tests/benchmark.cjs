const assert=require('node:assert/strict');
require('../corpus.js');
require('../language.js');
const {predict,suggest}=StudioLanguage;
const test=require('../heldout.json');
const scores={one:0,three:0,inline:0,inlineFirst:0,offered:0};
let total=0;
for(const line of test){
  for(let i=1;i<line.length;i++){
    const history=line.slice(Math.max(0,i-3),i);
    const target=line[i];
    total++;
    if(predict(history,1).slice(0,3).includes(target))scores.one++;
    if(predict(history).slice(0,3).includes(target))scores.three++;
    const row=suggest('',history.join(' ')+' ');
    if(row.length)scores.offered++;
    if(row.includes(target))scores.inline++;
    if(row[0]===target)scores.inlineFirst++;
  }
}
console.log('HELDOUT',JSON.stringify({runs:test.length,total,...scores}));
assert.ok(total>10000);
assert.ok(scores.three>=scores.one);
assert.ok(scores.inline>0);
