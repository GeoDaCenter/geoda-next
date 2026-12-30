// Vol. 2 §§4.4–4.5. No display or desktop process. See tests/reference/tsne_presets.py.
const {exercise,hash,geo,x}=require('./italy-banks.cjs');
const ref=require('../reference/sne18-legacy.json');
const assert=require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const digest=points=>hash(Buffer.from(new Float64Array(points.flat()).buffer));
const data=JSON.parse(geo),rows=data.features,n=rows.length;
assert.equal(ref.fixture,hash(geo));
assert.equal(n,261);
const checkpoints=[[30,.5,250],[30,0,250],[50,.5,250],[50,.5,100]];
const printed=[[.714386,.640],[.737581,.635],[.540604,.689],[.525096,.700]];
const specs={};
for(const [i,{options,x:fields}] of ref.cases.entries()){
  assert.deepEqual(fields,x);
  const [perplexity,theta,change]=checkpoints[i];
  assert.deepEqual(options,{perplexity,theta,iterations:5000,learningRate:200,momentum:.5,finalMomentum:.8,switch:change,seed:12345});
  specs[i]={model:'cluster_tool',method:'tsne',x,options:{...options,trace:true,localFit:true,matchTest:{match:'dimensions',neighbors:6}}};
}
for (const algorithm of ['classic','smacof'])
  specs[algorithm]={model:'cluster_tool',method:'mds',x,options:{algorithm,localFit:true}};
specs.data={model:'data',geometry:true};
const {initial,epoch,send,native,w}=exercise(specs);
const seen=new Map(),duplicates=[];
const unique=rows.filter((f,i)=>{
  const key=JSON.stringify(x.map(c=>f.properties[c]));
  if(seen.has(key)){duplicates.push([seen.get(key),i]);return false;}
  seen.set(key,i);
  return true;
});
assert.deepEqual(duplicates,[[89,159],[25,253]]);
const control=ref.uniqueControl;
assert.equal(unique.length,control.rows);
const subset=Buffer.from(JSON.stringify({...data,features:unique}));
function uniqueReplay(){
  const state=send({op:'open',name:'UniqueBanks',format:'geojson',sizes:[subset.length,0,0,0]},subset);
  const {result}=send({op:'study',epoch:state.epoch,spec:specs[0]});
  assert.equal(result.metrics.kl,control.metrics.kl);
  assert.equal(digest(result.frames[0].points),control.firstSHA256);
  assert.equal(digest(result.points),control.pointsSHA256);
  return {rows:unique.length,cppExact:true,kl:result.metrics.kl,sha256:control.pointsSHA256};
}
const {execFileSync}=require('node:child_process');
const oracle=JSON.parse(execFileSync('python3',['-B','-c',`
import sys, json
sys.path.insert(0,'tests/reference')
import tsne
spec=json.load(sys.stdin)
X=tsne.standardized(tsne.ROOT / 'assets/demo/ItalyBanks.geojson',spec['fields'])
out=[]
for case in spec['cases']:
    y=case['points']
    kl,exact=tsne.objective(X,y,case['options'])
    out.append(dict(kl=kl,exact=exact,rank=tsne.rank_correlation(X,y)))
print(json.dumps(out))
`],{input:JSON.stringify({fields:x,cases:ref.cases.map(({options},i)=>({options,points:native[i].points}))})}));
const features=x.map(name=>{
  const v=rows.map(row=>row.properties[name]);
  const mean=v.reduce((s,a)=>s+a,0)/n,sd=Math.sqrt(v.reduce((s,a)=>s+(a-mean)**2,0)/(n-1));
  return v.map(a=>(a-mean)/sd);
});
const input=rows.map((_,i)=>features.map(v=>v[i]));
function nearest(pts){
  return pts.map((a,i)=>pts.map((b,j)=>[j,i===j?Infinity:Math.hypot(...a.map((x,d)=>x-b[d]))])
    .sort((a,b)=>a[1]-b[1]||a[0]-b[0]).slice(0,8).map(pair=>pair[0]));
}
const high=nearest(input),geoKnn=nearest(rows.map(f=>{
  const [lon,lat]=f.geometry.coordinates.map(v=>v*Math.PI/180);
  return [Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
}));
function common(a,b,k){return a.map((row,i)=>row.slice(0,k).filter(j=>b[i].slice(0,k).includes(j)).sort((a,b)=>a-b))}
function count(g){return g.reduce((s,row)=>s+row.length,0)}
const report={sources:['implementation-2','comparing-distance-preserving-methods','basics-of-information-theory'].map(s=>'https://lanselin.github.io/introbook_vol2/'+s+'.html'),
  fields:x,rows:n,fixture:hash(geo),revision:ref.revision,duplicates,cases:{},
  boundary:'Book seed and coordinates unspecified. Duplicate attribute rows result in self-neighbors in GeoDa VP search. GeoDa Next excludes self by slot. Full-sample C++ and book coordinates are not equality gates.'};
const graphs={};
const expected=[[148,277,547,822,1076],[149,286,559,822,1057],[109,233,503,765,1009],[103,232,500,755,1026]];
const links={...expected,classic:[19,59,161,317,492],smacof:[25,71,188,387,592]};
function choose(n,k){let v=1;for(let i=1;i<=k;i++)v=v*(n-i+1)/i;return v}
function probability(m){return choose(6,m)*choose(254,6-m)/choose(260,6)}
assert.deepEqual([1,2,3,4].map(m=>+probability(m).toFixed(6)),[.125506,.006275,.000133,.000001]);
for (const [key,spec] of Object.entries(specs)){
  if(key==='data')continue;
  const {result}=send({op:'study',epoch,spec});
  assert.deepEqual(result,native[key],key+' Native / Wasm');
  const pts=result.points||result.coordinates;
  const graph=graphs[key]=nearest(pts);
  const fit=result.localFit||result.mds.localFit;
  assert.deepEqual(fit.map(v=>v.k),[1,2,4,6,8]);
  assert.deepEqual(fit.map(v=>v.links),links[key]);
  for(const {k,links,density,coverage} of fit){
    assert.equal(links,count(common(graph,high,k)));
    assert.equal(density,100*links/(n*n));
    assert.equal(coverage,100*links/(n*k));
  }
  const output=report.cases[key]={options:spec.options,metrics:result.metrics,localFit:fit,sha256:digest(pts)};
  if(!result.points)continue;
  const {intersection,points,metrics,frames,trace}=result;
  assert.equal(frames.length,101);
  assert.equal(frames[0].iteration,1);
  assert.equal(trace.length,100);
  assert.deepEqual(frames.at(-1).points,points);
  for(const [i,step] of trace.entries()){
    assert.equal(step.iteration,(i+1)*50);
    assert.equal(frames[i+1].iteration,step.iteration);
    assert(Number.isFinite(step.error));
  }
  const err250=trace[4].error;
  assert(spec.options.switch===100?err250<2:err250>20);
  assert(trace[5].error<err250+1);
  assert.equal(metrics.overlap,count(common(graph,high,5))/(5*n));
  assert(Math.abs(metrics.kl-oracle[key].kl)<1e-9,JSON.stringify([metrics,oracle[key]]));
  assert(Math.abs(metrics.rank-oracle[key].rank)<1e-8);
  if(spec.options.theta===0){
    assert(Math.abs(metrics.kl-oracle[key].exact)<1e-9);
    assert(Math.abs(metrics.kl-trace.at(-1).error)<1e-10);
  }
  assert.deepEqual(intersection.neighbors,common(graph,geoKnn,6));
  assert.deepEqual(intersection.card,intersection.neighbors.map(row=>row.length));
  for(const [i,m] of intersection.card.entries()){
    if(!m)assert.equal(intersection.cpval[i],null);
    else assert(Math.abs(intersection.cpval[i]-probability(m))<1e-15);
  }
  const cpp=ref.cases[key];
  assert.equal(cpp.selfNeighborSlots.length,duplicates.length);
  for(const pair of duplicates)assert(pair.some(i=>cpp.selfNeighborSlots.includes(i)));
  Object.assign(output,{printedCostRank:printed[key],first:digest(frames[0].points),independent:oracle[key],
    trace:[trace[4],trace[5],trace.at(-1)],geographicLinks:intersection.links,cpp:cpp.metrics,
    cppSelfKeys:cpp.selfNeighborSlots.map(i=>rows[i].id),cppExact:digest(points)===cpp.pointsSHA256});
}
const fields=['V1tsne','V2tsne'].map((field,i)=>({field,values:native[0].points.map(p=>p[i])}));
const {card,cpval}=native[3].intersection;
const slots=card.flatMap((v,i)=>v===Math.max(...card)?[i]:[]);
assert(slots.length>0&&slots.length<20);
const selected=send({op:'brush',epoch,brush:{owner:1,base:initial.rev,phase:'select',mode:'replace',slots}});
assert.equal(selected.selectedCount,slots.length);
fields.push({field:'card',values:card},{field:'cpval',values:cpval});
const saved=send({op:'applydata',epoch,edit:{keys:initial.scene.keys,fields}});
assert.equal(saved.selectedCount,slots.length);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
const {columns}=send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result;
for(const {field,values} of fields)assert.deepEqual(columns[field],values);
const compare={...specs[3],options:{...specs[3].options,matchTest:{match:'dimensions',neighbors:6,compare:['V1tsne','V2tsne']}}};
const {intersection}=send({op:'study',epoch:saved.epoch,spec:compare}).result;
assert.deepEqual(intersection.neighbors,common(graphs[0],graphs[3],6));
report.between={k:6,links:intersection.links,coverage:intersection.coverage,density:intersection.density,printedCoverage:62.2};
report.saved=fields.map(f=>f.field);
report.selectedSlots=slots;
report.uniqueControl=uniqueReplay();

// Render the real shared React controls in memory, without a browser window.
const {renderToStaticMarkup}=require('react-dom/server');
const {createElement:h}=require('react');
const {loadAnalysisComponents}=require('./clustering.cjs');
const {AnalysisTool,snePresets,sneOptions,MdsResults,Playback,printedCoverage}=loadAnalysisComponents(
  ['AnalysisTool','Advanced','MultidimensionalScaling','TsneSettings']
);
const fit=native.smacof.mds.localFit;
const endpoints=[fit[0],fit.at(-1)];
const textbook=endpoints.map(v=>printedCoverage(v.density,v.k,n));
assert.deepEqual(textbook,[10.44,28.38]);
report.smacofEndpoints={textbook,exact:endpoints.map(v=>v.coverage)};
const smacofPanel=renderToStaticMarkup(h(MdsResults,{labelFor:field=>field,data:native.data,result:native.smacof}));
for(const label of ['10.44%','28.38%','9.58%','28.35%'])assert(smacofPanel.includes(label),label);
assert.equal(printedCoverage(.21,1,n),54.81);
assert.equal(printedCoverage(1.56,8,n),50.90);
assert.equal(+printedCoverage(1.43,6,n).toFixed(1),62.2);
const settings=renderToStaticMarkup(h(AnalysisTool,{kind:'tsne',title:'t-SNE',data:native.data,selected:[]}));
// Users select the ten textbook variables with the preset button.
assert.match(settings, /data-study-example=""[^>]*>Use textbook variables \(10\)/);
const candidates=Array.from(settings.matchAll(/<input [^>]*data-candidate=[^>]*>/g),m=>m[0].match(/value="([^"]+)"/)[1]);
for(const field of x)assert(candidates.includes(field),field);
assert.equal((settings.match(/data-sne-preset=/g)||[]).length,4);
for(const [i,{params}] of snePresets.entries()){
  const cmd=sneOptions({...params,seed:12345},{localFit:true,neighbors:'6',match:'dimensions'});
  assert.deepEqual(JSON.parse(JSON.stringify(cmd)),specs[i].options);
}
for(const [key,val] of Object.entries({perplexity:30,theta:.5,iterations:5000,switch:250}))
  assert(new RegExp('data-setting="'+key+'"[^>]*value="'+val+'"').test(settings),key);
const results=renderToStaticMarkup(h(MdsResults,{labelFor:field=>field,data:native.data,result:native[0],frame:native[0].frames.at(-1),selected:new Set()}));
for(const label of ['Save Results','Category Variable','REGCODE','Connectivity Map','Save Intersection','Save Connectivity to Table'])assert(results.includes(label),label);
assert.equal((results.match(/data-fit-k=/g)||[]).length,5);
const playback=renderToStaticMarkup(h(Playback,{result:native[0],index:native[0].frames.length-1},points=>h('span',{},points.length)));
assert.equal((playback.match(/data-error-step=/g)||[]).length,100);
assert(playback.includes('data-iteration="5000"'));
report.controls={host:'React static markup',iterations:100,presets:4,variables:10};
report.nativeWasmIdentical=true;
report.passed=true;
if(process.argv[2]) writeFileSync(join(process.argv[2],'sne18.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS t-SNE 4 × 5000 updates on 261 banks, native/Wasm, independent KL/rank/KNN, saved links, React. Original GeoDa matches exactly on the 259-row unique control only.');
