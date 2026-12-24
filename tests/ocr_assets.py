"""Download pinned archives at build time. Extract only the required files."""
import hashlib,io,tarfile,sys
from pathlib import Path
from urllib.request import urlopen
target=Path(__file__).resolve().parents[1]/'lens/ocr'
target.mkdir(exist_ok=True)
def unpack(name,version,digest,files):
    archive=name.split('/')[-1]+'-'+version+'.tgz'
    data=(Path(sys.argv[1])/archive).read_bytes() if len(sys.argv)>1 else urlopen(
        f'https://registry.npmjs.org/{name}/-/{archive}',timeout=120).read()
    if hashlib.sha256(data).hexdigest()!=digest:raise ValueError(archive)
    with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as tar:
        for f in files:
            (target/Path(f).name).write_bytes(tar.extractfile('package/'+f).read())
unpack('tesseract.js','6.0.1','4a208f2560a527ea9fc339ba2fdf125c13bca6638c194a149379601a1418d0ed',['dist/tesseract.min.js','dist/worker.min.js'])
unpack('tesseract.js-core','6.0.0','197b53b6bc42b7270c99b079e438992096d71a2b9b8237c6349491bd22fbd5a0',['LICENSE','tesseract-core-lstm.wasm.js'])
for lang,digest in [('eng','c9bddf2e2f0a214ac7918f3f4a3caf45e09ce8674fe26662ae7787ac8927f7bb'),('div','631f5ba93b6507ddb3884c6bde4f3e3a137883b6a0d1ad492a9ec0f1a443268d')]:
    unpack('@tesseract.js-data/'+lang,'1.0.0',digest,['4.0.0_best_int/'+lang+'.traineddata.gz'])
