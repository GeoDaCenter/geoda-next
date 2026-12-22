// Injected into the corresponding study unchanged on Desktop and Web.
async function exerciseLisa26(step){
  const root=()=>document.querySelector('[data-study="lisa26"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root().querySelectorAll(s));
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const pause=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(check){
    for(let i=0;i<650;i++){
      const problem=q('[role=alert]');
      if(problem)throw Error(problem.textContent);
      if(check())return;
      await pause();
    }
    throw Error('Oaxaca LISA '+check+' '+root()?.innerText.slice(-300));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();await pause();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const input=q(s);
    input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));await pause();
    if(q(s)?.value!==value)throw Error('Expected '+s+' = '+value);
  }
  async function marked(n){
    await wait(()=>Number(root().dataset.count)===n);
    for(const map of all('[data-lisa-map]')){
      if(map.querySelectorAll('[data-slot][data-marked=true]').length!==n)throw Error('Unlinked '+map.dataset.lisaMap);
    }
  }
  if(step==='base'){
    await set('#lisa26-variable','p_PHA10');
    await set('#lisa26-weights','');
    await click('#lisa26-next');
    await set('#lisa26-permutations','999');
    await click('#lisa26-run');
    await wait(()=>stats()?.permutations===999&&q('[data-lisa-cluster="1"]'));
    const {counts,cuts,seed,ranges}=stats();
    if(counts.join()!=='454,40,48,12,16'||cuts.join()!=='454,72,35,9'||seed!==123456789||ranges!==6)
      throw Error('Unexpected Figure 16.2 '+JSON.stringify(stats()));
    await click('#lisa26-save');
    const names=all('.lisa-save input[type=text]').map(el=>el.value);
    if(names.join()!=='LISA_I,LISA_CL,LISA_P')throw Error('Unexpected output fields '+names);
    await click('#lisa26-done');
    await click('[data-lisa-cluster="1"]');
    await marked(40);
    return {counts,cuts,seed,ranges,names};
  }
  if(step==='point'){
    const el=q('[data-lisa-map=cluster] path[data-slot="0"]');
    for(const type of ['pointerdown','pointerup'])el.dispatchEvent(new PointerEvent(type,{
      bubbles:true,pointerId:26,button:0,buttons:type==='pointerdown'?1:0,clientX:200,clientY:200
    }));
    await marked(1);
    if(!q('[data-lisa-map=significance] path[data-slot="0"][data-marked=true]'))throw Error('Wrong linked location');
    return el.querySelector('title').textContent.split(' · ')[0];
  }
  if(step==='filter'){
    await set('#lisa26-filter','0.01');
    await wait(()=>stats()?.cutoff===.01);
    if(stats().counts.join()!=='526,14,22,1,7')throw Error('Significance Filter '+stats().counts);
    await click('#lisa26-select');await click('#lisa26-cores');await marked(44);
    return stats().counts;
  }
  if(step==='scatter'){
    await set('#lisa26-filter','0.05');
    await click('#lisa26-show-significance');await click('#lisa26-show-scatter');
    await click('[data-lisa-quadrant="1"]');await marked(233);
    await wait(()=>q('canvas[role=img]')?.dataset.selected==='233');
    if(+q('[data-lisa-cluster="1"]').dataset.selected!==40)throw Error('Wrong significant High–High subset');
    return {quadrant:233,significant:40};
  }
  await click('#lisa26-conditional');
  await set('#lisa26-Horizontal','p_PIND10');
  await set('#lisa26-Horizontal-k','2');
  await set('#lisa26-Horizontal-method','geojenks');
  await click('[data-conditional-window]');
  await click('#lisa26-split');
  await wait(()=>stats()?.bins?.join()==='340,230');
  await click('[data-lisa-bin="1"]');await marked(230);
  return stats().bins;
}

async function visitLisa26(h){
  await h.load('Oaxaca',570);
  await h.open('lisa26','Space');
  const result={passed:true,base:await h.study(exerciseLisa26,'base')};
  result.high=await h.selected(40);await h.capture('lisa-clusters');
  const expected=await h.study(exerciseLisa26,'point');
  result.point=await h.selected(1);
  if(String(result.point[0])!==expected)throw Error('Wrong point key '+result.point);
  result.filtered=await h.study(exerciseLisa26,'filter');result.cores=await h.selected(44);
  result.scatter=await h.study(exerciseLisa26,'scatter');
  const keys=await h.selected(233);
  if(!result.high.every(k=>keys.includes(k)))throw Error('High–High outside quadrant');
  result.bins=await h.study(exerciseLisa26,'split');
  result.indigenous=await h.selected(230);
  await h.capture('lisa-conditional');await h.close();
  return result;
}
module.exports={visitLisa26,exerciseLisa26};
