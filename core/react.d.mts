import type {ReactElement} from 'react';
type Mode='keyboard'|'latin';
export declare function useThaana(value:string,mode?:Mode):{preview:string; composing:boolean; onCompositionStart():void; onCompositionEnd():void};
export declare function ThaanaEditor(props:{value:string; onChange:(value:string)=>void;mode?:Mode;label?:string}):ReactElement;
