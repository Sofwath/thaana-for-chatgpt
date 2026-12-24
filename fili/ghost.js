// Draw only new ink. The native editor keeps its text, selection and history.
globalThis.FiliGhost=(()=>{
  async function lookup(state){
    const raw=state.left.match(/(?:^|[\s(،,؟])([ހ-ޱ]{1,36}(?: [ހ-ޱ]{1,36}){0,7})$/u)?.[1];
    if(!raw)return null;
    const right=state.content.slice(state.offset).match(/^[ \t]+([ހ-ޱ]{1,36})(?![ހ-ޱ])/u)?.[1]||'';
    try {
      const result=await chrome.runtime.sendMessage({type:'FILI_PREDICT',mode:'ghost',raw,right});
      if(!result?.marks?.length)return null;
      state.ghost=result;
      state.prefix=raw;
      return result.value;
    } catch{return null;}
  }
  function draw(state){
    const {box,node,offset,prefix,ghost}=state;
    if(!ghost||node===box)return;
    const root=document.createElement('div');
    root.dataset.thaanaRoot='ghost';root.id='thaana-ghost';
    root.setAttribute('aria-hidden','true');
    root.style.cssText='position:fixed;pointer-events:none;inset:0;z-index:2147483645;user-select:none';
    const shadow=root.attachShadow({mode:'open'});
    const style=getComputedStyle(node.parentElement);
    const size=parseFloat(style.fontSize),side=Math.ceil(size*2.6);
    const ratio=Math.min(devicePixelRatio||1,3);
    const items=ghost.marks.map(({index,base,mark})=>{
      const range=document.createRange();
      range.setStart(node,offset-prefix.length+index);range.setEnd(node,offset-prefix.length+index+1);
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=Math.ceil(side*ratio);
      canvas.style.cssText='position:absolute;width:'+side+'px;height:'+side+'px;pointer-events:none;';
      const ctx=canvas.getContext('2d');
      ctx.scale(ratio,ratio);
      ctx.font=style.fontWeight+' '+size+'px '+style.fontFamily;
      ctx.textAlign='center';ctx.direction='rtl';
      const metrics=ctx.measureText(base);
      const baseline=(side+metrics.fontBoundingBoxAscent-metrics.fontBoundingBoxDescent)/2;
      ctx.fillStyle=matchMedia('(prefers-color-scheme: dark)').matches?'#42d8bb':'#008771';
      ctx.fillText(base+mark,side/2,baseline);
      ctx.globalCompositeOperation='destination-out';
      ctx.fillText(base,side/2,baseline);
      ctx.strokeStyle='#000';ctx.lineWidth=.8;ctx.strokeText(base,side/2,baseline);
      shadow.append(canvas);
      return {range,canvas};
    });
    document.documentElement.append(root);
    let prev='';
    function position(){
      if(!node.isConnected||node.data!==state.content){root.remove();return;}
      const rect=box.getBoundingClientRect();
      const key=[rect.x,rect.y,rect.width,rect.height,box.scrollTop,box.scrollLeft,innerWidth,innerHeight].join();
      if(prev===key)return;
      prev=key;
      for(const {range,canvas} of items){
        const r=range.getBoundingClientRect();
        canvas.hidden=!r.width||r.bottom<rect.top||r.top>rect.bottom||r.right<rect.left||r.left>rect.right;
        canvas.style.left=(r.left+(r.width-side)/2)+'px';
        canvas.style.top=(r.top+(r.height-side)/2)+'px';
      }
    }
    position();
    document.fonts.ready.then(()=>{if(root.isConnected){prev='';position();}});
    return {position,remove:()=>root.remove()};
  }
  return {lookup,draw};
})();
