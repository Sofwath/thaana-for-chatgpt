#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const t=require('./index.cjs');
const commands={latin:t.toLatin,thaana:t.transliterate,fili:t.restoreFili,check:t.spellcheck,
  script:t.detectScript,keys:t.keyboardText,amount:t.amountToWords,places:t.searchPlaces,
  tokens:t.tokenize,validate:t.validate,dives:t.toDives,modern:t.fromDives};
const [op,...parts]=process.argv.slice(2);
if(!Object.hasOwn(commands,op)||typeof commands[op]!=='function'){
  console.error('Usage: thaana <'+Object.keys(commands).filter(k=>typeof commands[k]==='function').join('|')+'> [text] (or pipe UTF-8 on stdin)');
  if(op!=='--help')process.exitCode=2;
}else{
  const input=parts.length?parts.join(' '):fs.readFileSync(0,'utf8').replace(/\r?\n$/,'');
  const out=commands[op](input);
  console.log(typeof out==='string'?out:JSON.stringify(out,null,2));
}
