#!/bin/bash
# Each command owns the display until the last acknowledgment and idle sample.
set -euo pipefail
cd "$(dirname "$0")/../.."
root="${1:?fresh output directory}"
mode="${2:-full}"
python3 tools/display_policy.py
mkdir -p "$root"
export GEODA_MULTI=1 GEODA_HETERO=1 GEODA_DISTINCT=0 GEODA_LEGACY_DRAW=0
unset GEODA_OCCLUDED GEODA_CAPTURE_MULTI GEODA_PIXEL_CHECK GEODA_GPU_TIMING
measure() {
    local name=$1
    shift
    echo "Starting $name in $root"
    GEODA_RESULTS="$root/$name" python3 tools/sustained.py "$@"
}
case "$mode" in
    quick)
        measure quick --frames 240
        python3 tools/m8_gate.py "$root" --quick
        ;;
    full)
        # The two readbacks are intentionally separate from the timing suite.
        GEODA_CAPTURE_DAMAGE=1 GEODA_RESULTS="$root" python3 tests/integration/native-hetero.py
        python3 -B tests/integration/native-damage15.py "$root"
        GEODA_PIXEL_CHECK=1 measure pixels --frames 120 --host web
        GEODA_PIXEL_CHECK=1 GEODA_HETERO=0 measure duplicates --frames 120 --host web
        measure heterogeneous --pairs 3
        # Controls use the exact same driver, frame count and OS checks.
        GEODA_HETERO=0 measure repeated
        GEODA_LEGACY_DRAW=1 measure legacy --host desktop
        python3 tools/m8_gate.py "$root"
        ;;
    *) echo "Expected full or quick" >&2; exit 2 ;;
esac
