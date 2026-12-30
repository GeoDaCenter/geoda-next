// Starts after visitUniqueValues(h), with Ceará and two complete plot axes.
// Figures 6.1–6.2 supply the marginal outlier counts. Independently
// computed pairwise memberships are checked against all grid cells.
async function compareFields(step){
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  async function wait(test){
    for(let i=0;i<660;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(test())return;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    throw Error('Compare maps '+step+' '+test);
  }
  const pop=step==='population';
  const fields=pop?['pop','popdens']:['gdp','gdpcap'];
  await wait(()=>q('#compare-style')?.value==='box15'&&q('#compare-cells'));
  for(const [i,value] of fields.entries()){
    const input=q('[data-stat-field="'+i+'"]');
    if(input.value!==value){
      input.value=value;
      input.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>input.value===value&&q('#compare-cells'));
    }
  }
  const figures=pop?[10,13]:[25,18];
  const matrix=pop?[[0,0,0,0,0,0],[0,18,10,11,7,0],[0,14,12,10,8,2],
    [0,8,16,15,6,1],[0,6,8,9,8,5],[0,0,0,1,4,5]]:
    [[0,0,0,0,0,0],[0,21,15,7,3,0],[0,15,14,16,1,0],
     [0,10,13,15,7,1],[0,0,4,8,9,0],[0,0,0,0,8,17]];
  await wait(()=>q('#compare-upper')?.textContent.endsWith(figures.join(' / ')));
  const counts=all('[data-cell]').map(c=>+c.dataset.count);
  if(counts.join()!==matrix.flat().join())throw Error('Class intersections '+counts);
  const cell=pop?'4-1':'5-5',cross=q('[data-cell="'+cell+'"]');
  cross.click();
  const expected=pop?6:17;
  await wait(()=>+q('[data-cell="'+cell+'"]').dataset.selected===expected);
  return {fields,cell,count:+q('[data-cell="'+cell+'"]').dataset.selected,figures};
}
// Desktop renders the second panel in its own BrowserWindow. Use the
// field name to locate each map in either host, regardless of focus.
async function readClassificationPanel(field,count){
  for(let i=0;i<660;i++){
    const map=document.querySelector('[data-panel="'+field+'"]');
    const upper=map?.closest('.stat-panel').querySelector('[data-bin="5"]');
    const slots=map&&Array.from(map.querySelectorAll('[data-selected=true]'),p=>+p.dataset.slot);
    if(upper&&slots.length===count)return {outliers:+upper.dataset.count,slots};
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  throw Error('Missing linked selection in '+field);
}
async function compareMaps(h,step){
  const {figures,...result}=await h.study(compareFields,step);
  const left=await h.study(readClassificationPanel,result.fields[0],result.count);
  const right=await h.linked('second',readClassificationPanel,result.fields[1],result.count);
  if(left.slots.join()!==right.slots.join())throw Error('Map selection mismatch '+step);
  result.outliers=[left.outliers,right.outliers];
  if(result.outliers.join()!==figures.join())
    throw Error(step+' upper outliers '+result.outliers);
  return result;
}
async function visitMapComparison(h){
  await h.open('compare','Map');
  const population=await compareMaps(h,'population');
  population.keys=await h.selected(6);
  if(population.keys.join()!=='2302404,2304707,2308500,2311405,2312205,2313302')
    throw Error('Municipal ID mismatch '+population.keys);
  await h.capture('compare-pop');
  const gdp=await compareMaps(h,'gdp');
  gdp.keys=await h.selected(17);
  await h.capture('compare-gdp');
  await h.close('compare');
  return {passed:true,population,gdp};
}
module.exports={visitMapComparison};
