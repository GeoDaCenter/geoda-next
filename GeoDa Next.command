#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.volta/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -f node_modules/maplibre-gl/dist/maplibre-gl-csp.js || ! -f node_modules/electron/index.js || ! -f node_modules/@duckdb/node-api/package.json || ! -f node_modules/@duckdb/duckdb-wasm/package.json ]]; then
    npm ci --no-fund --no-audit
fi
if [[ ! -f dist/maplibre-gl-csp-worker.js || ! -x target/release/geoda-winit || ! -f dist/source-request-worker.js || ! -f dist/toolbar.js || ! -f dist/table.js || ! -f dist/study.js || ! -f dist/classroom.html || ! -f assets/demo/Points.geojson || ! -f dist/sql-native/spatial.duckdb_extension || ! -f dist/sql-native/nanoarrow.duckdb_extension ]]; then
    npm run build
elif [[ $# == 0 ]]; then
    bash tools/refresh-native.sh
fi
npm run build:desktop
bin=node_modules/electron/dist/Electron.app/Contents/MacOS/Electron
if [[ ! -x "$bin" ]]; then
    node -e "require('electron')"
fi
exec "$bin" . "$@"
