# Thaana for ChatGPT 0.5.0 beta

## Run results

- 69 JavaScript tests passed under Node 24 with jsdom. Includes 29 DOM integration checks and 40 settings, keyboard and reply checks. The studio tests cover all 11 bilingual prompts, keeping edits, protecting existing drafts, switching languages, copying and preparing downloads.
- 5 Python package checks passed. These check the manifest and permissions, local assets, page wiring, font and icon presence, and JavaScript syntax.
- A separately generated DOCX passed ZIP integrity validation and reopened with python-docx with its two lines of mixed-script text unchanged. Visual Word rendering remains unverified.
- The standalone preview passed a separate jsdom conversion smoke test. The packaged files were checked for common secret patterns and workspace paths.

## Outstanding

The local browser launcher was missing its target binary. Chrome for Testing 159 was also tried and exited before startup because the environment denied a process singleton socket. No browser test passed or failed at the assertion level. Local browser execution is unavailable. Check the GitHub Actions run for this exact commit for the browser results. The release gate requires every browser case to pass. Tests use a fixture, never an authenticated ChatGPT account.

Before release, check a clean Chrome profile and an upgrade from 0.3.1. Verify panel opening, selection import, keyboard shortcuts, contenteditable draft switching, Print to PDF, real downloads, narrow layouts, both themes and demo privacy. Test real ChatGPT replies, image prompts and scans separately. Have native speakers review interface wording, transliteration suggestions and generated answers. No model accuracy claims are made.
