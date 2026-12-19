// Starts after visitUnique34(h), with Ceará and two complete plot axes.
// Figures 6.1–6.2 supply the marginal outlier counts. Independently
// computed pairwise memberships are checked against all grid cells.
async function compareFields34(step){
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
      await wait(()=>q('[data-panel="'+value+'"]')&&q('#compare-cells'));
    }
  }
  const figures=pop?[10,13]:[25,18];
  const matrix=pop?[[0,0,0,0,0,0],[0,18,10,11,7,0],[0,14,12,10,8,2],
    [0,8,16,15,6,1],[0,6,8,9,8,5],[0,0,0,1,4,5]]:
    [[0,0,0,0,0,0],[0,21,15,7,3,0],[0,15,14,16,1,0],
     [0,10,13,15,7,1],[0,0,4,8,9,0],[0,0,0,0,8,17]];
  const counts=all('[data-cell]').map(c=>+c.dataset.count);
  if(counts.join()!==matrix.flat().join())throw Error('Class intersections '+counts);
  const outliers=all('[data-bin="5"]').map(c=>+c.dataset.count);
  if(outliers.join()!==figures.join()||!q('#compare-upper').textContent.endsWith(figures.join(' / ')))
    throw Error(step+' upper outliers '+outliers);
  const cell=pop?'4-1':'5-5',cross=q('[data-cell="'+cell+'"]');
  cross.click();
  const expected=pop?6:17;
  await wait(()=>+q('[data-cell="'+cell+'"]').dataset.selected===expected);
  const linked=all('.stat-panel svg').map(el=>Array.from(el.querySelectorAll('[data-selected=true]'),p=>+p.dataset.slot));
  if(linked.length!==2||linked[0].length!==expected||linked[0].join()!==linked[1].join())
    throw Error('Map selection mismatch '+linked);
  return {fields,outliers,cell,count:linked[0].length};
}
async function visitCompare34(h){
  await h.open('compare','Map');
  const population=await h.study(compareFields34,'population');
  population.keys=await h.selected(6);
  if(population.keys.join()!=='2302404,2304707,2308500,2311405,2312205,2313302')
    throw Error('Municipal ID mismatch '+population.keys);
  await h.capture('compare-pop');
  const gdp=await h.study(compareFields34,'gdp');
  gdp.keys=await h.selected(17);
  await h.capture('compare-gdp');
  await h.close();
  return {passed:true,population,gdp};
}
module.exports={visitCompare34};
