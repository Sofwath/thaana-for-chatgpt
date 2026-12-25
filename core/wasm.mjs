export async function createStripper(){
  const bytes=Uint8Array.from(atob('AGFzbQEAAAABBgFgAX8BfwMCAQAFAwEAAQcSAgZtZW1vcnkCAAVzdHJpcAAACj8BPQEDfwJAA0AgASAATw0BIAEvAQAhAyADQaYPa0EKSwRAIAIgAzsBACACQQJqIQILIAFBAmohAQwACwsgAgs='),c=>c.charCodeAt(0));
  const {instance}=await WebAssembly.instantiate(bytes);
  const {memory,strip}=instance.exports;
  return text=>{
    if(typeof text!=='string')throw new TypeError('Expected string');
    const pages=Math.ceil((text.length*2-memory.buffer.byteLength)/65536);
    if(pages>0)memory.grow(pages);
    const view=new DataView(memory.buffer);
    for(let i=0;i<text.length;i++)view.setUint16(2*i,text.charCodeAt(i),true);
    const size=strip(text.length*2);
    let output='';
    for(let i=0;i<size;i+=2)output+=String.fromCharCode(view.getUint16(i,true));
    return output;
  };
}
