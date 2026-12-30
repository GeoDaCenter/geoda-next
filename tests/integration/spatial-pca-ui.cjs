// GeoDa II §2.5. Reuse Clusters → PCA, the main Map controls, Weights Manager,
// and both Space → Local Geary dialogs. The same driver runs on either host.
const {exerciseLegend}=require('./category-map.cjs');
async function driveSpatialPca(step,arg){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(predicate,label){
    for(let i=0;i<1000;i++){
      if(q('[role=alert]')?.textContent)throw Error(step+' '+q('[role=alert]').textContent);
      if(predicate())return;
      await tick();
    }
    throw Error('PCA §2.5 '+step+' '+label+' '+document.body.innerText.slice(-120));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();
    await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const e=q(s);
    if(Array.isArray(value)){
      for(const option of e.options)option.selected=value.includes(option.value);
    }else{
      if(e.value===value)return;
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,value);
    }
    e.dispatchEvent(new Event(e.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await wait(()=>Array.isArray(value)?Array.from(q(s).selectedOptions).length===value.length:q(s)?.value===value,s+' '+value);
    await tick();
  }
  if(step==='pca'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await set('[data-pca-method]',arg);
    await click('.atool form button[type=submit]');
    await wait(()=>q('[data-pca-results]')?.innerText.includes(arg),'PCA results');
    await set('[data-pca-count]','2');
    if(arg==='Eigen')await click('[data-pca-reverse]');
    await click('[data-pca-save]');
    if(arg==='Eigen'){
      const mirror=q('[data-pca-mirror]');
      if(!mirror||mirror.checked)throw Error('Signed scores must be opt-in');
      await click('[data-pca-mirror]');
      await set('[data-pca-field="0"]','PC1e');
      await set('[data-pca-field="1"]','PC2e');
    }
    q('[data-pca-apply]').click();
    return;
  }
  if(step==='table'){
    await wait(()=>q('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&q('[data-column="'+arg+'"]'),'saved '+arg);
    return;
  }
  if(step==='box'){
    const legend=()=>q('.gda-legend[data-map-field="'+arg+'"]');
    await wait(()=>Array.from(q('#theme-field')?.options||[]).some(o=>o.value===arg),'map variables');
    await set('#theme-field',arg);
    await wait(()=>legend(),'legend '+arg);
    await set('#theme-method','box');
    await wait(()=>legend()?.dataset.method==='box15','box map');
    return;
  }
  if(step==='weights'){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','idd');
    await click('#weights22-distance');
    await set('#distance22-method','queen');
    await set('#distance22-source','xy');
    for(const axis of ['X','Y'])await set('[aria-label="Distance '+axis+'"]','COORD_'+axis);
    await set('#weights22-name','italy_q');
    await click('#weights22-create');
    await wait(()=>q('.wm22')?.dataset.active==='italy_q'&&q('[data-property="Links"]')?.textContent,'Thiessen Queen');
    return +q('[data-property="Links"]').textContent;
  }
  const stats=()=>JSON.parse(q('[data-study="'+step+'"]')?.dataset.numbers||'null');
  if(step==='gearyLocal')await set('#lisa27-variable','PC1');
  else if(step==='gearyMulti'){
    await wait(()=>q('#lisa28-fields [data-clear-variables]'),'field picker');
    if(q('#lisa28-fields [data-clear-variables]:enabled'))await click('#lisa28-fields [data-clear-variables]');
    for(const name of ['CAPRAT13','INTR_13','EQLN_13'])await click('#lisa28-fields input[value="'+name+'"]');
  }
  else throw Error(step);
  await wait(()=>Array.from(q('#lisa26-weights')?.options||[]).some(o=>o.value==='italy_q'),'saved matrix');
  await set('#lisa26-weights','italy_q');
  if(q('#lisa26-next'))await click('#lisa26-next');
  await set('#lisa26-permutations','99999');
  await click('#lisa26-run');
  await wait(()=>stats()?.permutations===99999,'permutations');
  await set('#lisa26-filter','0.01');
  await wait(()=>stats()?.cutoff===.01,'filter');
  const {fields,counts,permutations,ranges,cutoff,seed}=stats();
  if(seed!==123456789||ranges!==6||counts.join()!==arg.join())throw Error(step+' '+JSON.stringify(stats()));
  await click('[data-lisa-cluster="2"]');
  await wait(()=>+q('[data-lisa-cluster="2"]').dataset.selected===counts[2],'linked legend');
  return {fields,counts,permutations,ranges,cutoff,seed};
}
async function visitSpatialPca(h){
  const result={};
  await h.load('ItalyBanks',261);
  for(const [solver,field,index] of [['SVD','PC2',5],['Eigen','PC2e',0]]){
    await h.open('pca','Clusters');
    await h.study(driveSpatialPca,'pca',solver);
    await h.table(driveSpatialPca,'table',field);
    await h.toolbar(driveSpatialPca,'box',field);
    const legend=await h.toolbar(exerciseLegend,'box15',field,index);
    if(legend.selected!==2)throw Error('Box map '+field);
    const keys=await h.selected(2);
    if(keys.join()!=='224,385')throw Error('Box map keys '+keys);
    result[field]={...legend,keys};
  }
  const {PC2,PC2e}=result;
  if(!PC2.breaks.every((b,i)=>Math.abs(b*Math.sqrt(261/260)+PC2e.breaks[4-i])<1e-12))throw Error('Mirrored PC2 breaks');
  await h.open('weights22','Tools');
  result.links=await h.study(driveSpatialPca,'weights');
  await h.close();
  for(const [kind,expected,ids] of [
    ['gearyLocal',[222,14,19,3,3],[18,74,92,100,127,153,168,217,220,228,256,262,263,265,278,284,285,303,316]],
    ['gearyMulti',[219,38,4],[69,94,207,353]]
  ]){
    await h.open(kind,'Space');
    const fit=await h.study(driveSpatialPca,kind,expected);
    const keys=await h.selected(expected[2]);
    if(keys.join()!==ids.map(String).sort().join())throw Error(kind+' selected keys '+keys);
    result[kind]={...fit,keys};
    await h.capture(kind+'-banks');
    await h.close();
  }
  return {...result,passed:true};
}
module.exports={visitSpatialPca,driveSpatialPca};
