# Thaana toolkit test coverage

Stable Chrome is [v0.11.0](https://github.com/Sofwath/thaana-for-chatgpt/releases/tag/v0.11.0). This development branch tests Chrome 1.0.0 RC 8 and SDK 1.0.0 RC 8. Use [Actions](https://github.com/Sofwath/thaana-for-chatgpt/actions) to check the exact revision before installing.

## Developer checks

- Build the SDK with `python tests/build_core.py`. Run `python tests/check_core.py` with TypeScript available. This installs a packed consumer, tests API contracts and checks the catalog command on clean, stale, missing and malformed inputs.
- Build the handbook with `python tests/build_site.py` and run `node tests/site.cjs` with the tests dependencies available. The suite covers interactive examples, label review and nested JSON checks.
- Run `npm test --prefix tests` after installing the test dependencies. The Fili worker tests cover recovery after a missing model, simultaneous Smart and Fast requests and reuse of the local model.
- Use [the complete workflow](.github/workflows/ci.yml) for Chromium, local speech, OCR, Python, native adapters and the Mac companion. These checks do not certify real-world recognition accuracy.

## Extension checks

See the Extension checks run for the exact commit and results. The browser gate fails on skipped tests and incomplete runs.

- Node covers settings, DOM behavior, keyboard handling, reply requests, dictionary forms, mixed English contexts, personal vocabulary, ranking, vowel suggestions and existing studio tools.
- Python checks syntax, extension assets, permissions, page wiring and packaging.
- Playwright loads the extension in Chromium against a controlled ChatGPT-shaped fixture. The inline cases exercise clicks, keyboard shortcuts, correction consent, caret placement, dismissal, settings, selection and composition events. No live account or model is involved.

Before public release, verify the current signed-in ChatGPT editor, native IMEs, macOS shortcuts, browser zoom, dark mode and upgrades on desktop Chrome. Review vocabulary and phrase choices with native speakers. Automated checks do not establish linguistic accuracy.

## Offline prediction benchmark

Hold out articles whose numeric ID is divisible by ten. Remove identical training sequences from evaluation. Evaluate each word after the first in unique filtered runs of at least four words. Words outside the vocabulary and positions with no suggestions count as misses. This is a Wikipedia benchmark with filtered Thaana tokens. Chat accuracy is unknown.

The fixed corpus has 5,260 held-out sequences and 33,874 positions. One previous word gave 5,176 top-three hits. Up to three previous words gave 5,447 hits. See HELDOUT in the workflow logs for the separately measured inline suggestions after phrase rules and spelling filters. The inline grammar tests cover warning visibility and dismissal. Studio tests cover review, formal alternatives, undo, and semantic prompt preparation. No live model answers are scored.

## Layout checks

Chromium checks cover typing in the 1255 × 788 layout, a moving bottom composer, a 390 px viewport, in-page demo mode and plain form placeholder restoration. Verify the live page separately before recording.

The suite includes upgrade and opt-in tests, checks studio prompts, and measures the prediction strip against the composer during typing and page transforms. Live site appearance still requires an on-device check.

## Media checks

The browser suite tests subtitle import, round trip, invalid cues, draft protection, no connection on file selection, and a mocked companion request. The companion unit suite tests PPTX, authorization, limits, a vision stub and speaker alignment. Validate Chrome permission prompts, local voice availability and real inference on supported hardware before release.

## Regression coverage

The fixture generator creates PDFs in memory with Noto Sans Thaana. Tests compare original Unicode text, including vowel marks, page breaks, question marks and numbers. Chromium also prints the actual Studio print view and passes the PDF to the companion endpoint. The browser test substitutes the local HTTP transport and the permission dialog. The companion independently tests a live loopback connection.

Test 62 probes the real browser speech inventory. A missing local Dhivehi voice must show an explicit unavailable state. Test 63 uses simulated speech events for playback, error handling and stopping. A passing browser suite alone does not certify audible playback or pronunciation.

## Agent and document checks

The installed agent wheel is tested using an MCP stdio client. CI requires 25 discoverable read-only tools with output schemas and rejects invalid conversion requests. Browser checks exercise Lens confidence display and selection. Synthetic line tests include missing grid dividers and RTL ordering. Python tests check mixed-script ActualText extraction, search, invalid page orders and handwriting evaluation split integrity.

Tested components include React static rendering and Flutter-style ARB fixtures. Full Next.js and Flutter applications, physical devices, independent native review and writer-disjoint handwriting accuracy remain separate release gates.

### RC8 media acceptance

`tests/agent_media.py` drives the installed wheel through MCP stdio. It checks an English raster, a printed Thaana fixture, a synthetic merged-cell grid, searchable text after PDF export, timestamps on a demo recording and a nonempty WAV from a separately downloaded pinned voice model. The handwriting smoke test exercises the single-line engine on rendered input. It does not establish writer-independent accuracy. No generated user speech, private data or voice model is published with the build.

### RC8 performance and limitations

One local Linux comparison used the installed RC7 and RC8 wheels, the same Python environment and the JavaScript MCP client 1.32.3. Median milliseconds for seven sequential requests per tool in one session follow. Discovery took 445 ms and 479 ms respectively. The first conversion and first model load still incur startup costs. These small samples are diagnostics, with no latency guarantee.

| Tool | RC7 | RC8 |
| --- | ---: | ---: |
| convert_text | 90.25 | 2.00 |
| review_fili | 310.89 | 3.69 |
| validate_localization | 1.84 | 1.81 |
| evaluate | 2.08 | 1.89 |

Worker tests cover concurrent pipe framing, failure recovery, timeouts and forbidden calls. The local speaker test used a single demo clip with count set to one. Multi-speaker identity and turn accuracy remain unverified. The PDF test checks Thaana word positions and extraction in PyMuPDF. Coordinates within mixed-direction lines remain approximate. Caption timing and announcements still need real assistive-technology testing. See [language evaluation](bench/README.md#rc8-comparison).
