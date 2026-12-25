async function loadFili(url){
  const response=await fetch(url);
  if(!response.ok)throw new Error('Could not load Fili model ('+response.status+')');
  const data=new Uint8Array(await response.arrayBuffer());
  const stream=new Blob([data]).stream();
  const raw=(data[0]===31&&data[1]===139)?stream.pipeThrough(new DecompressionStream('gzip')):stream;
  return baseAPI.create(await new Response(raw).json());
}
