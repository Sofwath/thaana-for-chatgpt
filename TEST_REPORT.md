# Thaana for ChatGPT v0.3.1 | Test report

69 passed. 24 browser tests remain unrun. No live ChatGPT session was used.

The new simulated test exercises beforeinput typing and manual conversion on the writing pad. Live desktop Chrome behavior remains unconfirmed.

Added a settings direction, connection status, image menu translation and English restoration test.

Rich-editor spacing after clearing, empty language switches, heading translation, placeholder state and tab demo flag covered. CSS layout, live placeholders, profile masking and actual response language need visual checks.

## Automated coverage

- 11 settings tests cover defaults, persistence, malformed imports, queued changes and recovery.
- 24 simulated page tests cover label restoration, protected content, glossary edits, popup and options, toolbar, draft insertion, keyboard scope and switching both ways while preserving a question.
- 14 keyboard tests cover phonetic keys, Shift, punctuation, shortcuts, selections, native script, composition and insertion failures.
- 15 reply tests cover visible instructions, selection preservation, user edits, repeated drafts, rich text simulation, failure handling and no automatic submission.
- 5 package checks cover the manifest, local assets, HTML wiring, permissions and JavaScript syntax.

The first run hit a missing glossary object while waiting for asynchronous fixture storage. The test now waits for the object and both edits. All assertions passed on rerun.

## Remaining checks

Chrome for Testing failed to create a process socket in the workspace. Native editing, undo, live composer compatibility, rendering and clipboard access remain unverified. The simulated tests use jsdom and mocked browser APIs. No native linguistic review or model quality evaluation was performed.

After loading, try typing divehi in a new chat. Confirm ދިވެހި appears with one visible language request. Switch to English and confirm only the request changes. Switch back, send a question and check the answer. Test again after clearing the draft and with a link or code block.

## Reproduce

From tests run npm ci then npm test. Run python3 tests/check_package.py from the extension directory. The archive includes tests/RESULTS.txt and tests/test_extension.py for browser testing.
