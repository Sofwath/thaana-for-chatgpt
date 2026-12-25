// Keyboard tables adapted from JTK 4.2.2. See JTK-LICENSE.md.
const keys='qwertyuiop[]\\asdfghjkl;\'zxcvbnm,./QWERTYUIOP{}|ASDFGHJKL:\"ZXCVBNM<>?()';
const layouts={	'phonetic': 'ްއެރތޔުިޮޕ][\\ަސދފގހޖކލ؛\'ޒ×ޗވބނމ،./ޤޢޭޜޓޠޫީޯ÷}{|ާށޑﷲޣޙޛޚޅ:\"ޡޘޝޥޞޏޟ><؟)(',
			'phonetic-hh': 'ޤަެރތޔުިޮޕ][\\އސދފގހޖކލ؛\'ޒޝްވބނމ،./ﷲާޭޜޓޠޫީޯޕ}{|ޢށޑޟޣޙޛޚޅ:\"ޡޘޗޥޞޏމ><؟)(',
			'typewriter': 'ޫޮާީޭގރމތހލ[]ިުްަެވއނކފﷲޒޑސޔޅދބށޓޯ×’“/:ޤޜޣޠޙ÷{}<>.،\"ޥޢޘޚޡ؛ޖޕޏޗޟޛޝ\\ޞ؟)('
			};
export const labels=Object.freeze(__LABELS__);
export function mapInput(text,layout='phonetic'){
  if(!Object.hasOwn(layouts,layout))throw new RangeError('Unknown keyboard layout');
  return Array.from(text,c=>{
    const index=keys.indexOf(c);
    return index<0?c:layouts[layout][index];
  }).join('');
}
export function bindInput(field,layout='phonetic'){
  if(!field.matches('textarea,input[type=text],input[type=search],input:not([type])'))throw new TypeError('Expected plain text field');
  mapInput('',layout);
  const old=[field.getAttribute('lang'),field.getAttribute('dir')];
  const view=field.ownerDocument.defaultView;
  const restore=()=>['lang','dir'].forEach((name,i)=>old[i]===null?field.removeAttribute(name):field.setAttribute(name,old[i]));
  function setLayout(next){
    if(next!==null)mapInput('',next);
    layout=next;
    if(next===null)restore();
    else {field.lang='dv';field.dir='rtl';}
  }
  function handle(event){
    if(!layout||field.disabled||field.readOnly||event.isComposing||event.defaultPrevented||!event.cancelable||
       event.inputType!=='insertText'||!event.data||event.data.length!==1)return;
    const data=mapInput(event.data,layout);
    if(data===event.data)return;
    const start=field.selectionStart,end=field.selectionEnd;
    event.preventDefault();
    if(field.maxLength>=0&&field.value.length-end+start+data.length>field.maxLength)return;
    field.setRangeText(data,start,end,'end');
    field.dispatchEvent(new view.InputEvent('input',{bubbles:true,inputType:'insertText',data}));
  }
  setLayout(layout);
  field.addEventListener('beforeinput',handle);
  return {setLayout,destroy(){field.removeEventListener('beforeinput',handle);restore();}};
}
const slots=s=>[...s.matchAll(/\{([a-zA-Z_]\w*)\}/g)].map(m=>m[1]).sort().join(',');
export function audit(source,target){
  const issues=[];
  for(const [key,value] of Object.entries(source)){
    if(!Object.hasOwn(target,key)||typeof target[key]!=='string'||!target[key].trim())issues.push({key,kind:'missing'});
    else if(slots(value)!==slots(target[key]))issues.push({key,kind:'placeholders'});
    else if(/[\u202a-\u202e\u2066-\u2069]/u.test(target[key]))issues.push({key,kind:'bidi'});
  }
  for(const key of Object.keys(target))if(!Object.hasOwn(source,key))issues.push({key,kind:'extra'});
  return issues;
}
export function translator(source,target=labels,locale='dv'){
  const dv=/^dv(?:-|$)/i.test(locale);
  const plural=new Intl.PluralRules(dv?'dv':'en');
  return function t(id,values={}){
    const suffix=typeof values.count==='number'?'.'+plural.select(values.count):'';
    const key=suffix&&Object.hasOwn(source,id+suffix)?id+suffix:id;
    if(!Object.hasOwn(source,key))return id;
    const template=dv&&Object.hasOwn(target,key)&&!audit({[key]:source[key]},{[key]:target[key]}).length?target[key]:source[key];
    return template.replace(/\{([a-zA-Z_]\w*)\}/g,(_,name)=>{
      if(!Object.hasOwn(values,name))throw new TypeError('Missing '+name);
      return '\u2068'+String(values[name]).replace(/[\u202a-\u202e\u2066-\u2069]/gu,'')+'\u2069';
    });
  };
}
const months='ޖެނުއަރީ ފެބްރުއަރީ މާރިޗު އޭޕްރީލް މެއި ޖޫން ޖުލައި އޮގަސްޓު ސެޕްޓެމްބަރު އޮކްޓޯބަރު ނޮވެމްބަރު ޑިސެމްބަރު'.split(' ');
export function formatDate(date){
  if(!(date instanceof Date)||!Number.isFinite(+date))throw new TypeError('Expected a valid Date');
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Indian/Maldives',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(date);
  const {day,month,year}=Object.fromEntries(parts.map(({type,value})=>[type,value]));
  return Number(day)+' '+months[Number(month)-1]+' '+year;
}
export function formatMVR(value){
  if(!Number.isFinite(value))throw new TypeError('Expected a number');
  return '\u2066'+value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u2069 ރުފިޔާ';
}

// JSON Pointer keeps literal dots, slashes and nested keys distinct.
function catalogPaths(root){
  const paths=new Map();
  function visit(node,path,depth){
    if(typeof node==='string' && depth){paths.set(path,node);return;}
    if(depth>64 || !node || typeof node!=='object' || Array.isArray(node) ||
       Object.prototype.toString.call(node)!=='[object Object]')
      throw new TypeError('Expected a message object or string at '+(path||'root'));
    for(const [key,value] of Object.entries(node)){
      const segment=key.replace(/~/g,'~0').replace(/\//g,'~1');
      visit(value,path+'/'+segment,depth+1);
    }
  }
  visit(root,'',0);
  return paths;
}
// Template, format, printf and ICU argument forms. An ICU message may use fewer
// plural branches in the translation, so its arguments are compared as a set.
const form=/\{\{\s*\w+\s*\}\}|\$\{\w+\}|\{\w*(?:![rsa])?(?::[^{}]*)?\}|\{\s*\w+\s*,\s*(?:plural|select|selectordinal|number|date|time)\b|%(?:\(\w+\))?(?:\d+\$)?[-+0#]*(?:\d+|\*)?(?:\.\d+)?(?:hh|h|ll|l|L|z|j|t|q)?[sdiuoxXfFeEgGcp@]|\$[A-Za-z_]\w*/g;
function tokens(text){
  const found=(text.replace(/%%/g,'').match(form)||[]).map(m=>m.replace(/\s/g,'')).sort();
  return JSON.stringify(/\{\s*\w+\s*,\s*(?:plural|select)/.test(text)?[...new Set(found)]:found);
}
export function inspectCatalog(source,target,previous){
  const en=catalogPaths(source),dv=catalogPaths(target);
  const old=previous===undefined?null:catalogPaths(previous);
  const issues=[];
  let clean=0;
  for(const [path,text] of en){
    const value=dv.get(path);
    const before=issues.length;
    if(!value?.trim())issues.push({path,kind:'missing'});
    else {
      if(old?.has(path)&&old.get(path)!==text)issues.push({path,kind:'changed'});
      if(tokens(text)!==tokens(value))issues.push({path,kind:'placeholders'});
      if(/[\u202a-\u202e\u2066-\u2069]/u.test(value))issues.push({path,kind:'bidi'});
      if(/(?<![ހ-ޥޱ])[ަ-ް]/u.test(value))issues.push({path,kind:'mark'});
    }
    if(issues.length===before)clean++;
  }
  for(const path of dv.keys())if(!en.has(path))issues.push({path,kind:'extra'});
  return {total:en.size,clean,issues};
}

// Read-only layout diagnostics. Run after fonts and layout settle.
export function inspectRTL(root){
  const findings=[];
  const view=root.ownerDocument.defaultView;
  for(const element of [root,...root.querySelectorAll('*')]){
    const style=view.getComputedStyle(element);
    if(style.display==='none'||style.visibility==='hidden')continue;
    const direct=Array.from(element.childNodes).some(n=>n.nodeType===3&&/[ހ-ޱ]/u.test(n.data));
    if(direct&&style.direction!=='rtl')findings.push({element,kind:'direction'});
    if(direct&&style.textAlign==='left')findings.push({element,kind:'alignment'});
    if(element.clientWidth>0&&element.scrollWidth>element.clientWidth+1&&
       ['clip','hidden'].includes(style.overflowX))findings.push({element,kind:'clipping'});
  }
  return findings;
}
