"""Reproducible local SDK. Isolate older global modules in lexical bindings."""
from pathlib import Path
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
import json,re
base=Path(__file__).resolve().parents[1]
def read(name):
    return (base/name).read_text(encoding='utf8')
def core(name):
    return read('core/'+name)
def named(source):
    return re.findall(r'^  (\w+)\(',source,re.M)
def bind(src,keys):
    return '\n'.join('export const '+k+'='+src+'.'+k+';' for k in keys)
types=core('types.d.ts')
small=named(types.split('export interface Basic')[0])
full=named(types)
basic=named(types.split('export interface Toolkit')[0])
def defs(kind,names,extra=''):
    return types+'\ndeclare const api: '+kind+';\nexport default api;\n'+extra+'\n'.join(
      'export declare const '+k+': '+kind+"['"+k+"'];" for k in names)+'\n'
scripts=['keyboard','corpus','language','voice/speech','smart/index','smart/latin','fili/engine','core/thaana','core/script','core/api']
src='\n;\n'.join(read(name+'.js') for name in scripts)
src=re.sub(r'^  if\(typeof module.*module.exports=.*$', '',src,flags=re.M)
src=src.replace('  function restoreFili(engine,text)', '  restoreText=function restoreFili(engine,text)').replace('=>restoreFili(engine,text)','=>restoreText(engine,text)')
# Include only pure subtitle functions. No browser capture or Studio UI.
media=read('media.js')
src+='\n;const ThaanaMedia=(()=>{'+media[media.index('  const stamp='):media.index('  function download(')]+'return {parse,format};})();\n'
bindings=sorted(set(re.findall(r'globalThis\.(\w+)',src)))
src="'use strict';\nlet restoreText,"+','.join(bindings)+';\n'+src.replace('globalThis.','')+'\n'+core('unicode.js')+'const register='+core('places.json')+';'+core('extras.js')+core('developer.js')
browser=src+core('browser-loader.js')
pkg=dict(name='thaana-core',version='1.0.0-rc.6',private=True,description='Offline Dhivehi text utilities, spelling hints, Fili and script conversion',
         engines={'node':'>=20'},main='./index.cjs',types='./index.d.ts',bin={'thaana':'./cli.cjs','thaana-extract':'./extract.cjs'},
         license='MIT AND CC-BY-SA-3.0 AND CC-BY-4.0 AND BSD-2-Clause')
pkg['exports']={
  '.':{'browser':{'types':'./browser.d.mts','default':'./browser.mjs'},'import':{'types':'./index.d.mts','default':'./index.mjs'},'require':{'types':'./index.d.cts','default':'./index.cjs'}},
  './browser':{'types':'./browser.d.mts','default':'./browser.mjs'},
  './unicode':{'import':{'types':'./unicode.d.mts','default':'./unicode.mjs'},'require':{'types':'./unicode.d.cts','default':'./unicode.cjs'}},
  './fili/model.json.gz':'./fili/model.json.gz','./package.json':'./package.json'}
for entry in ['wasm','react','localize','messages','writing']:
    pkg['exports']['./'+entry]={'types':'./'+entry+'.d.mts','import':'./'+entry+'.mjs'}
pkg['peerDependencies']={'react':'>=18','intl-messageformat':'^10.7.18','yaml':'^2.8.2'}
pkg['peerDependenciesMeta']={key:{'optional':True} for key in pkg['peerDependencies']}
files={'package.json':json.dumps(pkg,indent=2),'index.cjs':src+core('node-loader.cjs'),
 'index.mjs':"import api from './index.cjs';\nexport default api;\n"+bind('api',full),
 'browser.mjs':browser+'\nexport {loadFili}; export default baseAPI;\n'+'export {'+','.join(small)+'};'+bind('baseAPI',[k for k in basic if k not in small]),
 'thaana.js':'globalThis.Thaana=(()=>{\n'+browser+'\nreturn Object.freeze({...baseAPI,loadFili});})();',
 'unicode.mjs':core('unicode.js')+'\nexport default unicode;export {'+','.join(small)+'};',
 'unicode.cjs':core('unicode.js')+'\nmodule.exports=unicode;',
 'index.d.mts':defs('Toolkit',full),'index.d.ts':defs('Toolkit',full),
 'browser.d.mts':defs('Basic',basic,'export declare function loadFili(url:string|URL):Promise<Toolkit>;\n'),
 'unicode.d.mts':defs('Unicode',small),
 'cli.cjs':core('cli.cjs'),'extract.cjs':core('extract.cjs'),'README.md':core('README.md')}
for f in ['messages.mjs','messages.d.mts','writing.mjs','writing.d.mts','react.mjs','react.d.mts','strip.wat','wasm.mjs','wasm.d.mts']:files[f]=core(f)
files['localize.mjs']=core('localize.mjs').replace('__LABELS__',read('data.js').split('const UI = Object.freeze(')[1].split('\n  });')[0]+'}')
files['localize.d.mts']=core('localize.d.mts')
for key,kind in [('index','Toolkit'),('unicode','Unicode')]:
    files[key+'.d.cts']="declare namespace api {\n"+types+"}\ndeclare const api:api."+kind+';\nexport = api;\n'
for f in ['fili/model.json.gz','fili/NOTICE.md','smart/CMU-LICENSE.txt','THIRD_PARTY_NOTICES.md','LICENSE']:
    if (base/f).exists():files[f]=(base/f).read_bytes()
for f in sorted((base/'core/examples').iterdir()):
    if f.is_file():files['examples/'+f.name]=f.read_bytes()
for f in sorted((base/'core').glob('*.md')):files[f.name]=f.read_bytes()
with ZipFile('Thaana-Core-1.0.0-rc6.zip','w',ZIP_DEFLATED) as archive:
    for name,data in sorted(files.items()):
        entry=ZipInfo('thaana-core/'+name)
        entry.external_attr=(0o100755 if name in ('cli.cjs','extract.cjs') else 0o100644)<<16
        archive.writestr(entry,data,compress_type=ZIP_DEFLATED)
