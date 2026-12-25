# Data, compatibility and contribution guide

## Distribution

The original code is MIT licensed. Third-party material retains its own notices and terms. See [third-party notices](THIRD_PARTY_NOTICES.md), [Fili attribution](fili/NOTICE.md) and [CMU notice](smart/CMU-LICENSE.txt). The SDK does not bundle the extension's fonts, speech weights, OCR engine or Mac companion.

## Language resources

| Resource | How it is used | Limitation |
|---|---|---|
| Dhivehi Wikipedia | Pruned word and continuation tables | Written vocabulary can differ from informal speech. |
| MIT-licensed transliteration pairs and CMU collision filter | Latin to Thaana choices and English word protection | Ambiguous forms still need human selection. |
| Dhivehi news and Wikipedia aggregates | Fili model with 94,916 indexed spellings and 1,153,023 stored transitions | Counts include forms and variants. They are not reviewed dictionary headwords. |
| Place spellings | Small 28-entry search starter | No official codes, locations or exhaustive list. |
| Historical script table | Modern letter and vowel mapping | No historical grammar or reliable round trip for long E/O. |
| Writing rules | Mechanical marks, repeated words and a few short patterns | No semantic or comprehensive grammar model. |

The Fili ranker filters by compatible typed marks and weighs word frequency and neighbors. It can abstain. Two teaching overrides remain for ދވހ with ހުކުރު or ރާއްޖެ. These are regression examples. Do not use them as independent evidence of model accuracy.

## Privacy and compatibility

Core functions operate on supplied text in-process. No telemetry, account, Chrome permissions or remote inference. The browser loader makes one request per call to a model URL chosen by the app. Do not put user text in that URL. Store dictionaries and logs only with consent. Use trusted package assets. The browser playground serves local assets and never needs an external service.

Target Node 20 or later with Intl.Segmenter, or recent browsers with ES modules and Unicode property escapes. The gzip loader uses fetch, Blob.stream, Response and DecompressionStream. Test other engines on your target platform. See the separate mobile source samples for native Unicode helpers. Avoid blocking the UI with long documents.

## Compatibility and evaluation

The RC API may still change. Pin the exact package version, assets and normalization logic together. The data format is internal. Preserve original text and always allow undo. Automated tests check behavior, not linguistic accuracy. Before deploying on a corpus, separate train and test sources, measure coverage and abstentions, exact-word and vowel error rates, false corrections and latency, and have fluent reviewers compare representative errors by register and dialect.

## Contribute

Use a short, nonprivate failing example. Include the API name, input, returned value, expected spelling, surrounding context, dialect or register and a source when relevant. Include the command needed to reproduce it. Avoid personal chats, credentials and copyrighted corpus dumps. Add regression tests in tests/test_core.cjs for language behavior and tests/sdk_contract.mjs for package behavior. Run the build and consumer checks in README.md. Keep the model and language code independent of browser permissions.

## RC 2 changes

The portable SDK adds explicit Node, browser and Unicode entries, a lazy Node model, gzip-aware browser loader, TypeScript declarations, a CLI, the local playground and packaging tests. For the previous classic-script integration use thaana.js and globalThis.Thaana. Use the documented package exports instead of importing the old internal files.

## Register provenance

Contains information licensed under Data Usage License – Geomatics Department of Ministry of Infrastructure, Housing and Urban Development (https://readme.onemap.mv/pdf/Data%20Usage%20License.pdf).

Adapted from [Javaabu Locations](https://github.com/Javaabu/locations/tree/1345b473a58717119cded03cbdf2badb67bd7e14) under [its MIT notice](Javaabu-LICENSE.md). We selected codes, names, categories and capital flags, omitted coordinates and restructured the data. To reproduce run `python core/import_places.py /path/to/locations/database/data` from the repository root. Keep this notice with derivatives. Of 1,560 features, 429 have no recorded name. This snapshot includes 21 areas with Malé and does not track subsequent boundary changes. The administrative glossary is a separate starter list.
