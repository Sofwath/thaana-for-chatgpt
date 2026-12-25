import basic, {loadFili} from '../browser.mjs';
const $ = id => document.getElementById(id);
const examples = {
  transliterate:'dhivehi raajje', restoreFili:'ދވހ ރއޖ', spellcheck:'ދިވހި',
  toLatin:'ދިވެހި', suggest:'ދިވެ', amountToWords:'MVR 500.25', searchPlaces:'ވދ',
  keyboardText:'divehi', tokenize:'މިއަދު Zoom 10', toDives:'ތާނަ'
};
let selected, model, revision=0;
async function run(){
  const id=++revision, input=$('input').value, full=selected==='restoreFili';
  $('label').textContent=selected+'()';
  $('code').textContent="import basic, {loadFili} from '../browser.mjs';\n"+
    (full?"const t = await loadFili('../fili/model.json.gz');\n":"const t = basic;\n")+
    't.'+selected+'('+JSON.stringify(input)+')';
  $('hint').textContent=full?'The model is loaded once from this folder.':'No text is sent to a server.';
  try{
    $('result').textContent='Loading…';
    const t=full?await(model??=loadFili('../fili/model.json.gz')):basic;
    if(id!==revision)return;
    const value=t[selected](input);
    $('result').textContent=typeof value==='string'?value:JSON.stringify(value,null,2);
  }catch(e){model=null;if(id===revision)$('result').textContent=e.message;}
}
for(const [fn,value] of Object.entries(examples)){
  const button=document.createElement('button');
  button.textContent=fn;
  button.onclick=()=>{
    selected=fn;
    for(const b of $('buttons').children)b.setAttribute('aria-pressed',String(b===button));
    $('input').value=value;run();
  };
  $('buttons').append(button);
}
$('input').oninput=run;
$('buttons').firstElementChild.click();
