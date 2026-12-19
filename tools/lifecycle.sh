#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/display_policy.py
trap 'bash tools/cargo.sh build --release --locked' EXIT
bash tools/cargo.sh build --release --locked --features window-probe
python3 tools/lifecycle.py
