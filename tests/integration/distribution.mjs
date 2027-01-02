// GeoDa I §7.2. Run from the repository root. No GUI or adapter required.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {plotScale} from '../../apps/shared/plot-number.ts';
import {describe, pack, selection} from '../../apps/shared/plot-geometry.ts';

const out=process.argv[2] || 'runs/distribution19';
mkdirSync(out,{recursive:true});
if(process.env.GEODA_DISTRIBUTION19_BUILT!=='1') {
  for(const target of [['--example','study'],['--target','wasm32-unknown-unknown']])
    execFileSync('bash',['tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core',...target],
      {stdio:['ignore','ignore','inherit']});
}
const file='assets/demo/Oaxaca.geojson', bytes=readFileSync(file), features=JSON.parse(bytes).features;
const keys=features.map(f=>String(f.id));
const values=name=>features.map(f=>f.properties[name]);
const slotsWhere=(field,predicate)=>values(field).flatMap((x,i)=>predicate(x)?[i]:[]);
const ascending=(a,b)=>a-b;
assert.equal(keys.length,570);

const bundle=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  const {makeScene,hits} = require('./apps/shared/Explore.tsx');
  const {DistributionPlot} = require('./apps/shared/DistributionPlot.tsx');
  const React=require('react');
  const {renderToStaticMarkup}=require('react-dom/server');
  function dialog(kind, data){
    return renderToStaticMarkup(React.createElement(DistributionPlot,{kind,data,state:{epoch:'1'}}));
  }
  module.exports={makeScene,hits,dialog};
`},bundle:true,write:false,loader:{'.wgsl':'text'},platform:'node',format:'cjs'});
const api={};
new Function('module','require',bundle.outputFiles[0].text)(api,(await import('node:module')).createRequire(import.meta.url));
const {makeScene,hits,dialog}=api.exports;
const columns=Object.fromEntries(['c_ptot12','ppov_20','CATMAX20','ALTID'].map(name=>[name,values(name)]));
for(const kind of ['HISTOGRAM','box']){
  const html=dialog(kind,{columns,keys,name:'Oaxaca',x:'ppov_20'});
  assert.match(html,/<dialog [^>]*aria-label="Variable Settings"/);
  for(const name in columns) assert(html.includes(name));
  assert(html.includes(kind==='HISTOGRAM'?'Choose Intervals · 7':'aria-label="Hinge"'));
}

const definition={title:'Poverty',breaks:[25,50,75],colors:['#123456','#caefbd','#eecc99','#ab2132'],
  labels:['Low','Moderate','High','Very high']};
const spec=(field,method,extra)=>({model:'distribution',options:{field,method,...extra}});
const cases={
  seven:spec('ppov_20','histogram',{bins:7}),twelve:spec('ppov_20','histogram',{bins:12}),
  ordinal:spec('CATMAX20','histogram',{bins:7}),unique:spec('CATMAX20','unique'),
  profile:spec('ppov_20','custom',{definition}),box:spec('c_ptot12','box'),
};
const recipe=join(out,'distribution19-recipe.json');
writeFileSync(recipe,JSON.stringify(cases));
const native=JSON.parse(execFileSync('target/release/examples/study',[file,recipe],{maxBuffer:32*1024*1024}));
const core=new WebAssembly.Instance(new WebAssembly.Module(readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',rev='0';
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify({epoch,...cmd})),p=core.prepare_command(header.length+body.length);
  assert(p);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),p);
  const offset=core.dispatch(header.length);
  const v=JSON.parse(Buffer.from(core.memory.buffer,offset,core.reply_len()));
  assert(!v.error,v.error);
  if(v.epoch)epoch=v.epoch;
  if(v.rev)rev=v.rev;
  return v;
}
assert.deepEqual(send({op:'open',format:'geojson',name:'Oaxaca',sizes:[bytes.length,0,0,0]},bytes).scene.keys,keys);
for(const [name,command] of Object.entries(cases)){
  const web=send({op:'study',spec:command}).result;
  assert.deepEqual(web,native[name],name+' Native/Wasm parity');
  if(web.bins) assert.deepEqual(web.bins.flatMap(b=>b.slots).sort(ascending),keys.map((_,i)=>i));
}

const report={chapter:'7.2',dataset:'Oaxaca',rows:keys.length,sha256:createHash('sha256').update(bytes).digest('hex'),
  nativeWasmCases:Object.keys(cases),counts:{},links:[]};
const ctx={save(){},restore(){},translate(){},rotate(){},beginPath(){},lineTo(){},stroke(){},fillText(){},strokeRect(){},fillRect(){}};
const scene=(r,box)=>makeScene(ctx,880,472,{kind:box?'box':'HISTOGRAM',columns,names:[r.field],
  boxAxis:box&&plotScale(Math.min(r.summary.min,r[box].lower),Math.max(r.summary.max,r[box].upper)),
  distribution:r,box:box&&{...r.summary,...r[box]},axes:true,digits:2,axisDigits:1,unique:r===native.unique});
// Equal values line up on the same scale. A missing value removes only that
// mark and a brush spanning both boxes returns a given source slot once.
const pair=makeScene(ctx,600,400,{kind:'multibox',names:['a','b'],labels:['a','b'],
  columns:{a:[null,4,5,6],b:[4,null,5,9]},limits:[0,12],
  boxes:[{lower:2,upper:8,q1:4,q3:6,median:5},{lower:0,upper:12,q1:4,q3:9,median:5}]});
assert.equal(pair.boxes.length,2);
assert.equal(pair.points.count,6);
assert.equal(pair.points.y[1],pair.points.y[4]);
assert.deepEqual(hits(pair,[0,0],[300,400]),[1,2,3]);
assert.deepEqual(hits(pair,[300,0],[600,400]),[0,2,3]);
assert.deepEqual(hits(pair,[0,0],[600,400]),[0,1,2,3]);

const expected={seven:[13,20,34,53,94,144,212],twelve:[5,10,12,12,23,28,33,53,70,88,110,126],
  ordinal:[99,123,191,80,42,16,19],unique:[26,73,123,191,80,42,16,15,4]};
for(const name of Object.keys(expected)){
  const r=native[name];
  const counts=r.bins.map(b=>b.count);
  assert.deepEqual(counts,expected[name],name);
  report.counts[name]=counts;
  const s=scene(r);
  for(const b of s.bars){
    const center=[b.x+b.w/2,b.y+b.h/2];
    assert.deepEqual(hits(s,center,center),r.bins[b.index].slots);
  }
}
const profile=scene(native.profile),buffer=new ArrayBuffer(describe(profile).bytes);
pack(profile,buffer);
assert.deepEqual(native.profile.bins.map(b=>b.label),definition.labels);
assert.equal(new Uint32Array(buffer)[5],0xff563412);
const close=(x,y)=>assert(Math.abs(x-y)<1e-9,x+' != '+y);
const {mean,sd,median}=native.twelve.summary;
close(mean,77.32491228070172);close(sd,18.152290072551637);close(median,82.2);
assert.deepEqual(native.seven.bins.map(b=>b.sdDistance < -2),[true,true,...Array(5).fill(false)]);
assert.deepEqual(native.twelve.bins.map(b=>b.sdDistance < -2),[true,true,true,...Array(9).fill(false)]);
report.summary=native.seven.summary;
for(const b of native.twelve.bins){
  close(b.percent,100*b.count/570);
  close(b.sdDistance,(Math.min(b.hi, Math.max(b.lo,mean))-mean)/sd);
}
function verify(reply,expected,name) {
  const actual=Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len()));
  const ids=actual.map(i=>keys[i]);
  assert.deepEqual(actual,expected,name);
  const pageIds=[];
  for(let start=0;start<keys.length;start+=100) {
    const page=send({op:'page',start,limit:100,sort:0,desc:true,request:start+1});
    pageIds.push(...page.items.filter(r=>r.selected).map(r=>r.key));
  }
  assert.deepEqual(pageIds.sort(),[...ids].sort());
  assert.equal(reply.bins.reduce((a,b)=>a+b),expected.length);
  assert.equal(reply.legendCounts.reduce((a,b)=>a+b),expected.length);
  report.links.push({name,ids,legendCounts:reply.legendCounts});
}
const theme=(field,method)=>send({op:'theme',field,method,k:6,x:'c_ptot12',y:'ppov_20'}).scene.theme;
const brush=slots=>send({op:'brush',brush:{owner:19,base:rev,phase:'select',mode:'replace',slots}});
const legend=(field,method,index)=>send({op:'legend',base:rev,field,method,k:6,index});
const altitude=theme('ALTID','geoquantile'),bars=scene(native.unique);
const smallest=hits(bars,[bars.bars[0].x+1,0],[bars.bars[1].x+2,471]);
const firstTwo=brush(smallest);
verify(firstTwo,slotsWhere('CATMAX20',v=>v<=2),'CATMAX20 1–2 → altitude');
assert.equal(smallest.length,99);
const highest=legend('ALTID','geoquantile',5),high=slotsWhere('ALTID',v=>v>altitude.breaks.at(-1));
verify(highest,high,'Top altitude class → distribution');
const mask=new Uint32Array(1+bars.rows+bars.bars.length);
selection(bars,high,mask);
report.altitudeToHistogram=[...mask.slice(1+bars.rows)];
assert.deepEqual(report.altitudeToHistogram,expected.unique.map((_,j)=>high.filter(i=>columns.CATMAX20[i]===j+1).length));
const sorted=[...columns.c_ptot12].sort(ascending),{q1,q3,iqr}=native.box.summary;
close(q1,sorted[142]);close(q3,sorted[427]);close(iqr,q3-q1);
report.boxSummary=native.box.summary;
for(const [method,mult,lowCount,highCount] of [['box15',1.5,10,15],['box30',3,0,5]]) {
  const r=native.box[method], s=scene(native.box,method),bounds=theme('c_ptot12',method).breaks;
  close(r.upper,q3+mult*iqr);close(r.lower,q1-mult*iqr);
  assert.equal(r.lowerSlots.length,lowCount);assert.equal(r.upperSlots.length,highCount);
  assert.equal(r.lower,bounds[0]);assert.equal(r.upper,bounds[4]);
  const packed=new ArrayBuffer(describe(s).bytes);
  pack(s,packed);
  const geometry=new Float32Array(packed);
  const length=i=>geometry[i*8+2]-geometry[i*8];
  assert(Math.abs(length(8)-s.boxes[0].width*1.1)<.001);
  for(const i of [1,2])assert(Math.abs(length(i)-length(8)*2/3)<.001);
  const fromPlot=hits(s,[0,0],[879,s.boxes[0].upper]);
  assert.deepEqual(fromPlot,r.upperSlots);
  const picked=brush(fromPlot);
  verify(picked,slotsWhere('c_ptot12',v=>v>r.upper),method+' upper → map');
  assert.equal(picked.legendCounts[5],highCount);
  for(const [index,label] of [[0,'lowerSlots'],[5,'upperSlots']])
    verify(legend('c_ptot12',method,index),r[label],method+' map → '+label);
  report[method]=r;
}
report.errata=[
  'Fig 7.6. CATMAX20 counts for 1 and 2 are 26 and 73. Both bins contain 99 municipalities.',
  'Fig 7.8. Use Q1 − 1.5 × IQR and Q3 + 1.5 × IQR from the source records. The text gives different fences, but counts agree.'
];
report.passed=true;
writeFileSync(join(out,'distribution19.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:true,rows:report.rows,cases:report.nativeWasmCases,links:report.links.map(l=>[l.name,l.ids.length])}));
