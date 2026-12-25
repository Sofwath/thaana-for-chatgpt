# Thaana · Dhivehi tools for developers

**[Localization and keyboard guide](core/INTEGRATIONS.md) · [Python and local API](python/README.md) · [Media SDK](media-sdk/README.md) · [Mobile](mobile/README.md) · [External evaluation](bench/README.md)**

Original code uses the [MIT license](LICENSE). Third-party material has [separate terms](THIRD_PARTY_NOTICES.md). Keep the [data notice](core/DATA.md), [Javaabu license](core/Javaabu-LICENSE.md) and [JTK notice](core/JTK-LICENSE.md) with their respective components.

**[SDK quick start](core/README.md) · [All 41 functions](core/API.md) · [Integration recipes](core/RECIPES.md) · [Data and limitations](core/DATA.md) · [Examples](core/examples/)**

Build a Dhivehi search field, review missing fili or add Smart Latin to your editor. The SDK runs locally in Node, a browser or a worker. The extension is the companion app for Chrome. The development branch contains SDK RC 5 and Chrome RC 4. No npm registry install or new stable release is implied.

```sh
python3 tests/build_core.py
unzip -o Thaana-Core-1.0.0-rc5.zip
node thaana-core/cli.cjs fili 'ދވހ ރއޖ'
```

Expected output is **ދިވެހި ރާއްޖެ**. For a browser demo run `python3 -m http.server 8080 --bind 127.0.0.1 --directory thaana-core` and visit [the local playground](http://127.0.0.1:8080/examples/browser.html).

After installing the local package per the quick start, try the Unicode helpers without loading the dictionaries.

```js
import {searchKey, graphemes} from 'thaana-core/unicode';
console.log(searchKey('ދިވެހި ٢٠٢٦'));  // ދވހ 2026
console.log(graphemes('ދިވެހި'));        // ['ދި', 'ވެ', 'ހި']
```

## Document scanning

The public branch ships the original experimental handwriting model. The [handwriting report](handwriting/README.md) distinguishes it from the extended evaluation model.

Use **Export layout JSON** after an image or PDF scan to obtain line coordinates, possible stamp locations, estimated reading order, field candidates and ruled grid data. PDF widget entries are metadata. Preserve originals, check visually and keep exports private. See [the document analysis guide](media-sdk/README.md).


For a single handwritten line choose **Dhivehi handwriting · experimental**. Read the [training and evaluation notes](handwriting/README.md). For multi-page printed PDFs call analyzePDF in the media SDK to get page geometry, field candidates and estimated columns.

Studio dictation now shows approximate time ranges. Select a range to highlight the corresponding words before editing. For mixed audio use [optional speaker grouping](python/README.md#mixed-recording-speaker-grouping). For interviews recorded on separate channels see [the audio guide](media-sdk/README.md). For offline extraction, conversion and checking of app strings see [translation catalogs](python/README.md).


Open Thaana Lens, select Dhivehi, English, mixed English and Dhivehi, Arabic, Sinhala or Tamil. Choose an image and scan it, or choose Scan PDF for automatic local rasterization and recognition. PDF scans support up to 25 MB, 25 pages and 30,000 characters. Use unencrypted files. Check every page for missing text. For large printed image text try selecting its approximate pixel size. Reset to Original for small text.

Review fili offers individual vowel changes in Preview. The original stays visible. Export TSV estimates column boundaries from gaps between words in raw image scans. It excludes manual edits. Verify cell order, especially for mixed scripts. The PDF preview shows text and also offers structured exports. For stamps, handwriting and complex tables verify every field manually. [See evaluation methods](bench/README.md).

## Chrome extension · 1.0.0 RC 4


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

## Stable v0.11.0 guide


[**Download v0.11.0 for Chrome**](https://github.com/Sofwath/thaana-for-chatgpt/releases/download/v0.11.0/Thaana_for_ChatGPT_v0.11.0.zip) · [Watch the Smart Latin demo (52 seconds)](https://raw.githubusercontent.com/Sofwath/thaana-for-chatgpt/v0.10.0/docs/Smart-Latin-v0.10.0.mp4) · [Release notes](https://github.com/Sofwath/thaana-for-chatgpt/releases/tag/v0.11.0)

### Fili Ghost and Thaana Lens

Select **Fili Ghost** as your typing mode. Enable suggestions and type `ދވހ ރއޖ` in ChatGPT. The rich text editor previews predicted marks in teal. Tab accepts the phrase, Space accepts the last suggested word and Escape dismisses. Immediately after Space, Backspace restores the original word. Plain text fields only show the suggestion bar. Existing marks stay in place. The model can skip uncertain words.

Select text on an ordinary webpage and right-click **Thaana Lens**. Or open the extension and click **Capture visible tab**. This takes one screenshot of the visible website, including anything private on screen. Lens also opens PNG, JPEG and WebP files. Choose English, Dhivehi or mixed OCR. For a cropped heading try **Single line**. Check every line, especially fili. Draw a box manually if needed. Compare the preview with the slider and save a PNG. Images scale down to a maximum side of 3000 pixels. The overlay samples a solid colour and works best with plain backgrounds.

OCR runs locally. Offline translation covers exact glossary lines only. Latin spelling is approximate. For other translations, open an empty ChatGPT tab in the same window and choose **Prepare draft** in Lens. This shares the original text with the ChatGPT page, which may sync it. Review and send manually, then return to Lens and click **Import reply**. The screenshot stays local. Read aloud uses the existing Writing Studio voice setup.

Developers can use `core/thaana.js` without Chrome. It exports `latin`, `glossary`, `added` and `ghost` via CommonJS and `globalThis.ThaanaCore`. Ghost needs the Fili engine and model. See `tests/test_core.cjs` for examples.

**Type Latin Dhivehi and English together.** Try `maadhama 10 gai Zoom meeting eh onnaane` and press Tab to accept the suggested spelling.

<div dir="rtl" lang="dv">މާދަމާ 10 ގައި Zoom meeting އެއް އޮންނާނެ</div>

Extract the ZIP and load the folder containing `manifest.json` at `chrome://extensions` in Developer mode. To update an unpacked installation, replace the files in the existing folder, click Reload, and refresh ChatGPT.

### Smart Latin

Enable Dhivehi and Suggestions in the popup. Under Typing mode, choose **Smart Latin**. Your Latin keys stay Latin while you draft. The composer pauses the phonetic keyboard until you change modes. Standard remains the default.

* Try `miyadhu varahh reethi dhuvaheh` or `maadhama 10 gai Zoom meeting eh onnaane`. The green preview covers up to nine words on the same line. Click it or press Tab to apply. Escape dismisses it. Option/Alt + 1–3 accepts visible numbered choices. Your usual Undo shortcut reverses an accepted edit.
* Try `MVR 500.25`, `USD 10.05`, `1,000` or `10%`. Review before using. These are suggested readings for unsigned values up to 999,999.99. Long IDs, leading zeroes, dates and invalid grouping are excluded.
* Try `ދވހ ރއޖ` for a two-word preview, `ރއޖ` or `ދިވެެހި` with a Thaana keyboard. Fast Thaana can still suggest missing marks and repeated marks on known spellings.
* **Correct common words on Space** is optional. Only a small set of common spellings such as `miadhu` and `dhivehi` qualify. Immediately press Backspace to restore the Latin spelling. Escape before Space prevents a correction.
* **Remember accepted words locally** is optional. It stores up to 200 explicitly accepted single-word mappings in this Chrome profile. Review or remove them in Options → Smart Latin → Saved choices. Disabling learning pauses use and saving. It does not erase entries. Demo Mode hides personal choices and suspends learning and Space corrections. Manual spelling-list choices take priority.

Suggestions can be wrong for names, dialects and mixed English. The engine leaves unrecognized text alone. Smart Latin does not send prompts or call a remote model. See [research and evaluation](SMART_LATIN.md).

[Watch Smart Fili and Fast Thaana (38 seconds)](https://raw.githubusercontent.com/Sofwath/thaana-for-chatgpt/main/docs/Smart-Fili-and-Fast-Thaana.mp4)

### Try Fili 0.3

Open the extension popup or Options. Enable Dhivehi and Suggestions, then pick a typing mode. Standard keeps the existing keyboard and suggestion behavior.

* **Smart Fili** suggests a missing mark. With the phonetic keyboard on, type `divhi` to get ދިވހި and press Tab when the green suggestion shows ދިވެހި.
* **Fast Thaana** can fill several missing marks. Type `rwj` for ރއޖ and accept ރާއްޖެ. To use the next word as context, put the caret immediately after ވނ in ވނ އަހަރު or ވނ ޖެހޭނީ.

Click the labeled suggestion, press Tab or use Option/Alt+1. Escape dismisses it. Use the editor’s Undo command to reverse the change. Tab only accepts a visible Fili suggestion. Review names and dialect spellings. The feature can abstain and ordinary suggestions stay available.

Fili uses a local model with 94,916 spellings and 1,153,023 word pairs. Only the current word and up to two neighbors are passed to the extension worker for prediction. Fili stores no drafts and makes no external requests. The installed font is unchanged. See fili/NOTICE.md for corpus credits.


### Try Dhivehi dictation

1. Load the extracted extension folder in Chrome. Avoid running two versions at once.
2. Open **Writing Studio → Write → 🎙 އަޑުން ލިޔޭ / Dictate in Dhivehi**.
3. Choose **Record**, allow microphone access, speak a short sentence and choose **Stop and transcribe**. Recording stops after 20 seconds. You can also choose a short audio file that Chrome can decode (0.5–20 seconds, up to 5 MB).
4. Review and edit the Thaana text. Choose **Append to draft** to keep your existing text or **Discard** to clear the preview. Sending to ChatGPT remains a separate action.

The extension processes the recording on your device. No Companion, session key or external transcription service is required. Cancel or close the dictation section to stop capture. The model can miss words, especially names, English terms and regional pronunciation. Use short phrases and check the text. Dictation does not identify speakers or transcribe meetings.

**ދިވެހިން ލިޔަމާ · Write and listen in Dhivehi on desktop Chrome.**

[Download v0.11.0 for Chrome](https://github.com/Sofwath/thaana-for-chatgpt/releases/download/v0.11.0/Thaana_for_ChatGPT_v0.11.0.zip) · [Release notes](https://github.com/Sofwath/thaana-for-chatgpt/releases/tag/v0.11.0) · [Optional Companion](companion/README.md)

Type `divehi` and see **ދިވެހި** appear in ChatGPT. Pick the next word, check a spelling, then listen to the answer with the new **Dhivehi browser voice**.

[![Play the Thaana for ChatGPT showcase with Dhivehi speech (2 minutes 39 seconds)](docs/showcase.jpg)](https://raw.githubusercontent.com/Sofwath/thaana-for-chatgpt/main/docs/Thaana-Dhivehi-Showcase.mp4)

**[Watch the demo](https://raw.githubusercontent.com/Sofwath/thaana-for-chatgpt/main/docs/Thaana-Dhivehi-Showcase.mp4)** · [Download MP4](https://github.com/Sofwath/thaana-for-chatgpt/raw/refs/heads/main/docs/Thaana-Dhivehi-Showcase.mp4?download=1) · 2:39 · 1080p · 11.9 MB

Turn on sound at **0:47** to hear the extension read a passage in Dhivehi. The recording uses a sample conversation and the actual browser voice.

| What you want to do | Where to start |
| --- | --- |
| Switch between Dhivehi and English | Floating language button on ChatGPT |
| Type Thaana, predict words and correct vowel marks | Keyboard and Suggestions in the popup |
| Hear a reply or selected text and save a WAV | 🔊 Dhivehi voice in Writing Studio |
| Mix scripts, save personal spellings or review grammar | Latin → ތާނަ and Write |
| Prepare a letter, translation, image prompt or research question | AI tools, then review and send in ChatGPT |
| Export DOCX, PDF or TXT, make a poster or edit subtitles | Writing Studio and Media |
| Hide common personal controls while recording | Tools → Demo ON |

## ދިވެހިން ލިޔަމާ

ދިވެހި ހޮވާ. ތާނަ ކީބޯޑު އޮންކޮށް divehi ލިޔުމުން ދިވެހި މިހެން ފެންނާނެ. އިނގިރޭސިން ލިޔުމަށް English ހޮވާ.

## Get started

1. Download and extract the Chrome ZIP linked above. Find the folder that directly contains `manifest.json`.
2. In Chrome 116 or newer, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and select that folder. If Chrome reports a missing manifest, open the extracted folder one level deeper and check again.
3. Pin **Thaana for ChatGPT**, open [ChatGPT](https://chatgpt.com/) and refresh any existing tabs. The extension runs on the web in desktop Chrome.
4. If the floating button says **ދިވެހި**, click it. If it says **English**, Dhivehi is already on. Turn on **Keyboard** and **Suggestions** in the extension popup. Type the keys individually. Pasting preserves the original script.
5. Try `dOniwakI kobA?` using Shift for capitals. You should see **ދޯނިއަކީ ކޮބާ؟**. Leave **Replies** off to send just the question. ChatGPT chooses the response language. Click **English** to switch back.

To update, replace the files in the folder Chrome already uses, keeping `manifest.json` at the same level. Click **Reload** on the extension and refresh ChatGPT.

## Hear Dhivehi in Chrome

**ChatGPT’s built-in Read aloud uses a different voice.** Look for the extension’s own speaker while Dhivehi mode is on. The browser voice is experimental.

1. Open **Writing Studio → 🔊 އަޑުއަހާ · Dhivehi voice**. Click **Download Dhivehi voice** and keep the panel open for the one-time model download of about 114 MB. Choose **Test voice**.
2. Use the speaker below a Dhivehi answer, the floating speaker for the latest reply, or select a passage and right-click **Read in Dhivehi**. You can also use **Read draft** in Studio.
3. Pause, resume, replay or adjust playback from 0.5× to 2×. Once all parts are ready, save the WAV at its original speed before pressing Stop.

The browser voice runs locally after download for personal, noncommercial use. No Companion session key or system voice is needed for this option. ChatGPT still requires internet access. See the [model license and credits](THIRD_PARTY_NOTICES.md#browser-voice).

If the speaker is missing, confirm version **0.11.0** at `chrome://extensions`, disable duplicate copies, reload the extension and refresh ChatGPT. Choose **Dhivehi voice** near the top of Studio. The separate **Read aloud on device** option requires an installed system voice. Keep the panel open during playback. Removing the extension or clearing the cache may require another download.

Numeric dates use day/month/year or ISO year-month-day. Check the spoken preview for ambiguous dates, amounts and identifiers. Number expansions are experimental. Studio accepts 14,500 characters in Write. Replies and selections are limited to 30,000 characters or 500 short segments, whichever comes first. Use smaller selections for longer documents.

## New in Writing Studio

AI tools can prepare a web research request, a review of extracted scan text, and translations to Dhivehi, English, Arabic, Bengali or Hindi. You review and send the draft in ChatGPT. Web access depends on your account. Documents or plain transcripts longer than the 14,500-character editor limit download as TXT instead of replacing the draft.

Open Media, slides and subtitles. Choose Photo + Thaana to compose a 1080 × 1350 PNG on a local photo with the first line as a title. The photo stays in Chrome. The optional companion can also extract PDF text, with a local vision fallback on scanned pages. Import plain SRT or WebVTT up to 2 MiB, edit timestamps and speaker labels, export either format or send the transcript to Write for minutes and document exports. Cue styling, positioning, metadata and advanced WebVTT features are outside this editor. The older Read aloud on device option needs an installed Dhivehi system voice. Select Read aloud on device and click Test voice to hear a short sample without changing your draft. A missing voice is reported explicitly. No fallback to English or network speech.

For editable PowerPoint and optional audio, OCR and silent video adapters, see the [local companion setup](companion/README.md). Model weights are separate. The panel sends only the selected file or displayed text when you run a task, plus the session key to the local service. Check tools sends the key alone. Keep the panel and terminal out of recordings.

## Writing assistance in 0.11.0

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

The extension processes visible page content and keyboard events locally on chatgpt.com and chat.openai.com. Preferences, personal spellings and glossary overrides stay in extension storage. The optional voice model downloads from Hugging Face and is cached locally. No added API key, external translator or automatic submission. If input fails try the Write pad, copy your text and paste it into ChatGPT. Disable the extension and refresh to remove all tools. This is an independent project.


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

For 0.11.0 source builds, prepare the ONNX runtime and run `python tests/asr_export.py` with the pinned Python dependencies in `.github/workflows/ci.yml`. The recognition weights are built locally and packaged by CI.

Run `python tests/ocr_assets.py` and `python tests/voice_assets.py` before loading from source to prepare the bundled browser runtime. The release ZIP already includes it.

Use Node 24 and Python 3.12. Run npm ci --prefix tests then npm test --prefix tests and python tests/check_package.py. Install Playwright with python -m pip install playwright and python -m playwright install chromium. Run python tests/test_extension.py for an isolated ChatGPT-shaped fixture. Test a real signed-in session separately before release.

To reproduce the model, install pyarrow==19.0.1 under Python 3.12 and run python tests/train.py then node tests/benchmark.cjs. The tests require the pinned input checksum and CI checks that the model matches the committed file.

## Optional Dhivehi voice for Apple silicon Macs

For personal noncommercial use, install Python 3.12 and run `bash start-mac.sh --voice` inside the companion folder. Initial setup downloads dependencies and [Meta MMS Dhivehi](https://huggingface.co/facebook/mms-tts-div) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Weights are separate. Keep Terminal open. In Writing studio open Media, slides and subtitles, select Dhivehi voice · Companion, paste the private session key from Terminal, then click Test voice. Allow access to 127.0.0.1 when prompted. Use Run locally for up to 400 characters of your own text. Restarting creates a new session key. This beta needs Mac playback and pronunciation testing.

## Offline developer site

After building the SDK run `python -m pip install Markdown==3.8.2` and `python tests/build_site.py`. Open build/Thaana-Handbook-RC5.html locally or serve it as a static page. The handbook embeds its own model, ten live examples, integration guides, evaluation notes, licensing and a searchable API. Its examples run locally. External reference links require a connection.
