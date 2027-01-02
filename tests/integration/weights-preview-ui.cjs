// The Weights File Creation and Rates windows are driven independently in
// each host. Select an actual KNN link, its endpoints, and matrix rows.
async function inspectWeightsMatrix(task){
  const root=()=>document.querySelector(task==='longest'||task==='tail'
    ?'.wm22[data-standalone=graph]':'.wm22:not([data-standalone])')?.closest('[data-study=weights22]');
  const q=s=>root()?.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<700;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await tick();
    }
    throw Error(task+' '+test+' '+root()?.innerText.slice(-240));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    if(el.value===value)return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(s)?.value!==value)throw Error(s+' '+value);
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled);q(s).click();await tick();
  }
  const prop=key=>q('[data-property="'+key+'"]')?.textContent;
  async function save(name,links){
    await set('#weights22-name',name);
    await click('#weights22-create');
    await wait(()=>q('.wm22')?.dataset.weights===name&&q('#weights22-active:enabled')&&!!prop('Links'));
    if(+prop('Links')!==links)throw Error(name+' links '+prop('Links'));
  }
  async function knn(){
    await click('#weights22-distance');
    await set('#distance22-method','knn');
    await set('[aria-label="Number of neighbors"]','6');
  }
  if(task==='links'){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','idd');
    await knn();
    await set('#distance22-source','xy');
    await set('[aria-label="Distance X"]','XKM');
    await set('[aria-label="Distance Y"]','YKM');
    await save('italy_km',1566);
    await click('#weights22-graph');
    return;
  }
  if(task==='longest'){
    await wait(()=>q('#links35-max'));
    const max=+q('#links35-max').dataset.length;
    if(Math.abs(max-174.884551044)>1e-8||!q('#links35-max').innerText.includes('279 → 215'))throw Error('Longest edge');
    await click('#links35-max');
    await wait(()=>+root().dataset.count===2);
    return max;
  }
  if(task==='tail'){
    await set('#links35-min','150');
    await wait(()=>q('#links35-ends')?.dataset.links==='3'&&q('[data-links35]'));
    if(q('[data-links35]').getAttribute('d').split('M').length!==4)throw Error('Long links');
    await click('#links35-ends');
    await wait(()=>+root().dataset.count===6);
    return 3;
  }
  if(task==='queen'){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','mun');
    await save('q1',3306);
    await click('#weights32-view');
    await click('[data-matrix35] summary');
    await wait(()=>q('[data-matrix35-excluded]'));
    const values=Array.from(root().querySelectorAll('[data-matrix35-target]'),el=>+el.dataset.value);
    const excluded=JSON.parse(q('[data-matrix35-excluded]').dataset.matrix35Excluded);
    if(values.length!==6||values.some(x=>Math.abs(x-1/6)>1e-14)||excluded.join()!=='6,12,7')
      throw Error('Wrong matrix row or repeated paths');
    await click('#matrix35-second');
    await wait(()=>+root().dataset.count===13);
    return {values,excluded};
  }
  if(task==='both'){
    await click('#matrix35-both');
    await wait(()=>+root().dataset.count===19);
    await set('#weights32-id','1');
    const pair=JSON.parse(q('[data-matrix35-pair]').dataset.matrix35Pair);
    if(pair[0]!==1/3||pair[1]!==1)throw Error('Expected asymmetric row weights');
    await click('#weights32-close');
    return pair;
  }
  if(task==='arc'){
    const links={};
    for(const center of ['centroid','mean']){
      await click('#weights22-new');await knn();
      await set('[aria-label="Center"]',center);
      await set('[aria-label="Distance metric"]','km');
      await save('oaxaca_'+center,3420);
      if(prop('Metric')!=='Arc (km)')throw Error('Arc distance');
      await click('#weights32-view');
      await set('#weights32-id','3');
      const ids=Array.from(root().querySelectorAll('[data-weights32-target]'),r=>r.dataset.weights32Target);
      if(ids.length!==6)throw Error('Expected 6 neighbors');
      links[center]=ids;
      await click('#weights32-close');
    }
    if(links.centroid.join()===links.mean.join()||links.centroid.filter(id=>links.mean.includes(id)).length!==5)
      throw Error('Wrong mean-center neighbors');
    return links;
  }
  if(task==='block'){
    await click('#weights22-new');
    await set('#weights22-id','mun');
    await click('#weights22-contiguity');
    await click('#weights22-block');
    await click('#weights22-block-fields [value="Region"]');
    await click('#weights22-block-fields [value="GRAD00"]');
    await save('oaxaca_nested',14110);
    if(prop('Block variables')!=='Region · GRAD00')throw Error('Lost block fields');
    return {links:+prop('Links'),isolates:+prop('Isolates')};
  }
}
async function inspectWeightedRates(){
  const q=s=>document.querySelector('[data-study=eb] '+s);
  async function wait(test){
    for(let i=0;i<700;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Disability EB comparison '+test);
  }
  await wait(()=>q('[data-rate-case=DIS20]')&&q('button[type=submit]'));
  q('[data-rate-case=DIS20]').click();
  await wait(()=>q('button[type=submit]:enabled'));
  q('button[type=submit]').click();
  await wait(()=>q('[data-compare35]'));
  q('[data-rate-comparison] summary').click();
  const per=q('[data-rate-per]');
  per.value='1';per.dispatchEvent(new Event('change',{bubbles:true}));
  const read=k=>+q('[data-extreme35="'+k+'"]').textContent;
  await wait(()=>read('raw-0')<1);
  const limits=['raw-0','raw-1','value-0','value-1'].map(k=>read(k).toFixed(4));
  const info=JSON.parse(q('[data-compare35]').dataset.compare35);
  if(limits.join()!=='0.0149,0.3161,0.0174,0.2164'||info.correlation.toFixed(3)!=='0.984')
    throw Error('Wrong raw and EB ranges '+limits);
  q('[data-extreme35="value-1"]').click();
  await wait(()=>q('[data-rate-map] [data-slot="505"]')?.dataset.selected==='true');
  return {limits,...info};
}
async function visitWeightsPreview(h){
  const result={};
  await h.load('ItalyBanks',261);
  await h.open('weights22','Tools');
  await h.study(inspectWeightsMatrix,'links');
  result.maximum=await h.connectivity('graph','italy_km',inspectWeightsMatrix,'longest');
  result.longest=await h.selected(2);
  if(result.longest.join()!=='215,279')throw Error('Longest endpoints '+result.longest);
  result.longLinks=await h.connectivity('graph','italy_km',inspectWeightsMatrix,'tail');
  result.ends=await h.selected(6);
  await h.capture('tail35');
  await h.close();
  await h.load('Oaxaca',570);
  await h.open('weights22','Tools');
  result.queen=await h.study(inspectWeightsMatrix,'queen');
  result.second=await h.selected(13);
  await h.capture('matrix35');
  result.weights=await h.study(inspectWeightsMatrix,'both');
  result.cumulative=await h.selected(19);
  result.arc=await h.study(inspectWeightsMatrix,'arc');
  await h.capture('centers35');
  result.block=await h.study(inspectWeightsMatrix,'block');
  await h.capture('nested35');
  await h.close();
  await h.open('eb','Rates');
  result.eb=await h.study(inspectWeightedRates);
  result.focus=await h.selected(1);
  if(result.focus.join()!=='20503')throw Error('Expected maximum EB rate in municipality 20503');
  await h.capture('disability35');
  await h.close();
  return {passed:true,...result};
}
module.exports={visitWeightsPreview};
