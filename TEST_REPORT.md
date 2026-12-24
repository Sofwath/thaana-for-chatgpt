# Thaana for ChatGPT 0.6.0 candidate

See the Extension checks run for the exact commit and results. The browser gate fails on skipped tests and incomplete runs.

- Node covers settings, DOM behavior, keyboard handling, reply requests, dictionary forms, mixed English contexts, personal vocabulary, ranking, vowel suggestions and existing studio tools.
- Python checks syntax, extension assets, permissions, page wiring and packaging.
- Playwright loads the extension in Chromium against a controlled ChatGPT-shaped fixture. The inline cases exercise clicks, keyboard shortcuts, correction consent, caret placement, dismissal, settings, selection and composition events. No live account or model is involved.

Before public release, verify the current signed-in ChatGPT editor, native IMEs, macOS shortcuts, browser zoom, dark mode and upgrades on desktop Chrome. Review vocabulary and phrase choices with native speakers. Automated checks do not establish linguistic accuracy.
