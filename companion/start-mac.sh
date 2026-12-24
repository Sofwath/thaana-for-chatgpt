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
echo "Keep this window open. Press Control+C to quit."
exec .venv/bin/python server.py
