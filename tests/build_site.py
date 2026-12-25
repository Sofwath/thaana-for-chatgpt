"""Run after build_core.py with Markdown 3.8.2 installed."""
from pathlib import Path
from zipfile import ZipFile
from html import escape
import markdown,base64,re
z=ZipFile('Thaana-Core-1.0.0-rc8.zip')
def read(path):return z.read('thaana-core/'+path).decode()
pages={'agent':('Agents','AGENT_GUIDE.md'),'start':('Setup','README.md'),'api':('API','API.md'),'web':('Localization','INTEGRATIONS.md'),
       'recipes':('Recipes','RECIPES.md'),'media':('Media','media-sdk/README.md'),'py':('Python','python/README.md'),
       'hand':('Handwriting','handwriting/README.md'),'mobile':('Mobile','mobile/README.md'),'eval':('Evaluation','bench/README.md'),'data':('Data','DATA.md')}
chapters=''
for key,(name,path) in pages.items():
    src=Path(path).read_text() if '/' in path else read(path)
    src=src.replace('../core/AGENT_GUIDE.md','AGENT_GUIDE.md')
    html=markdown.markdown(src,extensions=['tables','fenced_code'])
    for anchor,(_,dest) in pages.items():html=html.replace('href="'+dest+'"','href="#'+anchor+'"')
    html=re.sub('href="(?!https?://|#)([^"]+)"',lambda m:'href="#licenses"' if m[1]!='examples/' else 'href="https://github.com/Sofwath/thaana-for-chatgpt/tree/qa/thaana-toolkit-1.0/core/examples/"',html)
    chapters+=f'<article hidden id="{key}" data-name="{name}">{html}</article>'
notices=['LICENSE','JTK-LICENSE.md','Javaabu-LICENSE.md','THIRD_PARTY_NOTICES.md','fili/NOTICE.md','smart/CMU-LICENSE.txt']
chapters+='<article hidden id="licenses" data-name="Licenses">'+''.join('<h2>'+name+'</h2><pre style="white-space:pre-wrap">'+escape(read(name))+'</pre>' for name in notices)+'</article>'
runtime=read('thaana.js')
local=read('localize.mjs').replace('export ','')
assert '</script' not in (runtime+local).lower()
model=base64.b64encode(z.read('thaana-core/fili/model.json.gz')).decode()
html=Path('core/site.html').read_text().replace('<!--CHAPTERS-->',chapters).replace('__MODEL__',model).replace('__LOCALIZE__',local).replace('__RUNTIME__',runtime)
Path('build').mkdir(exist_ok=True)
Path('build/Thaana-Handbook-RC8.html').write_text(html)
