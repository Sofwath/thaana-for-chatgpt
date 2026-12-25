export declare function transcribe(samples:Float32Array):Promise<string>;
export declare function voiceStatus():Promise<boolean>;
export declare function installVoice(progress?:(percent:number)=>void):Promise<void>;
export declare function removeVoice():Promise<void>;
export declare function speak(text:string):Promise<Int16Array>;
export declare function recognize(image:Blob|HTMLCanvasElement,language?:'div'|'eng'|'div+eng'|'eng+div'|'ara'|'tam'|'sin'|'dvhand',oneLine?:boolean):Promise<{text:string;confidence:number;tsv:string;cells:string[][];fields:{label:string;value:string;bbox:{x0:number;y0:number;x1:number;y1:number}}[];lines:{bbox:{x0:number;y0:number;x1:number;y1:number};text:string;confidence:number}[]}>;
export declare function recognizePDF(file:Blob,language?:Parameters<typeof recognize>[1],progress?:(page:number,total:number)=>void,signal?:AbortSignal):Promise<string>;
export interface TimedWord { text:string;start:number;end:number }
export declare function transcribeTimed(samples:Float32Array):Promise<{text:string;words:TimedWord[]}>;
export declare function transcribeTracks(tracks:{speaker:string;samples:Float32Array}[]):Promise<(TimedWord & {speaker:string})[]>;
export type DocumentPage=Omit<Awaited<ReturnType<typeof recognize>>,'confidence'> & {page:number;width:number;height:number};
export declare function analyzePDF(...args:Parameters<typeof recognizePDF>):Promise<DocumentPage[]>;
