# Optional local companion • v0.8.0 preview

On macOS with Python 3.12 installed, open Terminal in the companion folder and run `bash start-mac.sh`. It creates a virtual environment in this folder and installs base packages on the first run. For additional models install their dependencies into this same environment. Keep the session key private. Stop with Control+C.

For manual setup instead, use Python 3.12 from the repository root. If using the separate Actions artifact, extract it to a folder named companion and run these commands from its parent. The extension ZIP runs on its own for typing, chat, SRT and WebVTT. Install this separate service for editable PowerPoint and local model adapters.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r companion/requirements.txt
python companion/server.py
```

Keep the terminal open. In Writing Studio expand Media, slides and subtitles, choose PowerPoint, enter the private session key shown in the terminal and choose Check tools and usage. Allow Chrome's optional loopback permission. Use a blank line between slides. Run locally exports the text above the controls. When AI tools is selected the text is the prompt. Import the last reply into Write before exporting generated content. Use a title and at most six subsequent lines per slide. Review wrapping and install Noto Sans Thaana on the presentation device.

The session key is held in the panel, never extension storage. Keep it out of recordings. Terminate the server with Ctrl+C. It binds only to 127.0.0.1:48721. Chrome host permissions cover loopback on any port, while the extension CSP limits fetch to this port. Run only trusted software on this computer. Do not expose this service to the internet. The server is for local, trusted users, with one active processing request. Stop waiting disconnects the panel and does not kill a running model.

## Model adapters

The default install includes no model weights. Configure only the adapters you want before starting the server. Check tools distinguishes missing settings, configured tools with missing prerequisites, available tools and successful jobs in this session. Availability is a prerequisite check. A successful run does not verify output accuracy. Use local paths to trusted models, review each license, and verify the model on non-sensitive samples first. Downloads, dependencies, device support and capacity vary. Never configure a cloud model for local documents.

- Audio on Apple Silicon requires ffmpeg on PATH and pip install mlx-whisper. Set THAANA_WHISPER to a downloaded MLX Whisper directory, for example the local copy of mohamedrayyan/whisper-small-dv-mlx. The server processes up to 32 MiB or 30 minutes. It rejects longer input. Model segments supply timestamps.
- Optional speaker labels require pip install pyannote.audio with the Community-1 compatible 4.x interface, and THAANA_SPEAKERS pointing to a downloaded pyannote/speaker-diarization-community-1 directory after accepting its conditions. Set PYANNOTE_METRICS_ENABLED=0 for offline use. Each segment gets the speaker with the greatest time overlap. Speaker labels are estimates and do not identify real people.
- PDF extraction uses pdfminer.six to recover logical and visual Thaana glyph order and PDFium to read ordinary text and render up to 20 pages. Empty pages, damaged text layers and full-page scans with short headers use the local image adapter. If extraction remains unreliable, Studio preserves the draft. The API reports pages that used OCR in ocrPages. Check bidirectional text and embedded fonts. Files with both scans and embedded headers may need manual review.
- Image transcription uses a locally installed vision model in Ollama at 127.0.0.1:11434. Set THAANA_VISION to the installed local model name. Disable cloud features in Ollama. Use PNG, JPEG or WebP, up to 24 MP and 32 MiB. Compare results with the scan. This is a general vision adapter without a Dhivehi accuracy guarantee.
- Silent video requires a compatible GPU installation with torch, diffusers, transformers, sentencepiece, accelerate, imageio and imageio-ffmpeg, plus THAANA_VIDEO pointing to a local CogVideoX-2b Diffusers directory. It requests 49 frames at 8 fps. Short English prompts are preferable. CUDA is preferred. The MPS path is experimental, unverified and may fail on unsupported operations or insufficient memory. No music or audio track is generated.
- Read aloud checks for a local browser voice labelled dv or div. If none is installed, it stops. No external speech service is called.

## Local API

Send a Bearer session key in Authorization. GET /v1/status returns configured tools and completed counts for that key. POST raw UTF-8 text to /v1/slides or /v1/video for PPTX or silent MP4. POST raw file bytes to /v1/pdf or /v1/ocr for JSON text or /v1/transcribe and /v1/speakers for JSON segments with start and end in milliseconds and text. Counts reset on restart. No document history is stored by the service. Local model programs can have separate logging policies.

For separate local user keys, inject THAANA_MEMBERS as a private JSON object through a local secret manager. Each property is a username with a key field containing a unique random ASCII secret of at least 32 characters and an allow array of task names. Never commit keys. This configuration replaces the single generated session. It does not provide hosted workspaces or billing.

## Check

Run python -m unittest companion.test_server. To reproduce the Unicode PDF suite from the repository root, install pymupdf==1.26.6 as a test-only fixture generator and run python -m unittest companion.test_pdf. Tests cover actual PowerPoint generation, mocked vision responses, speaker alignment, limits, authorization and usage. The suite does not download models, run inference or certify language quality.

## Optional Dhivehi voice for Apple silicon Macs

For personal noncommercial use, install Python 3.12 and run `bash start-mac.sh --voice` inside the companion folder. Initial setup downloads dependencies and [Meta MMS Dhivehi](https://huggingface.co/facebook/mms-tts-div) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Weights are separate. Keep Terminal open. In Writing studio open Media, slides and subtitles, select Dhivehi voice · Companion, paste the private session key from Terminal, then click Test voice. Allow access to 127.0.0.1 when prompted. Use Run locally for up to 400 characters of your own text. Restarting creates a new session key. This beta needs Mac playback and pronunciation testing.
