"""Create an allowlisted, installable developer kit after building all components."""
import hashlib
import json
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

build = Path('build')
wheel = Path('thaana_core-1.0.0rc8-py3-none-any.whl')
core = Path('Thaana-Core-1.0.0-rc8.zip')
handbook = build/'Thaana-Handbook-RC8.html'
kit = build/'Thaana-Agent-Kit-RC8.zip'
npm = build/'thaana-core-1.0.0-rc.8.tgz'


def checksums(paths):
    return ''.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {name}\n' for name,p in sorted(paths))


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    with zipfile.ZipFile(core) as z:
        z.extractall(root)
    for name in ('cli.cjs','extract.cjs'):
        (root/'thaana-core'/name).chmod(0o755)
    subprocess.run(['npm','pack','./thaana-core','--offline','--ignore-scripts','--silent'],
                   cwd=root,check=True)
    shutil.copyfile(root/npm.name,npm)
    manifest = json.loads((build/'thaana-tools.json').read_text())
    if len({tool['name'] for tool in manifest}) != 25:
        raise ValueError('Check the installed MCP schema')
    files = {p.name:p for p in (wheel,npm,handbook)}
    files.update({'tools.json':build/'thaana-tools.json','START.md':Path('core/AGENT_GUIDE.md'),
                  'EVALUATION.md':Path('bench/README.md')})
    for name in ('LICENSE','THIRD_PARTY_NOTICES.md','python/README.md','tests/agent_smoke.py',
                 'tests/interop.mjs','tests/agent_worker.py','tests/agent_media.py',
                 'fonts/NotoSansThaana-Regular.ttf','fonts/LICENSE.txt','TEST_REPORT.md'):
        files[name]=Path(name)
    with zipfile.ZipFile(kit,'w',zipfile.ZIP_DEFLATED) as z:
        for name,path in files.items():
            z.write(path,name)
        z.writestr('SHA256SUMS',checksums(files.items()))
    with zipfile.ZipFile(kit) as z:
        if z.testzip() is not None:
            raise ValueError('Invalid kit archive')
artifacts=[kit,core,npm,handbook,wheel,Path('Thaana-Media-1.0.0-rc8.zip'),
           Path('Thaana_for_ChatGPT_v1.0.0-rc8.zip'),build/'thaana-tools.json']
(build/'SHA256SUMS').write_text(checksums((p.name,p) for p in artifacts))
