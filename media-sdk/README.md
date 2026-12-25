# Thaana Media · Browser SDK

Run `python tests/build_media.py` after the OCR, voice runtime and ASR preparation steps in CI, or unzip the built kit. Serve the extracted folder over HTTPS or localhost. Keep relative paths intact. Use a dedicated origin you trust. Serve .mjs as JavaScript and .wasm as application/wasm. No Chrome extension, account or microphone permission is needed.

```html
<input id="image" type="file" accept="image/*">
<pre dir="auto"></pre>
<script src="./ocr/tesseract.min.js"></script>
<script type="module">
import {recognize} from './media.mjs';
document.querySelector('#image').onchange = async event => {
  const file = event.target.files[0];
  if (file) document.querySelector('pre').textContent = (await recognize(file)).text;
};
</script>
```

Use recognize(fileOrCanvas, language, oneLine) with div, eng, ara, tam, sin, eng+div or div+eng. The result contains text and Tesseract confidence. Review both. Crop large photos before calling. For OCR alone ship media.mjs, the ocr folder and notices. For audio alone use media.mjs, voice and notices. Workers load per request. Process clips sequentially to limit memory.

```js
import {transcribe,voiceStatus,installVoice,speak,removeVoice} from './media.mjs';
const transcript = await transcribe(samples); // Float32Array, mono 16 kHz, up to 30 seconds
// In a separate install button handler after consent for personal noncommercial use
if (!(await voiceStatus())) await installVoice(percent => console.log(percent));
const pcm = await speak('ދިވެހި'); // signed 16-bit mono, 16 kHz
// In a separate uninstall button handler
await removeVoice();
```

Recognition loads the bundled model from your own origin. The first voice install requests about 114 MB from Hugging Face and verifies the model before caching. Review THIRD_PARTY_NOTICES.md before use. Call speak on 1–400 characters per request. Split longer text with the core splitSpeech function. The API returns samples without autoplay. Browser storage eviction may require reinstalling. Handle promise rejection for silence, model errors, timeouts, unsupported input or storage errors. Calls run in dedicated workers with a three minute time limit for speech. Avoid serving untrusted scripts on the same origin.
