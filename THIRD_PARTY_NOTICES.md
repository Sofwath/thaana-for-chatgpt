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
