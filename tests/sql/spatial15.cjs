// Run with Guerry.arrow in the results directory. The same planner, GeoJSON
// exporter and assertions exercise both Node native and the Chrome Wasm worker.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {web} = require('./tools14.cjs');
const out = process.argv[2];

async function exercise(createEngine,createTools,ipc) {
  // Compute planar area and centroid from exported coordinates, independently
  // of DuckDB. Translate to the first point to reduce cancellation on slivers.
  function measure({type,coordinates}) {
    if (!['Polygon','MultiPolygon'].includes(type)) throw Error('Expected polygon');
    const polygons = type==='Polygon' ? [coordinates] : coordinates;
    const [x0,y0] = polygons[0][0][0];
    let area=0, x=0, y=0;
    for (const polygon of polygons) {
      polygon.forEach((ring,index)=>{
        let a=0,u=0,v=0;
        for (let i=1; i<ring.length; i++) {
          const ax=ring[i-1][0]-x0, ay=ring[i-1][1]-y0;
          const bx=ring[i][0]-x0, by=ring[i][1]-y0;
          const cross=ax*by-ay*bx;
          a+=cross;
          u+=(ax+bx)*cross;
          v+=(ay+by)*cross;
        }
        const sign=Math.sign(a)*(index ? -1 : 1);
        area+=sign*a/2;
        x+=sign*u;
        y+=sign*v;
      });
    }
    if (!(area>0)) throw Error('Zero-area result');
    return {area,x:x0+x/(6*area),y:y0+y/(6*area)};
  }

  const e=await createEngine();
  try {
    await e.register('geoda',ipc);
    const tool=createTools(e);
    const run=(method,extra={})=>tool({op:'spatial',method,name:method,...extra});
    await e.query(`CREATE TEMP TABLE mask AS SELECT
      ST_MakeEnvelope(2.5,45,5,52) AS shape, 5.5 AS weight`);
    const req={
      dissolve:{group:'Region',aggregate:'avg',column:'Litercy'},
      buffer:{distance:0.05},clip:{table:'mask'},intersect:{table:'mask'},union:{table:'mask'},
      aggregate:{table:'geoda',aggregate:'avg',column:'Litercy',predicate:'intersects'},
    };
    const result={};
    for (const [method,params] of Object.entries(req)) {
      const layer=await run(method,params);
      const features=JSON.parse(layer.geojson).features;
      const linked=['buffer','clip','aggregate'].includes(method);
      if (layer.linked!==linked || layer.rows!==features.length ||
          (!linked && layer.members.length!==features.length) ||
          layer.preview.length!==Math.min(features.length,100)) throw Error('Wrong result shape');
      result[method]=features.map(({id,geometry,properties:p},i)=>{
        const keys=linked ? [id] : layer.members[i];
        if (i<100) {
          const item=layer.preview[i];
          if (JSON.stringify(item.keys)!==JSON.stringify(keys) || item.key!==(linked?id:null) ||
              item.value!==p.avg_Litercy || item.group!==p.group_value || item.label!==geometry.type)
            throw Error('Invalid preview '+method);
        }
        if (linked && p.CODE_DE!==id) throw Error('Dropped source identity');
        if (method==='aggregate') return {id,avg:p.avg_Litercy};
        const shape=measure(geometry);
        if (method==='dissolve') return {id:p.group_value,keys,count:p.source_count,avg:p.avg_Litercy,...shape};
        if (linked) return {id,...shape};
        if ((p.source_id && (keys.length!==1 || keys[0]!==p.source_id || p.left_CODE_DE!==p.source_id)) ||
            (!p.source_id && keys.length) || (p.target_id && p.right_weight!==5.5))
          throw Error('Dropped overlay fields or lineage');
        return {id:p.source_id??'mask',part:!p.source_id?'right':p.target_id?'intersection':'left',...shape};
      });
    }
    result.statistics={};
    for (const aggregate of ['sum','min','max','count']) {
      const r=await run('dissolve',{...req.dissolve,aggregate});
      result.statistics[aggregate]=Object.fromEntries(r.preview.map(p=>[p.group,p.value]));
    }
    const all=await run('dissolve');
    result.all=[all.rows,all.preview[0].keys.length,all.preview[0].value];
    const contracted=await run('buffer',{distance:-0.05});
    result.contracted=contracted.rows;
    result.rejected=[];
    for (const [label,method,args] of [
      ['unknown','it',{}],['zero','buffer',{distance:0}],['invalid','buffer',{distance:NaN}],
      ['empty','buffer',{distance:-100}],['field','dissolve',{group:'missing'}],
      ['text','dissolve',{aggregate:'avg',column:'Region'}],
      ['table','clip',{table:'mask; DROP TABLE geoda'}],
      ['predicate','aggregate',{table:'geoda',predicate:'foo'}],
    ]) {
      try { await run(method,args); }
      catch { result.rejected.push(label);continue; }
      throw Error('Accepted invalid operation '+label);
    }
    await e.query(`CREATE OR REPLACE TABLE geoda AS
      SELECT __geoda_id, ST_PointOnSurface(geometry) AS geometry,Litercy FROM geoda`);
    result.points={};
    for (const method of ['clip','intersect','buffer']) {
      const layer=await run(method,req[method]);
      result.points[method]=layer.preview.map(x=>[x.keys[0],x.label]);
    }
    // 1 km around each true Guerry interior point. Use a local spherical
    // distance calculation as an independent check on lon / lat and units.
    const metric = async (distance,units) => JSON.parse((await run('buffer',{distance,units})).geojson).features;
    const metres = await metric(1000,'m');
    const kilometres = await metric(1,'km');
    const points = (await e.query('SELECT __geoda_id,ST_X(geometry),ST_Y(geometry) FROM geoda ORDER BY 1')).rows;
    const rad = Math.PI/180;
    let nearest=Infinity, farthest=0;
    if (metres.length!==points.length || kilometres.length!==points.length) throw Error('Metric rows');
    for (const [i,[key,lon,lat]] of points.entries()) {
      const m=metres[i], km=kilometres[i];
      if (key!==m.id || km.id!==m.id || JSON.stringify(m.geometry)!==JSON.stringify(km.geometry) ||
          m.properties.buffer_units!=='m' || km.properties.buffer_units!=='km')
        throw Error('Metric unit mismatch');
      for (const [x,y] of m.geometry.coordinates[0]) {
        const h=Math.sin((y-lat)*rad/2)**2+Math.cos(y*rad)*Math.cos(lat*rad)*Math.sin((x-lon)*rad/2)**2;
        const d=2*6371008.8*Math.asin(Math.sqrt(h));
        nearest=Math.min(nearest,d);
        farthest=Math.max(farthest,d);
      }
    }
    result.metric={count:points.length,nearest,farthest};
    for (const method of ['dissolve','union','buffer']) {
      try { await run(method,{table:'mask',distance:-0.05}); }
      catch { result.rejected.push('point '+method);continue; }
      throw Error('Accepted invalid point operation '+method);
    }
    result.tables=(await tool({op:'catalog'})).tables.map(t=>t.name);
    return result;
  } finally {
    await e.close();
  }
}

function verify(r,source,reference,aggregate) {
  const errors={};
  function compare(name,actual,expected) {
    const error=Math.abs(actual-expected);
    assert(Number.isFinite(actual) && error<(name.startsWith('buffer.') ? 1e-8 : 1e-10),name+' '+actual+' != '+expected);
    errors[name]=Math.max(errors[name]??0,error);
  }
  const {rows}=reference;
  const ids=table=>Object.keys(table).sort();
  function shape(method,key,values) {
    for (const name of ['area','x','y']) compare(method+'.'+name,values[name],rows[method][key][name]);
  }
  assert.deepEqual(r.dissolve.map(x=>x.id),ids(rows.stats));
  for (const row of r.dissolve) {
    const {id,keys}=row;
    assert.deepEqual(keys,source.filter(p=>p.Region===id).map(p=>p.CODE_DE).sort());
    assert.equal(keys.length,row.count);
    shape('dissolve',id,row);
    compare('avg',row.avg,rows.stats[id].avg);
    for (const stat of ['count','sum','min','max']) compare(stat,r.statistics[stat][id],rows.stats[id][stat]);
  }
  assert.deepEqual(r.aggregate.map(x=>x.id),ids(aggregate));
  for (const row of r.aggregate) compare('spatialAvg',row.avg,aggregate[row.id].avg);
  for (const [method,ref] of [['clip','intersection'],['intersect','intersection'],['buffer','buffer']]) {
    assert.deepEqual(r[method].map(row=>row.id),ids(rows[ref]));
    for (const row of r[method]) shape(ref,row.id,row);
  }
  for (const part of ['left','right','intersection'])
    assert.deepEqual(r.union.filter(row=>row.part===part).map(row=>row.id),ids(rows[part]));
  for (const row of r.union) shape(row.part,row.id,row);
  assert.deepEqual(r.all,[1,85,85]);
  assert(r.contracted>0 && r.contracted<=85);
  assert.deepEqual(r.points.clip,r.points.intersect);
  assert(r.points.clip.length>0 && r.points.clip.every(([,label])=>label==='Point'));
  assert(r.points.buffer.length===85 && r.points.buffer.every(([,label])=>label==='Polygon'));
  assert.equal(r.metric.count,85);
  assert(r.metric.nearest>994 && r.metric.farthest<1006);
  assert.equal(r.rejected.length,11);
  assert.deepEqual(r.tables,['geoda','mask']);
  return errors;
}

(async()=>{
  const read=f=>fs.readFileSync(f);
  const ipc=read(path.join(out,'Guerry.arrow'));
  const file=read('assets/demo/Guerry.geojson');
  const source=JSON.parse(file).features.map(f=>f.properties);
  const reference=JSON.parse(read('tests/reference/spatial15-legacy.json'));
  const aggregation=JSON.parse(read('tests/reference/data14-legacy.json')).results.Guerry;
  assert.equal(createHash('sha256').update(file).digest('hex'),reference.sourceSHA256);
  assert.equal(aggregation.sha256,reference.sourceSHA256);
  const native=await exercise(require('../../apps/sql/native.cjs').createEngine,
    require('../../apps/shared/data-tools.cjs').createTools,ipc);
  const nativeErrors=verify(native,source,reference,aggregation.rows);
  const wasm=await web(exercise);
  const webErrors=verify(wasm,source,reference,aggregation.rows);
  const normalized=x=>JSON.stringify(x,(_,v)=>typeof v==='number'?+v.toFixed(9):v);
  assert.deepEqual(JSON.parse(normalized(wasm)),JSON.parse(normalized(native)));
  fs.writeFileSync(path.join(out,'spatial15.json'),
    JSON.stringify({passed:true,native,web:wasm,nativeErrors,webErrors},null,2)+'\n');
  console.log('PASS DuckDB Native and Chrome Wasm, 6 spatial operations, Guerry dissolve, 85 buffers, 112 union pieces and 11 invalid inputs');
})().catch(e=>{console.error(e);process.exitCode=1;});
