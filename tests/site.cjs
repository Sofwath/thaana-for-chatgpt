const {JSDOM}=require('jsdom'),assert=require('node:assert/strict');
const {window:w}=new JSDOM(require('fs').readFileSync('build/Thaana-Handbook-v1.0.0.html','utf8').replace('const modes=[','window.checkRTL=inspectRTL;const modes=['),{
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
 const byId=id=>d.getElementById(id);
 const check=()=>byId('checkJSON').click();
 assert.match(byId('catalogRows').textContent,/placeholders/);
 byId('sourceJSON').value='{"a/b":{"~name":"Hello {name}"},"a.b":"ok","x":"missing"}';
 byId('targetJSON').value='{"a/b":{"~name":"ސަލާމް {name}"},"a.b":"ok","extra":"extra"}';
 byId('previousJSON').value='{"a/b":{"~name":"Hi {name}"}}';
 check();
 assert.match(byId('checkStatus').textContent,/1 of 3.*3 issues/);
 assert.equal(byId('catalogRows').rows[0].cells[0].textContent,'/a~1b/~0name');
 assert.match(byId('catalogRows').textContent,/Source changed/);
 byId('targetJSON').oninput();
 assert.ok(byId('saveJSON').disabled);
 byId('targetJSON').value='{';
 check();
 assert.match(byId('checkStatus').textContent,/Invalid Dhivehi/);
 assert.equal(byId('catalogRows').rows.length,0);
 byId('targetJSON').value='[]';
 check();
 assert.match(byId('checkStatus').textContent,/Expected/);
 const rtl=d.createElement('p');
 rtl.textContent='ދިވެހި';
 rtl.style.cssText='direction:ltr;text-align:left;overflow-x:hidden';
 Object.defineProperties(rtl,{clientWidth:{value:30},scrollWidth:{value:50}});
 d.body.append(rtl);
 assert.deepEqual(Array.from(w.checkRTL(rtl),x=>x.kind),['direction','alignment','clipping']);
 rtl.remove();
 w.close();
})();
