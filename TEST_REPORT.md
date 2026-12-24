# Thaana for ChatGPT 0.8.0 candidate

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

0.8.0 adds upgrade and opt-in tests, checks studio prompts, and measures the prediction strip against the composer during typing and page transforms. Live site appearance still requires an on-device check.

## 0.8.0 media checks

The browser suite tests subtitle import, round trip, invalid cues, draft protection, no connection on file selection, and a mocked companion request. The companion unit suite tests PPTX, authorization, limits, a vision stub and speaker alignment. Validate Chrome permission prompts, local voice availability and real inference on supported hardware before release.

## Regression coverage

The fixture generator creates PDFs in memory with Noto Sans Thaana. Tests compare original Unicode text, including vowel marks, page breaks, question marks and numbers. Chromium also prints the actual Studio print view and passes the PDF to the companion endpoint. The browser test substitutes the local HTTP transport and the permission dialog. The companion independently tests a live loopback connection.

Test 62 probes the real browser speech inventory. A missing local Dhivehi voice must show an explicit unavailable state. Test 63 uses simulated speech events for playback, error handling and stopping. A passing browser suite alone does not certify audible playback or pronunciation.
