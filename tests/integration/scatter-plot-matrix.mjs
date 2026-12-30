// §7.4, Figures 7.16–7.18. Native CLI, Wasm, and shared display-list checks.
// Does not launch desktop or browser windows.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {drawMatrix,matrixAxis,defaults,maxVariables,stars} from '../../apps/shared/matrix-layout.ts';
import {describe,selection} from '../../apps/shared/plot-geometry.ts';

const dir=process.argv[2]||'runs/matrix19';
mkdirSync(dir,{recursive:true});
if(process.env.GEODA_MATRIX19_BUILT!=='1'){
  for(const args of [['--example','study'],['--target','wasm32-unknown-unknown']])
    execFileSync('bash',['tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core',...args],
      {stdio:['ignore','ignore','inherit']});
}
const file='assets/demo/Oaxaca.geojson',geo=readFileSync(file),rows=JSON.parse(geo).features;
const ref=JSON.parse(readFileSync('tests/reference/scatter19-legacy.json'));
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
const names=['ppov_20','pfood_20','c_ptot12','ALTID'];
const columns=Object.fromEntries(names.map(f=>[f,rows.map(r=>r.properties[f])]));
const selected=columns.ppov_20.flatMap((v,i)=>v>=35&&v<=77.3?[i]:[]);
const fit=(standard=false,selected=[])=>({model:'matrix',x:names,options:{operation:'fit',standard,selected}});
const forms={
  raw:fit(),z:fit(true),regimes:fit(false,selected),zregimes:fit(true,selected),
  curves:{model:'matrix',x:names,options:{operation:'smooth',span:.6,iterations:5,delta:.02}},
};
const recipe=join(dir,'matrix19-recipe.json');
writeFileSync(recipe,JSON.stringify(forms));
const native=JSON.parse(execFileSync('target/release/examples/study',[file,recipe],{maxBuffer:16<<20}));
const core=new WebAssembly.Instance(new WebAssembly.Module(
  readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',rev='0';
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify({epoch,...cmd})),p=core.prepare_command(header.length+body.length);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),p);
  const offset=core.dispatch(header.length);
  const v=JSON.parse(Buffer.from(core.memory.buffer,offset,core.reply_len()));
  if(v.epoch)epoch=v.epoch;
  if(v.rev)rev=v.rev;
  return v;
}
const keys=rows.map(f=>String(f.id));
assert.deepEqual(send({op:'open',name:'Oaxaca',format:'geojson',sizes:[geo.length,0,0,0]},geo).scene.keys,keys);
const parity={};
function compare(a,b,where) {
  if (b && typeof b==='object'){
    assert.deepEqual(Object.keys(a),Object.keys(b),where);
    return Math.max(0,...Object.keys(b).map(k=>compare(a[k],b[k],where+'.'+k)));
  }
  if(typeof b!=='number'){assert.equal(a,b,where);return 0;}
  const relative=Math.abs(a-b)/Math.max(1e-280,Math.abs(b));
  assert(typeof a==='number' && relative<=1e-11,where+' '+a+' vs '+b);
  return relative;
}
for(const [kind,spec] of Object.entries(forms)){
  const r=send({op:'study',spec});
  assert(!r.error,r.error);
  parity[kind]=compare(r.result,native[kind],kind);
  assert.equal(r.result.cells.length,12);
}
for(const spec of [
  {...fit(),x:[names[0]]},{...fit(),x:[names[0],names[0]]},{...fit(),x:[names[0],'badField']},
  fit(true,[570]),fit(true,[3,3]),{...forms.curves,options:{...forms.curves.options,span:0}},
]) assert(send({op:'study',spec}).error);
function close(x,y,eps=1e-10){assert(Math.abs(x-y)<eps,x+' vs '+y);}
function regression(x,y,ids) {
  const mean=a=>ids.reduce((s,i)=>s+a[i],0)/ids.length;
  const cov=(a,b,m=mean(a),n=mean(b))=>ids.reduce((s,i)=>s+(a[i]-m)*(b[i]-n),0);
  const xx=cov(x,x),yy=cov(y,y),xy=cov(x,y);
  return {slope:xy/xx,r:xy/Math.sqrt(xx*yy)};
}
const all=keys.map((_,i)=>i),others=all.filter(i=>!selected.includes(i));
const pairs=[];
for(const [index,{row,col,fit}] of native.raw.cells.entries()){
  const x=names[col],y=names[row];
  const z=native.z.cells[index].fit;
  const comparison=regression(columns[x],columns[y],all);
  close(fit.full.slope.value,comparison.slope);
  close(z.full.slope.value,comparison.r);
  const reflected=native.z.cells.find(c=>c.row===col&&c.col===row).fit;
  close(z.full.slope.value,reflected.full.slope.value);
  const significant=stars(fit.full.slope.p);
  assert.equal(significant,(row===1&&col===2||row===2&&col===1)?'':'**',x+' → '+y);
  if(col===3)assert.equal(Math.sign(fit.full.slope.value),row===0?1:-1);
  const regimes=native.regimes.cells[index].fit;
  assert.equal(regimes.marked,206);
  for(const [name,ids] of [['selected',selected],['other',others]]){
    const expected=regression(columns[x],columns[y],ids).slope;
    close(regimes[name].slope.value,expected);
    const [, ,sx,sy]=z.scale;
    close(native.zregimes.cells[index].fit[name].slope.value,expected*sx/sy);
  }
  pairs.push({x,y,slope:fit.full.slope.value,p:fit.full.slope.p,significant,r:z.full.slope.value});
}
assert.equal(pairs.filter(c=>c.significant).length,10);
const poverty=native.curves.cells.find(c=>c.row===1&&c.col===0).points;
const lookup=new Map(poverty);
const legacyDelta=Math.max(...columns.ppov_20.map((x,i)=>Math.abs(lookup.get(x)-ref.curves['0.6'][i])));
assert(legacyDelta<1e-9);
const food=native.curves.cells.find(c=>c.row===1&&c.col===3).points;
const turning=food.reduce((min,p)=>p[1]<min[1]?p:min);
assert(turning[0]>food[0][0]&&turning[0]<food.at(-1)[0]);
assert(turning[1]<food[0][1]&&turning[1]<food.at(-1)[1]);

// Exercise the same geometry and overlay functions used by Plot. A single
// observation appears twelve times but the brush emits its slot only once.
const path=resolve(dir,'matrix-scene.cjs');
buildSync({stdin:{resolveDir:process.cwd(),contents:`
  const React=require('react');
  const {renderToStaticMarkup}=require('react-dom/server');
  const {ScatterPlotMatrix}=require('./apps/shared/ScatterPlotMatrix.tsx');
  const {makeScene,hits}=require('./apps/shared/Explore.tsx');
  module.exports={makeScene,hits,render:data=>renderToStaticMarkup(React.createElement(ScatterPlotMatrix,{data}))};
`},outfile:path,bundle:true,loader:{'.wgsl':'text','.png':'dataurl'},platform:'node',format:'cjs'});
const {makeScene,hits,render}=createRequire(import.meta.url)(path);
const html=render({columns,keys,name:'Oaxaca',x:names[0],y:names[1]});
for(const label of ['Scatter Plot Matrix Variables Add/Remove','Include','Variables','Regimes Regression'])
  assert(html.includes(label));
assert.equal(maxVariables(100000,4),4);
let strokes=0;
const text=[];
const ctx={beginPath(){},lineTo(){},moveTo(){},stroke(){strokes++;},fillText(s){text.push(s);},
  strokeRect(){},fillRect(){},save(){},restore(){},rect(){},clip(){}};
// Reproduce the recorded first bar with eight intervals. The automatic
// interval count now depends on the sample size.
const automatic=makeScene(ctx,1000,640,{kind:'matrix',columns,names});
assert.deepEqual(automatic.bars[0].slots.map(i=>keys[i]),['20293','20342','20350']);
const scene=makeScene(ctx,1000,640,{kind:'matrix',columns,names,intervals:8});
const summary=describe(scene);
assert.equal(summary.primitives.dots,570*12);
assert.equal(scene.axes.cells.length,12);
assert(scene.hollow);
assert.deepEqual(scene.axes.ranges.map(r=>matrixAxis(r).ticks.map(t=>t[1])),
  [[8,33,58,83,108],[-8,14,36,58,80],[-50,-10,30,70,110],[-300,500,1300,2100,2900]]);
assert.deepEqual(hits(scene,[0,0],[1000,640]),all);
drawMatrix(native.raw,null,defaults)(ctx,scene.axes);
assert.equal(text.filter(v=>String(v).endsWith('**')).length,10);
assert.equal(strokes,12);
drawMatrix(native.regimes,null,{...defaults,regimes:true})(ctx,scene.axes);
assert.equal(strokes,12+36);
drawMatrix(native.raw,native.curves,{...defaults,linear:false,lowess:true,slopes:false})(ctx,scene.axes);
assert.equal(strokes,12+36+12);
const first=scene.bars[0];
const center=[first.x+first.w/2,first.y+first.h/2];
const slots=hits(scene,center,center);
assert.deepEqual(slots,first.slots);
for(const shape of ['circle','line'])
  assert.deepEqual(hits(scene,center,[center[0]+4,center[1]],shape),slots);
const reply=send({op:'brush',brush:{owner:20,phase:'select',base:rev,mode:'replace',slots}});
assert.equal(reply.selectedCount,slots.length);
const ids=Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len()),i=>keys[i]);
assert.deepEqual(ids,slots.map(i=>keys[i]));
const mask=new Uint32Array(1+scene.rows+scene.bars.length);
selection(scene,slots,mask);
assert.equal(mask[1+scene.rows],slots.length);
assert.equal([...scene.points.slots].filter(i=>mask[1+i]).length,slots.length*12);
const report={passed:true,chapter:'7.4',sha256:ref.sha256,rows:rows.length,pairs,
  maxRelativeDelta:parity,selected,legacyDelta,foodAltitude:{start:food[0],turning,end:food.at(-1)},
  geometry:summary.primitives,linkedIds:ids};
writeFileSync(join(dir,'matrix19.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Matrix',report.geometry,'LOWESS',report.foodAltitude,'Legacy delta',legacyDelta,'brush',ids.length);
