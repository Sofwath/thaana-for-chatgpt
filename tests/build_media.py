import zipfile
from pathlib import Path
with zipfile.ZipFile('Thaana-Media-1.0.0-rc6.zip','w',zipfile.ZIP_DEFLATED) as z:
    for name in ['LICENSE','THIRD_PARTY_NOTICES.md']:z.write(name)
    for name in ['media.mjs','media.d.mts','README.md']:z.write('media-sdk/'+name,name)
    for name in 'engine.js recognize.js recognition.onnx recognition.json vocab.json ASR-LICENSE.txt LICENSE.txt ort.wasm.min.js ort-wasm-simd-threaded.mjs ort-wasm-simd-threaded.wasm'.split():
        z.write('voice/'+name)
    for name in 'tesseract.min.js worker.min.js tesseract-core-lstm.wasm.js LICENSE div.traineddata.gz eng.traineddata.gz ara.traineddata.gz tam.traineddata.gz sin.traineddata.gz'.split():
        z.write('lens/ocr/'+name,'ocr/'+name)
    for name in ['structure.mjs','documents.mjs','pdf/pdf.min.mjs','pdf/pdf.worker.min.mjs','pdf/LICENSE']:
        z.write('lens/'+name,name)
    z.write("handwriting/dvhand.traineddata.gz","ocr/dvhand.traineddata.gz")
    z.write("handwriting/README.md","ocr/HANDWRITING.md")
    for font in sorted(Path('lens/pdf/standard_fonts').iterdir()):z.write(font,str(font.relative_to('lens')))
