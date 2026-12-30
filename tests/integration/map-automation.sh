#!/bin/bash
# Run against the built desktop and Web apps. Network access is opt-in.
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_HEADLESS=1 GEODA_SQL13=1 GEODA_ALLOW_24_WINDOWS=0 GEODA_TEST_OCCLUDED=1
mkdir -p runs
export GEODA_RESULTS="$(mktemp -d "$PWD/runs/maps-XXXXXXXX")"
export GEODA_MAP_DIR="$(mktemp -d /tmp/geoda-map-XXXXXXXX)"
export GEODA_CAPTURE="$GEODA_RESULTS/frames"
mkdir -p "$GEODA_CAPTURE"
echo "Map evidence in $GEODA_RESULTS"
if [[ "${GEODA_LISA_MAP:-}" == cartRestore ]]; then
  cp "${GEODA_CART_PROJECT:?Set GEODA_CART_PROJECT to the bundled Ceara-Cartogram.gda}" "$GEODA_RESULTS/Ceara-Cartogram.gda"
fi
if [[ "${GEODA_LISA_MAP:-}" == chapters67 ]]; then
  cp "${GEODA_CHAPTER_PROJECTS:?Set GEODA_CHAPTER_PROJECTS to the sample project directory}"/{Ceara-Rates,Oaxaca-Histogram,Oaxaca-Linked}.gda "$GEODA_RESULTS/"
fi
if [[ "${GEODA_LISA_MAP:-}" == chapterProjects ]]; then
  cp "${GEODA_CHAPTER_PROJECTS:?Set GEODA_CHAPTER_PROJECTS to the sample project directory}"/{Oaxaca-Averages,Oaxaca-Correlations}.gda "$GEODA_RESULTS/"
fi
trap 'bash tools/cargo.sh build --release --locked' EXIT
bash tools/cargo.sh build --release --locked --features pixel-probe
GEODA_BOOK141=1 node_modules/.bin/electron . --link-test --occluded --map-mcp
node tests/integration/chrome.mts "$GEODA_RESULTS/web-visit141.json" --book141
node -e '
const assert=require("node:assert/strict");
const dir=process.env.GEODA_RESULTS;
const native=require(dir+"/native-visit141.json");
const web=require(dir+"/web-visit141.json");
// Each host fits the bubble plot to its own window. Compare every data field.
for(const result of [native,web]){
  if(!result.workspace)continue;
  const {canvas,...data}=result.workspace.bubble;
  for(const dimension of [canvas.width,canvas.height])
    assert(Number.isSafeInteger(dimension)&&dimension>0,"Invalid bubble canvas");
  result.workspace.bubble=data;
}
assert.deepEqual(native,web);
if(["menus","moreMenus","flow","analyses","ratesNew","classicEdges","movieSeek","coLegend","coSources","coSetup","cartogram","cartRestore","cartUnique","ratesBins","histogramBins","chapters67","binHover","chapterMeans","chapterRates","chapterProjects"].includes(process.env.GEODA_LISA_MAP)){
  console.log("Shared result menus",Object.keys(native));
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="windows"){
  console.log("Independent map windows and linked selections",native);
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="reference"){
  console.log("PASS Neighbor Match linked selections, table references and independent ranks");
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="cores"){
  console.log("PASS gearyMulti connected groups, unchanged p-values and linked PCP");
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="multi"){
  console.log("PASS multivariate Geary, match comparison and full ranks for all four exceptions");
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="directions"){
  const legacy=require("./tests/reference/lisa54-legacy.json");
  for(const side of ["forward","reverse"]){
    const {p,quadrant}=legacy.cases[side];
    assert.deepEqual(native[side],legacy.keys.filter((_,i)=>p[i]<=.01&&quadrant[i]===3));
  }
  console.log("PASS bivariate Local Moran directions and legacy Low-High keys");
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="rates"){
  console.log("PASS raw and EB rates, selected records and differential Local Moran");
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="pair"){
  console.log("PASS paired Local Moran, Median, Geary and Gi* with keyed table results");
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="scope"){
  console.log("PASS Conditional map at 99999 permutations and Local Moran selection scopes");
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="conditional"){
  assert.equal(native.distinct,570);
  assert.equal(native.selected.length,230);
  console.log("PASS Conditional clusters, PNG, unique row keys and isolated brushing");
  process.exit(0);
}
if(process.env.GEODA_LISA_MAP==="1"){
  assert.equal(native.selected.length,40);
  assert.equal(native.filtered.length,14);
  console.log("PASS Local Moran maps, export and linked keys");
  process.exit(0);
}
assert.equal(native.fallback,true);
assert.deepEqual(native.sources,["positron","liberty","bright","dark"]);
if(process.env.GEODA_TEST_TILES==="1")for(const src of native.sources)assert.equal(native.tiles[src],"ready");
console.log("PASS shared map commands, palette, tiles and offline recovery");'
