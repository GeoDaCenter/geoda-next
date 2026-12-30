// II §11.2.1.1, §11.3.1.1. Verify proposed moves before the search and
// the final partition separately, so a worked example cannot be mistaken for the optimizer.
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/moves33-legacy.json');
const adj=require('../reference/arizona33-legacy.json').adjacency;
const engine=localAnalysis(process.argv[2],'Arizona14',{fixture:ref.sha256,revision:ref.revision});
const {rows,send,check,write}=engine;
const specs=Object.fromEntries(Object.entries(ref.cases).map(([label,c])=>[label,{
  model:'cluster_tool',method:c.method,x:['ue90'],options:{...c.options,statistics:true}}]));
const {greedy,maxp}=check('moves33',specs);
function close(a,b,eps=1e-11){assert(Math.abs(a-b)<eps,[a,b])}
assert.equal(rows.length,14);
for(const [key,result] of Object.entries({greedy,maxp})){
  const c=ref.cases[key];
  assert.deepEqual(result.values,c.values);
  close(result.metrics.withinSS,c.withinSS);
  assert.equal(result.groups.length,c.regions);
  assert(result.metrics.components.every(n=>n===1));
}
const initial=rows.map(r=>r.INITIAL);
const ids=(labels,l)=>labels.flatMap((v,i)=>v===l?[i]:[]);
const ss=values=>values.reduce((s,x)=>s+x*x,0)-values.reduce((s,x)=>s+x,0)**2/values.length;
const scale=ss(rows.map(r=>r.ue90))/13;
const objective=labels=>[1,2,3,4].reduce((s,g)=>s+ss(ids(labels,g).map(i=>rows[i].ue90))/scale,0);
function connected(slots){
  if(!slots.length)return false;
  const stack=[slots[0]],seen=new Set();
  while(stack.length){
    const i=stack.pop();
    if(seen.has(i))continue;
    seen.add(i);
    for(const j of adj[i])if(slots.includes(j))stack.push(j);
  }
  return seen.size===slots.length;
}
const {moves,within}=greedy.worksheet;
assert.deepEqual(greedy.worksheet.initial,initial);
close(objective(initial),within);
close(within,6.2408,.0001);
const expected=[];
adj.forEach((row,i)=>[...new Set(row.map(j=>initial[j]))].filter(g=>g!==initial[i]).forEach(g=>expected.push([i,g].join('-'))));
assert.deepEqual(moves.map(m=>[m.slot,m.to].join('-')).sort(),expected.sort());
for(const {slot,from,to,reason,within:w} of moves){
  const candidate=initial.slice();
  candidate[slot]=to;
  close(w,objective(candidate));
  assert.equal(reason,!connected(ids(candidate,from))?'disconnect':w<within?'improve':'noGain');
}
const trials=[2,14,3].map(id=>moves.find(m=>m.slot===id-1&&m.to===3));
assert.deepEqual(trials.map(m=>m.reason),['disconnect','noGain','improve']);
close(trials[1].within,6.2492,.0001);
close(trials[2].within,2.5213,.0001);
const slots=ids(initial,3).concat([2]).sort((a,b)=>a-b);
assert.deepEqual(slots.map(i=>rows[i].county_id),[3,4,8,11,12]);
const selected=send({op:'brush',brush:{owner:33,base:engine.rev,phase:'select',mode:'replace',slots}});
assert.equal(selected.bins.reduce((s,n)=>s+n,0),5);
const worksheetModule={};
const bundle=buildSync({entryPoints:['apps/shared/RegionMoves.tsx'],bundle:true,format:'cjs',platform:'node',
  loader:{'.wgsl':'text'},write:false,external:['react']});
new Function('module','require',bundle.outputFiles[0].text)(worksheetModule,require);
const {growthStatus}=worksheetModule.exports,w=maxp.worksheet;
assert.deepEqual(w.graph,adj);
assert.deepEqual(w.values,rows.map(r=>r.PO90));
assert.equal(w.minimum,250000);
assert(maxp.metrics.lowerSums.every(n=>n>=w.minimum));
function grow(...ids){
  const selected=[];
  for(const id of ids){
    assert(growthStatus(w,selected).next.includes(id-1));
    selected.push(id-1);
  }
  const {total,reason}=growthStatus(w,selected);
  return [total,reason];
}
assert.deepEqual(grow(8),[2122101,'Meets bounds']);
assert.deepEqual(grow(3,14,7),[325044,'Meets bounds']);
assert.deepEqual(grow(12,4),[156595,'Below minimum']);
assert.equal(w.values[9],77658);
assert.equal(w.values[6],120739);
assert.deepEqual(grow(12,4,10),[234253,'Below minimum']);
assert.deepEqual(grow(12,4,10,5),[260807,'Meets bounds']);
assert.equal(growthStatus(w,[0,7]).reason,'Disconnected');
write('moves33',{fixture:ref.sha256,rows:rows.length,chapters:['automatic-zoning-procedure-azp','max-p-region-problem']
 .map(name=>'https://lanselin.github.io/introbook_vol2/'+name+'.html'),within,trials,candidates:moves.length,
  selected:slots.length,cppEqualLabels:true,azp:greedy.metrics,maxp:maxp.metrics,
  population:{county10:w.values[9],county7:w.values[6],region:[12,4,10],observed:234253,book:277334,add5:260807},
  boundary:'Fig 11.2 encodes county 2 in group d. County 10 has population 77658. The printed 120739 belongs to county 7. Thus 12+4+10 is below 250000. Add 5 to exceed it. Compare max-p final fit, since the legacy driver prints the last start rather than the winning initial fit.'});
