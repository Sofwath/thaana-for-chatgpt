# Thaana Core API

[Quick start](README.md) · [Recipes](RECIPES.md) · [Data notes](DATA.md)

All functions are synchronous except the browser loader. Inputs are JavaScript strings unless specified. Give functions well-formed values of the documented types. Positions use zero-based UTF-16 code units and half-open ranges. For any returned span, `text.slice(start,end) === raw`. Keep the exact original string when applying edits. Do not use normalized offsets on the original.

| Entry | Exports | Data loaded |
|---|---|---|
| thaana-core/unicode | 10 Unicode functions, individually and as default | No corpus or Fili model |
| thaana-core/browser | 36 basic functions plus named loadFili | Dictionaries only until loadFili |
| thaana-core in Node | 41 functions, individually and as default | Fili loaded synchronously on first model call |
| thaana.js | Thaana global with basic functions and loadFili | Same as browser |
| await loadFili(url) | Object containing all 41 functions | Caller-supplied model |

Bundlers can select the browser condition for the root import. Use the explicit browser path for portable web code. TypeScript declarations cover ESM and CommonJS. Use NodeNext or Bundler resolution. Full record shapes are provided in the distributed index.d.mts and browser.d.mts files.

## Unicode · available in all entries

| Call | Result and contract |
|---|---|
| `hasThaana(text)` | Boolean. At least one Thaana base letter, including ޱ. An isolated mark alone is false. |
| `stripFili(text)` | String with U+07A6 through U+07B0 removed, including sukun. Lossy. |
| `normalizeDigits(text)` | Converts Arabic-Indic and Eastern Arabic-Indic decimal digits to ASCII. Leaves punctuation intact. |
| `searchKey(text)` | NFC, strip fili, normalize digits, remove directional formatting controls, trim, lowercase and collapse whitespace. Multiple spellings may collide. Keep the source. |
| `direction(text)` | First letter decides rtl for Thaana, Hebrew or Arabic and ltr otherwise. Returns auto if no letter. A display heuristic for these scripts. |
| `isolate(text)` | Removes existing bidi formatting controls, then wraps the text in LRI, RLI or FSI and PDI. Display only. Use textContent for HTML output. |
| `tokenize(text)` | Token[] with raw, start, end and type thaana, word, number, space or symbol. Preserves all input, including whitespace. Symbols are individual code points. |
| `graphemes(text)` | String[] of user-perceived characters via Intl.Segmenter. Requires a runtime with grapheme segmentation. |
| `validate(text)` | Validation[] with raw, start, end and kind orphan, extra-mark or bidi-control. Signals unusual encoding. Intentional controls are also flagged. |
| `applyEdits(text, edits)` | Returns a new string. Each edit must have start, end, raw and a string fix. Empty fix deletes the span. Rejects overlap, invalid ranges, stale raw text and split surrogate pairs with RangeError. Does not independently check grapheme boundaries. |

## Input and writing · basic

| Call | Result and contract |
|---|---|
| `detectScript(text)` | thaana, latin, mixed or other. Mixed means Latin and Thaana both occur. This is script detection, not language classification. |
| `mapKey(key, shift=false)` | Single phonetic key to Thaana or punctuation. Unsupported keys return null. Shift selects the second layer. |
| `keyboardText(text)` | Maps each ASCII letter as a phonetic key. Uppercase selects Shift. Leaves punctuation, HTTP URLs and simple email tokens as supplied. English prose also converts. |
| `transliterate(text, personal={})` | Converts known lowercase Latin words using a lexicon and local context. Untouched tokens can include unknowns, mixed case, identifiers and words attached to punctuation. |
| `toLatin(text)` | Approximate Latin spelling of Thaana text. Also maps Arabic comma and question mark. Not a reversible encoding. |
| `toDives(text)` | ScriptResult with value and warnings. Literal Dhives Akuru transcription of supported marked letters. |
| `fromDives(text)` | ScriptResult in Thaana. Long E/O distinctions and historical clusters may be lost. Inspect warnings. |
| `suggest(prefix,left='',personal={})` | Up to three suggested completions or corrections in priority order. Left is preceding text excluding the prefix. Pass an empty prefix for contextual words. |
| `nextWords(text)` | Ranked string[] from up to three preceding corpus tokens with shorter-context fallback. Can be empty. |
| `preview(text,personal={})` | Smart Latin suggestion for the end of text before the caret. Null or raw, value, label and optional auto. Replace only a matching raw suffix after review. |
| `spellcheck(text,formal=false)` | Issue[]. Each has raw, start, end, kind and fix. Null fix means review only. Empty fix means deletion. Formal adds register suggestions. Multiple issues may overlap. |
| `searchPlaces(query='')` | Array of [Latin, Thaana] pairs from 28 starter spellings. Case and fili insensitive substring search. Empty query returns all. No atoll disambiguation. |
| `glossary(labels={})` | Returns a function (text,target) for dv, en or latin. English keys map to Thaana. Exact trimmed glossary matches only, English is case insensitive. Built-ins win key collisions. Unknown lines return unchanged. |

Personal dictionaries map lowercase Latin keys to preferred Thaana words. In Smart Latin an empty value protects a word. The SDK does not persist entries. Issue kinds are missing, double, marks, orphan, repeat, tense, person, question and register. Rules are suggestions. Do not apply every change without review.

## Numbers, speech preparation and subtitles · basic

| Call | Result and contract |
|---|---|
| `numberToWords(value)` | Accepts a number or numeric string. Returns speech normalization in Dhivehi. Preserve leading zeros by passing a string. Use plain decimal notation and avoid amounts beyond the supported scale. |
| `amountToWords(text)` | MVR, USD, percentage or bare amount with up to six integer digits and two decimal places. Returns an empty string for unsupported input. No rounding or currency conversion. |
| `normalizeSpeech(text)` | Dhivehi reading form of digits, common dates and numbers. Removes Latin text and URLs. Dates use day/month/year or ISO. Not a general text cleaner. |
| `splitSpeech(text,limit=112)` | Array of normalized speech chunks. Integer limit ≥2 in UTF-16 units. Invalid limit throws RangeError. No audio is produced. |
| `parseCaptions(text)` | Parses simple SRT or WebVTT into Cue[] with integer start and end in milliseconds and text. Throws on malformed times or missing text. No styled cues, position settings or metadata blocks. |
| `formatCaptions(rows,format)` | Serializes ordered cues as srt or vtt. Requires positive durations, nonempty text, nondecreasing start times and at least one cue. Invalid data throws. Overlap is possible. |

## Model initialization and Fili

`create(model)` is available in basic and full builds. It accepts the parsed five-array JSON from the bundled Fili file and returns a full toolkit. Treat the model schema as private. Use only a trusted matching model. The browser-only named export `loadFili(url)` accepts a URL or string and returns Promise&lt;Toolkit&gt;. It fetches only that URL, detects gzip magic, handles browser-decoded responses and parses the model. Network, CORS, decompression and JSON errors reject. Serve browser assets on the same origin or allow the model through CORS. Node resolves the bundled file relative to the package.

| Full toolkit call | Result and contract |
|---|---|
| `restoreFili(text)` | Adds predicted marks to runs of up to eight space-separated words at a time. Keeps typed marks and leaves uncertain forms alone. Review technical and mixed text before use. |
| `predictMarks(text,right='')` | Null or Ghost with value, current and marks. Each mark has index of its base in the original text, base and mark. Current is the last suggested word or empty. Pass 1–8 Thaana words of up to 36 code units each, joined by single spaces, and an optional right neighbor. |
| `known(word)` | Exact corpus membership boolean. Absence does not establish a misspelling. |
| `candidates(word)` | Compatible full spellings for an incomplete word. Empty for an exact known spelling or no match. |
| `reviewFili(text,explore=false)` | Reading[] with raw, start, end, options, pick, reason, evidence and share. Empty pick means abstention. Explore permits more missing marks. Evidence counts contextual support. Share is a ranking score, not a calibrated probability. |

Only load the model once per worker. In Node the first full call may block the event loop. Warm a worker with known('ދިވެހި') before serving traffic. The basic API never needs the Fili asset.

## Register and review

| Call | Result |
| --- | --- |
| `findAtolls(query='')` | Administrative records with code, dvCode, iso, name, dv, official and officialDv. Malé has no dvCode. |
| `findIslands(query='', atoll='')` | Matches code or name. Each result has code, atoll, name, dv, category and capital. Filter by exact atoll code, e.g. GDh. Keep the feature code as the ID because names repeat and both name fields can be null. |
| `adminTerms(query='')` | English and Dhivehi pairs for common administrative labels. This glossary needs local review before official use. |
| `recoverLegacy(text,order)` | Returns value and validation warnings for selected ASCII Divehi phonetic runs. Choose logical for divehi or visual for ihevid. Visual order reverses each line while keeping decimal runs together. Rejects Unicode input. English in the selection will also convert. Other key layouts need their own maps. |
| `morphology(word)` | Literal suffix hypotheses with stem, suffix and role. Multiple results are possible. A surface stem can differ from the dictionary form. |
| `reviewSentence(text)` | Spellcheck plus detached suffix hints of kind spacing. Show the exact raw span and ask before accepting a fix. Suggestions can overlap. |

Both register searches match substrings and ignore fili, accents and case. Empty queries return all records. See DATA.md for attribution.
