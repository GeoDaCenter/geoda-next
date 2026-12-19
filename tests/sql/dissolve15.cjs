// M15 entry. Recombine the 85 Guerry departments into the five regions,
// export the resulting geometries and compare their source membership.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {web} = require('./tools14.cjs');
const out = process.argv[2];

async function dissolve(createEngine, createTools, data) {
  const db = await createEngine();
  try {
    await db.register('geoda',data);
    await db.query(`CREATE TEMP TABLE districts AS
      SELECT Region, count(*) AS n, avg(Litercy) AS literacy,
             list(__geoda_id ORDER BY __geoda_id) AS members,
             ST_Union_Agg(geometry) AS shape
      FROM geoda GROUP BY Region`);
    const {rows} = await db.query(`SELECT Region, members, ST_IsValid(shape)
      FROM districts ORDER BY Region`);
    const result = await createTools(db)({op:'layer',name:'Regions',
      sql:'SELECT Region, n, literacy, shape FROM districts ORDER BY Region'});
    const features = JSON.parse(result.geojson).features;
    return features.map(({properties:p,geometry},i)=>{
      if (p.Region!==rows[i][0] || !geometry.coordinates.length) throw Error('Missing region');
      return {region:p.Region,members:rows[i][1],count:p.n,mean:p.literacy,
        type:geometry.type,valid:rows[i][2]};
    });
  } finally {
    await db.close();
  }
}
(async()=>{
  const ipc=fs.readFileSync(path.join(out,'Guerry.arrow'));
  const native=await dissolve(require('../../apps/sql/native.cjs').createEngine,
    require('../../apps/shared/data-tools.cjs').createTools,ipc);
  const wasm=await web(dissolve);
  assert.deepEqual(wasm,native);
  fs.writeFileSync(path.join(out,'dissolve15.json'), JSON.stringify({passed:true,native,web:wasm},null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1;});
