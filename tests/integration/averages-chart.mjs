// Vol I Figures 7.20–7.26 and 9.14–9.17. Transform the six published
// map brushes to the actual map projection before dispatching any events.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {panelCSV} from '../../apps/shared/panel-csv.ts';

const dir=process.argv[2],file='assets/demo/Oaxaca.geojson';
const geo=readFileSync(file),rows=JSON.parse(geo).features;
const ref=JSON.parse(readFileSync('tests/reference/averages-chart.json'));
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
const keys=rows.map(f=>String(f.id)),ids=new Map(keys.map((key,i)=>[key,i]));
const slots=item=>item.ids.map(k=>ids.get(k));
const span=['p_PHA00','p_PHA10','p_PHA20'];
const averages=(x,item,opts={})=>({model:'averages',x,options:{selected:slots(item),...opts}});
const cases={
  region:averages(['pfood_20'],ref.region),
  before:averages(span,ref.differences),
  after:averages(span,ref.differences,{first:2,last:2}),
  same:averages(span,ref.differences,{last:2,groups:['unselected','unselected']}),
  did:averages(span,ref.differences,{last:2}),
  empty:averages(span,{ids:[]}),
  ...Object.fromEntries(ref.panels.map((r,i)=>[r.figure,i<3?averages(['ppov_20'],r):
    {model:'scatter',x:['ppov_20','c_ptot12'],options:{selected:slots(r)}}]))
};
const recipe=join(dir,'averages20-recipe.json');
writeFileSync(recipe,JSON.stringify(cases));
const native=JSON.parse(execFileSync('target/release/examples/study',[file,recipe],{maxBuffer:32<<20}));
const core=new WebAssembly.Instance(new WebAssembly.Module(
  readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',request=0;
function send(cmd,body=Buffer.alloc(0),negative=false){
  const header=Buffer.from(JSON.stringify({epoch,...cmd})),p=core.prepare_command(header.length+body.length);
  assert(p);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),p);
  const offset=core.dispatch(header.length);
  const v=JSON.parse(Buffer.from(core.memory.buffer,offset,core.reply_len()));
  if(negative){assert(v.error);return;}
  if(v===null){assert.equal(cmd.op,'begin');return;}
  assert(!v.error,v.error);
  if(v.epoch)epoch=v.epoch;
  return v;
}
assert.deepEqual(send({op:'open',name:'Oaxaca',format:'geojson',sizes:[geo.length,0,0,0]},geo).scene.keys,keys);
send({op:'theme',x:'ppov_20',y:'c_ptot12',field:'ALTID',method:'geoquantile',k:6});
const project=([x,y])=>[x,-Math.asinh(Math.tan(y*Math.PI/180))];
const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
for(const f of rows)for(const poly of f.geometry.coordinates)for(const ring of poly)for(const v of ring)
  project(v).forEach((x,i)=>{lo[i]=Math.min(lo[i],x);hi[i]=Math.max(hi[i],x);});
const size=[992,668];
const xy=p=>project(p).map((v,i)=>(v-lo[i])*size[i]/(hi[i]-lo[i]));
for(const r of ref.panels){
  const [a,b]=r.rectangle.map(xy);
  send({op:'begin',mode:'replace'});
  for(const op of ['preview','finish']){
    const reply=send({op,view:0,click:false,a,b,size});
    const picked=Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len()));
    assert.deepEqual(picked.map(i=>keys[i]),r.ids,r.figure);
    assert.equal(reply.selectedCount,r.ids.length);
    assert.equal(reply.bins.reduce((x,y)=>x+y),r.ids.length);
    const active=[];
    for(let start=0;start<keys.length;start+=100){
      const part=keys.slice(start,start+100);
      const {flags}=send({op:'flags',keys:part,start,request:++request});
      active.push(...part.filter((k,i)=>flags[i]));
    }
    assert.deepEqual(active,r.ids);
    cases[r.figure].options.selected=picked;
  }
}
let max=0, count=0;
function close(a,b){
  assert(Number.isFinite(a)&&Number.isFinite(b),'missing value');
  const delta=Math.abs(a-b)/Math.max(Math.abs(b),1);
  assert(delta<1e-9,a+' vs '+b);
  max=Math.max(max,delta);
  count++;
}
function compare(a,b){
  if(b&&typeof b==='object'){
    assert.deepEqual(Object.keys(a),Object.keys(b));
    for(const k of Object.keys(b))compare(a[k],b[k]);
  }else if(typeof b==='number')close(a,b);
  else assert.equal(a,b);
}
for(const [key,spec] of Object.entries(cases))compare(send({op:'study',spec}).result,native[key]);
const webMax=max;
for(const options of [{selected:[570]},{selected:[3,3]},{first:3},{groups:['all','unknown']}])
  send({op:'study',spec:{model:'averages',x:span,options}},Buffer.alloc(0),true);
function two(result,expected,i=0){
  for(const [j,g] of ['selected','unselected'].entries()){
    close(result.periods[i][g].mean,expected.means[j]);
    close(result.periods[i][g].sd,expected.sd[j]);
  }
  close(result.comparison.f,expected.f);
  close(result.comparison.p,expected.p);
  assert.equal(result.comparison.df,568);
  return [...expected.means.map(n=>+n.toFixed(2)),+result.comparison.p.toFixed(3)];
}
two(native.region,ref.region);
two(native.before,ref.differences.before);
two(native.after,ref.differences.after,2);
assert.equal(native.empty.comparison,null);
assert.equal(native.empty.periods[0].selected.mean,null);
assert.equal(native.same.interaction,null);
assert.equal(+native.same.comparison.difference.toFixed(2),-59.16);
const checks=[];
for(const [i,r] of ref.panels.entries()){
  const v=native[r.figure];
  if(i<3){
    checks.push([r.ids.length,...two(v,r)]);
  }else{
    for(const key of ['full','selected','other']){
      close(v[key].slope.value,r[key].slope);
      close(v[key].slope.p,r[key].p);
      close(v[key].r2,r[key].r2);
    }
    close(v.chow.f,r.chow.f);
    close(v.chow.p,r.chow.p);
    checks.push([r.ids.length,+v.selected.slope.value.toFixed(3),+v.other.slope.value.toFixed(3),
      +v.chow.p.toFixed(4)]);
  }
}
assert.deepEqual(checks,[[213,75.42,78.46,.052],[215,73.69,79.53,0],[87,79.01,77.02,.348],
  [93,-.217,-.303,.0012],[77,-.390,-.266,.3871],[33,.056,-.307,.0071]]);
const fit=native.did.interaction;
assert.equal(native.did.comparison,null);
for(const [i,c] of fit.coefficients.entries())for(const k of ['estimate','se','p'])close(c[k],ref.differences[k][i]);
close(fit.r2,ref.differences.r2);
close(fit.sse,ref.differences.sse);
const data={keys,columns:Object.fromEntries(span.map(k=>[k,rows.map(f=>f.properties[k])]))};
const panel=panelCSV(data,span,['2000','2010','2020'],0,2,slots(ref.differences),fit).trim().split('\r\n');
assert.equal(panel.length,1141);
let rss=0;
for(const [i,line] of panel.slice(1).entries()){
  const [key,year,field,v,s,t,d,pred,res]=line.split(',');
  const slot=i%570;
  assert.equal(JSON.parse(key),keys[slot]);
  assert.equal(+t,+(i>=570));
  assert.equal(+s,+(rows[slot].properties.ALTID>=1807));
  assert.equal(+d,+s*+t);
  assert.equal(JSON.parse(year),+t?'2020':'2000');
  assert.equal(JSON.parse(field),span[2*t]);
  close(+v,+pred+(+res));
  rss+=res*res;
}
close(rss,fit.sse);
assert.match(panelCSV({keys:['=formula'],columns:{x:[0]}},['x'],['x'],0,0,[]),/"'=formula"/);
const report={passed:true,sha256:ref.sha256,cases:Object.keys(cases).length,webMax,max,count,
  linked:request,panels:checks,region:native.region,interaction:fit,exported:panel.length-1};
writeFileSync(join(dir,'averages20.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Oaxaca, six map brushes, ANOVA, DID, panel export',checks,{count,webMax,max});