#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
folder="${1:?M3 results directory required}"
node -e '
  const fs = require("node:fs"), root = process.argv[1];
  const status = JSON.parse(fs.readFileSync(root+"/m3.json"));
  const hash = require("node:crypto").createHash("sha256").update(fs.readFileSync(root+"/returned.gdan")).digest("hex");
  if (status.stage !== "M3" || status.passed !== true || status.webToDesktopSHA256 !== hash)
    throw Error("Expected a verified M3 project");
' "$folder"
bash tools/cargo.sh run --locked --release -p geoda-plot-core --example weights -- "$folder/returned.gdan" Litercy > "$folder/weights-native.json"
node tests/integration/chrome.mts "$folder/weights-web.json" --weights
python3 tests/integration/weights.py "$folder"
