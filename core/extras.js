const extras=(()=>{
const locationKey=s=>searchKey(s).normalize('NFD').replace(/\p{M}/gu,'');
const matchesPlace=q=>row=>row.some(field=>field&&locationKey(field).includes(q));
function findAtolls(query=''){
  return register.atolls.filter(matchesPlace(locationKey(query))).map(
    ([code,dvCode,name,dv,official,officialDv,iso])=>({code,dvCode,name,dv,official,officialDv,iso}));
}
function findIslands(query='',atoll=''){
  const matches=matchesPlace(locationKey(query)),filter=atoll.trim().toUpperCase();
  return register.islands.filter(([code,area,name,dv])=>
    (!filter||area.toUpperCase()===filter)&&matches([code,name,dv])).map(
    ([code,atoll,name,dv,category,capital])=>({code,atoll,name,dv,category,capital}));
}
function adminTerms(query=''){
  return [['island','ރަށް'],['atoll','އަތޮޅު'],['city','ސިޓީ'],['council','ކައުންސިލް'],
    ['island council','ރަށު ކައުންސިލް'],['atoll council','އަތޮޅު ކައުންސިލް'],['city council','ސިޓީ ކައުންސިލް'],
    ['ministry','މިނިސްޓްރީ'],['government','ސަރުކާރު'],['capital','ވެރިރަށް'],
    ['region','ސަރަޙައްދު'],['office','އޮފީސް'],['address','އެޑްރެސް'],['law','ގާނޫނު'],
    ['regulation','ގަވާއިދު'],['notice','އިޢުލާން']].filter(matchesPlace(locationKey(query)));
}
function recoverLegacy(text,order){
  if(!['logical','visual'].includes(order))throw new TypeError('Choose logical or visual order');
  if(/[^\x20-\x7e\t\r\n]/u.test(text))throw new TypeError('Select an ASCII phonetic run only');
  const value=text.replace(/[^\r\n]+/g,line=>{
    const raw=order==='visual'?line.match(/\d+(?:[.,]\d+)*|./g).reverse().join(''):line;
    return raw.replace(/[a-z?,;]/gi,key=>baseAPI.mapKey(key,key!==key.toLowerCase())??key);
  });
  return {value,warnings:validate(value).map(x=>x.kind+'@'+x.start)};
}
function morphology(word){
  if(!/^[ހ-ޱ]+$/u.test(word))return [];
  const out=[];
  for(const [suffix,role] of [['ތަކުގެ','plural-possessive'],['ތަކަށް','plural-goal'],['ތަކުން','plural-source'],
    ['ތައް','plural'],['ގައި','locative'],['އަށް','goal'],['ގެ','possessive'],['ކޮށް','adverbial'],['ވެސް','also']]){
    if(!word.endsWith(suffix))continue;
    const stem=word.slice(0,-suffix.length);
    if(stripFili(stem).length>=2)out.push({stem,suffix,role});
  }
  return out;
}
function reviewSentence(text){
  const issues=baseAPI.spellcheck(text).map(x=>({...x}));
  for(const m of text.matchAll(/([ހ-ޱ]+)[ \t]+(ތަކުގެ|ތަކަށް|ތައް|ގެ|ގައި)(?![ހ-ޱ])/gu)){
    const fix=m[1]+m[2];
    if(morphology(fix).length)issues.push({kind:'spacing',start:m.index,end:m.index+m[0].length,raw:m[0],fix});
  }
  return issues.sort((a,b)=>a.start-b.start);
}
return {findAtolls,findIslands,adminTerms,recoverLegacy,morphology,reviewSentence};})();
