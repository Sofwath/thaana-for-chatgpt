import type {Catalog} from './localize.mjs';
export declare function readYAML(text:string):Catalog;
export declare function compileMessage(pattern:string,locale?:string):(values?:Record<string,string|number|Date>)=>string;
export declare function auditICU(source:Catalog,target:Catalog):Array<{path:string;kind:'missing'|'extra'|'source-syntax'|'target-syntax'|'arguments'|'bidi'}>;
