export type Personal=Readonly<Record<string,string>>;
export interface Span {raw:string; start:number; end:number}
export interface Token extends Span {type:'thaana'|'word'|'number'|'space'|'symbol'}
export interface Validation extends Span {kind:'orphan'|'extra-mark'|'bidi-control'}
export interface Edit extends Span {fix:string}
export interface Issue extends Span {
  kind:'orphan'|'repeat'|'double'|'marks'|'missing'|'tense'|'person'|'question'|'register';
  fix:string|null;
}
export interface ScriptResult {value:string; warnings:string[]}
export interface Cue {start:number;end:number;text:string}
export interface Preview {raw:string;value:string;label:string;auto?:boolean}
export interface Ghost {value:string;current:string;marks:{index:number;base:string;mark:string}[]}
export interface Reading extends Span {options:string[];pick:string;reason:string;evidence:number;share:number}
export type FiliModel=[string[],number[],number[],number[],number[]];
export interface Unicode {
  hasThaana(text:string):boolean;
  stripFili(text:string):string;
  normalizeDigits(text:string):string;
  searchKey(text:string):string;
  direction(text:string):'rtl'|'ltr'|'auto';
  isolate(text:string):string;
  tokenize(text:string):Token[];
  graphemes(text:string):string[];
  validate(text:string):Validation[];
  applyEdits(text:string,edits:readonly Edit[]):string;
}
export interface Basic extends Unicode {
  findAtolls(query?:string):{code:string,dvCode:string|null,name:string,dv:string,official:string,officialDv:string,iso:string}[];
  findIslands(query?:string,atoll?:string):{code:string,atoll:string,name:string|null,dv:string|null,category:string,capital:boolean}[];
  adminTerms(query?:string):[string,string][];
  recoverLegacy(text:string,order:"logical"|"visual"):ScriptResult;
  morphology(word:string):{stem:string,suffix:string,role:string}[];
  reviewSentence(text:string):(Issue | (Edit & {kind:"spacing"}))[];
  create(model:FiliModel):Toolkit;
  detectScript(text:string):'thaana'|'mixed'|'latin'|'other';
  keyboardText(text:string):string;
  transliterate(text:string,personal?:Personal):string;
  toLatin(text:string):string;
  toDives(text:string):ScriptResult;
  fromDives(text:string):ScriptResult;
  spellcheck(text:string,formal?:boolean):Issue[];
  searchPlaces(query?:string):[string,string][];
  numberToWords(value:number|string):string;
  amountToWords(text:string):string;
  mapKey(key:string,shift?:boolean):string|null;
  suggest(prefix:string,left?:string,personal?:Personal):string[];
  nextWords(text:string):string[];
  preview(text:string,personal?:Personal):Preview|null;
  normalizeSpeech(text:string):string;
  splitSpeech(text:string,limit?:number):string[];
  parseCaptions(text:string):Cue[];
  formatCaptions(rows:readonly Cue[],format:'srt'|'vtt'):string;
  glossary(labels?:Personal):(text:string,target:'dv'|'en'|'latin')=>string;
}
export interface Toolkit extends Basic {
  restoreFili(text:string):string;
  predictMarks(text:string,right?:string):Ghost|null;
  candidates(word:string):string[];
  reviewFili(text:string,explore?:boolean):Reading[];
  known(word:string):boolean;
}
