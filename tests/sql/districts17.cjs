const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {web}=require('./tools14.cjs');
const {groups}=require('../../apps/shared/group17.cjs');
const {createEngine}=require('../../apps/sql/native.cjs');
const {createTools}=require('../../apps/shared/data-tools.cjs');
const out=process.argv[2];
const source=JSON.parse(fs.readFileSync('assets/demo/ChicagoCCA.geojson')).features;
const fields=['2000_POP','2010_POP','TOT_POP'];
const spec={method:'dissolve',op:'spatial',name:'Districts',group:'districtno',
  aggregate:'sum',column:fields[0],additional:fields.slice(1)};
const sql=groups(spec,fields.concat(spec.group).map(name=>({name,numeric:true}))).sql;

async function exercise(createEngine,createTools,bytes) {
  const {sql,spec,ipc}=JSON.parse(new TextDecoder().decode(bytes));
  const db=await createEngine();
  try {
    await db.register('geoda',Uint8Array.from(ipc));
    const tool=createTools(db);
    const rows=(await db.query(sql)).rows;
    const d=await tool(spec);
    const dissolved=JSON.parse(d.geojson).features.map((f,i)=>{
      if (!['Polygon','MultiPolygon'].includes(f.geometry.type)) throw Error('Geometry');
      const p=f.properties;
      return [p.group_value,p.source_count,...[spec.column,...spec.additional].map(k=>p['sum_'+k]),d.members[i]];
    });
    const invalid=[{aggregate:'DROP TABLE geoda'},{additional:['community']},{additional:['2000_POP']},
                   {additional:['missing']},{group:'1; DELETE FROM geoda'}];
    let rejected=0;
    for(const bad of invalid) {
      try { await tool({...spec,...bad}); } catch { rejected++; }
    }
    return {rows,dissolved,rejected,geojson:d.geojson};
  } finally {await db.close();}
}
(async()=>{
  const bytes=Buffer.from(JSON.stringify({sql,spec,ipc:Array.from(fs.readFileSync(path.join(out,'ChicagoCCA.arrow')))}));
  const native=await exercise(createEngine,createTools,bytes);
  const wasm=await web(exercise,bytes);
  const {geojson,...summary}=native;
  const {geojson:webLayer,...webSummary}=wasm;
  assert.deepEqual(summary,webSummary);
  fs.writeFileSync(path.join(out,'Districts17.geojson'),geojson);
  assert.equal(JSON.parse(webLayer).features.length,9);
  assert.equal(native.rejected,5);
  const expected=Array.from({length:9},(_,i)=>{
    const group=source.filter(f=>f.properties.districtno===i+1);
    return [i+1,group.length,...fields.map(k=>group.reduce((s,f)=>s+f.properties[k],0)),group.map(f=>f.id).sort()];
  });
  assert.deepEqual(native.rows,expected);
  assert.deepEqual(native.dissolved,expected);
  const total=[1,2,3,4].map(i=>expected.reduce((s,r)=>s+r[i],0));
  assert.deepEqual(total,[77,2895668,2695598,2708500]);
  const {sqlResult}=await import('../../apps/shared/SqlRows.mjs');
  const result=sqlResult({columns:['district','AGG_COUNT',...fields,'__geoda_ids'],rows:native.rows,keys:source.map(f=>f.id)},77);
  assert.equal(result.linked,9);
  assert.deepEqual(result.links.flat().sort((a,b)=>a-b),source.map((_,i)=>i));
  fs.writeFileSync(path.join(out,'districts17.json'),JSON.stringify({passed:true,hosts:['native','wasm'],
    total,fields,rows:native.rows,negative:native.rejected},null,2)+'\n');
  console.log('PASS §3.5, 77 areas to 9 districts, three totals, complete group membership.');
})().catch(e=>{console.error(e);process.exitCode=1;});
