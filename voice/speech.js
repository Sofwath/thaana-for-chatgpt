'use strict';
globalThis.ThaanaSpeech=(()=>{
  const numbers='ސުން އެއް ދޭއް ތިން ހަތަރު ފަސް ހަ ހަތް އަށް ނުވަ ދިހަ އެގާރަ ބާރަ ތޭރަ ސާދަ ފަނަރަ ސޯޅަ ސަތާރަ އަށާރަ ނަވާރަ ވިހި އެކާވީސް ބާވީސް ތޭވީސް ސައުވީސް ފަންސަވީސް ސައްބީސް ހަތާވީސް އަށާވީސް ނަވާވީސް ތިރީސް އެކަތިރީސް'.split(' ');
  const tens=['','','','ތިރީސް','ސާޅީސް','ފަންސާސް','ފަސްދޮޅަސް','ހަތްދިހަ','އަށްޑިހަ','ނުވަދިހަ'];
  const months='ޖެނުއަރީ ފެބްރުއަރީ މާރިޗު އޭޕްރީލު މެއި ޖޫން ޖުލައި އޮގަސްޓު ސެޕްޓެމްބަރު އޮކްޓޯބަރު ނޮވެމްބަރު ޑިސެމްބަރު'.split(' ');
  const digits=s=>Array.from(s,c=>numbers[+c]).join(' ');
  function number(s){
    if(/^0\d/.test(s)||s.length>6)return digits(s);
    const n=Number(s);
    if(n<32)return numbers[n];
    if(n<100)return n%10?tens[Math.floor(n/10)]+' އަދި '+numbers[n%10]:tens[n/10];
    const scale=n>=1000?1000:100, count=Math.floor(n/scale);
    const prefix=count===1?'':count===2?'ދެ':number(String(count))+' ';
    return prefix+(scale===1000?'ހާސް':'ސަތޭކަ')+(n%scale?' '+number(String(n%scale)):'');
  }
  function date(raw,y,m,d){
    const check=new Date(Date.UTC(+y,+m-1,+d));
    if(check.getUTCFullYear()!==+y||check.getUTCMonth()!==+m-1||check.getUTCDate()!==+d)return raw;
    return number(y)+' ވަނަ އަހަރުގެ '+months[m-1]+' '+numbers[+d]+' ވަނަ ދުވަސް';
  }
  function normalize(raw){
    return raw.normalize('NFC').replace(/https?:\/\/\S+/gi,' ')
      .replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15))
      .replace(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g,date)
      .replace(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})\b/g,(s,d,m,y)=>date(s,y,m,d))
      .replace(/\b\d{1,3}(?:,\d{3})+\b/g,s=>s.replaceAll(',',''))
      .replace(/(^|\s)-(\d)/g,'$1މައިނަސް $2')
      .replace(/(\d+)(?:\.(\d+))?(%?)/g,(_,n,f,p)=>' '+number(n)+(f?' ޕޮއިންޓް '+digits(f):'')+(p?' އިންސައްތަ':'')+' ')
      .replace(/ޱ/g,'ނ').replace(/ޥ/g,'ވ')
      .replace(/[^ހ-ޤަ-ް.!؟?،,\n]/gu,' ').replace(/ +/g,' ').trim();
  }
  function split(raw,limit=112){
    const result=[];
    for(const line of normalize(raw).split(/[.!؟?\n]+/)){
      let rest=line.replace(/[،,]/g,' ').replace(/ +/g,' ').trim();
      while(rest.length>limit){
        let pos=rest.lastIndexOf(' ',limit);
        if(pos<limit/3){pos=limit;while(pos>1&&/[ަ-ް]/.test(rest[pos]))pos--;}
        result.push(rest.slice(0,pos).trim());rest=rest.slice(pos).trim();
      }
      if(rest)result.push(rest);
    }
    return result.filter(s=>/[ހ-ޤ]/.test(s));
  }
  // Signed little-endian PCM, 16 kHz mono. Use a single header for a whole document.
  function wav(parts){
    const bytes=parts.reduce((n,p)=>n+p.byteLength,0);
    const header=new DataView(new ArrayBuffer(44));
    const tag=(offset,s)=>[...s].forEach((c,i)=>header.setUint8(offset+i,c.charCodeAt(0)));
    tag(0,'RIFF');tag(8,'WAVEfmt ');tag(36,'data');
    for(const [i,n] of [[4,bytes+36],[16,16],[24,16000],[28,32000],[40,bytes]])header.setUint32(i,n,true);
    for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])header.setUint16(i,n,true);
    return new Blob([header,...parts],{type:'audio/wav'});
  }
  return {normalize,split,wav};
})();
