// M16 entry: exchange real derived layers through an external GIS format.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const {web} = require('./tools14.cjs');
const out = process.argv[2];

async function reload(createEngine, _tools, bytes) {
  const db=await createEngine();
  try {
    const info=await db.importFile('regions',[{name:'regions.gpkg',bytes}]);
    if(info.crs!=='EPSG:4326'||info.rows!==5) throw Error('GeoPackage import');
    const answer=await db.query(`SELECT group_value,source_count,avg_Litercy,ST_IsValid(geometry),
      round(ST_Area(geometry),11) FROM regions ORDER BY 1`);
    return answer.rows;
  } finally {
    await db.close();
  }
}

(async()=>{
  const {createEngine}=require('../../apps/sql/native.cjs');
  const {createTools}=require('../../apps/shared/data-tools.cjs');
  const db=await createEngine();
  const file=path.join(out,'regions16.geojson');
  const target=path.join(out,'regions16.gpkg');
  try {
    await db.register('geoda',fs.readFileSync(path.join(out,'Guerry.arrow')));
    const layer=await createTools(db)({op:'spatial',method:'dissolve',name:'Regions',
      group:'Region',column:'Litercy',aggregate:'avg'});
    fs.writeFileSync(file,layer.geojson);
  } finally {
    await db.close();
  }
  execFileSync('ogr2ogr',['-f','GPKG',target,file,'-nln','regions','-nlt','PROMOTE_TO_MULTI','-overwrite']);
  const bytes=fs.readFileSync(target);
  const native=await reload(createEngine,createTools,bytes);
  const wasm=await web(reload,bytes);
  assert.deepEqual(native,wasm);
  fs.writeFileSync(path.join(out,'package16.json'),JSON.stringify({passed:true,native,web:wasm},null,2)+'\n');
  console.log('PASS derived GeoPackage on Native and Wasm');
})().catch(error=>{console.error(error);process.exitCode=1;});
