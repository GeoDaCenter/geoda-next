// Vol. 1 §3.7. Compare both SQL engines against an independent ray crossing
// implementation using the packaged GeoDa source features and stable ids.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {web}=require('./tools14.cjs');
const out=process.argv[2];
const features=name=>JSON.parse(fs.readFileSync('assets/demo/'+name+'.geojson')).features;

function inside([x,y],geometry) {
  const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  return polygons.some(rings=>{
    let result=false;
    for(const ring of rings) {
      for(let i=1;i<ring.length;i++) {
        const [ax,ay]=ring[i-1], [bx,by]=ring[i];
        if ((ay>y)!==(by>y) && x<ax+(y-ay)*(bx-ax)/(by-ay)) result=!result;
      }
    }
    return result;
  });
}

async function exercise(make,createTools,payload) {
  const db=await make(), request=createTools(db);
  try {
    const {a,b}=JSON.parse(new TextDecoder().decode(payload));
    const arrow=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
    await db.register('geoda',arrow(a));
    await db.register('layer_1',arrow(b));
    const assign={op:'join',table:'layer_1',aggregate:'assign',field:'SA',column:'area_num_1',predicate:'within'};
    const sa=await request(assign);
    const failures=[];
    await db.query('CREATE TEMP TABLE duplicates AS SELECT * FROM layer_1 UNION ALL SELECT * FROM layer_1');
    for(const [label,invalid] of Object.entries({
      duplicate:{table:'duplicates'},string:{column:'community'},fractional:{column:'shape_area'},
      predicate:{predicate:'touches'},collision:{field:'ID'},extra:{additional:['TOT_POP']}
    })) {
      try {await request({...assign,...invalid});}
      catch(e){failures.push(label);continue;}
      throw Error('Expected rejection '+label);
    }
    await db.register('geoda',arrow(b));
    await db.register('layer_1',arrow(a));
    const count={op:'join',table:'layer_1',aggregate:'count',field:'SC',predicate:'contains'};
    const sc=await request(count);
    const metrics={};
    for(const aggregate of ['sum','avg','median','stddev'])
      metrics[aggregate]=await request({...count,aggregate,column:'Ward',additional:['Beat','ID']});
    return {sa,sc,metrics,failures};
  } finally {await db.close();}
}

(async()=>{
  const points=features('Carjackings'),areas=features('ChicagoCCA');
  const expected=new Map(), groups=new Map(areas.map(a=>[String(a.id),[]]));
  for(const point of points) {
    const matches=areas.filter(a=>inside(point.geometry.coordinates,a.geometry));
    assert(matches.length<=1);
    const id=matches[0]?.properties.area_num_1??-1;
    expected.set(String(point.id),id);
    if(id!==-1) groups.get(String(matches[0].id)).push(point.properties);
  }
  const unmatched=[...expected].filter(([,v])=>v===-1).map(([k])=>k);
  const different=points.filter(p=>expected.get(String(p.id))!==p.properties.Commu_Area &&
    expected.get(String(p.id))!==-1).map(p=>p.id);
  console.log({unmatched,different:different.length});
  const arrow=name=>fs.readFileSync(path.join(out,name+'.arrow')).toString('base64');
  const payload=Buffer.from(JSON.stringify({a:arrow('Carjackings'),b:arrow('ChicagoCCA')}));
  const native=await exercise(require('../../apps/sql/native.cjs').createEngine,
    require('../../apps/shared/data-tools.cjs').createTools,payload);
  const browser=await web(exercise,payload);
  const hosts={};
  for (const [name,{sa,sc,metrics,failures}] of [['native',native],['web',browser]]) {
    assert.equal(sa.keys.length,1412);
    assert.equal(sc.keys.length,77);
    assert.equal(failures.length,6);
    sa.keys.forEach((k,i)=>assert.equal(sa.values[i],expected.get(k)));
    sc.keys.forEach((k,i)=>assert.equal(sc.values[i],groups.get(k).length));
    let error=0;
    for (const [op,{keys,fields}] of Object.entries(metrics)) {
      assert.deepEqual(keys,sc.keys);
      assert.deepEqual(fields.map(f=>f.field),['SC',op+'_Beat',op+'_ID']);
      fields.forEach(({values},j)=>values.forEach((v,i)=>{
        const list=groups.get(keys[i]).map(r=>r[['Ward','Beat','ID'][j]]).filter(x=>x!=null).sort((a,b)=>a-b);
        const n=list.length, sum=list.reduce((a,b)=>a+b,0),avg=n?sum/n:0;
        const median=n?(list[Math.floor(n/2)]+list[Math.floor((n-1)/2)])/2:0;
        const stddev=n?Math.sqrt(list.reduce((s,x)=>s+(x-avg)**2,0)/n):0;
        const ref=({sum,avg,median,stddev})[op];
        error=Math.max(error,Math.abs(v-ref)/Math.max(1,Math.abs(ref)));
      }));
    }
    assert(error<1e-10,error);
    hosts[name]={error,assigned:sa.keys.length-unmatched.length,total:sc.values.reduce((a,b)=>a+b),failures};
  }
  assert.deepEqual(unmatched.slice().sort(),['12008441','12202245','12206880']);
  assert.equal(different.length,30);
  fs.writeFileSync(path.join(out,'assign18.json'),JSON.stringify({passed:true,unmatched,different,hosts},null,2)+'\n');
  console.log('PASS Spatial Assign, Spatial Count and multi-field aggregates',hosts);
})().catch(e=>{console.error(e);process.exitCode=1;});
