import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

const client = new Client({name:'thaana-interop',version:'1.0.0'});
const transport=new StdioClientTransport({command:process.argv[2]||'thaana-mcp'});
const start=performance.now();
await client.connect(transport);
try {
 const {tools}=await client.listTools();
 assert.equal(tools.length,25);
 console.log('Discovery ms',Math.round(performance.now()-start));
 const calls=[
   ['convert_text',{text:'divehi',mode:'phonetic'},r=>r.text==='ދިވެހި'],
   ['review_fili',{text:'ދިވހި'},r=>r.findings[0].pick==='ދިވެހި'],
   ['validate_localization',{source:{hello:'Hello {name}'},target:{hello:'ސަލާމް {name}'}},r=>r.passed],
   ['evaluate',{reference:'ތާނަ',prediction:'ތނަ'},r=>r.cer===0.25]
 ];
 for(const [name,args,verify] of calls){
   const times=[];
   for(let i=0;i<7;i++){
     const t=performance.now();
     const result=await client.callTool({name,arguments:args});
     times.push(performance.now()-t);
     assert.ok(!result.isError&&verify(result.structuredContent),name);
   }
   console.log(name,'median ms',times.sort((a,b)=>a-b)[3].toFixed(2));
 }
}finally{await client.close();}
