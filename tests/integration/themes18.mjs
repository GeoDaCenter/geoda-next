// Run from the project root. Uses only the Rust CLI and WebAssembly, without
// Electron, a browser or any rendering surfaces. Writes themes18.json.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const out=process.argv[2]||'runs/themes18';
mkdirSync(out,{recursive:true});
if(process.env.GEODA_THEME18_BUILT!=='1') {
  for(const args of [['--example','theme_commands'],['--target','wasm32-unknown-unknown']])
    execFileSync('bash',['tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core',...args],
      {stdio:['ignore','ignore','inherit']});
}
const path='assets/demo/Ceara.geojson';
const bytes=readFileSync(path);
const {features}=JSON.parse(bytes);
assert.equal(features.length,184);
const keys=features.map(f=>String(f.id));
const variable=field=>features.map(f=>f.properties[field]);
const wasm=new WebAssembly.Instance(new WebAssembly.Module(
  readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',rev='0',theme,colors,saved=null,classes;
function send(command,file=Buffer.alloc(0)) {
  const header=Buffer.from(JSON.stringify({epoch,...command}));
  const p=wasm.prepare_command(header.length+file.length);
  assert(p);
  new Uint8Array(wasm.memory.buffer).set(Buffer.concat([header,file]),p);
  const r=wasm.dispatch(header.length);
  const reply=JSON.parse(Buffer.from(wasm.memory.buffer,r,wasm.reply_len()));
  assert(!reply.error,reply.error);
  if(reply.epoch) epoch=reply.epoch;
  if(reply.rev) rev=reply.rev;
  return reply;
}
const open=(blob,format)=>send({op:'open',name:'Ceara',format,sizes:[blob.length,0,0,0]},blob);
assert.deepEqual(open(bytes,'geojson').scene.keys,keys);
const commands=[],web=[],checks=[];
const match=(a,b,message)=>assert.deepEqual(a,b,message);
function run(message) {
  commands.push(message);
  let reply;
  if(message.op==='restore') {
    const text=send({op:'save'}).text;
    reply=open(Buffer.from(text),'project');
    assert(send({op:'save'}).text===text,'Project must round-trip byte-for-byte');
  } else reply=send(message);
  if(message.op==='study'){web.push(reply.result);return reply.result;}
  if(reply.scene) {
    theme=reply.scene.theme;
    colors=reply.scene.colors;
    classes=variable(theme.field).map(value=>{
      const split=['geoquantile','box15','box30','percentile','stddev'].includes(theme.method)||theme.method.startsWith('custom:')?
        Math.ceil(theme.breaks.length/2):theme.breaks.length;
      return theme.breaks.filter((b,i)=>i<split?value>=b:value>b).length;
    });
    const actual=theme.legend.map((entry,i)=>classes.filter(x=>x===i).length);
    match(actual,theme.legend.map(c=>c.count),'Independent category counts');
    colors.forEach((c,i)=>assert.equal('#'+Buffer.from(c).toString('hex'),theme.legend[classes[i]].color));
  }
  const selected=Array.from(new Uint32Array(wasm.memory.buffer,wasm.selected_slots_ptr(),
    wasm.selected_slots_len()),i=>keys[i]);
  const pageSelected=[],values=[];
  for(const start of [0,100]){
    const page=send({op:'page',start,limit:100,request:start+1,sort:null,desc:false});
    const index=page.columns.indexOf('CATEGORIES');
    for(const row of page.items){
      if(row.selected)pageSelected.push(row.key);
      if(index!==-1) values.push(row.values[index]);
    }
  }
  if(values.length)saved=values;
  match(pageSelected,selected,'Table and selection store');
  assert.equal(reply.bins.reduce((a,b)=>a+b,0),selected.length);
  web.push({theme,colors,classes,selected,saved,bins:reply.bins});
  return selected;
}
function standard(method,k=5) {
  run({op:'theme',method,k,field:'housing',x:'housing',y:'sanitation'});
  return {breaks:theme.breaks,counts:theme.legend.map(c=>c.count)};
}
const housing={quantile:standard('geoquantile'),equal:standard('geoequal'),natural:standard('geojenks')};
assert.equal(housing.quantile.breaks[1],0.82300001);
match(housing.quantile.counts,[37,36,38,37,36],'Figure 4.3 · ties at ranks 74–77');
match(housing.equal.counts,[8,21,75,73,7],'Figure 4.5 · middle 75 and highest 7');
assert.equal(Number((housing.equal.breaks[1]-housing.equal.breaks[0]).toFixed(4)),0.0466);
// Independent exhaustive weighted Fisher–Jenks with the observed values
// sorted and split only between distinct numbers.
const obs=variable('housing').sort((a,b)=>a-b);
const cost=[new Array(obs.length+1).fill(Infinity)];
cost[0][0]=0;
for(let k=1;k<=5;k++) {
  const current=new Array(obs.length+1).fill(Infinity);
  for(let j=k;j<=obs.length;j++) {
    let sum=0,squares=0;
    for(let i=j-1;i>=k-1;i--) {
      sum+=obs[i]; squares+=obs[i]**2;
      if(i && obs[i]===obs[i-1]) continue;
      current[j]=Math.min(current[j],cost[k-1][i]+squares-sum*sum/(j-i));
    }
  }
  cost.push(current);
}
let error=0,offset=0;
for(const n of housing.natural.counts) {
  const rows=obs.slice(offset,offset+n);
  const mean=rows.reduce((a,b)=>a+b,0)/n;
  error+=rows.reduce((s,x)=>s+(x-mean)**2,0);
  offset+=n;
}
assert(Math.abs(error-cost[5][obs.length])<1e-11,'Natural breaks optimum');
const extreme={};
const ordered=variable('housing').sort((a,b)=>a-b);
const mean=ordered.reduce((a,b)=>a+b,0)/ordered.length;
const sd=Math.sqrt(ordered.reduce((s,x)=>s+(x-mean)**2,0)/(ordered.length-1));
for (const method of ['percentile','box15','box30','stddev']){
  const summary=standard(method,6);
  const linked=[];
  for(const index of [0,5]) {
    const chosen=run({op:'legend',base:rev,field:'housing',method,k:6,index});
    match(chosen,keys.filter((_,i)=>classes[i]===index));
    linked.push(chosen);
  }
  const close=(x,y)=>assert(Math.abs(x-y)<1e-12);
  if(method==='percentile'){
    const ref=[1,10,50,90,99].map(p=>{
      const r=p*ordered.length/100-0.5,j=Math.floor(r);
      return ordered[j]+(ordered[j+1]-ordered[j])*(r-j);
    });
    ref.forEach((b,i)=>close(b,summary.breaks[i]));
    match(linked.map(a=>a.length),[2,2]);
    // Figure 5.1 reports legend spans [minimum, cut1] and [cut99, maximum],
    // not the two lowest/highest observed values.
    match([ordered[0],summary.breaks[0],summary.breaks[4],ordered.at(-1)].map(v=>Number(v.toFixed(3))),
      [0.697,0.715,0.927,0.93]);
    match([...ordered.slice(0,2),...ordered.slice(-2)].map(v=>Number(v.toFixed(3))),
      [0.697,0.713,0.928,0.93]);
  }else if(method==='stddev'){
    summary.breaks.forEach((b,i)=>close(b,mean+(i-2)*sd));
    match(linked.map(a=>a.length),[8,4]);
    assert.equal(sd.toFixed(3),'0.040');
  }else{
    const median=i=>(ordered[i-1]+ordered[i])/2;
    const q1=median(46),q3=median(138),span=(q3-q1)*(method==='box15'?1.5:3);
    [q1-span,q1,median(92),q3,q3+span].forEach((b,i)=>close(b,summary.breaks[i]));
    if(method==='box15') {
      match(linked.map(a=>a.length),[6,1]);
      assert.equal(summary.counts[1],40);assert.equal(summary.counts[4],43);
    }
  }
  extreme[method]={...summary,linked};
}
const definition={title:'Custom1',breaks:[0.4,0.6,0.8,0.9],
  colors:['#fff7ec','#fdd49e','#fc8d59','#d7301f','#7f0000'],
  labels:['Low','Below average','Middle','Above average','High'],boundary:'mixed'};
const method='custom:Custom1',k=5;
const options={field:'sanitation',method,k,definition};
const preview=run({op:'study',spec:{model:'category_preview',options}});
match(preview.range,[0.417,0.926]);
run({op:'categories',edit:{action:'put',field:'sanitation',definition}});
match(preview.classes,classes);
match(theme.legend.map(c=>c.label),definition.labels);
match(theme.legend.map(c=>c.color),definition.colors);
const custom={};
function select(field,index,expected) {
  const counts=theme.legend.map(c=>c.count);
  match(counts,expected,'Figure 4.19 '+field);
  const selected=run({op:'legend',base:rev,field,method,k,index});
  match(selected,keys.filter((_,i)=>classes[i]===index));
  custom[field]={counts,selected};
  return selected;
}
const two=select('sanitation',4,[0,75,95,12,2]);
match(run({op:'theme',field:'infra',method,k,x:'housing',y:'sanitation'}),two);
const sixteen=select('infra',0,[16,139,28,1,0]);
const categories={name:'CATEGORIES',field:'infra',method,k,breaks:definition.breaks};
match(run({op:'applydata',edit:{categories}}),sixteen);
match(saved,classes.map(i=>i+1));
match(run({op:'restore'}),sixteen);
match(theme.profiles,[definition]);
const native=JSON.parse(execFileSync('target/release/examples/theme_commands',[],
  {input:JSON.stringify(commands),maxBuffer:8*1024*1024}));
assert.equal(native.length,web.length);
for(let i=0;i<web.length;i++) {
  match(native[i],web[i],'Desktop/Wasm step '+i+' '+commands[i].op);
  checks.push(commands[i].op);
}
const evidence={passed:true,sources:['commonclassifications','mapoptions','customclassification']
  .map(p=>'https://lanselin.github.io/introbook_vol1/'+p+'.html'),sample:'Ceara',rows:keys.length,
  sha256:createHash('sha256').update(bytes).digest('hex'),housing,naturalSSE:error,
  custom,definition,extreme,sd,mean,savedCodes:saved.length,checks,projectByteIdentical:true};
evidence.sources.push('https://lanselin.github.io/introbook_vol1/extremevaluemaps.html');
writeFileSync(join(out,'themes18.json'),JSON.stringify(evidence,null,2)+'\n');
console.log('PASS Desktop + Wasm · 184 municipalities ·',housing,custom);
