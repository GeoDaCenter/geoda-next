// Vol I §§9.2–9.3. Real Oaxaca panel, no GUI. The Web project is handed
// unchanged to the native desktop engine for all numerical comparisons.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {boxPeriods,groupedFields,groupGrid,nextPeriod,suggestedGroup,spaceTimeFiles} from '../../apps/shared/periods.ts';

const dir=process.argv[2]||'runs/time20';
mkdirSync(dir,{recursive:true});
if(process.env.GEODA_TIME20_BUILT!=='1') {
  for(const args of [['--example','study'],['--target','wasm32-unknown-unknown']])
    execFileSync('bash',['tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core',...args],{stdio:['ignore','ignore','inherit']});
}
const geo=readFileSync('assets/demo/Oaxaca.geojson');
const features=JSON.parse(geo).features;
const keys=features.map(f=>String(f.id));
const columns=Object.keys(features[0].properties);
const values=field=>features.map(f=>f.properties[field]);
const labels=['2000','2010','2020'];
const suffix=['00','10','20'];
const groups=['p_P614NS','p_PJOB','p_PHA','p_CAR'].map(name=>({name,fields:suffix.map(s=>name+s)}));
const core=new WebAssembly.Instance(new WebAssembly.Module(
  readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',rev='0';
function send(cmd,body=Buffer.alloc(0),negative=false){
  const header=Buffer.from(JSON.stringify({epoch,...cmd})),ptr=core.prepare_command(header.length+body.length);
  assert(ptr);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),ptr);
  const p=core.dispatch(header.length);
  const r=JSON.parse(Buffer.from(core.memory.buffer,p,core.reply_len()));
  if(negative){assert(r.error,'negative request did not fail');return;}
  assert(!r.error,r.error);
  if(r.epoch)epoch=r.epoch;
  if(r.rev)rev=r.rev;
  return r;
}
const open=(blob,format)=>send({op:'open',format,name:'Oaxaca',sizes:[blob.length,0,0,0]},blob);
const study=spec=>send({op:'study',spec}).result;
const selected=()=>Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len()));
assert.deepEqual(open(geo,'geojson').scene.keys,keys);
let time;
for(const [index,g] of groups.entries()){
  assert.equal(suggestedGroup(g.fields[0]),g.name);
  const r=send({op:'time',edit:{action:'define',before:time,groups:groups.slice(0,index+1),labels}});
  time=r.scene.theme.time;
  assert.deepEqual(time,{groups:groups.slice(0,index+1),labels,index:0});
}
for(const bad of [{action:'seek',index:3},{action:'define',labels,groups}]){
  send({op:'time',edit:bad},Buffer.alloc(0),true);
}
const groupOrder=columns.map((_,i)=>i);
const fields=groupedFields(columns,time);
assert.equal(fields.length,columns.length-8);
for(const g of groups)assert(fields.some(([_,label])=>label===g.name+' (2000)'));
assert.deepEqual(boxPeriods(3,0,2),[0,1]);
assert.deepEqual(boxPeriods(3,2,2),[1,2]);
assert.equal(nextPeriod(2,3,false,true),0);
assert.equal(nextPeriod(2,3,false,false),null);
assert.equal(nextPeriod(0,3,true,true),2);
const recipe={};
for(const end of suffix)recipe['box'+end]={model:'distribution',options:{field:'p_P614NS'+end,method:'box'}};
for(const [a,b] of [['00','10'],['10','20']]){
  const x=['p_PJOB'+a,'p_PJOB'+b];
  recipe['lag'+b]={model:'scatter',x};
  recipe['curve'+b]={model:'lowess',x,span:.4,iterations:5,delta:.02};
}
const chosen=study(recipe.box20).box15.upperSlots;
assert.equal(chosen.length,22);
send({op:'brush',brush:{owner:20,base:rev,slots:chosen,phase:'select',mode:'replace'}});
const report={sha256:createHash('sha256').update(geo).digest('hex'),rows:features.length,groups,labels,selected:chosen.map(i=>keys[i]),quantile:[],fixed:[]};
send({op:'theme',field:'p_CAR00',x:'p_PJOB00',y:'p_PJOB00',method:'geoquantile',k:6});
function seek(index){
  const r=send({op:'time',edit:{action:'seek',index}});
  const t=r.scene.theme;
  assert.equal(t.x,'p_PJOB00');
  assert.equal(t.y,'p_PJOB'+suffix[index]);
  assert.equal(t.field,'p_CAR'+suffix[index]);
  assert.equal(t.time.index,index);
  assert.deepEqual(selected(),chosen);
  assert.equal(r.legendCounts.reduce((a,b)=>a+b),chosen.length);
  const grid=groupGrid(columns,t.time,groupOrder);
  assert.equal(grid.order.length,columns.length-8);
  for(const group of groups){
    const source=group.fields[index],id=columns.indexOf(source);
    assert.equal(grid.names[id],group.name+' ('+labels[index]+')');
    assert.equal(grid.resolve(columns.indexOf(group.fields[0])),id);
    assert(grid.order.includes(id));
  }
  return t;
}
for(const index of [0,1,2]){
  const t=seek(index),cars=values(t.field);
  report.quantile.push({field:t.field,breaks:t.breaks,counts:t.legend.map(b=>b.count),min:Math.min(...cars),max:Math.max(...cars)});
}
assert.equal(new Set(report.quantile.map(r=>r.breaks.join())).size,3);
const definition={title:'car_map',breaks:[11,22,33,44,55],boundary:'lower',
  colors:['#eff3ff','#c6dbef','#9ecae1','#6baed6','#3182bd','#08519c']};
send({op:'categories',edit:{action:'put',field:'p_CAR20',definition}});
for(const index of [0,1,2]){
  const t=seek(index);
  assert.deepEqual(t.breaks,definition.breaks);
  const counts=t.legend.map(b=>b.count);
  assert.equal(counts.slice(3).reduce((a,b)=>a+b),[5,48,84][index]);
  report.fixed.push({field:t.field,counts});
  time=t.time;
}
const project=send({op:'save'}).text;
const file=join(dir,'Time20.gdan');
writeFileSync(file,project);
const restored=open(Buffer.from(project),'project');
assert.deepEqual(restored.scene.theme.time,time);
assert.deepEqual(selected(),chosen);
assert(send({op:'save'}).text===project,'project byte round trip');
recipe.table={model:'time_table',options:{time,selected:chosen,start:0,limit:4096}};
const params=join(dir,'time20-recipe.json');
writeFileSync(params,JSON.stringify(recipe));
const native=JSON.parse(execFileSync('target/release/examples/study',[file,params],{maxBuffer:16<<20}));
function delta(a,b) {
  if(b&&typeof b==='object'){
    assert.deepEqual(Object.keys(a),Object.keys(b));
    return Math.max(0,...Object.keys(b).map(k=>delta(a[k],b[k])));
  }
  if(typeof b==='number'){assert(Math.abs(a-b)<1e-10);return Math.abs(a-b);}
  assert.equal(a,b);return 0;
}
report.maxAbsoluteDelta=Object.fromEntries(Object.entries(recipe).map(([k,spec])=>[k,delta(study(spec),native[k])]));
report.box=suffix.map(end=>{
  const {summary,box15:innerFenceBox}=native['box'+end];
  return {median:summary.median,iqr:summary.iqr,upper:innerFenceBox.upperSlots.length};
});
assert.deepEqual(report.box.map(b=>+b.median.toFixed(2)),[9.13,4.53,4.51]);
assert.deepEqual(report.box.map(b=>+b.iqr.toFixed(2)),[6.79,4.27,3.85]);
assert.deepEqual(report.box.map(b=>b.upper),[16,13,22]);
report.lag=['10','20'].map(end=>{
  const fit=native['lag'+end].full;
  const curve=native['curve'+end];
  assert.equal(curve.length,570);
  return {slope:fit.slope.value,r2:fit.r2,peakAtX:values(recipe['curve'+end].x[0])[curve.indexOf(Math.max(...curve))]};
});
assert.deepEqual(report.lag.map(f=>+f.slope.toFixed(3)),[.288,.600]);
assert.deepEqual(report.lag.map(f=>+f.r2.toFixed(3)),[.100,.249]);
const files=await spaceTimeFiles(spec=>study(spec),time,chosen,false);
assert.equal(files.total,1710);
const csv=await files.csv.text();
assert.equal(csv,native.table.csv);
const [header,...rows]=csv.trim().split('\n');
assert.equal(header,'STID,ID,SELECT,TIME,T_2000,T_2010,T_2020,p_P614NS,p_PJOB,p_PHA,p_CAR');
assert.equal(rows.length,1710);
for(const [id,line] of rows.entries()){
  const i=id%570,t=Math.floor(id/570),p=features[i].properties;
  assert.deepEqual(line.split(',').map(Number),[id+1,i,Number(chosen.includes(i)),+labels[t],...labels.map((_,j)=>+(j===t)),
    ...groups.map(g=>p[g.fields[t]])]);
}
report.spaceTimeRows=rows.length;
report.passed=true;
writeFileSync(join(dir,'time20.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS',report.box,report.lag,report.fixed,report.maxAbsoluteDelta);
