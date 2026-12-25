import type {Span,Issue,Basic} from './browser.mjs';
export type Finding=Issue|(Span & {kind:'term'|'spacing'|'mixed';fix:string|null});
export declare function reviewDraft(text:string,options?:{formal?:boolean;terms?:Readonly<Record<string,string>>}):{
  issues:Finding[];words:Array<Span & {analyses:ReturnType<Basic['morphology']>}>
};
export declare function applyReviewed(text:string,approved:readonly Finding[]):string;
