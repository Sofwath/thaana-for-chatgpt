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
        if name=='pdfjs-dist':
            fonts=target/'standard_fonts'
            fonts.mkdir(exist_ok=True)
            for item in tar.getmembers():
                if item.isfile() and item.name.startswith('package/standard_fonts/'):
                    (fonts/Path(item.name).name).write_bytes(tar.extractfile(item).read())
        for f in files:
            (target/Path(f).name).write_bytes(tar.extractfile('package/'+f).read())
unpack('tesseract.js','6.0.1','4a208f2560a527ea9fc339ba2fdf125c13bca6638c194a149379601a1418d0ed',['dist/tesseract.min.js','dist/worker.min.js'])
unpack('tesseract.js-core','6.0.0','197b53b6bc42b7270c99b079e438992096d71a2b9b8237c6349491bd22fbd5a0',['LICENSE','tesseract-core-lstm.wasm.js'])
for lang,digest in [('eng','c9bddf2e2f0a214ac7918f3f4a3caf45e09ce8674fe26662ae7787ac8927f7bb'),('div','631f5ba93b6507ddb3884c6bde4f3e3a137883b6a0d1ad492a9ec0f1a443268d')]:
    unpack('@tesseract.js-data/'+lang,'1.0.0',digest,['4.0.0_best_int/'+lang+'.traineddata.gz'])
for lang,digest in [('ara','4c99e2da3702a8a95526a78f3c631869ca14bb42cba3c62c07336dec56934689'),
                    ('sin','d3fcf8a781a985e1d4d96ef909a50c531edad520e3cde536eb9c258d939d2ec6'),
                    ('tam','291a52aaaecebbb0a84b81889711996282b84bc4b79df6102610ab11dd11e53b')]:
    unpack('@tesseract.js-data/'+lang,'1.0.0',digest,['4.0.0_best_int/'+lang+'.traineddata.gz'])
target=target.parent/'pdf'
target.mkdir(exist_ok=True)
unpack('pdfjs-dist','4.10.38','1011b38553532d7078c59f26b15a471f8dae00f101b60e2add9b8511737a1ce0',['LICENSE','build/pdf.min.mjs','build/pdf.worker.min.mjs'])
hand=target.parents[1]/'handwriting/dvhand.traineddata.gz'
if hashlib.sha256(hand.read_bytes()).hexdigest()!='b65c96efd6fab77b32ac42e749eaad245cb5a41b84523ebea5f6ffd4f3eab21c':raise ValueError('Unexpected handwriting model')
(target.parent/'ocr/dvhand.traineddata.gz').write_bytes(hand.read_bytes())
