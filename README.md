# Thaana for ChatGPT 0.8.0 candidate

## Browser voice beta

Use the packaged ZIP. If developing from source, run `python tests/voice_assets.py` first to prepare the bundled ONNX runtime, then load the extension directory. The production ZIP already includes this runtime.

1. Open Writing studio and expand **🔊 އަޑުއަހާ · Dhivehi voice** near the top.
2. Click **Download Dhivehi voice** once. Keep the panel open while the pinned 114 MB model is downloaded from Hugging Face and verified. Allow extra disk space for Chrome’s cache. For personal noncommercial use.
3. Choose **Test voice**. If Chrome blocks playback, click Resume. The reader starts on demand without a server, shared key or Python installation. Closing the panel ends playback. Removing the extension or clearing its cache can require another download.
4. Use the speaker below a ChatGPT reply in Dhivehi mode, right-click selected text on ChatGPT and choose Read in Dhivehi, or use Read draft. English words, linked URLs and code blocks in replies are skipped. Text is processed locally. The ChatGPT website itself still needs internet.
5. Choose 0.5×–2× and pause, resume, stop or replay. Download the combined 16 kHz mono WAV when all parts have been prepared. Export uses the original rate. Stop discards the current audio. The reader keeps the original draft unchanged.

Numeric dates use day/month/year or ISO year-month-day. Check the spoken preview for ambiguous dates, amounts and identifiers. Number expansions are experimental. Studio accepts 14,500 characters in Write. Replies and selections are limited to 30,000 characters or 500 short segments, whichever comes first. Use smaller selections for longer documents.

## New in Writing Studio

AI tools can prepare a web research request, a review of extracted scan text, and translations to Dhivehi, English, Arabic, Bengali or Hindi. You review and send the draft in ChatGPT. Web access depends on your account. Documents or plain transcripts longer than the 14,500-character editor limit download as TXT instead of replacing the draft.

Open Media, slides and subtitles. Choose Photo + Thaana to compose a 1080 × 1350 PNG on a local photo with the first line as a title. The photo stays in Chrome. The optional companion can also extract PDF text, with a local vision fallback on scanned pages. Import plain SRT or WebVTT up to 2 MiB, edit timestamps and speaker labels, export either format or send the transcript to Write for minutes and document exports. Cue styling, positioning, metadata and advanced WebVTT features are outside this editor. The older Read aloud on device option needs an installed Dhivehi system voice. Select Read aloud on device and click Test voice to hear a short sample without changing your draft. A missing voice is reported explicitly. No fallback to English or network speech.

For editable PowerPoint and optional audio, OCR and silent video adapters, see the [local companion setup](https://github.com/Sofwath/thaana-for-chatgpt/blob/candidate/thaana-0.8.0/companion/README.md). Model weights are separate. The panel sends only the selected file or displayed text when you run a task, plus the session key to the local service. Check tools sends the key alone. Keep the panel and terminal out of recordings.

## ދިވެހިން ލިޔަމާ

ދިވެހި ހޮވާ. ތާނަ ކީބޯޑު އޮންކޮށް divehi ލިޔުމުން ދިވެހި މިހެން ފެންނާނެ. އިނގިރޭސިން ލިޔުމަށް English ހޮވާ.

## Install or update on desktop Chrome

Extract the ZIP. For an update, copy the contents of thaana-for-chatgpt into the folder Chrome already uses, replacing existing files. Keep manifest.json at the same level. Open chrome://extensions and click Reload on the extension. Refresh open ChatGPT tabs.

For a new installation, open chrome://extensions, enable Developer mode and choose Load unpacked. Select the folder containing manifest.json. Open https://chatgpt.com/ and pin the extension. This extension does not run in the native mobile app.

## Writing assistance in 0.8.0

The offline model uses up to three preceding words within the current text node. It backs off to shorter histories where needed. Try typing ދިވެހި ރާއްޖޭގެ and a space. Longer contexts can suggest ގައުމީ. Suggestions are optional and never send text.

- The spelling list combines 1,346 distinct built-in forms and 21,886 forms observed in Dhivehi Wikipedia. After removing overlap, there are 22,769 distinct Thaana strings. These include names, variants and inflections. None of the corpus entries have been independently certified by linguists.
- Open Writing studio → Latin → ތާނަ → Spelling list. Search by script or approximate Latin key. Wiki marks observed forms. Review loads a candidate into editable fields. Check both fields before saving to the personal dictionary. A conflicting spelling is searchable in Thaana and excluded from automatic corpus suggestions.
- In Write, try އިއްޔެ ދާނަން to flag a possible time mismatch. Turn on Review formal language for optional pronoun alternatives. Undo restores the last accepted edit. Local rules cover a small set of tense, person, punctuation and register patterns. They may misread indirect speech, dialects and unusual contexts.
- For a deeper review, choose AI tools → Grammar and meaning and inspect the draft. ChatGPT processes it only when you choose to send it. It may miss ambiguity or suggest changes that alter the meaning.
- Offline predictions use no chat history or network access. See THIRD_PARTY_NOTICES.md for its license and attribution. The pinned source is downloaded only when retraining the model.

## Inline suggestions

In Dhivehi mode, turn on Suggestions in the popup or options page. Suggestions use local spelling rules, a phrase list and 1,434 Latin spellings mapped to 1,346 distinct Thaana forms. These include alternate spellings and generated forms. They have not all been reviewed by native speakers.

- With Keyboard on, type di to see completions for ދި. With Keyboard off, type dhi to see ދިވެހި.
- Click a candidate or use Alt/Option plus 1, 2 or 3 in right-to-left order. Press Escape to dismiss. Space and Enter keep their normal behavior.
- After ދިވެހި press Space to see next words such as ރާއްޖެ. Try pasting ދިވހި to review a missing vowel. Corrections only change the active word when you accept them.
- Mixed mode in the writing studio considers neighboring words. Try `dhoni akee kobaa?` or `dhoniakee kobaa?` for ދޯނިއަކީ ކޮބާ؟. This joining rule covers dhoni, mashuni and Dhivehi with selected spelling variants. It preserves “at noon” in mixed text and can convert “male ah dhanee” to މާލެ އަށް ދަނީ. Add custom spellings or keep a Latin word unchanged in the studio dictionary.
- The inline list uses the text around your caret. It does not use a server or learn from chat history. Suggestions pause during IME composition and range selection. Rich-editor context is limited to one text node. Double-check ambiguous words, unfamiliar names and generated endings.

## Use the controls

The floating English or ދިވެހި button names the language you can switch to. The choice applies across tabs. Use the adjacent tools button for eight prompts, a writing pad with clickable keys, and reply tools. On the keyboard, hold Shift for the lower character. Type divehi for ދިވެހި and waharenq for އަހަރެން. The mapping follows https://learn.microsoft.com/en-us/globalization/keyboards/kbddiv1.html key by key. Pasting preserves the original script.

Switch off Keyboard in the popup to write English prompts while requesting Thaana replies. Replies is off by default, including after upgrading. Turning it on adds a visible language request when you start typing in the rich editor or focus a plain text field. Review it before sending. It becomes part of the chat when sent. English mode restores original site labels and typing without adding a language instruction. Disable Replies and remove any existing request from your draft for standard ChatGPT behavior. Account preferences are optional and can conflict with switching.

## Coverage and privacy

250 editable English labels are matched in recognized interface areas. Some setup text, errors, unknown labels and new site features may remain English. Existing conversations stay in their original language. To translate a previous answer use the translation action and send the prepared request. The model determines the wording and may not always follow the instruction.

The extension processes visible page content and keyboard events locally on chatgpt.com and chat.openai.com. Only preferences, personal spellings and glossary overrides go to extension storage. No added API key, external translator or automatic submission. If input fails try the Write pad, copy your text and paste it into ChatGPT. Disable the extension and refresh to remove all tools. This is an independent project.


## Recording a demo

Open a new chat and collapse the sidebar. Use a regular fresh chat for image tools. After the last reload, open the floating tools and click Demo OFF to change it to Demo ON, or use Demo mode in the extension popup. It masks the left 80 CSS pixels and hides recognized profile, sidebar and starter elements. While Demo mode is on, inline predictions and the floating mixed-typing preview ignore your saved vocabulary. Turning it off restores those preferences. The separate Writing Studio panel can still show your personal dictionary. Keep it outside the recording area and clear any private drafts before filming. Some other home controls can also disappear. Turn off Demo mode or refresh to restore. Verify the recording preview in both languages. This is a visual aid, not a guarantee of privacy. Stop if the site opens a sidebar, suggestions, account details, or private files. Do not capture the full desktop.

Demo mode pauses automatic language requests even if Replies is enabled. Type a short test question and check the draft before recording. After a refresh, turn Demo mode on again and recheck the page.

## Mixed typing and local review

- In the floating tools, open Write and switch on Mixed typing. Type “mi PDF file translate koh dhey”. Check the live preview, then Copy or Add to draft. Switch mixed typing off to see the original input unchanged.
- In Writing studio, select Latin → ތާނަ. Mixed mode converts known spellings and leaves unknown words alone. Full conversion also guesses unfamiliar spellings. Check names and ambiguous words. English detection is heuristic.
- Open the spelling list to save a custom Thaana spelling or mark a word Keep Latin. Up to 500 choices stay in local extension storage, separate from the interface glossary and its exports. Remove any entry in the list.
- Review highlights repeated words and vowel mark issues. Select Find or apply a suggestion. Undo reverses the most recent fix. The list shows up to 24 issues at a time. This is a mechanical check, not a grammar model.
- Take a conversion straight into Write or AI tools. Last reply imports text from the most recent assistant message into Write on request, ready for editing and export. The extension never sends it automatically.

## Writing studio · Chrome 116 or later

Pin the extension. Open ChatGPT and use Writing studio (ލިޔުމުގެ މަރުކަޒު) in the popup. Selecting a passage in ChatGPT and right-clicking it also opens the studio. Press Use selection to bring the selected text into the panel.

- Write uses the ABC/Thaana button to toggle phonetic typing. This panel has its own temporary keyboard and language choices.
- Latin → ތާނަ suggests spelling locally with a built-in dictionary and rules. Try dhivehi raajje. Review unfamiliar words and mixed English carefully. Edit the output directly.
- AI tools prepares an editable prompt. Choose a task, enter your content, then add the preview to an empty ChatGPT draft and review it. Press Send yourself. Attach any image or scan in ChatGPT. Generation and recognition depend on the host model and account.
- Copy, DOCX, PDF and TXT use the visible output, including the prompt in AI tools. To export an answer, select it and import it into Write. PDF uses the print dialog. Choose Save as PDF and disable browser headers and footers. DOCX requests Noto Sans Thaana, so install the included font if Word lacks it.
- The studio keeps text in memory while open. Closing the panel can discard it. Save your work first. A window-wide side panel can remain visible when changing tabs. Check the active chat before inserting.
- Permissions added for the side panel and selection context menu. ChatGPT origin access is unchanged. Text sent to the website via the draft button is subject to the site's data handling.

## Development

Use Node 24 and Python 3.12. Run npm ci --prefix tests then npm test --prefix tests and python tests/check_package.py. Install Playwright with python -m pip install playwright and python -m playwright install chromium. Run python tests/test_extension.py for an isolated ChatGPT-shaped fixture. Test a real signed-in session separately before release.

To reproduce the model, install pyarrow==19.0.1 under Python 3.12 and run python tests/train.py then node tests/benchmark.cjs. The tests require the pinned input checksum and CI checks that the model matches the committed file.

## Recording with 0.8.0

Open the floating tools, verify v0.8.0 and click Demo OFF to switch it on for this tab. The demo suppresses automatic reply instructions and masks common personal controls. It cannot guarantee that new ChatGPT elements are hidden. Inspect the frame before recording and after navigation. Writing studio is accessible from the tools panel and may replace another side panel. Predictions follow the composer width and stay above it when there is room. Ordinary drafts contain only what you enter. ChatGPT chooses its response language.

## Optional Dhivehi voice for Apple silicon Macs

For personal noncommercial use, install Python 3.12 and run `bash start-mac.sh --voice` inside the companion folder. Initial setup downloads dependencies and [Meta MMS Dhivehi](https://huggingface.co/facebook/mms-tts-div) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Weights are separate. Keep Terminal open. In Writing studio open Media, slides and subtitles, select Dhivehi voice · Companion, paste the private session key from Terminal, then click Test voice. Allow access to 127.0.0.1 when prompted. Use Run locally for up to 400 characters of your own text. Restarting creates a new session key. This beta needs Mac playback and pronunciation testing.
