import sys,tempfile,zipfile,shutil,subprocess,base64
from pathlib import Path
with tempfile.TemporaryDirectory(dir=sys.argv[1]) as d:
    root=Path(d)
    zipfile.ZipFile('Thaana-Core-1.0.0-rc5.zip').extractall(root)
    shutil.copy('tests/react_check.mjs',root)
    def run(*argv):subprocess.run(argv,cwd=root,check=True)
    run('node','react_check.mjs')
    run('wat2wasm','thaana-core/strip.wat','-o','strip.wasm')
    assert base64.b64encode((root/'strip.wasm').read_bytes()).decode() in (root/'thaana-core/wasm.mjs').read_text()
    run('tsc','--strict','--noEmit','--module','nodenext','thaana-core/react.d.mts','thaana-core/wasm.d.mts','thaana-core/localize.d.mts')
    (root/'form.tsx').write_text('''// t("skip")
const a=<button aria-label="Save">{i18n.t("key")}Go</button>; t(dynamic);''')
    result=subprocess.run(['node','thaana-core/extract.cjs','form.tsx'],cwd=root,capture_output=True,text=True,check=True)
    import json
    assert set(json.loads(result.stdout))=={'Save','key','Go'} and 'form.tsx#2' in result.stderr
