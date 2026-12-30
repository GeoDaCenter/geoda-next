const {exerciseHeatMap,exerciseDbscan,exerciseHdbscan}=require('../density-clustering-ui.cjs');
const {exerciseTsneScale}=require('../tsne-scale-ui.cjs');
const {exerciseDataPreparation}=require('./data-preparation.cjs');
const {spatialOperationAction}=require('../drive-spatial-operations.cjs');

async function exerciseSpatialScale(districts){
  const q=s=>document.querySelector('.s19 '+s);
  const model=()=>JSON.parse(document.querySelector('[data-study="SCATTER"]')?.dataset.numbers||'null');
  const canvas=()=>q('canvas[data-layer=fallback]');
  async function wait(fn,label){
    for(let t=0;t<450;t++){
      if(fn())return;
      const error=q('[role=alert]');
      if(error)throw Error(error.textContent);
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Scale '+label+' '+document.body.innerText.slice(-460));
  }
  await wait(()=>canvas()?.dataset.axes,'axes');
  // The Dissolve dialog retains GeoDa field names. Only the SQL
  // interface prefixes the same aggregate columns with "sum_".
  for(const [axis,field] of [['X','2000_POP'],['Y','TOT_POP']]){
    const sel=q('select[aria-label="Scatter Plot '+axis+'"]');
    if(!Array.from(sel.options).some(o=>o.value===field))
      throw Error('Missing '+field+' in '+Array.from(sel.options,o=>o.value).join(','));
    sel.value=field;
    sel.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>canvas()?.dataset.axes&&canvas().getAttribute('aria-label').includes(field),field);
  }
  await wait(()=>Math.abs(model()?.full?.slope.value-(districts ? .810315822 : .896678493))<1e-6
    &&canvas()?.dataset.renderer==='webgpu','fit');
  const {n,r2,slope,intercept}=model().full;
  return {n,r2,slope:slope.value,intercept:intercept.value};
}
async function visitDensityAndTsne(h){
  const report={passed:true};
  await h.load('ItalyBanks',261);
  for(const [kind,menu,driver,n] of [
    ['heat30','Map',exerciseHeatMap,1],
    ['dbscan30','Clusters',exerciseDbscan,151],
    ['hdbscan30','Clusters',exerciseHdbscan,54],
    ['tsne','Clusters',exerciseTsneScale,2]
  ]){
    await h.open(kind,menu);
    const result=await h.study(driver);
    report[kind]={...result,keys:await h.selected(n)};
    await h.capture(kind);
    await h.close();
  }
  await h.load('ChicagoCCA',77);
  await h.open('SCATTER','Explore');
  report.areas=await h.study(exerciseSpatialScale,false);
  await h.capture('areas');
  await h.close();
  await h.dissolve();
  report.rows=await h.table(exerciseDataPreparation,'dissolve');
  report.members=await h.selected(12);
  const layer=await h.table(spatialOperationAction,'apply');
  if(layer.rows!==9)throw Error('Unexpected layer '+JSON.stringify(layer));
  await h.open('SCATTER','Explore');
  report.districts=await h.study(exerciseSpatialScale,true);
  await h.capture('districts');
  await h.close();
  return report;
}
module.exports={visitDensityAndTsne};
