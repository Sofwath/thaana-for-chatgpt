# Thaana · Dhivehi toolkit for developers

Type `divehi` to get **ދިވެހި**, restore missing fili, check translations or extract text from a scanned document. Use the SDK in your own app or try the Chrome extension.

**[Download stable Chrome v0.11.0](https://github.com/Sofwath/thaana-for-chatgpt/releases/download/v0.11.0/Thaana_for_ChatGPT_v0.11.0.zip)** · [Installation and controls](CHROME.md) · [Watch the demo with Dhivehi speech](https://raw.githubusercontent.com/Sofwath/thaana-for-chatgpt/main/docs/Thaana-Dhivehi-Showcase.mp4)

| Track | Version | Where to start |
| --- | --- | --- |
| Stable Chrome extension | [v0.11.0](https://github.com/Sofwath/thaana-for-chatgpt/releases/tag/v0.11.0) | Unzip the release, open `chrome://extensions`, enable Developer mode and load the folder containing `manifest.json`. |
| Development SDK | 1.0.0 RC 8 | Build from this branch. See the [41 core functions](core/API.md) and [web integrations](core/INTEGRATIONS.md). |
| Development extension | 1.0.0 RC 8 | Test the [new tools](#try-the-new-tools) in a separate Chrome profile. |

## Connect an agent

Use the [agent guide](core/AGENT_GUIDE.md) to install the optional local MCP server. It exposes **25 read-only tools**. Start with `capabilities` to see which local engines are configured. Agents can review fili and grammar, check vocabulary, draft UI labels, compare documents, scan handwriting, extract tables, create searchable PDFs, transcribe audio and synthesize speech. The tools return structured results. Review proposed edits before applying them.

From the directory containing the Python wheel, with Node on PATH

```sh
python3 -m venv .venv
.venv/bin/python -m pip install './thaana_core-1.0.0rc8-py3-none-any.whl[agent]'
.venv/bin/thaana-mcp --schema
```

Get the **Agent Kit ZIP** from the core artifact of a successful [Extension checks run](https://github.com/Sofwath/thaana-for-chatgpt/actions/workflows/ci.yml). Run the server through your client's stdio transport. It needs no API key.

For the optional media tools install the wheel with `[agent,media]`, point `THAANA_MEDIA` to the extracted Media SDK and provide Tesseract 5 for OCR. Speech synthesis requires a separate noncommercial voice model. [See setup, example calls and limits](core/AGENT_GUIDE.md#media-setup).

### What changed in RC8

- The server reuses its text engine. Use `convert_batch` for up to 64 labels, `review_draft` for preferred terms and `diarize` for anonymous speaker intervals. [Setup and examples](core/AGENT_GUIDE.md).
- The kit includes a Python wheel, an npm tarball, tool schemas, an offline handbook, checksums and client tests. Install locally with `npm install ./thaana-core-1.0.0-rc.8.tgz` or the wheel command above. Registry publication is pending.
- [Review round two](https://github.com/Sofwath/thaana-for-chatgpt/pull/2) adds overlapping live captions, accessible suggestions, placeholder checks and bounded PDF rendering. Searchable PDF highlights now follow the line’s initial strong direction.
- Fili protects code, links and mixed identifiers during restoration. A second pass uses neighboring predictions for single missing marks. [RC7 comparison](bench/README.md#rc8-comparison).
- The [independent review](https://github.com/Sofwath/thaana-for-chatgpt/pull/1) improved document ordering, sensitive-field exclusions, subtitle handling, speech normalization and translation imports. Chrome and Media SDK PDF scans prefer a usable text layer. The MCP PDF tools rasterize every page.
- Results are proposals. Handwriting remains experimental and an unmatched catalog label stays blank. [Evaluation details](bench/README.md).

## Developer preview

- [ICU, YAML, ARB and React](core/INTEGRATIONS.md#icu-yaml-and-flutter) with placeholder checks and a GitHub Action for plain JSON.
- [Draft review](core/INTEGRATIONS.md#writing-review) with personal terms, formal register hints and explicit approval of edits.
- [Lens review](media-sdk/README.md#table-spans-and-review) with line confidence and merged-cell candidates.
- [Searchable copies and text comparison](python/README.md#compare-documents-and-create-searchable-copies) for local document workflows.
- [Evaluation methods](bench/README.md) and [test boundaries](TEST_REPORT.md). Human review and evaluation on unseen writers are still pending.

## Choose a starting point

| Task | Guide |
| --- | --- |
| Add a Thaana keyboard, React input or localized messages | [Web and TypeScript](core/INTEGRATIONS.md) |
| Fix missing fili, normalize Unicode or search place names | [SDK recipes](core/RECIPES.md) · [Examples](core/examples/) |
| Check nested translations in CI | [Catalog checks](#check-translations-before-shipping) |
| Extract strings or convert translation files | [Python and the local API](python/README.md) |
| Scan documents or transcribe audio | [Media SDK](media-sdk/README.md) · [Speaker grouping](python/README.md#mixed-recording-speaker-grouping) |
| Embed a native editor | [SwiftUI and Android](mobile/README.md) |
| Evaluate predictions, grammar or OCR | [Benchmarks](bench/README.md) · [Handwriting results](handwriting/README.md) · [Test coverage](TEST_REPORT.md) |

## Try the SDK locally

Use Node 24 and Python 3.12 to match CI. The core example needs no Chrome installation or registry publish.

```sh
git clone --branch qa/thaana-toolkit-1.0 --single-branch https://github.com/Sofwath/thaana-for-chatgpt.git
cd thaana-for-chatgpt
python3 tests/build_core.py
unzip -o Thaana-Core-1.0.0-rc8.zip
node thaana-core/cli.cjs fili 'ދވހ ރއޖ'
```

Expected output is **ދިވެހި ރާއްޖެ**. For the browser playground run `python3 -m http.server 8080 --bind 127.0.0.1 --directory thaana-core` and open [the local example](http://127.0.0.1:8080/examples/browser.html).

## Check translations before shipping

From the repository root after extracting the SDK, run this self-contained example.

```sh
node --input-type=module <<'JS'
import {inspectCatalog} from './thaana-core/localize.mjs';
const en = {home: {title: 'Hello {name}'}};
const dv = {home: {title: 'ސަލާމް {user}'}};
console.log(inspectCatalog(en, dv));
JS
```

The report flags `/home/title` because the translation changed `{name}` to `{user}`. Fix the placeholder and check again. Run `node thaana-core/examples/check-catalog.mjs en.json dv.json` on your own files. Add a previous English catalog as the third argument to find translations that need another review.

Prefer a visual check? Build the [offline handbook](#offline-developer-site), choose **Check JSON** and paste both catalogs. [Read the report format and limitations](core/INTEGRATIONS.md#check-nested-json-catalogs).

## Documents and speech

Lens reads images and unencrypted PDFs up to 25 MB, 25 pages and 30,000 characters. Use **Export layout JSON** for estimated reading order, tables, field candidates and possible stamps. Check every page against the original. A colored mark cannot establish authenticity. The experimental handwriting model accepts one cropped line at a time. [Read the measured error rates](handwriting/README.md).

Studio dictation shows approximate word ranges. For longer recordings use the subtitle tools below. The optional Python workflow groups speech by speaker. Assign names only after confirming who spoke.

## Chrome extension · 1.0.0 RC 8


This branch is a test build. [Stable v0.11.0](https://github.com/Sofwath/thaana-for-chatgpt/releases/tag/v0.11.0) stays available. To test separately, use a fresh Chrome profile. Unzip the RC and load the inner **thaana-for-chatgpt** folder containing manifest.json from chrome://extensions in Developer mode. Keep one copy active per profile.

### Try the new tools

1. **Anywhere**. On a regular website, click the extension and choose **Type on this tab**. In a textarea type `dhivehi raajje`, wait for the suggestion and press Tab. Choose Fili Ghost for phonetic input and try `dvh rwj`. Pause, move or close the toolbar whenever needed. Reload ends activation. ChatGPT keeps its own controls.
2. **Lens**. Choose **Capture visible tab** or open an image. Select the scan language and optionally Single line and Boost contrast. Click **Scan region** and drag around the heading. Escape cancels. Whole image resets the region for the next scan. Check the text and slider. Saving exports the complete image, including areas outside your selection.
3. **Open Toolkit**. Paste `ދިވހި` to try the proofreader. Click a suggested change and Undo to check it. Grammar hints select text for review. Try Restore fili on `ދވހ ރއޖ`. **Phonetic keys** recovers text typed using the phonetic keyboard layout. It cannot decode arbitrary legacy fonts.
4. **Personal words**. Search 28 place names in Latin or Thaana and click to insert. Import or export up to 200 Latin to Thaana spellings in JSON. Toolkit uses these locally. On ChatGPT enable Remember choices in Smart Latin. Other sites never receive the saved word list.
5. **Dhives Akuru**. Enter `ތާނަ`, click Dhives Akuru, then Use as draft and Back to Thaana. This is an experimental transcription of modern spellings. Some vowel distinctions collapse. Unsupported signs can remain unchanged. Consult a specialist before using it for historical material.
6. **Subtitles**. Open a short recording of Dhivehi speech (up to 5 minutes, 32 MB) or choose Caption tab audio, select one tab and enable audio. Stop to review and edit cues before saving SRT, VTT or plain text. The local recognizer uses approximate 10-second file chunks or 8-second live chunks. It may split words, miss speech, or lag on slower computers. Review the timings and language.

### Permissions and limitations

Chrome scripting runs the typing helpers in the current top-level tab after activation. No additional permanent site access. Changing mode stores that site's origin and mode locally outside private browsing. Password inputs, common payment and verification fields and password forms are excluded by heuristics. Do not enable on sensitive pages. A website can observe text typed into its editors. Embedded frames, canvas-based editors and complex rich-text apps may be incompatible.

Tab captions request a browser share with audio. Only the selected tab's audio goes to the recognizer. Selecting a monitor or window stops the stream. Stop or close the page to end sharing. Nothing is auto-sent to ChatGPT.

### Build from this branch

Run the setup in .github/workflows/ci.yml, including `python tests/script_font.py`, `python tests/ocr_assets.py`, `python tests/voice_assets.py` and the ASR export. Run `python tests/build_release.py` for the extension. Run `python tests/build_core.py` to package the separate [JavaScript library](core/README.md) for Node and the browser.

## Offline developer site

After building the SDK run `python -m pip install Markdown==3.8.2` and `python tests/build_site.py`. Open build/Thaana-Handbook-RC8.html locally or serve it as a static page. The handbook embeds its own model, ten live examples, integration guides, evaluation notes, licensing and a searchable API. Its examples run locally. External reference links require a connection.

## Testing and contributions

Follow [the CI workflow](.github/workflows/ci.yml) for pinned dependencies, model preparation and browser checks. Report the commit, environment, minimal input, expected result and actual output. Use synthetic examples and keep private chat text, credentials and recordings out of reports. See [test coverage](TEST_REPORT.md) and [independent evaluation](bench/README.md).

## Licensing

Original code uses the [MIT license](LICENSE). Models, data, fonts and third-party libraries have [separate terms](THIRD_PARTY_NOTICES.md). Preserve the [data notice](core/DATA.md), [Javaabu license](core/Javaabu-LICENSE.md) and [JTK notice](core/JTK-LICENSE.md). Check the noncommercial restrictions on the optional [voice components](CHROME.md#optional-dhivehi-voice-for-apple-silicon-macs) before distribution.
