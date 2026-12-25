import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {createReviewer} from '../lens/review.mjs';
const review=createReviewer(JSON.parse(gunzipSync(readFileSync('fili/model.json.gz'))));
function distance(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(const ch of a){
    const next=[row[0]+1];
    for(let j=0;j<b.length;j++)next.push(Math.min(row[j]+Number(ch!==b[j]),row[j+1]+1,next[j]+1));
    row=next;
  }
  return row[b.length];
}
const scores={};
for(const line of readFileSync(0,'utf8').trim().split('\n')){
  const [size,truth,raw,scaled]=JSON.parse(line);
  let proposed=scaled;
  for(const e of review(scaled).reverse())proposed=proposed.slice(0,e.start)+e.fix+proposed.slice(e.end);
  const s=scores[size]??={length:0,raw:0,scaled:0,proposed:0,improved:0,worse:0};
  s.length+=truth.length;
  for(const [k,v] of Object.entries({raw,scaled,proposed}))s[k]+=distance(truth,v);
  s.improved+=+(distance(truth,proposed)<distance(truth,scaled));
  s.worse+=+(distance(truth,proposed)>distance(truth,scaled));
}
console.log(scores);
