async function exerciseCorrelogramSampling(){
  const root=()=>document.querySelector('[data-study="pam"]');
  const q=s=>root()?.querySelector(s);
  const count=()=>Number(root()?.dataset.count);
  const marked=()=>root()?.querySelectorAll('[data-regions] [data-selected="true"]').length;
  async function wait(check,label){
    for(let i=0;i<600;i++){
      const error=q('[role=alert]');
      if(error)throw Error(label+' · '+error.textContent);
      if(check())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('K Medoids '+label+' '+root()?.textContent.slice(0,260));
  }
  async function run(method,samples,rate,expected,n){
    const input=q('[data-sample-method]');
    input.value=method;input.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>!q('[data-metric]')&&+q('[data-samples]')?.value===samples&&+q('[data-sampling]')?.value===rate,method+' settings');
    q('button[type=submit]').click();
    await wait(()=>q('[data-search-method="'+method+'"]')&&root().querySelectorAll('[data-regions] [data-slot]').length===791,method+' result');
    const cost=+q('[data-metric=cost]').title;
    const medoids=Array.from(root().querySelectorAll('[data-medoid-slot]'),v=>+v.dataset.medoidSlot);
    if(Math.abs(cost-expected)>.000001||medoids.length!==8)throw Error(method+' cost '+cost);
    q('[data-group="8"]').click();
    await wait(()=>count()===8&&marked()===8,method+' medoids');
    q('[data-distance-group="1"]').click();
    await wait(()=>count()===n&&marked()===n,method+' first cluster');
    return {medoids,cost:+cost.toFixed(6),selected:count()};
  }
  await wait(()=>q('[data-sample-method]')&&+q('[data-setting=k]').value===8,'Chicago SDOH');
  const clara=await run('clara',10,112,584.580830,149);
  const clarans=await run('clarans',2,.025,576.492204,131);
  return {passed:true,clara,clarans,selected:count(),painted:marked()};
}
module.exports={exerciseCorrelogramSampling};
