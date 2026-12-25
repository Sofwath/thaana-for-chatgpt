News word frequencies and pairs were filtered and aggregated from d3b4g, Dhivehi Corpus, https://huggingface.co/datasets/d3b4g/dhivehi-corpus/tree/e31edff83cfddb683469cd02302832ae74ef6869 under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/. Original articles remain with their respective rights holders. Raw articles are excluded.

Dhivehi Wikipedia contributors, via Wikimedia 20231101.dv https://huggingface.co/datasets/wikimedia/wikipedia/tree/fddf92f9d85c8753cc8f0bb97f95ad0aa34894d4/20231101.dv. See https://dv.wikipedia.org/ for article histories. The adapted Wikipedia data in the filtered aggregate language tables is shared under CC BY-SA 3.0 https://creativecommons.org/licenses/by-sa/3.0/.


## Rebuild the v1 model

From a source checkout with Python 3.12, run `python fili/build.py` to write `fili/model.json.gz` or `python fili/build.py --check` to compare without writing. Both commands work offline with the standard library. The reference build uses zlib 1.3.2, level 6, a zero timestamp and a fixed gzip OS byte. The compiler verifies both SHA-256 digests before writing.

`counts.tsv.xz` is a frozen UTF-8 export of the existing model’s filtered aggregates, covered by the credits and terms above. It contains no articles. Each row gives a spelling, its frequency and zero or more following spelling:count pairs separated by tabs. Row order fixes the one-based vocabulary IDs and preserves ranking ties. The compiler recreates the transition offsets and sorts edges by target ID for binary search. This rebuild starts from the counts. The original raw-corpus filtering pipeline is unavailable.
