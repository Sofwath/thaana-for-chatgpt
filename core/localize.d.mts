type Layout='typewriter'|'phonetic'|'phonetic-hh';
type Messages=Readonly<Record<string,string>>;
export declare const labels:Messages;
export declare function mapInput(text:string,layout?:Layout):string;
export declare function bindInput(field:HTMLInputElement|HTMLTextAreaElement,layout?:Layout):{setLayout(next:Layout|null):void;destroy():void};
export declare function audit(source:Messages,target:Messages):{key:string;kind:'missing'|'extra'|'bidi'|'placeholders'}[];
export declare function translator(source:Messages,target?:Messages,locale?:string):(id:string,values?:Record<string,string|number>)=>string;
export declare function formatMVR(value:number):string;
export declare function formatDate(date:Date):string;
