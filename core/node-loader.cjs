const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
let instance;
function ready(){
  return instance??=baseAPI.create(JSON.parse(gunzipSync(readFileSync(__dirname+'/fili/model.json.gz'))));
}
const toolkit={...baseAPI};
for(const name of ['restoreFili','predictMarks','candidates','reviewFili','known']){
  toolkit[name]=(...args)=>ready()[name](...args);
}
module.exports=Object.freeze(toolkit);
