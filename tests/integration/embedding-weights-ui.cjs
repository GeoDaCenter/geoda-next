// Exercise the original MDS scatterplot context action, then inspect the
// same two matrices in the normal weights catalog.
async function configureEmbeddingWeights(step){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(check,label){
    for(let i=0;i<600;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(step+' '+error);
      if(check())return;
      await tick();
    }
    throw Error(step+' '+label+' '+document.body.innerText.slice(-240));
  }
  async function select(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    if(el.value!==value){
      el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    await wait(()=>q(s)?.value===value,s+' '+value);
    await tick();
  }
  if(step==='create'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await select('[data-mds-method]','smacof');
    await select('[data-mds-distance]','euclidean');
    await select('[data-mds-match]','dimensions');
    q('.atool form button[type=submit]').click();
    await wait(()=>q('[data-mds-close]'),'coordinate prompt');
    q('[data-mds-close]').click();
    await wait(()=>q('[data-scatter]')&&q('[data-match-count="2"]'),'SMACOF local match');
    const matrices=[];
    for(const [graph,name,links,islands] of [['binary','MDS K6',1566,0],['intersection','MDS K6 intersection',109,173]]){
      q('[data-scatter]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
      await wait(()=>q('[data-embedding-menu]'),'MDS menu');
      q('[data-embedding-menu]').click();
      await wait(()=>q('[data-embedding-modal]')?.open,'context action');
      q('[data-embedding-method=knn]').click();
      await select('[data-embedding-graph]',graph);
      if(q('[data-embedding-name]').value!==name)throw Error('Weights name');
      q('[data-embedding-confirm]').click();
      const saved=()=>q('[data-embedding-saved]')?.dataset;
      await wait(()=>saved()?.embeddingSaved===name&& !q('[data-embedding-modal]').open,'active '+name);
      if(+saved().links!==links||+saved().islands!==islands)throw Error('Unexpected '+JSON.stringify(saved()));
      matrices.push({name,links,islands});
    }
    q('[data-match-count="2"]').click();
    await wait(()=>q('[data-study="mds"]')?.dataset.count==='21','21 dual matches');
    return matrices;
  }
  const active=()=>q('.wm22')?.dataset.weights;
  const value=field=>+q('[data-property="'+field+'"]')?.textContent;
  const bins=()=>Array.from(document.querySelectorAll('.wm22 [data-degree]'),el=>[+el.dataset.n,+el.dataset.selected]);
  await wait(()=>active()==='MDS K6 intersection'&&bins().length===3,'intersection histogram');
  const common=bins();
  if(common.flat().join()!=='173,0,67,0,21,21'||value('Links')!==109||value('Isolates')!==173)throw Error(JSON.stringify(common));
  await select('#weights22-active','MDS K6');
  await wait(()=>active()==='MDS K6'&&bins().length===1&&value('Links')===1566,'six neighbors');
  const full=bins();
  if(full.flat().join()!=='261,21')throw Error('Selection after activation '+JSON.stringify(full));
  return {common,full};
}
async function visitEmbeddingWeights(h){
  await h.load('ItalyBanks',261);
  await h.open('mds','Clusters');
  const matrices=await h.study(configureEmbeddingWeights,'create');
  const keys=await h.selected(21);
  if(keys.join()!=='155,162,167,175,189,193,199,237,249,263,268,276,283,284,291,305,314,421,74,8,92')
    throw Error('Wrong MDS match keys '+keys);
  await h.capture('mds-weights');
  await h.close();
  await h.open('weights22','Tools');
  const histogram=await h.study(configureEmbeddingWeights,'histogram');
  await h.close();
  return {passed:true,matrices,keys,histogram};
}
module.exports={visitEmbeddingWeights};
