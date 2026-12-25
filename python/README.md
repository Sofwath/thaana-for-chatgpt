# Python and loopback API

From the repo root build the core ZIP, install setuptools and wheel and run `python tests/build_python.py` with PyMuPDF installed for the PDF test. Install the generated wheel with `python -m pip install ./thaana_core-1.0.0rc8-py3-none-any.whl`. Python 3.10+ includes everything needed for the first two functions.

```python
from thaana_core import strip_fili, normalize_digits, call, batch
print(strip_fili('ދިވެހި'), normalize_digits('٢٣'))
print(call('restoreFili','ދވހ ރއޖ'))
print(batch([['findIslands','Vaadhoo','GDh'],['keyboardText','divehi']]))
```

Install Node 20+ on PATH for call and batch. The wheel embeds the JS engine and data. Each batch starts one process with a 30 second timeout for up to 500 calls. Use API.md signatures for every function except create and glossary. Arguments and results use JSON. Invalid calls raise ValueError. Node offsets use UTF-16 code units.

For local scripts run `python -m thaana_core`. Stop with Ctrl+C. Only use on a trusted single-user computer. Other local processes can call the endpoint. No authentication, remote deployment or browser access is provided.

```sh
curl -H 'Content-Type: application/json' -d '{"method":"keyboardText","text":"divehi"}' http://127.0.0.1:48722/v1/text
```

POST accepts up to 4,096 characters and 64 KiB. Returns a JSON result field. Allowed methods are restoreFili, stripFili, transliterate, searchKey, morphology, reviewSentence, findIslands, findAtolls, validate, toLatin and keyboardText. Invalid input returns 400, forbidden host or browser origin 403, unsupported path 404, excessive size 413, wrong content type 415 and unavailable runtime 503.

## Legacy document preview

```python
from thaana_core.recovery import recover_document
for span in recover_document('archive.docx','Actual font name','visual'):
    print(span['index'],span['raw'],span['value'],span['warnings'])
```

Only use trusted documents. DOCX checks explicit ASCII fonts on main body runs. PDF needs optional PyMuPDF and an existing text layer. Check its separate terms before redistribution. Index counts runs or PDF pages from zero. Choose logical for divehi or visual for ihevid. Verify the layout with a known word. Only ASCII spans in the chosen font convert. Inherited styles, scans, glyph substitution, other keyboard layouts and split runs require manual review. Keep originals.

## Translation catalogs

Run these commands after installing the wheel. No Node runtime is needed for catalog work.

```sh
python -m thaana_core.catalog extract page.html source.json
python -m thaana_core.catalog extract app.py python-source.json
python -m thaana_core.catalog audit source.json dv.json
python -m thaana_core.catalog convert dv.json dv.strings
python -m thaana_core.catalog convert dv.json dv.xlf
python -m thaana_core.catalog convert android-ids.json strings.xml
```

Extraction captures static HTML text and title, placeholder, alt and aria-label attributes outside scripts, styles, code, pre and templates. Python extraction uses syntax trees for literal t, gettext and _ calls. Review fragments manually. Extraction and conversion create new files exclusively.

Convert between flat UTF-8 JSON, simple Apple .strings, plain Android string resources with lowercase IDs and XLIFF 1.2 text units. XLIFF export uses keys as source messages and values as Dhivehi targets. Metadata, formatting, comments, plurals, rich markup, runtime expressions and full ICU syntax do not round-trip. Test native output in your target build before deploying.

Audit writes a JSON list of key and issue pairs. A nonempty list exits with code 1. Checks include missing and extra keys, named slots, common printf and dollar placeholders, bidi controls and stray vowel marks. Linguistic appropriateness still needs fluent review.

## Mixed recording speaker grouping

For one mixed mono WAV install the optional local runtime with `python -m pip install sherpa-onnx==2.0.4`. Download the [segmentation archive](https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2) and extract model.onnx. Download the [speaker embedding model](https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_campplus_sv_en_voxceleb_16k.onnx) as emb.onnx. Check the respective terms before deploying. Both files stay external and the adapter checks their hashes before use. Record only with appropriate permission.

```python
from thaana_core.speakers import diarize, assign
import json
from pathlib import Path
turns = diarize('meeting.wav', 'model.onnx', 'emb.onnx', count=4)
words = json.loads(Path('timed.json').read_text())['words']
print(assign(words, turns))
```

Use signed PCM16 mono at 16 kHz, one second to 15 minutes. Set count to 1–16 when known, or omit to estimate. Time is in seconds from the same audio origin. Turn IDs S1, S2 and so on are anonymous and unique only within this run. Export timed.json from transcribeTimed for short clips. For longer recordings pass the word list returned by transcribeTracks using one mixed track beginning at zero. assign returns copies with speaker and candidates. Gaps and overlaps have a null speaker. It needs no inference dependencies.

The [four-speaker test recording](https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-segmentation-models/0-four-speakers-zh.wav) produced 11 intervals and five inferred groups in automatic mode. With count=4 it returned 10 intervals in four groups. This is a smoke test on Chinese speech. Turn accuracy on Dhivehi speech remains unmeasured. Correct labels manually before attributing a quote.

## Speaker-attributed subtitles

Use the voice directory in the extracted Media SDK. Install NumPy and onnxruntime 1.22.0. Install sherpa-onnx 2.0.4 only for speaker grouping. Use a local recording you have permission to process.

```sh
python -m thaana_core.meeting meeting.wav ./voice ./out --models model.onnx emb.onnx --count 3
```

The new output directory contains meeting.json with words, turns and cues, plus meeting.srt and meeting.vtt. Audio stays local. Input must be a 1–900 second mono WAV in signed PCM16 at 16 kHz. Omit --count to estimate the speaker count. Omit --models and --count for transcription alone. For a previously checked recording pass --names names.json containing a mapping such as {"S1":"Host"}. Speaker IDs reflect clustering within a recording. A person must confirm names. Recheck after a model or input change. Unassigned and overlapping words remain explicitly labeled. Time boundaries are approximate. Short turns, silence and noise can cause errors.

## Additional catalog formats

Use .arb, .csv, .tsv and singular .po files. For .po install Babel 2.17.0. The converter supports flat ARB messages and drops metadata. CSV and TSV use key and value headers and reject formula-like exports. PO contexts, fuzzy messages and plural forms require separate review. Preserve originals.

```sh
python -m thaana_core.catalog sync en.json dv.json --out next.json
python -m thaana_core.catalog audit en.json next.json
python -m thaana_core.catalog convert next.json dv.po
```

Sync retains existing translations on matching IDs, leaves missing values blank and lists obsolete keys. It does not overwrite the input.

## Independent review

Use a private JSON array with unique string id, kind (dictionary or grammar), input, optional context and optional prediction. Create two separate packets. Send only blank packets to two fluent reviewers. Ask them to enter a distinct reviewer ID and fill answer for each item. To mark an acceptable grammar example repeat the original in answer. Keep reviewer identities and source material private.

```sh
python -m thaana_core.review key.json first.json
python -m thaana_core.review key.json second.json
python -m thaana_core.review key.json results.json --reviews first.json second.json
```

Exact agreement is exported separately from disagreements and missing answers. Prediction scores cover only agreed items. Report coverage and disagreements with those scores. IDs do not prove fluency or independence. Resolve alternative spellings and regional variation manually. Nothing is automatically incorporated into the production dictionary.

## Agent integration

Follow the [agent guide](../core/AGENT_GUIDE.md). Install the wheel extra with `python -m pip install './thaana_core-1.0.0rc8-py3-none-any.whl[agent]'`. Run `thaana-mcp --schema` for discovery. Use `thaana-mcp` with an MCP stdio client.

## Compare documents and create searchable copies

```sh
python -m thaana_core.documents compare before.txt after.txt changes.json
python -m pip install PyMuPDF==1.26.6
python -m thaana_core.documents searchable scan.pdf Lens-layout.json searchable.pdf
```

Use the exact PDF scanned in Lens and the matching export. If correcting JSON, edit only lines[].text and preserve one line per box. The exporter checks geometry and page counts, but cannot verify document identity. Each output page is a flattened raster at OCR resolution plus invisible PDF ActualText. Supporting readers can search mixed-script text. Other readers may expose placeholder glyphs. The output drops original links, signatures, metadata, editable fields and vector content. Retain the original and check every page. Never use this workflow for redaction. Review PyMuPDF's separate license before distribution.

Media support is optional. Install the wheel with `[agent,media]` and use [the agent guide](../core/AGENT_GUIDE.md) for runtime configuration and payload limits. Document and media tools accept inline bytes. The operator configures the local models. The MCP client never supplies an arbitrary path. Use the diarize tool with the speakers extra for anonymous intervals or the meeting command for combined output. The MCP server reuses a text worker across calls. Direct Python batch calls continue to run in isolated processes.
