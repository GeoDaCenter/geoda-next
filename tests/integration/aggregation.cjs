// Compare each of the textbook's five aggregation methods with a direct
// grouping of the 77 Chicago communities. Verify the exported files too.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {createEngine}=require('../../apps/sql/native.mts');
const {createTools}=require('../../apps/shared/data-tools.ts');
const {groups}=require('../../apps/shared/aggregate.ts');
const {readAggregateOutput}=require('./aggregate-files.cjs');
const out=process.argv[2],source='assets/demo/ChicagoCCA.geojson',raw=fs.readFileSync(source);
fs.mkdirSync(out,{recursive:true});
const sha=createHash('sha256').update(raw).digest('hex');
assert.equal(sha,'2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d');
const populations=['2000_POP','2010_POP','TOT_POP'];
const districts=Array.from({length:9},()=>[]);
for(const f of JSON.parse(raw).features)districts[+f.properties.districtno-1].push(f);
const keys=districts.map(d=>d.map(f=>String(f.id)).sort());
const methods={},files={},negative=[];
const total=v=>v.reduce((a,b)=>a+b,0);
const functions={count:null,avg:v=>total(v)/v.length,max:v=>Math.max(...v),min:v=>Math.min(...v),sum:total};
const config={group:'districtno',original:true,column:populations[0],additional:populations.slice(1)};
async function run(db){
  await db.importFile('areas',[{name:'ChicagoCCA.geojson',bytes:raw}]);
  await db.query('CREATE OR REPLACE TABLE geoda AS SELECT area_num_1::BIGINT::VARCHAR AS __geoda_id,* FROM areas');
  const tools=createTools(db),fields=(await tools({op:'catalog'})).tables.find(t=>t.name==='geoda').columns;
  for(const [aggregate,calc] of Object.entries(functions)){
    const opts={...config,aggregate};
    const names=['districtno','AGG_COUNT',...(calc?populations:[])];
    const rows=districts.map((d,i)=>[i+1,d.length,...(calc?populations.map(k=>calc(d.map(f=>f.properties[k]))):[])]);
    const plan=groups(opts,fields);
    const material=await db.query(plan.sql);
    assert.deepEqual(material.columns,[...names,'__geoda_ids']);
    assert.deepEqual(material.rows.map(row=>row.slice(0,-1).map(Number)),rows);
    assert.deepEqual(material.rows.map(row=>row.at(-1)),keys);
    const shape=await tools({...opts,op:'spatial',method:'dissolve',name:'Districts'});
    const records=JSON.parse(shape.geojson).features;
    assert.deepEqual(records.map(f=>names.map(k=>Number(f.properties[k]))),rows);
    assert.deepEqual(shape.members,keys);
    assert(records.every(f=>['Polygon','MultiPolygon'].includes(f.geometry.type)));
    methods[aggregate]=rows;
  }
  const spec={...config,aggregate:'sum',op:'aggregateExport'};
  for(const format of ['csv','dbf','shp']){
    const result=await tools({...spec,format});
    assert.equal(result.rows,9);
    const record=readAggregateOutput(result.extension,result.bytes);
    assert.deepEqual(record.rows,methods.sum);
    if(format!=='dbf')assert.deepEqual(record.names,['districtno','AGG_COUNT',...populations]);
    files[format]=record;
  }
  const old=groups({...config,aggregate:'sum',original:false},fields,'__members');
  assert.deepEqual(old.metrics,populations.map(c=>'sum_'+c));
  assert(old.sql.includes('source_count')&&old.key==='group_value');
  const collision=groups({group:'AGG_COUNT',column:'AGG_COUNT',original:true,aggregate:'sum'},
    [{name:'AGG_COUNT',numeric:true}]);
  assert.deepEqual([collision.key,collision.metric],['_AGG_COUNT','__AGG_COUNT']);
  for(const [name,test,pattern] of [
    ['unknown key',{group:'invalid'},/grouping/],
    ['geometry key',{group:'geometry'},/grouping/],
    ['row key',{group:'__geoda_id'},/grouping/],
    ['non-numeric',{column:'community'},/numeric/],
    ['duplicate',{additional:['2000_POP']},/distinct/],
    ['unsupported operation',{aggregate:'invalid'},/aggregate/],
    ['too many',{additional:Array(510).fill('TOT_POP')},/variable list/],
    ['invalid format',{format:'exe'},/Shapefile/]
  ]){
    await assert.rejects(tools({...spec,format:'csv',...test}),pattern);
    negative.push(name);
  }
  await db.query('CREATE OR REPLACE TABLE geoda AS SELECT * REPLACE (ST_Centroid(geometry) AS geometry) FROM geoda');
  await assert.rejects(tools({...spec,format:'shp'}),/polygon/);
  negative.push('points');
  const report={passed:true,sha,methods,keys,files,negative};
  fs.writeFileSync(path.join(out,'aggregate85.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS 77 communities, 9 districts, 5 methods, 3 exports, '+negative.length+' negative controls');
}
(async()=>{const db=await createEngine();try{await run(db);}finally{await db.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1});
