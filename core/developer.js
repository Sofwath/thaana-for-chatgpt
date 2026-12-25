// Facade for the standalone package. The extension keeps its independent scripts.
function withFili(model){
  if(!Array.isArray(model)||model.length!==5||!model.every(Array.isArray))throw new TypeError('Expected the bundled Fili model');
  const engine=createFili(model);
  return Object.freeze({...baseAPI,
    restoreFili:text=>restoreText(engine,text),
    predictMarks:(text,right='')=>ThaanaCore.ghost(engine,text,right),
    candidates:word=>engine.candidates(word),
    reviewFili:(text,explore=false)=>engine.review(text,explore),
    known:word=>engine.known(word)
  });
}
const baseAPI=Object.freeze({...Thaana,...unicode,
  ...extras,
  create:withFili,
  suggest:StudioLanguage.suggest,
  nextWords:text=>StudioLanguage.predict(text.trim().split(/\s+/u).slice(-3)),
  preview:(text,personal={})=>SmartLatin.preview(text,personal),
  mapKey:(key,shift=false)=>ThaanaKeyboard.mapEvent({key,shiftKey:shift}),
  amountToWords:SmartLatin.amount,
  normalizeSpeech:ThaanaSpeech.normalize,
  splitSpeech:(text,limit=112)=>{
    if(!Number.isSafeInteger(limit)||limit<2)throw new RangeError('Expected a chunk limit of at least two');
    return ThaanaSpeech.split(text,limit);
  },
  parseCaptions:ThaanaMedia.parse,
  formatCaptions:(rows,format)=>{
    if(!['srt','vtt'].includes(format))throw new TypeError('Expected srt or vtt');
    return ThaanaMedia.format(rows,format);
  },
  glossary:ThaanaCore.glossary
});
