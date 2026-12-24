#!/bin/bash
# Launch the companion from either the repository or the separate companion ZIP.
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v python3.12 >/dev/null; then
  echo "Install Python 3.12 first, then run this script again."
  exit 1
fi
if [[ ! -x .venv/bin/python ]]; then
  python3.12 -m venv .venv
fi
if ! cmp -s requirements.txt .venv/installed-requirements.txt; then
  .venv/bin/python -m pip install -r requirements.txt
  cp requirements.txt .venv/installed-requirements.txt
fi
if [[ "${1:-}" == "--voice" ]]; then
  echo "Installing Meta MMS Dhivehi for noncommercial use (CC BY-NC 4.0)."
  if [[ ! -e .venv/voice-ready || ! -f .voice-div/model.safetensors ]]; then
    .venv/bin/python -m pip install 'torch>=2.6,<3' 'transformers==4.57.6' scipy uroman
    .venv/bin/python voice.py
    touch .venv/voice-ready
  fi
fi
if [[ -e .venv/voice-ready && -f .voice-div/model.safetensors ]]; then
  export THAANA_TTS="$PWD/.voice-div"
fi
echo "Keep this window open. Press Control+C to quit."
exec .venv/bin/python server.py
