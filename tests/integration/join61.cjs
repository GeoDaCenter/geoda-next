// Compare actual Chicago layers with independent point-in-polygon results.
// The two injected controls are labeled explicitly: NullableDay is missing
// in one area, ChicagoOverlap repeats one real polygon under a fresh ID.
const {localAnalysis}=require('./local-analysis.cjs');
const {createEngine}=require('../../apps/sql/native.cjs');
const {createTools}=require('../../apps/shared/data-tools.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');

function inside([x,y],geometry) {
  const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  return polygons.some(rings=>{
    let result=false;
    for(const ring of rings)for(let i=1;i<ring.length;i++){
      const [ax,ay]=ring[i-1],[bx,by]=ring[i];
      if((ay>y)!==(by>y)&&x<ax+(y-ay)*(bx-ax)/(by-ay))result=!result;
    }
    return result;
  });
}
const raw=name=>fs.readFileSync('assets/demo/'+name+'.geojson');
const area='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const point='72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a';
const engine=localAnalysis(process.argv[2],'ChicagoCCA',{fixture:area,revision:'GeoDa I §3.7'});
const {send,check,same,write}=engine;
assert.equal(createHash('sha256').update(raw('Carjackings')).digest('hex'),point);
const polygons=JSON.parse(raw('ChicagoCCA')),incidents=JSON.parse(raw('Carjackings'));
const areas=polygons.features,rows=incidents.features;
const duplicate=structuredClone(areas.find(f=>f.properties.area_num_1===26));
duplicate.id='1026';duplicate.properties.area_num_1=1026;
const overlay={...polygons,features:[...areas,duplicate]};
const groups=new Map(areas.map(f=>[f.id,[]])),assignment={},indices={};
for(const f of rows){
  const matches=areas.filter(a=>inside(f.geometry.coordinates,a.geometry));
  assert(matches.length<=1);
  const key=matches[0]?.id;
  indices[f.id]=areas.indexOf(matches[0]);
  assignment[f.id]=key?+key:-1;
  const p=f.properties;
  p.Month=+p.Date.split('/')[0];p.Day=+p.Date.split('/')[1];
  p.NullableDay=key==='26'||p.ID%13===0?null:p.Day;
  if(key)groups.get(key).push(p);
}
const unmatched=Object.keys(assignment).filter(k=>assignment[k]===-1).sort();
assert.equal(unmatched.length,3);
const empty=[...groups].filter(([,v])=>!v.length).map(([k])=>k).sort();
assert.deepEqual(empty,['18','47']);
function add(name,data){
  const bytes=Buffer.from(JSON.stringify(data));
  send({op:'open',name,format:'geojson',sizes:[bytes.length,0,0,0],add:true},bytes);
  return [{name:name+'.geojson',bytes}];
}
const over=add('ChicagoOverlap test',overlay);
const points=add('Carjackings',incidents);
send({op:'layer',edit:{action:'visible',index:1,value:false}});
const project=check('Join61',{data:{model:'data'}}).data;
same(project.columns.Month,rows.map(f=>f.properties.Month));
const metrics=[
  {column:'Month',aggregate:'sum',field:'MonthTotal'},
  {column:'Month',aggregate:'avg',field:'MonthAvg'},
  {column:'Day',aggregate:'median',field:'MiddleDay'},
  {column:'Beat',aggregate:'stddev',field:'BeatSD'},
  {column:'NullableDay',aggregate:'sum',field:'DayTotal'},
];
function statistic(records,{column,aggregate}){
  if(!records.length)return 0;
  const a=records.map(r=>r[column]).filter(x=>x!=null).sort((a,b)=>a-b);
  const n=a.length;
  if(!n)return null;
  const sum=a.reduce((x,y)=>x+y,0);
  if(aggregate==='sum')return sum;
  if(aggregate==='avg')return sum/n;
  if(aggregate==='median')return (a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2;
  return Math.sqrt(a.reduce((s,v)=>s+(v-sum/n)**2,0)/n);
}
async function exercise(db){
  const tools=createTools(db);
  await db.importFile('points',points);
  await db.importFile('areas',[{name:'ChicagoCCA.geojson',bytes:raw('ChicagoCCA')}]);
  await db.importFile('overlap',over);
  const toPoints="SELECT ID::BIGINT::VARCHAR AS __geoda_id,* FROM points";
  const toAreas=table=>"SELECT area_num_1::BIGINT::VARCHAR AS __geoda_id,* FROM "+table;
  const create=(name,query)=>db.query('CREATE OR REPLACE TABLE '+name+' AS '+query);
  await create('geoda',toPoints);
  await create('layer_1',toAreas('areas'));
  await create('layer_2',toAreas('overlap'));
  const assign={op:'join',aggregate:'assign',predicate:'within',field:'SA',column:'area_num_1',table:'layer_1',review:true};
  const record={...assign,column:undefined,recordOrder:true};
  const sa=await tools(assign),order=await tools(record);
  const asMap=({keys,values})=>Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
  assert.deepEqual(asMap(sa),assignment);
  assert.deepEqual(asMap(order),indices);
  const errors=[];
  async function rejected(caseName,params,error){
    await assert.rejects(()=>tools(params),error);
    errors.push(caseName);
  }
  await rejected('overlap',{...assign,table:'layer_2'},/multiple polygons/);
  await rejected('conflicting ID',{...assign,recordOrder:true},/Record order/);
  await rejected('ambiguous order',{...record,table:'areas'},/Record order/);
  await rejected('nonunique ID',{...assign,column:'districtno'},/unique integer/);
  await rejected('wrong direction',{...assign,predicate:'contains'},/Within/);
  send({op:'applydata',edit:{keys:sa.keys,field:'SA',values:sa.values}});
  send({op:'layer',edit:{action:'activate',index:0,value:null}});
  await create('geoda',toAreas('areas'));
  await create('layer_2',toPoints);
  const count={op:'join',field:'SC',aggregate:'count',predicate:'contains',table:'layer_2',review:true};
  const plan={...count,aggregate:'mixed',field:undefined,metrics};
  const sc=await tools(count),result=await tools(plan);
  const stats={pairs:1409,used:1409,repeated:0,unused:3,unmatched:empty};
  assert.deepEqual(result.coverage,stats);
  assert.deepEqual(sc.coverage,stats);
  assert.deepEqual(sc.keys,result.keys);
  assert.deepEqual(sc.values,sc.keys.map(k=>groups.get(k).length));
  assert.deepEqual(result.fields.map(f=>f.field),metrics.map(m=>m.field));
  for(let i=0;i<metrics.length;i++)same(result.fields[i].values,result.keys.map(k=>statistic(groups.get(k),metrics[i])));
  const fields=[{field:'SC',values:sc.values},...result.fields];
  send({op:'applydata',edit:{keys:sc.keys,fields}});
  const saved=check('JoinResults61',{data:{model:'data'}}).data;
  const values=areas.map(({id},i)=>[id,...fields.map(f=>saved.columns[f.field][i])]);
  same(values,areas.map(({id})=>[id,groups.get(id).length,...metrics.map(m=>statistic(groups.get(id),m))]));
  const first=metrics[0];
  for(const [k,items,error] of [
    ['empty',[],/1–32/],
    ['over limit',Array(33).fill(first),/1–32/],
    ['duplicate operation',[first,{...first,field:'NewName'}],/pair/],
    ['duplicate name',[first,{...metrics[1],field:'monthtotal'}],/field name/],
    ['existing name',[{...first,field:'TOT_POP'}],/field name/],
    ['reserved name',[{...first,field:'__geoda_ids'}],/field name/],
    ['empty name',[{...first,field:' '}],/field name/],
    ['text column',[{...first,column:'Date'}],/numeric/],
    ['invalid function',[{...first,aggregate:'other'}],/aggregation/]
  ])await rejected(k,{...plan,metrics:items},error);
  await create('geoda',toAreas('overlap'));
  const mixed=await tools(plan);
  const repeated=groups.get('26').length;
  assert.deepEqual(mixed.coverage,{...stats,pairs:1409+repeated,repeated});
  for(const f of mixed.fields)assert.equal(f.values[mixed.keys.indexOf('26')],f.values[mixed.keys.indexOf('1026')]);
  const missing=values.filter(row=>row.at(-1)===null).map(row=>row[0]).sort();
  assert.deepEqual(missing,['26']);
  write('join61',{point,area,unmatched,missing,fields:fields.map(f=>f.field),values,metrics,errors,coverage:stats,
    order:rows.slice(0,100).map(f=>[f.id,indices[f.id],assignment[f.id]]),overlap:mixed.coverage});
}
(async()=>{const db=await createEngine();try{await exercise(db);}finally{await db.close();}})()
  .catch(e=>{console.error(e.stack);process.exitCode=1;});
