// II §§3.4.1–3.4.3 visualization examples on the complete bank sample.
const assert=require('node:assert/strict');
const {neighborsOf,bank2013}=require('../../apps/shared/mds-neighbors.ts');
const {summarizeInput}=require('../../apps/shared/pca-report.ts');
const {x}=require('./italy-banks.cjs');
const {localAnalysis}=require('./local-analysis.cjs');
const fixture='77c871de2c8d790cc02b96f516694b1fa76a8bc8f188fc70f637d8b460f8a168';
const engine=localAnalysis(process.argv[2],'ItalyBanks',{fixture});
const {check,rows,write,send}=engine;
const mini=(algorithm,distance,dimensions)=>({model:'cluster_tool',method:'mds',x,options:{algorithm,distance,dimensions,transform:'z',iterations:1000,epsilon:1e-6}});
const specs={smacof:mini('smacof','manhattan',2),classic:mini('classic','euclidean',3)};

assert.deepEqual(x,bank2013);
specs.pcp={model:'multivariate',method:'pcp',x,options:{color:null}};
const {classic,smacof}=check('viz36',specs);
const keys=JSON.parse(require('node:fs').readFileSync('assets/demo/ItalyBanks.geojson')).features.map(f=>f.id);
const select=(slots,expect)=>{
  const r=send({op:'brush',brush:{owner:36,base:engine.rev,phase:'select',mode:'replace',slots}});
  assert.equal(r.bins.reduce((s,v)=>s+v,0),expect);
  return slots.map(i=>keys[i]);
};
const checked=(result,id,count)=>{
  const center=keys.indexOf(id);
  const nearest=neighborsOf(result,center,count);
  const p=result.coordinates;
  const d=(u,v)=>(p[u][0]-p[v][0])**2+(p[u][1]-p[v][1])**2;
  const slots=[center,...nearest.map(n=>n.slot)];
  assert.deepEqual(slots.slice(1),keys.map((_,i)=>i).filter(i=>i!==center).sort((i,j)=>d(i,center)-d(j,center)||i-j).slice(0,count));
  return {slots,keys:select(slots,count+1),nearest};
};
assert.equal(+smacof.metrics.stress.toFixed(3),.363);
assert.equal(+smacof.metrics.rank.toFixed(3),.782);
assert.equal(+classic.metrics.stress.toFixed(3),.295);
assert.equal(+classic.metrics.rank.toFixed(3),.866);
const region=rows.flatMap((r,i)=>r.REGCODE===4?[i]:[]);
assert(region.every(i=>/trent/i.test(rows[i].REGNAME)));
const trentino=select(region,63);
const pair=checked(smacof,'250',1);
assert.deepEqual(pair.keys,['250','268']);
const columns=Object.fromEntries(x.map(field=>[field,rows.map(r=>r[field])]));
const differences=summarizeInput(columns,x).map(({field,sd})=>Math.abs(rows[pair.slots[0]][field]-rows[pair.slots[1]][field])/sd);
assert.equal(differences.filter(d=>d<.1).length,5);
const four=checked(classic,'41',3);
assert.deepEqual(four.keys,['41','422','8','266']);
assert(four.nearest.every(v=>v.d<.314&&v.full>=v.d));
assert(Math.max(...four.nearest.map(v=>v.full))>6.13);
const duplicate=checked(smacof,'445',1);
assert.deepEqual(duplicate.keys,['445','75']);
assert.equal(duplicate.nearest[0].d,0);
write('viz36',{fixture,chapter:'https://lanselin.github.io/introbook_vol2/vizmds.html',rows:rows.length,
  stress3:classic.metrics.stress,rank3:classic.metrics.rank,trentino,pair,differences,four,duplicate,
  boundary:'The figures omit selected IDs. The region uses all records with REGCODE 4. Deterministic examples use neighbors of IDs 250 and 41. The five close values are within 0.1 sample SD; this is an explicit exercise criterion.'});
