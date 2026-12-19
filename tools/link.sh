#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run prepare:data
if [[ "${GEODA_SQL13:-}" == 1 ]]; then node apps/sql/build.cjs --native; fi
npm run build:ui
bash tools/cargo.sh build --release --locked --features pixel-probe
trap 'bash tools/cargo.sh build --release --locked' EXIT
mkdir -p runs
export GEODA_CAPTURE=$(mktemp -d "$PWD/runs/guerry-XXXXXXXX")
echo "GPU readbacks: $GEODA_CAPTURE"
if [[ "${1:-}" == --occluded ]]; then
    echo "Diagnostic only: verify real window IDs and textures without claiming on-screen visibility."
fi
node_modules/.bin/electron . --link-test "$@"
cp tools/guerry.html "$GEODA_CAPTURE/index.html"
if [[ -n "${GEODA_RESULTS:-}" && "${GEODA_M3:-}" != return && "${GEODA_M4:-}" != 1 && "${GEODA_M5:-}" != 1 && "${GEODA_SQL13:-}" != 1 && "${GEODA_BRUSH12:-}" != 1 && "${GEODA_CHAPTERS:-}" != 1 ]]; then
    cp "$GEODA_CAPTURE/desktop.json" "$GEODA_RESULTS/desktop.json"
fi
