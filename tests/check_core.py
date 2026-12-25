"""Pack the ZIP, then install the actual npm tarball in an empty consumer."""
import shutil, subprocess, tempfile, zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    def run(*cmd):
        subprocess.run(cmd,cwd=root,check=True)
    with zipfile.ZipFile('Thaana-Core-1.0.0-rc3.zip') as z:
        assert z.testzip() is None
        z.extractall(root)
    (root/'thaana-core/cli.cjs').chmod(0o755)
    (root/'package.json').write_text('{"private":true}')
    run('npm','pack','./thaana-core','--offline','--ignore-scripts','--silent')
    run('npm','install','--offline','--ignore-scripts','--no-audit','--no-fund',str(next(root.glob('*.tgz'))))
    shutil.copy(here/'sdk_contract.mjs',root)
    for ext in ('mts','cts'):
        shutil.copy(root/'thaana-core/examples/typed.ts',root/('typed.'+ext))
    run('tsc','--strict','--module','nodenext','--noEmit','typed.cts','typed.mts')
    run('node','sdk_contract.mjs')
    run('node','thaana-core/examples/node.mjs')
    value=subprocess.check_output([root/'node_modules/.bin/thaana','fili'],input='ދވހ ރއޖ',text=True,cwd=root)
    assert value.strip()=='ދިވެހި ރާއްޖެ'
