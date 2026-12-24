# Third-party notices

## Noto Sans Thaana

The unmodified font `fonts/NotoSansThaana-Regular.ttf` is bundled locally for Thaana rendering.

Copyright 2010, 2012–2020 Google Inc.; 2015–2020 Google LLC, as recorded in the accompanying Noto package copyright notice. The Font Software is licensed under the **SIL Open Font License, Version 1.1**.

The full supplied copyright and license notice is included in `fonts/LICENSE.txt`. Debian packaging notices in that file describe the source package’s packaging and are not a license declaration for this extension’s original code. The icon artwork uses a glyph from the bundled font.

No third-party JavaScript libraries or remotely loaded assets are included in the runtime extension.

## Optional offline language model

Dhivehi Wikipedia contributors, via [Wikimedia Wikipedia 20231101.dv](https://huggingface.co/datasets/wikimedia/wikipedia/tree/fddf92f9d85c8753cc8f0bb97f95ad0aa34894d4/20231101.dv).
See [Dhivehi Wikipedia](https://dv.wikipedia.org/) and individual article histories for authorship.
The derived vocabulary and continuation tables in corpus.js are distributed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
Changes include token filtering, deduplication, frequency ranking and statistical aggregation. No endorsement is implied.

## Optional Dhivehi voice for Apple silicon Macs

For personal noncommercial use, install Python 3.12 and run `bash start-mac.sh --voice` inside the companion folder. Initial setup downloads dependencies and [Meta MMS Dhivehi](https://huggingface.co/facebook/mms-tts-div) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Weights are separate. Keep Terminal open. In Writing studio open Media, slides and subtitles, select Dhivehi voice · Companion, paste the private session key from Terminal, then click Test voice. Allow access to 127.0.0.1 when prompted. Use Run locally for up to 400 characters of your own text. Restarting creates a new session key. This beta needs Mac playback and pronunciation testing.
