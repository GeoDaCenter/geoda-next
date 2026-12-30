#!/bin/bash
# A local checkout can retain an older map executable after switching branches.
# Keep prebuilt launches available without Cargo when the inputs are unchanged.
set -euo pipefail
cd "$(dirname "$0")/.."
bin=target/release/geoda-winit
if [[ ! -x "$bin" ]] || [[ -n "$(find hosts/native crates/core crates/statistics Cargo.toml Cargo.lock \
    apps/shared/association-lines.wgsl assets/icons/24x24 -type f -newer "$bin" -print -quit)" ]]; then
    bash tools/cargo.sh build --offline --locked --release -p geoda-winit
fi
