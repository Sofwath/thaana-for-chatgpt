"""Make a small Node and browser distribution with relative module paths intact."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
base=Path(__file__).resolve().parents[1]
files='core/index.cjs core/api.js core/script.js core/thaana.js keyboard.js corpus.js language.js voice/speech.js smart/latin.js smart/index.js fili/engine.js fili/model.json.gz fili/NOTICE.md smart/CMU-LICENSE.txt THIRD_PARTY_NOTICES.md'.split()
with ZipFile('Thaana-Core-1.0.0-rc1.zip','w',ZIP_DEFLATED) as archive:
    for name in files:archive.write(base/name,'thaana-core/'+name)
    archive.writestr('thaana-core/package.json',json.dumps(dict(name='thaana-core',version='1.0.0-rc.1',main='core/index.cjs',private=True)))
    archive.write(base/'core/README.md','thaana-core/README.md')
    scripts=['keyboard','corpus','language','voice/speech','smart/index','smart/latin','fili/engine','core/thaana','core/script','core/api']
    archive.writestr('thaana-core/thaana.js','\n;\n'.join((base/(x+'.js')).read_text() for x in scripts))
