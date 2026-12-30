// GeoDa I §12.2–4. Real textbook data. Compare independent textbook
// calculations, the browser's Wasm module and the native study executable.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import * as rates from '../../apps/shared/rateCalculations.ts';
import {toolPreview} from '../../apps/shared/table-preview.ts';

const out=process.argv[2]||'runs/advanced22';
mkdirSync(out,{recursive:true});
if(process.env.GEODA_ADVANCED22_BUILT!=='1')for(const args of [['--example','study'],['--target','wasm32-unknown-unknown']])
  execFileSync('bash',['tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core',...args],{stdio:['ignore','ignore','inherit']});
const wasm=readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const core=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
let epoch='0',rev='0',recipe,reference,source,keys,rows,id;
const report={passed:true};
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify({epoch,...cmd}));
  const ptr=core.prepare_command(header.length+body.length);assert(ptr);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),ptr);
  const reply=core.dispatch(header.length);
  const r=JSON.parse(Buffer.from(core.memory.buffer,reply,core.reply_len()));
  if(r.error)throw Error(r.error);
  if(r.epoch)epoch=r.epoch;if(r.rev)rev=r.rev;
  return r;
}
const open=(body,format)=>send({op:'open',name:source,format,sizes:[body.length,0,0,0]},body);
function fixture(name,field,n){
  source=name;id=field;recipe={};reference={};
  const geo=readFileSync('assets/demo/'+name+'.geojson');
  rows=JSON.parse(geo).features.map(f=>f.properties);
  assert.equal(rows.length,n);keys=open(geo,'geojson').scene.keys;
  assert.equal(keys.length,n);
  report[source]={rows:n,sha256:createHash('sha256').update(geo).digest('hex')};
}
const study=spec=>send({op:'study',spec}).result;
const query=options=>({model:'weights22',options});
function test(key,spec){
  assert(!Object.hasOwn(recipe,key));
  recipe[key]=spec;
  return reference[key]=study(spec);
}
function create(name,kind,params){
  const base={kind,id,params};
  const result=send({op:'weights22',edit:{...base,name,action:'create'}});
  assert.equal(result.scene.project.activeWeights,name);
  const saved=study(query({action:'inspect',name}));
  const got=test('build_'+name,query({action:'preview',name:name+'_new',...base}));
  assert.deepEqual(saved.matrix,got.matrix);
  assert.deepEqual(got.ids,rows.map(r=>String(r[id])));
  return saved.matrix;
}
const distance=(name,params)=>create(name,'distance',params);
const advanced=(name,params)=>create(name,'advanced',params);
function calc(tag,settings){
  const result=test(tag,rates.calculatorSpec(settings));
  assert.deepEqual(result.keys,keys);
  assert.equal(result.values.length,keys.length);
  const preview=toolPreview({field:tag,...result,sourceKeys:keys},keys.length);
  assert.deepEqual(preview.apply.values,result.values);
  return result.values;
}
const lag=(tag,name,options={})=>calc(tag,{op:'lag',x:'SERV_16',name,...options});
const selected=()=>Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len()));
function brush(slots){
  send({op:'brush',brush:{owner:22,base:rev,slots,phase:'select',mode:'replace'}});
  assert.deepEqual(selected(),slots);
}
function close(a,b,eps=1e-10){
  assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=eps,a+' != '+b+' at tolerance '+eps);
}
function delta(a,b){
  if(b!==null&&typeof b==='object'){
    const keys=Object.keys(b);
    assert.deepEqual(Object.keys(a),keys);
    return keys.reduce((x,k)=>Math.max(x,delta(a[k],b[k])),0);
  }
  if(typeof b==='number'){const d=Math.abs(a-b)/(1+Math.abs(b));close(d,0);return d;}
  assert.equal(a,b);return 0;
}
function verify(){
  const slots=selected();
  const file=join(out,source+'.gdan'),params=join(out,source+'-recipe.json');
  const saved=send({op:'save'}).text;writeFileSync(file,saved);
  open(Buffer.from(saved),'project');
  assert.deepEqual(selected(),slots);
  assert.equal(send({op:'save'}).text,saved);
  writeFileSync(params,JSON.stringify(recipe,null,2));
  const native=JSON.parse(execFileSync('target/release/examples/study',[file,params],{maxBuffer:32<<20}));
  let max=0;
  for(const [key,spec] of Object.entries(recipe)){
    const web=study(spec);
    // Preview also lists the current catalog, which grew after creation.
    if(key.startsWith('build_'))assert.deepEqual(web.matrix,reference[key].matrix);
    else assert.deepEqual(web,reference[key]);
    max=Math.max(max,delta(native[key],web));
  }
  Object.assign(report[source],{maxScaledDelta:max,comparisons:Object.keys(recipe).length,selected:slots.map(i=>rows[i][id])});
}
function correlation(x,y){
  const idx=y.flatMap((v,i)=>Number.isFinite(v)?[i]:[]);
  const mean=a=>idx.reduce((s,i)=>s+a[i],0)/idx.length;
  const dot=(a,b)=>{const u=mean(a),v=mean(b);return idx.reduce((s,i)=>s+(a[i]-u)*(b[i]-v),0)};
  return dot(x,y)/Math.sqrt(dot(x,x)*dot(y,y));
}

fixture('ItalyBanks','idd',261);
const km={fields:['XKM','YKM']},knn={...km,method:'knn',k:6};
const meters={method:'knn',k:6,fields:['COORD_X','COORD_Y']};
distance('d73',{...km,method:'band',threshold:73});
distance('k6',knn);
const intersectedWeights=distance('d73k6',{method:'intersection',left:'d73',right:'k6'});
assert.deepEqual(intersectedWeights.neighbors[0].map(i=>rows[i].idd),[64,95,96,267,272,309]);
const idm=advanced('idm',{...meters,family:'inverse'});
const idk=advanced('idk',{...knn,family:'inverse'});
const inverseSquaredWeights=advanced('idk2',{...knn,family:'inverse',power:2});
const epa=advanced('epa',{...km,family:'kernel',kernel:'epanechnikov',bandwidth:'adaptive',diagonal:true,k:7});
const all=study(query({action:'distance',params:km}));
close(all.threshold,124.659981,1e-6);
const neighborRow=rows.findIndex(r=>r.idd===95),nonNeighborRow=rows.findIndex(r=>r.idd===249);
const w=(g,i,j)=>g.values[i][g.neighbors[i].indexOf(j)];
close(w(idm,0,neighborRow),1/49615.6221209855);
close(w(epa,0,neighborRow),0.123,0.0005);
close(w(epa,0,nonNeighborRow),0);
close(w(epa,0,0),0.75);
for(const [name,g,format] of [['epa',epa,'kwt'],['idk',idk,'gwt']]){
  const saved=study(query({action:'export',name}));
  assert.equal(saved.format,format);
  const back=study(query({action:'preview',kind:format,params:{text:saved.text}}));
  delta(back.matrix,g);
}
const columns={};
const basic={mean:{},sum:{standard:false},median:{median:true},window:{diagonal:true},windowSum:{diagonal:true,standard:false}};
for(const [key,opts] of Object.entries(basic))columns[key]=lag(key,'d73k6',opts);
columns.potential=lag('potential','idk');
columns.inverse_m=lag('inverse_m','idm');
columns.standard=lag('standard','idk',{standard:true});
columns.kernel=lag('kernel','epa');
const expected={mean:0.605840,sum:3.635042,median:0.637403,window:0.610750,windowSum:4.275251,potential:0.093700,standard:0.564334,kernel:1.508157};
for(const [key,v] of Object.entries(expected))close(columns[key][0],v,5.1e-7);
const isolates=columns.mean.flatMap((v,i)=>v===null?[rows[i].idd]:[]);
assert.deepEqual(isolates,[269,287]);
const corr=correlation(rows.map(r=>r.SERV_16),columns.mean);
close(corr,0.350,0.0005);
// Every row independently ranked by Euclidean distance, including the
// seventh zero-valued edge plus the actual diagonal weight.
for(const [i,a] of rows.entries()){
  const near=rows.map((b,j)=>({j,d:Math.hypot(a.XKM-b.XKM,a.YKM-b.YKM),v:b.SERV_16}))
    .filter(r=>r.j!==i).sort((u,v)=>u.d-v.d||u.j-v.j).slice(0,7);
  assert.equal(epa.neighbors[i].length,8);
  let sum=0,mass=0,kernel=a.SERV_16*0.75;
  for(const {j,d,v} of near){
    const kw=0.75*(1-(d/near[6].d)**2);close(w(epa,i,j),kw);
    kernel+=kw*v;
  }
  for(const {j,d,v} of near.slice(0,6)){
    close(w(idk,i,j),1/d);close(w(inverseSquaredWeights,i,j),1/(d*d));
    sum+=v/d;mass+=1/d;
  }
  close(columns.potential[i],sum);close(columns.standard[i],sum/mass);
  close(columns.inverse_m[i]*1000,sum);close(columns.kernel[i],kernel);
}
brush(intersectedWeights.neighbors[0]);
Object.assign(report.ItalyBanks,{maxMinKm:all.threshold,isolates,correlation:corr,
  first:Object.fromEntries(Object.entries(columns).map(([name,v])=>[name,v[0]])),
  epa:{self:w(epa,0,0),neighbor95:w(epa,0,neighborRow),neighbor249:w(epa,0,nonNeighborRow)}});
verify();

fixture('Oaxaca','mun',570);
const firstOrderQueen=create('q1','queen',{order:1});
const secondOrderQueen=create('q2','queen',{order:2,includeLower:true});
distance('region',{method:'block',block:'Region'});
const arc={method:'knn',k:6,metric:'km'};
distance('k6',arc);
const inv=advanced('idk',{...arc,family:'inverse'});
const fields={x:'DIS20',y:'PTOT20',scale:1};
const raw=calc('raw',{...fields,op:'rate'});
const eb=calc('eb',{...fields,op:'eb'});
function mapped(name,op='spatialrate'){
  const params={...fields,op,classification:'box15',classes:6};
  const map=test(name+'_map',query({action:'transform',name,params}));
  const table=calc(name+'_table',{...fields,name,op});
  assert.deepEqual(map.values,table);
  assert.deepEqual(map.groups.flatMap(g=>g.slots).sort((a,b)=>a-b),rows.map((_,i)=>i));
  assert.deepEqual(map.groups.map(g=>g.slots.length),map.map.legend.map(g=>g.count));
  for(const [klass,group] of map.groups.entries())for(const i of group.slots)assert.equal(map.map.classes[i],klass);
  report.Oaxaca[name]={min:Math.min(...table),max:Math.max(...table),correlation:correlation(raw,table),
    box:map.groups.map(g=>g.slots.length)};
  return map;
}
const first=mapped('q1'),second=mapped('q2'),block=mapped('region','spatialeb');
const six=mapped('k6'),binary=mapped('idk');
assert.deepEqual(six,binary);
for (const [name,lo,hi,r] of [['q1',.0390,.1370,.504],['q2',.0468,.1164,.468]]){
  const got=report.Oaxaca[name];
  close(got.min,lo,.00005);close(got.max,hi,.00005);close(got.correlation,r,.0005);
}
const r=correlation(eb,block.values);close(r,.996,.0005);
report.Oaxaca.region.correlationEB=r;
const events=lag('id_events','idk',{x:'DIS20'});
const base=lag('id_base','idk',{x:'PTOT20'});
const ratio=events.map((v,i)=>v/base[i]);
assert.notDeepEqual(ratio,binary.values);
for (const [i,a] of rows.entries()){
  const sum=(which,list,w=()=>1)=>list.reduce((s,j)=>s+w(j)*rows[j][which],0);
  const pooled=(list,w)=>sum('DIS20',list,w)/sum('PTOT20',list,w);
  close(raw[i],a.DIS20/a.PTOT20);
  close(first.values[i],pooled([i,...firstOrderQueen.neighbors[i]]));
  close(second.values[i],pooled([i,...secondOrderQueen.neighbors[i]]));
  close(six.values[i],pooled([i,...inv.neighbors[i]]));
  close(ratio[i],pooled(inv.neighbors[i],j=>w(inv,i,j)));
  const region=rows.flatMap((b,j)=>b.Region===a.Region?[j]:[]);
  const mean=pooled(region),pop=sum('PTOT20',region);
  const variance=Math.max(0,(sum('PTOT20',region,j=>(raw[j]-mean)**2)-mean*region.length)/pop);
  const factor=variance/(variance+mean/a.PTOT20);
  close(block.values[i],factor*raw[i]+(1-factor)*mean);
}
report.Oaxaca.weighted={min:Math.min(...ratio),max:Math.max(...ratio),correlation:correlation(raw,ratio)};
const selection=first.groups.filter(g=>g.slots.length>0).at(-1).slots;
assert(selection.length>0 && selection.length<rows.length);
brush(selection);
verify();
writeFileSync(join(out,'advanced22.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
