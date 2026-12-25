# Fili restoration on external text

We scored the RC5 engine unchanged against written spellings in two external sources. These are agreement measurements. No human rated acceptable alternatives. We cannot exclude overlap with training sources. These results do not establish superiority over another product.

| Source | Marks removed | Exact / eligible | Changed | Exact among changes |
|---|---|---:|---:|---:|
| Stories | All | 59,904 / 107,084 (55.9%) | 66,658 | 89.9% |
| Stories | First per word | 85,192 / 107,084 (79.6%) | 89,201 | 95.5% |
| Stories | None | 107,084 / 107,084 | 0 | N/A |
| Tatoeba | All | 135 / 267 (50.6%) | 158 | 85.4% |
| Tatoeba | First per word | 200 / 267 (74.9%) | 208 | 96.2% |
| Tatoeba | None | 267 / 267 | 0 | N/A |

Use [the pinned story parquet](https://huggingface.co/datasets/alakxender/dhivehi-stories/resolve/2725d0945c779d94154ce148f72f58d875cfb916/data/train-00000-of-00001.parquet) or [the Tatoeba Dhivehi export](https://downloads.tatoeba.org/exports/per_language/div/div_sentences.tsv.bz2). The latter is a moving export. prepare.py rejects revisions whose SHA-256 differs. We publish aggregate results only.

```sh
python tests/build_core.py
unzip -o Thaana-Core-1.0.0-rc8.zip
python -m pip install pyarrow
set -o pipefail
python bench/prepare.py stories.parquet | node bench/eval.cjs thaana-core
python bench/prepare.py div_sentences.tsv.bz2 | node bench/eval.cjs thaana-core
```

We take every 14th story starting at row zero, all 58 Tatoeba rows and deduplicate exact sentence token sequences per source. We skip sentences with either explicit demonstration sequence. We score only words of at least two fully marked letter pairs. Every word in a sentence loses marks simultaneously in the two masked conditions. Abstentions count as errors there. Intact words test preservation. This selection excludes irregular originals and the score measures exact words, not mark accuracy. Review proposals before applying them to names or official text.

## Printed OCR diagnostic

Run from the root with Tesseract 5, Pillow with RAQM and prepared OCR data.

```sh
python bench/ocr.py | node bench/score.mjs
```

The development fixture contains 20 authored lines at 20, 32 and 48 px in Noto Sans Thaana. We use native single-line recognition with the same div data as Lens. The metric is total Unicode code point edit distance divided by the number of reference code points, including spaces and fili. The second pass uses the known font size to resize to 20 px. It does not estimate the size automatically.

| Font size | Characters | Original errors | Resized errors | After all proposed edits |
|---|---:|---:|---:|---:|
| 20 | 355 | 42 | 42 | 42 |
| 32 | 355 | 58 | 37 | 33 |
| 48 | 355 | 80 | 40 | 39 |
| Total | 1,065 | 180 (16.9%) | 119 (11.2%) | 114 (10.7%) |

Resizing was selected after experimenting on these fixtures. Browser interpolation and Tesseract WASM can produce different readings. Accepting every suggestion made four lines worse than resizing alone. Always show users the original and require individual review. Handwriting, multilingual scans, perspective distortion, faded pages, tables, speed and held-out accuracy are unmeasured here.

## Archival handwriting

See the experimental handwriting guide for the separate source-image split, raw-line protocol and measurements. The printed OCR diagnostic does not measure handwriting.

## Independent linguistic evaluation

Run `node bench/review.cjs build/thaana-core key.json` after extracting the SDK into build. This produces a small private diagnostic set spanning transliteration, administrative terms and grammar. It includes model predictions. Generate two blind packets with the Python review command before giving them to fluent reviewers. Expand the set with permission-cleared regional usage and domain examples before claiming general accuracy. Model predictions and synthetic test labels do not qualify as reviewed vocabulary.

## Independent handwriting protocol

Run `python bench/handwriting.py private-manifest.jsonl` locally. Use one JSON object per consented line with unique id, pseudonymous writer and split (train or test). Each test row also requires reference and prediction. An empty prediction counts as deletions. The evaluator rejects shared writer IDs, duplicate line IDs and empty splits. It reports aggregate code-point character error rate after whitespace normalization and the unweighted mean across writers. It cannot verify identity or consent. Keep raw data private and freeze the split before training. The archival experiment above lacks verified writer IDs and cannot supply this result.

## RC8 comparison

We reran the protocol above on RC7 and RC8 with identical input. A second pass retries a single missing mark after a neighbor changes. It requires at least eight observations and a ranking share of 0.95. The pass reads a frozen snapshot to prevent chains of guesses.

| Stories, 107,084 eligible words | RC7 exact | RC8 exact | RC8 changed |
| --- | ---: | ---: | ---: |
| All marks removed | 60,282 | 60,282 | 67,079 |
| First mark removed | 85,274 | 85,278 | 89,296 |
| Intact | 107,084 | 107,084 | 0 |

The 267-word Tatoeba sample was unchanged at 135, 200 and 267 exact words respectively. We used the story sample to select the rule. These four extra matches are a development result. They do not establish a general accuracy improvement or replace independent native review. The evaluation strips non-Thaana tokens. Separate contract fixtures check preservation of code, placeholders, links and mixed identifiers.
