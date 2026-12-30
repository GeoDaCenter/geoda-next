#!/bin/bash
# Focused classroom checks. No performance suite or live tile requests.
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_HEADLESS=1 GEODA_SQL13=1 GEODA_TEST_OCCLUDED=1 GEODA_ALLOW_24_WINDOWS=0
# Leave the optional repeated lesson and live tile requests to test:maps.
# Developer shells may retain settings from a previous stress run.
unset GEODA_TEST_TILES GEODA_RETURN138 GEODA_LESSON_CYCLES GEODA_RAPID GEODA_LISA_MAP
mkdir -p runs
out=$(mktemp -d "$PWD/runs/teaching-XXXXXXXX")
export GEODA_RESULTS="$out"
echo "Teaching evidence in $out"
npm run build
npm run build:web
cmp dist/classroom.html dist/web/classroom.html
bash tools/cargo.sh build -p geoda-plot-core --example study --release --locked
node tests/integration/table-assignment.cjs "$out"
cp docs/next/results/m12/m12-classroom.html "$out/"
node tests/integration/chrome.mts "$out/guide.json" --classroom --m12-guide
npm run test:maps
visit(){
  export GEODA_CAPTURE=$(mktemp -d "$out/frames-XXXXXXXX")
  env "GEODA_BOOK$1=1" node_modules/.bin/electron . --link-test --occluded
}
trap 'bash tools/cargo.sh build --release --locked' EXIT
bash tools/cargo.sh build --release --locked --features pixel-probe
for batch in 31 106 138; do
  visit "$batch"
  node tests/integration/chrome.mts "$out/web-visit$batch.json" "--book$batch"
  python3 -B "tools/book${batch}_gate.py" "$out" finish
done
node tests/integration/project-db.cjs "$out" "$out/web138.gda"
GEODA_RETURN138=1 visit 138
bash tools/cargo.sh build --release --locked
trap - EXIT
node tests/integration/offline.cjs "$out" --teaching
echo "PASS teaching checks $out"
if [[ ${1:-} == --package ]]; then
  python3 -B tools/teaching.py "$out" "${@:2}"
fi
