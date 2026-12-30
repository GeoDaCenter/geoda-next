// Italy Banks. Compare every adjacent slot, not just density, against
// scipy.spatial.distance and GeoDa C++ PointsToContiguity. Exercise file
// and project round trips through actual Wasm dispatch.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {join} from 'node:path';

const out=process.argv[2],file='assets/demo/ItalyBanks.geojson';
const geo=fs.readFileSync(file),features=JSON.parse(geo).features;
const ref=JSON.parse(fs.readFileSync('tests/reference/distance-weights.json'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(digest(geo),ref.sha256);
const fields=['COORD_X','COORD_Y'];
const inputs={
  default:{fields},band:{fields,threshold:73000},knn:{fields,method:'knn',k:6},
  block:{method:'block',block:'REGCODE'},queen:{fields,method:'queen'},rook:{fields,method:'rook'},
  euclidean:{fields:ref.attributes,method:'knn',k:6,transform:'standardize'},
  cityblock:{fields:ref.attributes,method:'knn',k:6,transform:'standardize',metric:'manhattan'},
  ...Object.fromEntries(['union','intersection','inclusive','mutual'].map(method=>[method,{method,left:'knn',right:'band'}]))
};
const wasm=fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const w=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
let epoch='0',rev='0',request=0;
function send(op,body=Buffer.alloc(0)){
  const h=Buffer.from(JSON.stringify({epoch,...op})),ptr=w.prepare_command(h.length+body.length);
  assert(ptr);
  new Uint8Array(w.memory.buffer).set(Buffer.concat([h,body]),ptr);
  const offset=w.dispatch(h.length);
  const r=JSON.parse(Buffer.from(w.memory.buffer,offset,w.reply_len()));
  if(r?.error)throw Error(r.error);
  if(r?.epoch)epoch=r.epoch;
  if(r?.rev)rev=r.rev;
  return r;
}
const open=(data,format)=>send({op:'open',name:'ItalyBanks',format,sizes:[data.length,0,0,0]},data);
const ids=open(geo,'geojson').scene.keys;
const spec=options=>({model:'weights22',options});
const study=options=>send({op:'study',spec:spec(options)}).result;
const edit=edit=>send({op:'weights22',edit});
const choices=(name,params)=>({name,kind:'distance',id:'idd',params});
const native=(path,cases)=>{
  const recipe=join(out,'d22-recipe.json');
  fs.writeFileSync(recipe,JSON.stringify(cases));
  return JSON.parse(execFileSync('target/release/examples/study',[path,recipe],{maxBuffer:64<<20}));
};
const description=study({action:'distance',params:{fields}});
assert(Math.abs(description.threshold-ref.threshold)<1e-6);
const initial={};
const report={passed:true,sha256:ref.sha256,revision:ref.revision,description,rows:ids.length,cases:{}};
const matrix={};
for(const [name,params] of Object.entries(inputs)){
  const args=choices(name,params);
  const r=study({action:'preview',...args});
  if(!params.left)initial[name]=spec({action:'preview',...args});
  const summary=r.entry.summary,e=ref.cases[name];
  const rows=r.matrix.neighbors;
  const islands=rows.flatMap((row,i)=>row.length?[]:[i]);
  const hash=digest(JSON.stringify(rows));
  assert.deepEqual([summary.links,summary.min,summary.max,summary.median,islands,hash],
    [e.links,e.minimum,e.maximum,e.median,e.islands,e.sha256],name);
  report.cases[name]={...summary,sha256:hash,isolates:islands.map(i=>ids[i])};
  matrix[name]=r.matrix;
  edit({action:'create',...args});
  assert.deepEqual(study({action:'inspect',name}).matrix,r.matrix);
}
assert.equal(study({action:'catalog'}).active,'mutual');
for(const metric of ['km','mi']){
  const params={method:'knn',metric,k:6};
  initial[metric]=spec({action:'preview',...choices(metric,params)});
  matrix[metric]=study(initial[metric].options).matrix;
}
let max=0;
function equal(a,b){
  assert.deepEqual(a.neighbors,b.neighbors);
  assert.equal(!!a.values,!!b.values);
  a.values?.forEach((row,i)=>row.forEach((v,k)=>{
    const d=Math.abs(v-b.values[i][k])/Math.max(1,Math.abs(v));
    assert(d<1e-9);
    max=Math.max(max,d);
  }));
}
for(const [k,v] of Object.entries(native(file,initial)))equal(v.matrix,matrix[k]);
equal(matrix.km,{neighbors:matrix.mi.neighbors,values:matrix.mi.values.map(row=>row.map(v=>v*1.609344))});
const {text}=study({action:'export',name:'band',format:'gwt'});
const lines=text.trim().split('\n');
assert.equal(lines.length,5359);
assert.match(lines[0],/^0 261 band idd$/);
for(const line of lines.slice(1)){
  const [a,b,d]=line.split(' ').map(Number);
  const p=features[ids.indexOf(String(a))].properties,q=features[ids.indexOf(String(b))].properties;
  assert(Math.abs(d-Math.hypot(p.COORD_X-q.COORD_X,p.COORD_Y-q.COORD_Y))<1e-6);
}
edit({action:'create',name:'readback',kind:'gwt',id:'idd',params:{text}});
assert.deepEqual(study({action:'inspect',name:'readback'}).matrix,matrix.band);
edit({action:'activate',name:'band'});
const slots=ref.cases.band.islands;
const selected=send({op:'brush',brush:{owner:22,phase:'select',mode:'replace',slots,base:rev}});
assert.equal(selected.selectedCount,2);
assert.equal(selected.bins.reduce((a,b)=>a+b),2);
const project=send({op:'save'}).text;
const path=join(out,'Distance22.gdan');
fs.writeFileSync(path,project);
const fromFile=native(path,Object.fromEntries(Object.keys(inputs).map(name=>[name,spec({name,action:'inspect'})])));
for(const [key,r] of Object.entries(fromFile))equal(r.matrix,matrix[key]);
open(Buffer.from(project),'project');
assert.equal(send({op:'save'}).text,project);
assert.equal(study({action:'catalog'}).active,'band');
const selectedIds=[];
for(let start=0;start<ids.length;start+=100){
  const keys=ids.slice(start,start+100);
  const {flags}=send({op:'flags',keys,start,request:++request});
  selectedIds.push(...keys.filter((k,i)=>flags[i]));
}
assert.deepEqual(selectedIds,report.cases.band.isolates);
for(const params of [{method:'knn',k:261},{fields:['COORD_X','COORD_X']},{threshold:-1},
  {method:'intersection',left:'band',right:'missing'},{method:'block',block:'invalid'}])
  assert.throws(()=>edit({action:'create',...choices('invalid',params)}));
assert.equal(send({op:'save'}).text,project);
Object.assign(report,{maxRelativeDelta:max,computed:Object.keys(initial).length,restored:Object.keys(fromFile).length,
  negative:5,selectedIds,gwtRecords:lines.length-1});
fs.writeFileSync(join(out,'distance22.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Italy Banks',description,selectedIds,'max relative difference',max);
