export declare function transcribe(samples:Float32Array):Promise<string>;
export declare function voiceStatus():Promise<boolean>;
export declare function installVoice(progress?:(percent:number)=>void):Promise<void>;
export declare function removeVoice():Promise<void>;
export declare function speak(text:string):Promise<Int16Array>;
export declare function recognize(image:Blob|HTMLCanvasElement,language?:'div'|'eng'|'div+eng'|'eng+div'|'ara'|'tam'|'sin',oneLine?:boolean):Promise<{text:string;confidence:number;tsv:string;lines:{bbox:{x0:number;y0:number;x1:number;y1:number};text:string;confidence:number}[]}>;
export declare function recognizePDF(file:Blob,language?:Parameters<typeof recognize>[1],progress?:(page:number,total:number)=>void,signal?:AbortSignal):Promise<string>;
