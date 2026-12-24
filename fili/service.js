// One lazy, in-memory model per extension worker. Only neighboring words cross
// the content-script boundary. Never persist drafts or call a remote service.
(() => {
  let pending;
  async function load() {
    const response = await fetch(chrome.runtime.getURL('fili/model.json.gz'));
    if (!response.ok) throw Error('Missing Fili data');
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    return createFili(await new Response(stream).json());
  }
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type !== 'FILI_PREDICT' || sender.id !== chrome.runtime.id ||
        !sender.tab || !/^https:\/\/(?:chatgpt\.com|chat\.openai\.com)\//.test(sender.url)) return false;
    const {mode, left, raw, right} = message;
    if(mode==='ghost'){
      if(typeof raw!=='string'||raw.length>295||typeof right!=='string'||right.length>36)return false;
      pending ??= load().catch(error=>{pending=null;throw error;});
      pending.then(engine=>reply(ThaanaCore.ghost(engine,raw,right))).catch(()=>reply(null));
      return true;
    }
    if (!['smart','fast'].includes(mode) || !raw ||
        ![left,raw,right].every(w => typeof w === 'string' && /^[ހ-ޱ]{0,36}$/u.test(w))) return false;
    pending ??= load().catch(error => { pending = null; throw error; });
    pending.then(engine => {
      const deduped=raw.replace(/([ަ-ް])\1+/gu,'$1');
      if(deduped!==raw && engine.known(deduped)){
        reply({pick:deduped});
        return;
      }
      if(message.pair===true && mode==='fast' && !right){
        const both=engine.pair(left,raw);
        if(both){reply({both});return;}
      }
      const result = engine.predict(raw,left,right,mode === 'fast');
      const pick = result?.pick;
      const allowed = pick && (mode === 'fast' || pick.length === raw.length + 1);
      reply(allowed ? {pick} : {});
    }).catch(() => reply({unavailable:true}));
    return true;
  });
})();
