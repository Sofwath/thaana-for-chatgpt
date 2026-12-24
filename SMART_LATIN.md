# Smart Latin evaluation

The [UNGEGN report on Maldivian](https://unstats.un.org/unsd/ungegn/working_groups/wg5/documents/wgrr4maldivian.pdf) describes vowel spelling, final h and doubled letters. Reversing those rules alone can produce multiple plausible readings. The composer combines a short informal spelling list, selected contextual variants and an observed word index. Existing manual spellings and Keep Latin choices take priority.

## Data

[Dhivehi Transliteration Pairs](https://huggingface.co/datasets/alakxender/dhivehi-transliteration-pairs) contains 150,326 training and 37,582 test rows. Splits stay separate. The build deduplicates lowercased Latin sequences. When the word counts agree, a folded spelling check rejects implausible pairs. Where tokenization differs, only a unique folded match within the row can contribute. We count 485,561 aligned training observations in 150,123 distinct eligible sequences. A spelling must have at least three observations and at least 65% of the votes. The resulting data contains 13,817 keys, 36 neighboring-word overrides and 1,054 CMU dictionary collisions.

The [mixed Latin-script corpus](https://huggingface.co/datasets/d3b4g/maldivian-latin-script-corpus) includes author fields and lacks parallel reference spellings. It is excluded. We did not use private chats, account histories or user drafts. [CMUdict](https://github.com/cmusphinx/cmudict) helps protect English words. Some ordinary Dhivehi words collide with names. Short ambiguous words depend on surrounding text. A capitalized token is preserved.

## Comparison

On the test split we excluded exact training sequences, duplicate Latin sequences and unequal token counts. 7,358 titles remained. We counted 48,386 Latin-to-Thaana positions. The existing v0.9.0 mixed converter got 5,063 positions exactly right (10.46%). The v0.10.0 Smart Latin converter got 26,882 (55.56%). Exact whole lines were 0 and 401 respectively. These are lowercased, punctuation-stripped converter inputs. The composer limits previews to nine contiguous tokens. The score measures exact matches including abstentions. A changed token count scores zero on that line. References can be noisy, especially around joined words and English loanwords.

This measures the two converters on a subset of news titles. It does not estimate accuracy on informal messages, validate amounts for contracts or establish linguistic correctness. A future evaluation should use consented, independently labeled mixed messages with explicit keep-English spans and regional spellings.

## Reproduce

Run `python tests/train_latin.py` from the project root with Python 3.12 and PyArrow, then `node tests/eval_latin.cjs`. Downloads are checksum checked. Run `npm ci --prefix tests --ignore-scripts`, `npm test --prefix tests` and `python tests/browser_gate.py` with Playwright Chromium installed. [MDN documents beforeinput limitations](https://developer.mozilla.org/en-US/docs/Web/API/Element/beforeinput_event) and [native editing command compatibility](https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand). The extension skips composition, rechecks the caret and uses the host editing path for Undo.
