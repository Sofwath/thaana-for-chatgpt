# Third-party notices

## Noto Sans Thaana

The unmodified font `fonts/NotoSansThaana-Regular.ttf` is bundled locally for Thaana rendering.

Copyright 2010, 2012–2020 Google Inc.; 2015–2020 Google LLC, as recorded in the accompanying Noto package copyright notice. The Font Software is licensed under the **SIL Open Font License, Version 1.1**.

The full supplied copyright and license notice is included in `fonts/LICENSE.txt`. Debian packaging notices in that file describe the source package’s packaging and are not a license declaration for this extension’s original code. The icon artwork uses a glyph from the bundled font.

## Browser voice

[Microsoft ONNX Runtime Web 1.22.0](https://github.com/microsoft/onnxruntime/tree/v1.22.0) is packaged locally. See voice/LICENSE.txt for the MIT license. The extension downloads no runtime scripts.
The optional [Dhivehi ONNX export by mohamedrayyan](https://huggingface.co/mohamedrayyan/mms-tts-dhivehi-onnx) uses [alakxender’s F01 fine-tune and vocabulary](https://huggingface.co/alakxender/mms-tts-div-finetuned-md-f01). The vocabulary is bundled. The model is downloaded separately. The model repositories describe their contributions as MIT. The upstream [Meta MMS Dhivehi model](https://huggingface.co/facebook/mms-tts-div) carries [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Limit this beta to noncommercial use. No endorsement is implied.

## Optional offline language model

Dhivehi Wikipedia contributors, via [Wikimedia Wikipedia 20231101.dv](https://huggingface.co/datasets/wikimedia/wikipedia/tree/fddf92f9d85c8753cc8f0bb97f95ad0aa34894d4/20231101.dv).
See [Dhivehi Wikipedia](https://dv.wikipedia.org/) and individual article histories for authorship.
The derived vocabulary and continuation tables in corpus.js are distributed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
Changes include token filtering, deduplication, frequency ranking and statistical aggregation. No endorsement is implied.

## Optional Dhivehi voice for Apple silicon Macs

For personal noncommercial use, install Python 3.12 and run `bash start-mac.sh --voice` inside the companion folder. Initial setup downloads dependencies and [Meta MMS Dhivehi](https://huggingface.co/facebook/mms-tts-div) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Weights are separate. Keep Terminal open. In Writing studio open Media, slides and subtitles, select Dhivehi voice · Companion, paste the private session key from Terminal, then click Test voice. Allow access to 127.0.0.1 when prompted. Use Run locally for up to 400 characters of your own text. Restarting creates a new session key. This beta needs Mac playback and pronunciation testing.

## Local Dhivehi dictation

[shahulyn/dhivehi-w2v2-base-ctc-pseudo-v1](https://huggingface.co/shahulyn/dhivehi-w2v2-base-ctc-pseudo-v1/tree/89c4aa2cf1b3cb744c43c12296a152b2a94b22d6) by shahulyn, Apache License 2.0 (see voice/ASR-LICENSE.txt). The extension converts the published safetensors weights to ONNX, dynamically quantizes matrix multiplications and repacks the vocabulary for local CTC decoding. No external speech service is used.

Fili 0.3 uses aggregated news and Dhivehi Wikipedia counts. See fili/NOTICE.md for attribution and terms.

## Smart Latin

Derived word counts and context mappings in smart/index.js use [Dhivehi Transliteration Pairs by alakxender](https://huggingface.co/datasets/alakxender/dhivehi-transliteration-pairs/tree/f695b3785baec0f7c3dc60c4d199d54d3f3aee35), marked MIT. Original content remains with the respective authors. The distribution contains aggregate spelling mappings. No raw news texts are included.

MIT License

Copyright (c) alakxender, Dhivehi Transliteration Pairs

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

The English collision filter uses an intersection with the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict). See smart/CMU-LICENSE.txt.

### Lens OCR

The extension package includes [Tesseract.js 6.0.1](https://github.com/naptha/tesseract.js), [Tesseract.js-core 6.0.0](https://github.com/naptha/tesseract.js-core) and English and Dhivehi tessdata via @tesseract.js-data/eng and /div 1.0.0 (4.0.0_best_int). See the Apache 2.0 license in lens/ocr/LICENSE and the pinned archive hashes in tests/ocr_assets.py.

### Historical script preview

Noto Serif Dives Akuru, Copyright 2022 The Noto Project Authors, is bundled under SIL Open Font License 1.1. The font and license are fetched by tests/script_font.py from https://github.com/google/fonts/tree/main/ofl/notoserifdivesakuru with digest checks. See fonts/Dives-OFL.txt in the built extension. The experimental character mapping follows the script chart at https://www.unicode.org/L2/L2018/18016r-dives-akuru.pdf.

## Developer modules

The separate developer package adapts [JTK 4.2.2](https://github.com/jawish/jtk) keyboard tables under MIT, copyright 2014 Jawish Hameed (jawish.org). See JTK-LICENSE.md in the SDK. Place data is adapted from Javaabu Locations. See DATA.md and Javaabu-LICENSE.md in the SDK. Contains information licensed under Data Usage License – Geomatics Department of Ministry of Infrastructure, Housing and Urban Development (https://readme.onemap.mv/pdf/Data%20Usage%20License.pdf).

The additional Arabic, Sinhala and Tamil models come from @tesseract.js-data/ara, /sin and /tam 1.0.0 (4.0.0_best_int), Apache 2.0. The PDF renderer uses [PDF.js](https://github.com/mozilla/pdf.js) from pdfjs-dist 4.10.38 under Apache 2.0. See lens/pdf/LICENSE. Hashes are pinned in tests/ocr_assets.py.

## Experimental handwriting

The adapted floating-point Dhivehi OCR weights use the Tesseract best Dhivehi model and the Viyavi archival subset by ubaidhullah05, under Apache 2.0. The distribution includes HANDWRITING.md and LICENSE in the OCR directory. See handwriting/README.md in the repository for provenance and measurements.
