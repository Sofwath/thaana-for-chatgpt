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

Use recognize(fileOrCanvas, language, oneLine) with div, eng, ara, tam, sin, eng+div or div+eng. The result contains text and Tesseract confidence. Review both. Crop large photos before calling. For OCR alone ship media.mjs, structure.mjs, documents.mjs, the ocr folder and notices. For audio alone use media.mjs, voice and notices. Workers load per request. Process clips sequentially to limit memory.

```js
import {transcribe,voiceStatus,installVoice,speak,removeVoice} from './media.mjs';
const transcript = await transcribe(samples); // Float32Array, mono 16 kHz, up to 30 seconds
// In a separate install button handler after consent for personal noncommercial use
if (!(await voiceStatus())) await installVoice(percent => console.log(percent));
const pcm = await speak('ދިވެހި'); // signed 16-bit mono, 16 kHz
// In a separate uninstall button handler
await removeVoice();
```

Recognition loads the bundled model from your own origin. The first voice install requests about 114 MB from Hugging Face and verifies the model before caching. Review THIRD_PARTY_NOTICES.md before use. Call speak on 1–400 characters per request. The voice reads Thaana letters and marks only. Spell out numbers and other scripts first with the core numberToWords and splitSpeech functions. Text over 150 characters is spoken in pieces cut at spaces and returned as one recording. Split longer text with the core splitSpeech function. The API returns samples without autoplay. Browser storage eviction may require reinstalling. Handle promise rejection for silence, model errors, timeouts, unsupported input or storage errors. Calls run in dedicated workers with a three minute time limit for speech. A worker stays open for 30 seconds after its last request, so the model loads once for a run of calls. Avoid serving untrusted scripts on the same origin.

## Documents and layout

Image results also include lines with text, confidence and bbox in image pixels (x0, y0, x1, y1), plus a raw tsv string estimated from word gaps. Preserve documents.mjs alongside media.mjs even for image-only deployments. Treat cells as untrusted text. Import as text to prevent spreadsheet formula evaluation. Multi-column and mixed-direction pages require manual checks.

```js
import {recognizePDF} from './media.mjs';
const controller = new AbortController();
const text = await recognizePDF(file, 'div', (page,total) => console.log(page,total), controller.signal);
```

Keep the pdf directory for PDF use. Call controller.abort() from a cancel button to stop between stages. Use unencrypted scans with at most 25 pages, 25 MB and 30,000 recognized characters. PDF output is plain text with blank lines between pages. Missing or damaged sources, unsupported fonts, page limits and cancellation can reject the promise. Verify page completeness manually.

## Document analysis and meetings

```js
import {analyzePDF,transcribeTimed,transcribeTracks} from './media.mjs';
const pages = await analyzePDF(file, 'div');
console.log(pages[0].fields, pages[0].cells, pages[0].lines);
const {text,words} = await transcribeTimed(shortClip);
const timeline = await transcribeTracks([
  {speaker:'Host',samples:leftChannel},
  {speaker:'Guest',samples:rightChannel}
]);
```

analyzePDF accepts the same arguments as recognizePDF and returns pages with a 1-based page number, dimensions in rendered pixels, text, lines, cells, tsv, fields and source. A page whose own text layer reads as text in the scan language is taken from that layer (source is "text") and is exact. Every other page is recognised from its image (source is "ocr"). Text inside pictures on a text page, such as a stamp or a scanned insert, is not read. When a PDF passes 30,000 characters the rejection carries the pages already read in its pages property. Cells use recurring column alignment. Fields recognize simple label and value pairs separated by a colon. Crop a single table for best results. Merged cells, stamps and complex layouts require review. Use dvhand for experimental archival handwriting. Prefer individual lines. Never rely on it for exact transcription.

transcribeTimed returns approximate start and end seconds per word based on recognition frames. transcribeTracks takes up to 16 distinct labeled 16 kHz mono Float32Array tracks aligned at zero. It processes long tracks in chunks near quiet intervals, skips silent chunks and merges words by time. Chunk boundaries may split speech. Each track must already contain one participant. The function cannot infer identities from mixed audio.

## Reading order, tables and stamps

analyzePDF also returns order (zero-based indexes into lines), readingText, widgets (PDF form and stamp annotations without field values), stamps (colored regions to review) and tables. Ruled table candidates contain pixel positions xs and ys and logical rows with empty cells preserved. For images use analyzeCanvas(canvas, result.lines, true) for RTL, or analyzeRaster(imageData, lines, rtl). Pass a canvas in the same coordinates as the recognized lines. Include structure.mjs in media deployments.

The page analyzer uses a two-column midpoint heuristic interrupted by spanning lines. Tables assume one axis-aligned grid in a crop. The analyzer cannot resolve every merged cell, multiple grids, skew, nested columns or reading direction. Stamp candidates use red or blue ink density, can include logos and miss faint or monochrome seals. They cannot authenticate a document. Cap images at 12 megapixels. Layout data can include sensitive fields and should stay private.

## Table spans and review

For ruled tables `tables[i].spans` lists possible merges as zero-based row, column, rowSpan and colSpan in output order. A missing interior rule can indicate a merge or a damaged scan. Only rectangular groups are suggested. Original rows retain all cell slots. A blank grid slot alone is insufficient to infer a merge.

Lens image scans offer **Line confidence** and **Review lowest score**. Orange means an OCR score under 80, green means at least 80. Scores are uncalibrated. Click a line and edit Preview. The separate overlay stays out of PNG exports. Layout JSON and scores refer to the original OCR. Use the Python documents command for searchable PDF copies.

## Using assets from MCP

Extract this ZIP to an empty directory and set THAANA_MEDIA to its absolute path. The Python server runs Tesseract 5 and ONNX Runtime locally and uses the JavaScript layout routines. It needs its own optional speech model. Browser caches are separate. See [the agent guide](../core/AGENT_GUIDE.md) for exact steps. Browser and MCP recognition may differ. MCP always rasterizes PDF pages.
