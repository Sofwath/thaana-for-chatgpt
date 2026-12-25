const api=require(require('path').resolve(process.argv[2]));
const lines=require('readline').createInterface({input:process.stdin});
(async()=>{
  const scores={};
  for await(const line of lines){
    const words=JSON.parse(line),plain=words.map(api.stripFili);
    if(plain.join(' ').match(/ހކރ ދވހ|ދވހ ރއޖ/))continue;
    for(const mode of ['bare','one','intact']){
      const s=scores[mode]??={n:0,correct:0,changed:0,successful:0};
      const input=mode==='bare'?plain:mode==='one'?words.map(w=>w.replace(/[ަ-ް]/u,'')):words;
      const out=api.restoreFili(input.join(' ')).split(' ');
      if(out.length!==words.length)throw Error('token alignment');
      words.forEach((word,i)=>{
        if(!/^(?:[ހ-ޥޱ][ަ-ް]){2,}$/u.test(word))return;
        s.n++;s.correct+=+(out[i]===word);
        if(out[i]!==input[i]){s.changed++;s.successful+=+(out[i]===word);}
      });
    }
  }
  console.log(JSON.stringify(scores));
})();
