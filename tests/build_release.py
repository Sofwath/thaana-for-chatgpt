"""Package only the runtime, documentation and font license from the tested tree."""
from pathlib import Path
import json
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / 'manifest.json').read_text())
if manifest['version'] != '1.0.0':
    sys.exit('Expected version 1.0.0')
paths = """LICENSE CHROME.md docs/showcase.jpg SMART_LATIN.md smart/CMU-LICENSE.txt smart/latin.js smart/index.js fili/service.js fili/engine.js fili/NOTICE.md fili/model.json.gz background.js content.css content.js corpus.js data.js export.js guide.html inline.js keyboard.js
language.js media.js manifest.json options.html options.js popup.html popup.js reply-language.js
settings.js studio.css studio.html studio.js ui.css fonts/LICENSE.txt
fonts/NotoSansThaana-Regular.ttf README.md THIRD_PARTY_NOTICES.md""".split()
paths.extend("voice/"+name for name in "engine.js dictation.js recognize.js recognition.json recognition.onnx ASR-LICENSE.txt player.js speech.js replies.js vocab.json LICENSE.txt ort.wasm.min.js ort-wasm-simd-threaded.mjs ort-wasm-simd-threaded.wasm".split())
paths.extend('core/thaana.js fili/ghost.js lens.html lens/lens.js lens/lens.css lens/ocr/tesseract.min.js lens/ocr/worker.min.js lens/ocr/tesseract-core-lstm.wasm.js lens/ocr/LICENSE lens/ocr/div.traineddata.gz lens/ocr/eng.traineddata.gz'.split())
paths.extend('fonts/NotoSerifDivesAkuru-Regular.ttf fonts/Dives-OFL.txt core/script.js toolkit.html toolkit.js toolkit.css launch.js anywhere.js core/api.js captions.js'.split())
paths.extend('lens/ocr/ara.traineddata.gz lens/ocr/tam.traineddata.gz lens/ocr/sin.traineddata.gz lens/pdf/pdf.min.mjs lens/pdf/pdf.worker.min.mjs lens/pdf/LICENSE lens/review.mjs lens/documents.mjs lens/structure.mjs'.split())
fonts=sorted((root/'lens/pdf/standard_fonts').iterdir())
assert len(fonts)==16
paths.extend(str(p.relative_to(root)) for p in fonts)
paths.extend(manifest['icons'].values())
output = Path('Thaana_for_ChatGPT_v1.0.0-rc4.zip')
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
    archive.write(root/"handwriting/dvhand.traineddata.gz","thaana-for-chatgpt/lens/ocr/dvhand.traineddata.gz")
    archive.write(root/"handwriting/README.md","thaana-for-chatgpt/lens/ocr/HANDWRITING.md")
    for name in sorted(set(paths)):
        archive.write(root / name, 'thaana-for-chatgpt/' + name)
with zipfile.ZipFile(output) as archive:
    if archive.testzip() is not None:
        sys.exit('Damaged release archive')
print(output)
