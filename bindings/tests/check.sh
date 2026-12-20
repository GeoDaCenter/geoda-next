#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p runs
out=$(mktemp -d "$PWD/runs/bindings-XXXXXXXX")
echo "$out"
case "$(uname)" in
  Darwin) lib=libgeoda_bindings.dylib ;;
  Linux) lib=libgeoda_bindings.so ;;
  *) echo "Set up R and Python for this host first" >&2; exit 2 ;;
esac
bash tools/cargo.sh build --locked --release -p geoda-bindings
bash tools/cargo.sh build --locked --release -p geoda-plot-core --example study
bash tools/cargo.sh build --locked --release -p geoda-plot-core --target wasm32-unknown-unknown
node bindings/tests/fixtures.cjs "$out"
"${PYTHON:-python3}" -B bindings/tests/compare.py "target/release/$lib" "$out/cases.tsv"
Rscript --vanilla bindings/tests/compare.R "target/release/$lib" "$out/cases.tsv"
for include in "$@"; do
  "${CXX:-c++}" -std=c++17 -I"$include" bindings/cpp/gda_breaks.cpp bindings/tests/consumer.cpp \
    -Ltarget/release -lgeoda_bindings -Wl,-rpath,"$PWD/target/release" -o "$out/consumer"
  "$out/consumer"
  echo "PASS C++ $include/gda_data.h"
done
