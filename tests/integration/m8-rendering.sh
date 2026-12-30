#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${1:?fresh integration results}"
bench="${2:-$out/perf}"
export GEODA_RESULTS="$out"
bash tests/integration/verify-lessons.sh "$out"
node tests/integration/chrome.mts "$out/dense-plots.json" --dense-plots
if [[ -n "${2:-}" ]]; then
    python3 tools/m8_gate.py "$bench"
else
    python3 tools/perf_policy.py --milestone "$bench"
fi
# Reuse measured raw traces for the existing general verification suite.
bash tests/integration/m6-teaching-preview.sh "$out" "$bench/heterogeneous"
python3 tools/m8_stage.py "$out" "$bench"
bash tests/integration/m9-entry.sh "$out"
