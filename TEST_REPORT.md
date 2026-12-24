# Thaana for ChatGPT 0.5.0

## Run results

- 77 JavaScript tests passed under Node 24 with jsdom. Includes 37 DOM integration checks and 40 settings, keyboard and reply checks. The studio tests cover all 11 bilingual prompts, keeping edits, protecting existing drafts, switching languages, copying and preparing downloads.
- 5 Python package checks passed. These check the manifest and permissions, local assets, page wiring, font and icon presence, and JavaScript syntax.
- A separately generated DOCX passed ZIP integrity validation and reopened with python-docx with its two lines of mixed-script text unchanged. Visual Word rendering remains unverified.
- The standalone preview passed a separate jsdom conversion smoke test. The packaged files were checked for common secret patterns and workspace paths.

## Outstanding

The browser suite runs in GitHub Actions in Chromium against an isolated ChatGPT-shaped page. It requires at least 28 cases, no missing results and no skips. See the run for the exact commit for results. No signed-in user session is involved.

For live acceptance, check a clean Chrome profile and an upgrade from 0.3.1. Verify panel opening, selection import, keyboard shortcuts, contenteditable draft switching, Print to PDF, real downloads, narrow layouts, both themes and demo privacy. Test real ChatGPT replies, image prompts and scans separately. Have native speakers review interface wording, transliteration suggestions and generated answers. No model accuracy claims are made.
