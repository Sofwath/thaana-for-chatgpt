# Fili restoration on external text

We scored the RC3 engine unchanged against written spellings in two external sources. These are agreement measurements. No human rated acceptable alternatives. We cannot exclude overlap with training sources. These results do not establish superiority over another product.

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
unzip -o Thaana-Core-1.0.0-rc3.zip
python -m pip install pyarrow
set -o pipefail
python bench/prepare.py stories.parquet | node bench/eval.cjs thaana-core
python bench/prepare.py div_sentences.tsv.bz2 | node bench/eval.cjs thaana-core
```

We take every 14th story starting at row zero, all 58 Tatoeba rows and deduplicate exact sentence token sequences per source. We skip sentences with either explicit demonstration sequence. We score only words of at least two fully marked letter pairs. Every word in a sentence loses marks simultaneously in the two masked conditions. Abstentions count as errors there. Intact words test preservation. This selection excludes irregular originals and the score measures exact words, not mark accuracy. Review proposals before applying them to names or official text.
