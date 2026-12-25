type Layout='typewriter'|'phonetic'|'phonetic-hh';
type Messages=Readonly<Record<string,string>>;
export declare const labels:Messages;
export declare function mapInput(text:string,layout?:Layout):string;
export declare function bindInput(field:HTMLInputElement|HTMLTextAreaElement,layout?:Layout):{setLayout(next:Layout|null):void;destroy():void};
export declare function audit(source:Messages,target:Messages):{key:string;kind:'missing'|'extra'|'bidi'|'placeholders'}[];
export declare function translator(source:Messages,target?:Messages,locale?:string):(id:string,values?:Record<string,string|number>)=>string;
export declare function formatMVR(value:number):string;
export declare function formatDate(date:Date):string;
export interface Catalog { readonly [key:string]: string | Catalog }
export interface CatalogIssue {
  path:string;
  kind:'missing'|'extra'|'changed'|'placeholders'|'bidi'|'mark';
}
export declare function inspectCatalog(source:Catalog,target:Catalog,previous?:Catalog):{
  total:number; clean:number; issues:CatalogIssue[];
};
export declare function inspectRTL(root:Element):Array<{element:Element;kind:'direction'|'alignment'|'clipping'}>;
