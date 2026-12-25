const {JSDOM}=require('jsdom'),assert=require('node:assert/strict');
const {window:w}=new JSDOM(require('fs').readFileSync('build/Thaana-Handbook-RC4.html','utf8'),{
  runScripts:'dangerously',beforeParse(w){Object.assign(w,{Blob,Response,DecompressionStream})}
});
(async()=>{
 const d=w.document;
 for(const b of d.querySelectorAll('#actions button')){
   d.querySelector('#result').textContent='';
   b.click();
   for(let i=0;i<100&&!d.querySelector('#result').textContent;i++)await new Promise(r=>setTimeout(r,50));
   const out=d.querySelector('#result').textContent;
   assert.ok(out.length>0&&!out.includes('not defined'),b.textContent);
   if(['Smart Fili','Phonetic'].includes(b.textContent))assert.equal(out,'ދިވެހި ރާއްޖެ');
 }
 assert.equal(d.querySelectorAll('#actions button').length,10);
 const input=d.querySelector('#search');input.value='findIslands';input.oninput();
 assert.equal(d.querySelectorAll('#api tbody tr:not([hidden])').length,1);
 const list=d.getElementById("labelList"),field=d.getElementById("translation");
 assert.equal(list.options.length,250);
 d.getElementById("accept").click();
 assert.match(d.getElementById("progress").textContent,/1 of 250/);
 d.getElementById("previous").click();field.value="{unknown}";field.oninput();
 d.getElementById("accept").click();assert.match(d.getElementById("progress").textContent,/Check missing/);
 w.close();
})();
