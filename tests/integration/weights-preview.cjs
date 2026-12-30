// Frozen C++ oracle and classroom numbers for GeoDa I §§10–12. Run the
// same recipes against native Rust and the Wasm command ABI. No GUI.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {localAnalysis}=require('./local-analysis.cjs');
const {calculatorSpec}=require('../../apps/shared/rateCalculations.ts');
const source=require('../reference/weightlab35-legacy.json');
const out=process.argv[2];
function close(a,b,tol=.0005){
  assert(Number.isFinite(a)&&Math.abs(a-b)<tol,'Expected '+b+' got '+a);
}
function correlation(x,y){
  const slots=y.flatMap((v,i)=>v==null?[]:[i]);
  const mean=x=>slots.reduce((s,i)=>s+x[i],0)/slots.length;
  function dot(x,y){
    const a=mean(x),b=mean(y);
    return slots.reduce((s,i)=>s+(x[i]-a)*(y[i]-b),0);
  }
  return dot(x,y)/Math.sqrt(dot(x,x)*dot(y,y));
}
function run(dataset,id,models,columns){
  const legacy=source[dataset];
  const study=localAnalysis(out,dataset,{fixture:legacy.fixture,revision:source.revision});
  const recipes={};
  for(const [name,[kind,params]] of Object.entries(models)){
    study.send({op:'weights22',edit:{action:'create',name,id,kind,params}});
    recipes[name]={model:'weights22',options:{action:'inspect',name}};
  }
  for(const [field,spec] of Object.entries(columns))recipes[field]=calculatorSpec(spec);
  const got=study.check('WeightLab35'+dataset,recipes);
  const keys=x=>Object.keys(x).sort();
  assert.deepEqual(keys(models),keys(legacy.graphs));
  assert.deepEqual(keys(columns),keys(legacy.values));
  const stats={edges:{},maxLegacyError:0,maxRateError:0,maxRelativeError:0,observations:0};
  for(const [name,{sha256,edges}] of Object.entries(legacy.graphs)){
    const graph=got[name].matrix.neighbors;
    const digest=createHash('sha256').update(JSON.stringify(graph)).digest('hex');
    assert.equal(digest,sha256,dataset+' '+name+' topology');
    assert.equal(graph.reduce((n,row)=>n+row.length,0),edges);
    stats.edges[name]=edges;
  }
  const values={};
  for(const [key,ref] of Object.entries(legacy.values)){
    const col=values[key]=got[key].values;
    assert.equal(col.length,ref.length);
    for(let i=0;i<col.length;i++){
      stats.observations++;
      const a=col[i],b=ref[i];
      if(a===null||b===null){assert.equal(a,b,key+' missing row '+i);continue;}
      const difference=Math.abs(a-b);
      const scaled=difference/Math.max(1,Math.abs(b));
      stats.maxLegacyError=Math.max(stats.maxLegacyError,difference);
      if(dataset==='Oaxaca'&&!['numerator','denominator'].includes(key))
        stats.maxRateError=Math.max(stats.maxRateError,difference);
      stats.maxRelativeError=Math.max(stats.maxRelativeError,scaled);
      // OGR's centroid and our translated shoelace formula have different
      // summation orders. Arc distance appears only in these two lag columns.
      assert(scaled<(['numerator','denominator'].includes(key)?5e-11:2e-12),
        dataset+' '+key+' at '+i+' '+a+' vs '+b+' scaled error '+scaled);
    }
  }
  return {values,stats,study,got};
}
const xy={fields:['XKM','YKM']};
const lag=(name,options={})=>({op:'lag',x:'SERV_16',name,...options});
const knn={...xy,method:'knn',k:6};
const bank=run('ItalyBanks','idd',{
  d73:['distance',{...xy,method:'band',threshold:73}],
  k6:['distance',knn],
  inverse:['advanced',{...knn,family:'inverse'}],
  kernel:['advanced',{...xy,family:'kernel',kernel:'epanechnikov',bandwidth:'adaptive',diagonal:true,k:7}],
  intersection:['distance',{method:'intersection',left:'d73',right:'k6'}],
  union:['distance',{method:'union',left:'d73',right:'k6'}],
},{
  mean:lag('intersection'),sum:lag('intersection',{standard:false}),median:lag('intersection',{median:true}),
  window:lag('intersection',{diagonal:true}),windowSum:lag('intersection',{diagonal:true,standard:false}),
  potential:lag('inverse'),standard:lag('inverse',{standard:true}),inverseWindow:lag('inverse',{diagonal:true}),
  standardWindow:lag('inverse',{standard:true,diagonal:true}),kernelLag:lag('kernel',{diagonal:true}),
});
for(const [key,first] of Object.entries({mean:.605840,sum:3.635042,median:.637403,window:.610750,
    windowSum:4.275251,potential:.093700,standard:.564334,kernelLag:1.508157}))
  close(bank.values[key][0],first,5.1e-7);
const services=bank.study.rows.map(r=>r.SERV_16);
bank.stats.correlation=correlation(services,bank.values.mean);
close(bank.stats.correlation,.350);
bank.stats.isolates=bank.values.mean.flatMap((v,i)=>v==null?[bank.study.rows[i].idd]:[]);
assert.deepEqual(bank.stats.isolates,[269,287]);
bank.study.write('weightlab35-italy',bank.stats);
const arc={method:'knn',k:6,metric:'km'};
const rate=(op,name)=>({op,x:'DIS20',y:'PTOT20',name});
const mexico=run('Oaxaca','mun',{
  queen:['queen',{}],rook:['rook',{}],queen2:['queen',{order:2,includeLower:true}],
  region:['distance',{method:'block',block:'Region'}],
  k6:['distance',arc],k6mean:['distance',{...arc,center:'mean'}],
  inverse:['advanced',{...arc,family:'inverse'}],
},{
  raw:rate('rate'),eb:rate('eb'),q1:rate('spatialrate','queen'),q2:rate('spatialrate','queen2'),
  ebQ1:rate('spatialeb','queen'),ebBlock:rate('spatialeb','region'),
  binaryK6:rate('spatialrate','k6'),binaryInverse:rate('spatialrate','inverse'),
  numerator:lag('inverse',{x:'DIS20'}),denominator:lag('inverse',{x:'PTOT20'}),
});
const {raw,eb,q1,q2,ebBlock,binaryK6,binaryInverse,numerator,denominator}=mexico.values;
assert.deepEqual(binaryK6,binaryInverse);
const idRate=numerator.map((v,i)=>v/denominator[i]);
assert.notDeepEqual(idRate,binaryInverse);
const ranges={};
for(const [name,min,max] of [['raw',.0149,.3161],['eb',.0174,.2164],['q1',.0390,.1370],['q2',.0468,.1164],['ebBlock',.0167,.2389]]){
  const v=mexico.values[name];
  ranges[name]=[Math.min(...v),Math.max(...v)];
  close(ranges[name][0],min,.00005);
  close(ranges[name][1],max,.00005);
}
const correlations={rawEB:correlation(raw,eb),rawQueen:correlation(raw,q1),
  rawQueen2:correlation(raw,q2),ebBlock:correlation(eb,ebBlock)};
close(correlations.rawEB,.984);
close(correlations.rawQueen,.504);
close(correlations.rawQueen2,.468);
close(correlations.ebBlock,.996);
const differing=mexico.got.k6.matrix.neighbors.filter((row,i)=>row.join()!==mexico.got.k6mean.matrix.neighbors[i].join()).length;
assert.equal(differing,402);
async function concepts(){
  const {rowWeights,secondOrder,longLinks}=await import('../../apps/shared/weight-rows.ts');
  const {createHash}=require('node:crypto');
  const hash=m=>createHash('sha256').update(JSON.stringify(m)).digest('hex');
  // Exact six-unit layout in §10.2.1. Rows are indexed from one in the text.
  const six={neighbors:[[2,4,5],[1,4,5],[5,6],[1,2,5],[1,2,3,4],[3]].map(row=>row.map(j=>j-1))};
  const directed=(i,j)=>{
    const {links,standardized}=rowWeights(six,i-1,false);
    return standardized[links.indexOf(j-1)];
  };
  assert.equal(directed(1,5),1/3);
  assert.equal(directed(5,1),1/4);
  const order2=secondOrder(six,3);
  assert.deepEqual(order2,{direct:[0,1,4],second:[2],loops:3,shortcuts:6,repeated:0});
  assert.deepEqual(rowWeights({neighbors:[[]]},0,false),{links:[],sum:0,standardized:[]});
  assert.deepEqual(rowWeights({neighbors:[[1,2]],values:[[-1,1]]},0,true).standardized,[null,null]);
  const tail=longLinks(bank.got.k6.matrix,150);
  assert.equal(tail.n,3);
  close(tail.max,174.88455104428982,1e-10);
  assert.deepEqual(tail.slots.map(i=>bank.study.rows[i].idd).sort((a,b)=>a-b),[42,215,237,277,279,420]);
  const {send,rows,check}=mexico.study;
  const add=params=>send({op:'weights22',edit:{action:'create',name:'nested',id:'mun',kind:'distance',params}});
  const before=send({op:'save'}).text;
  for(const bad of [['Region'],['No such field'],['GRAD00','GRAD00']]){
    assert.throws(()=>add({method:'block',block:'Region',blockFields:bad}));
    assert.equal(send({op:'save'}).text,before);
  }
  add({method:'block',block:'Region',blockFields:['GRAD00']});
  const model=check('WeightLab35Cases',{
    blocks:{model:'weights22',options:{action:'inspect',name:'nested'}},
    EB:{model:'spatial_tool',method:'eb',x:['DIS20','PTOT20'],options:{scale:1}},
    queen:{model:'weights22',options:{action:'transform',name:'queen',params:{op:'spatialrate',x:'DIS20',y:'PTOT20',scale:1}}},
  });
  const nested=rows.map((r,i)=>rows.flatMap((s,j)=>i!==j&&r.Region===s.Region&&r.GRAD00===s.GRAD00?[j]:[]));
  const nestedHash=hash(nested);
  assert.equal(nestedHash,hash(model.blocks.matrix.neighbors));
  assert.equal(model.blocks.entry.summary.links,14110);
  assert.equal(model.blocks.entry.summary.islands,7);
  const stats=model.EB.rate.comparison;
  assert.deepEqual(stats.raw,[298,481]);
  assert.deepEqual(stats.mapped,[298,505]);
  close(stats.correlation,correlations.rawEB,1e-14);
  close(model.queen.rate.comparison.correlation,correlations.rawQueen,1e-14);

  // Nine square polygons from Figures 10.5–6 distinguish a common edge
  // from a common corner. Use actual import and both host implementations.
  const cells=Array.from({length:9},(_,slot)=>{
    const x=slot%3,y=2-Math.floor(slot/3);
    const ring=[[x,y],[x+1,y],[x+1,y+1],[x,y+1],[x,y]];
    return {type:'Feature',id:String(slot+1),properties:{id:slot+1,base:100,events:2},
      geometry:{type:'Polygon',coordinates:[ring]}};
  });
  mexico.study.open(Buffer.from(JSON.stringify({type:'FeatureCollection',features:cells})),'geojson');
  const spec=(kind,order=1)=>({model:'weights22',options:{action:'preview',kind,id:'id',name:'grid',params:{order}}});
  const grid=check('WeightLab35Grid',{queen:spec('queen'),rook:spec('rook'),rook2:spec('rook',2),
    flat:{model:'spatial_tool',method:'eb',x:['events','base'],options:{scale:1}}});
  assert.equal(grid.flat.rate.comparison.correlation,null);
  const around=g=>g.matrix.neighbors[4].map(j=>j+1);
  assert.deepEqual(around(grid.queen),[1,2,3,4,6,7,8,9]);
  assert.deepEqual(around(grid.rook),[2,4,6,8]);
  assert.deepEqual(around(grid.rook2),[1,3,7,9]);
  return {asymmetric:[directed(1,5),directed(5,1)],second:order2.second.map(i=>i+1),
    queen:around(grid.queen),rook:around(grid.rook),rook2:around(grid.rook2),nestedHash};
}
concepts().then(classroom=>mexico.study.write('weightlab35',{classroom,italy:bank.stats,oaxaca:mexico.stats,correlations,ranges,differing,
  weighted:idRate[0],reference:{mode:'frozen GeoDa C++',revision:source.revision,graphs:13,columns:20}})).catch(e=>{console.error(e.stack);process.exitCode=1;});
