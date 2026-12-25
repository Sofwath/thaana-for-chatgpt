#!/usr/bin/env node
// Parse source without executing any project code.
const fs=require('node:fs');
const ts=require(require.resolve('typescript',{paths:[process.cwd(),__dirname]}));
const keys=new Set(),dynamic=[];
for(const name of process.argv.slice(2)){
  if(!/\.[cm]?[jt]sx?$/i.test(name))throw Error('Expected JavaScript or TypeScript input');
  const file=ts.createSourceFile(name,fs.readFileSync(name,'utf8'),ts.ScriptTarget.Latest,true);
  if(file.parseDiagnostics.length)throw Error('Parse error in '+name);
  function visit(node){
    if(ts.isCallExpression(node)){
      const fn=node.expression;
      const id=ts.isIdentifier(fn)?fn.text:ts.isPropertyAccessExpression(fn)?fn.name.text:'';
      if(['t','gettext','translate'].includes(id)){
        const arg=node.arguments[0];
        if(arg&&ts.isStringLiteralLike(arg)&&arg.text)keys.add(arg.text);
        else dynamic.push(name+'#'+(file.getLineAndCharacterOfPosition(node.getStart()).line+1));
      }
    }
    if(ts.isJsxAttribute(node)&&['aria-label','title','alt','placeholder'].includes(node.name.getText())&&
       node.initializer&&ts.isStringLiteral(node.initializer))keys.add(node.initializer.text);
    if(ts.isJsxText(node)&&node.text.trim())keys.add(node.text.trim());
    ts.forEachChild(node,visit);
  }
  visit(file);
}
if(!process.argv[2])throw Error('Pass one or more source files');
if(dynamic.length)console.error('Review dynamic keys at '+dynamic.join(', '));
console.log(JSON.stringify(Object.fromEntries([...keys].sort().map(k=>[k,k])),null,2));
