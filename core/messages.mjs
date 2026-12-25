// Optional dependencies live behind this subpath so ordinary keyboard users pay no cost.
import {IntlMessageFormat} from 'intl-messageformat';
import {isMap,isScalar,parseDocument} from 'yaml';

export function readYAML(text){
  const doc=parseDocument(text,{schema:'core',uniqueKeys:false});
  if(doc.errors.length || doc.warnings.length)throw SyntaxError('Invalid YAML or unsupported tag');
  // The parser's duplicate check scans all prior keys. Check each mapping
  // once, before conversion could collapse duplicate keys or expand aliases.
  function convert(node,depth){
    if(depth>64)throw RangeError('Catalog too deep');
    if(depth && isScalar(node) && typeof node.value==='string')return node.value;
    if(!isMap(node))throw TypeError('Expected a mapping or quoted string');
    const entries=new Map();
    for(const {key,value} of node.items){
      if(!isScalar(key)||typeof key.value!=='string')throw TypeError('Expected string key');
      if(entries.has(key.value))throw SyntaxError('Duplicate YAML key');
      entries.set(key.value,convert(value,depth+1));
    }
    return Object.fromEntries(entries);
  }
  return convert(doc.contents,0);
}
export function compileMessage(pattern,locale='dv'){
  if(typeof pattern!=='string')throw TypeError('Expected a message string');
  const message=new IntlMessageFormat(pattern,locale,undefined,{ignoreTag:true});
  return (values={})=>{
    const args=Object.create(null);
    for(const [key,value] of Object.entries(values)){
      if(typeof value!=='string'&&!Number.isFinite(value)&&!(value instanceof Date))
        throw TypeError('Expected text, a number or a date');
      args[key]=value;
    }
    return String(message.format(args));
  };
}
function signature(pattern){
  const result=[];
  function walk(nodes,path){
    for(const n of nodes){
      if(n.type===0 || n.type===7)continue;
      const token=[...path,n.value,n.type,n.pluralType,n.offset];
      result.push(JSON.stringify(token));
      if(n.options){
        for(const [key,branch] of Object.entries(n.options)){
          const route=[...token,key];
          result.push(JSON.stringify(route));
          walk(branch.value,route);
        }
      }
    }
  }
  walk(new IntlMessageFormat(pattern,'en',undefined,{ignoreTag:true}).getAst(),[]);
  return result.sort();
}
// Strict parity is intentional for aligned catalogs, including explicit numeric selectors.
export function auditICU(source,target){
  const issues=[];
  function walk(a,b,path,depth){
    if(depth>64)throw RangeError('Catalog too deep');
    if(typeof a==='string'){
      if(typeof b!=='string'||!b.trim()){issues.push({path,kind:'missing'});return;}
      let left,right;
      try{left=signature(a);}catch{issues.push({path,kind:'source-syntax'});return;}
      try{right=signature(b);}catch{issues.push({path,kind:'target-syntax'});return;}
      if(JSON.stringify(left)!==JSON.stringify(right))issues.push({path,kind:'arguments'});
      if(/[\u202a-\u202e\u2066-\u2069]/u.test(b))issues.push({path,kind:'bidi'});
      return;
    }
    if(!a||typeof a!=='object'||Array.isArray(a))throw TypeError('Invalid source catalog');
    if(!b||typeof b!=='object'||Array.isArray(b)){issues.push({path,kind:'missing'});return;}
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
      const next=path+'/'+key.replace(/~/g,'~0').replace(/\//g,'~1');
      if(!Object.hasOwn(a,key))issues.push({path:next,kind:'extra'});
      else walk(a[key],Object.hasOwn(b,key)?b[key]:undefined,next,depth+1);
    }
  }
  walk(source,target,'',0);
  return issues;
}
