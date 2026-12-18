#!/bin/bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
# Optional local toolchain and Cargo cache for offline development.
tools=${GEODA_NEXT_TOOLS:-"$root/.local"}
if [[ -x "$tools/rust/bin/cargo" ]]; then
    export PATH="$tools/rust/bin:$PATH"
    export DYLD_FALLBACK_LIBRARY_PATH="$tools/rust/lib:${DYLD_FALLBACK_LIBRARY_PATH:-/usr/local/lib:/usr/lib}"
fi
if [[ -d "$tools/cargo" ]]; then
    export CARGO_HOME="$tools/cargo"
fi
exec cargo "$@"
