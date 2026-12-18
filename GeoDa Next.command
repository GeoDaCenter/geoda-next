#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.volta/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -f node_modules/electron/index.js ]]; then
    npm ci --no-fund --no-audit
fi
if [[ ! -x target/release/geoda-winit || ! -f dist/toolbar.js || ! -f dist/table.js || ! -f dist/study.js || ! -f dist/classroom.html || ! -f assets/demo/Points.geojson ]]; then
    npm run build
fi
bin=node_modules/electron/dist/Electron.app/Contents/MacOS/Electron
if [[ ! -x "$bin" ]]; then
    node -e "require('electron')"
fi
exec "$bin" . "$@"
