// Produce a private prediction key. Only blank packets should go to reviewers.
const t=require(require('node:path').resolve(process.argv[2]));
const fs=require('node:fs');
const rows=[];
for(const word of ['dhivehi','raajje','thaana','salaam','kandu','mas','dhoani','ދިވެހި','ދޯނި']){
  const latin=!t.hasThaana(word);
  rows.push({id:'d'+rows.length,kind:'dictionary',input:word,context:latin?'Write in Thaana':'Write in Latin',prediction:latin?t.transliterate(word):t.toLatin(word)});
}
for(const input of ['ރަށު ގެ','ރަށުގެ','ދިވެހި ރާއްޖެ','ދިވެހި ދިވެހި','ގޭ ގައި','އަހަރެން ދަނީ.']){
  let prediction=input,end=input.length;
  for(const issue of t.reviewSentence(input).reverse()){
    if(issue.fix!=null&&issue.end<=end&&input.slice(issue.start,issue.end)===issue.raw){
      prediction=prediction.slice(0,issue.start)+issue.fix+prediction.slice(issue.end);
      end=issue.start;
    }
  }
  rows.push({id:'g'+rows.length,kind:'grammar',context:'Correct only errors. Repeat unchanged if acceptable.',input,prediction});
}
for(const [input,prediction] of t.adminTerms()){
  rows.push({id:'a'+rows.length,kind:'dictionary',context:'Translate the administrative label to Dhivehi',input,prediction});
}
fs.writeFileSync(process.argv[3],JSON.stringify(rows,null,2),{flag:'wx'});
