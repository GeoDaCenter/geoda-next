// Serialize each function separately into h.study() on a freshly opened
// Ceará view. They intentionally have no lexical or Node dependencies.
async function exerciseSpatialClustering(){
  const root=()=>document.querySelector('[data-study="scmeans"]');
  const q=s=>root()?.querySelector(s);
  const opts=k=>q('[data-regional-setting="'+k+'"]');
  const ratio=()=>Number(q('[data-region-ratio]')?.textContent);
  const count=()=>Number(root()?.dataset.count);
  const painted=()=>root()?.querySelectorAll('[data-regions] [data-slot][data-selected="true"]').length;
  async function wait(test,label){
    for(let i=0;i<700;i++){
      const error=q('[role=alert]');
      if(error)throw Error(label+' · '+error.textContent);
      if(test())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('scmeans '+label+' '+root()?.textContent.slice(0,240));
  }
  async function change(key,value){
    await wait(()=>opts(key)&&!opts(key).disabled,'choose '+key);
    const el=opts(key);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await wait(()=>opts(key)?.value===String(value)&&!q('[data-region-ratio]'),'set '+key);
  }
  async function run(expected,n){
    await wait(()=>q('button[type=submit]:enabled'),'Run');
    q('button[type=submit]').click();
    await wait(()=>ratio()===expected && root().querySelectorAll('[data-regional-group]').length===n &&
        root().querySelectorAll('[data-regions] [data-slot]').length===184,'ratio '+expected);
    return ratio();
  }
  await wait(()=>opts('k')?.value==='12','Ceará inputs');

  await change('mode','auto');
  const auto=await run(.247392,12);
  const weight=Number(q('[data-auto-weight]').textContent);
  if(weight!==.890015)throw Error('Auto Weighting '+weight);
  q('[data-regional-group="1"]').click();
  await wait(()=>count()===24&&painted()===24,'auto cluster selection');
  await change('mode','repair');
  const repaired=await run(.285235,12);
  const button=prefix=>Array.from(root().querySelectorAll('button')).find(b=>b.textContent.startsWith(prefix));
  button('Show original').click();
  await wait(()=>ratio()===.682038,'K-Means original');
  const original=ratio();
  button('Show contiguous').click();
  await wait(()=>ratio()===repaired,'Make Spatial');
  button('Select changed').click();
  await wait(()=>count()===114&&painted()===114,'linked changes');
  return {passed:true,original,auto,weight,repaired,selected:count(),painted:painted()};
}

async function exerciseRegionalClustering(){
  const root=()=>document.querySelector('[data-study="skater"]');
  const q=s=>root()?.querySelector(s);
  const opts=k=>q('[data-regional-setting="'+k+'"]');
  const ratio=()=>Number(q('[data-region-ratio]')?.textContent);
  const count=()=>Number(root()?.dataset.count);
  const painted=()=>root()?.querySelectorAll('[data-regions] [data-slot][data-selected="true"]').length;
  async function wait(test,label){
    for(let i=0;i<700;i++){
      const error=q('[role=alert]');
      if(error)throw Error(label+' · '+error.textContent);
      if(test())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('skater '+label+' '+root()?.textContent.slice(0,240));
  }
  async function change(key,value){
    await wait(()=>opts(key)&&!opts(key).disabled,'choose '+key);
    const el=opts(key);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(value));
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await wait(()=>opts(key)?.value===String(value)&&!q('[data-region-ratio]'),'set '+key);
  }
  async function run(expected,n){
    await wait(()=>q('button[type=submit]:enabled'),'Run');
    q('button[type=submit]').click();
    await wait(()=>ratio()===expected && root().querySelectorAll('[data-regional-group]').length===n &&
        root().querySelectorAll('[data-regions] [data-slot]').length===184,'ratio '+expected);
    return ratio();
  }
  await wait(()=>opts('k')?.value==='12','Ceará inputs');

  const edges=()=>root().querySelectorAll('[data-spanning-tree] line').length;
  const skater=await run(.432524,12);
  if(edges()!==172)throw Error('Expected a forest with 172 edges');
  const box=Array.from(root().querySelectorAll('label')).find(el=>el.textContent.includes('Save Complete Spanning Tree'));
  box.querySelector('input').click();
  await wait(()=>edges()===183,'complete tree');
  const treeEdges=edges();
  await change('minSize',10);
  const minSize=await run(.266069,12);
  await change('minSize',1);
  await change('k',7);
  q('[aria-label="Minimum Bound"]').click();
  await change('boundField','pop');
  await change('bound',845238);
  const population=await run(.223103,6);
  if(!q('[data-region-shortfall]'))throw Error('Infeasible target should display a warning');
  q('[data-regional-group="1"]').click();
  await wait(()=>count()===43&&painted()===43,'bound cluster selection');
  return {passed:true,skater,minSize,population,treeEdges,regions:6,selected:count(),painted:painted()};
}
module.exports={exerciseSpatialClustering,exerciseRegionalClustering};
