// Vol II §4.4. Drive only saved t-SNE frames. Stop freezes replay, not the fit.
async function exerciseTsneErrorTrace(task){
  const root=()=>document.querySelector('[data-study="tsne"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test,label){
    for(let i=0;i<1000;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(task+' '+label+' '+root()?.innerText.slice(-160));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled')||q(s)?.tagName==='SUMMARY',s);
    q(s).click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await wait(()=>q(s)?.value===value,s);
    await tick();
  }
  const iteration=()=>+q('[data-iteration]')?.dataset.iteration;
  const probe=()=>({iteration:iteration(),error:+q('[data-active-error]').dataset.activeError,
    first:q('[data-scatter] [data-slot="0"]').dataset.coordinate.split(',').map(Number)});
  const moved=n=>wait(()=>+root().dataset.count===n&&all('[data-embedding-plot] circle[fill="none"][opacity="1"]').length===n&&
    all('[data-replay-locations] [data-selected="true"]').length===n,'linked map '+n);
  const seek=async n=>{
    await click('[data-error-step="'+n+'"] button');
    await wait(()=>iteration()===n,'step '+n);
    return probe();
  };
  await click('[data-study-example]');
  await click('[data-seed-change]');
  await set('[data-setting=seed]','12345');
  await click('[data-seed-ok]');
  if(task==='momentum'){
    await click('[data-sne-presets] summary');
    await click('[data-sne-preset="3"]');
    await set('[data-mds-match]','dimensions');
  }
  if(!q('[data-legacy-vp]')?.checked)await click('[data-legacy-vp]');
  await click('button[type=submit]');
  await wait(()=>iteration()===5000&&all('[data-error-step]').length===100&&all('[data-error-pick]').length===100,'diagnostic log');
  await click('[data-replay-map]');
  await wait(()=>all('[data-replay-locations] [data-slot]').length===261,'geometry');
  const kl=+q('[data-final-cost]').dataset.finalCost;
  const final=probe();
  if(task==='momentum'){
    await click('[data-match-count="3"]');
    await moved(7);
    const slots=all('[data-replay-locations] [data-selected="true"]').map(el=>+el.dataset.slot);
    q('[data-iteration]').scrollIntoView({block:'center'});
    return {kl,final,slots};
  }
  await click('[data-trace] summary');
  await set('select[aria-label="Speed"]','800');
  const early=await seek(250);
  await click('[data-play]');
  await wait(()=>iteration()===300,'animated advance');
  await click('[data-play]');
  const next=probe();
  if(q('[data-play]').textContent!=='Play')throw Error('pause');
  const node=q('[data-replay-locations] [data-slot="66"]');
  node.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  await moved(1);
  await click('[data-stop-replay]');
  if(!q('[data-play]').disabled||+q('input[aria-label="Iteration"]').max!==6)throw Error('Stop must freeze the sampled range');
  await click('[data-previous-frame]');
  if(iteration()!==250)throw Error('Previous after Stop');
  await click('[data-next-frame]');
  if(iteration()!==300)throw Error('Next after Stop');
  await click('[data-final-frame]');
  await set('input[aria-label="Iteration"]','50');
  await wait(()=>iteration()===2500,'iteration slider');
  const middle=probe();
  const late=await seek(4000);
  await moved(1);
  if(q('[data-scatter] [data-slot="66"]').getAttribute('opacity')!=='1')throw Error('retained ID');
  q('[data-iteration]').scrollIntoView({block:'center'});
  return {kl,early,next,middle,late,final,slots:[66]};
}
async function visitTsneErrorTrace(h){
  await h.load('ItalyBanks',261);
  const reports={};
  for(const task of ['base','momentum']){
    await h.open('tsne','Clusters');
    const r=await h.study(exerciseTsneErrorTrace,task);
    r.keys=await h.selected(r.slots.length);
    reports[task]=r;
    await h.capture('tsne-'+task);
    await h.close();
  }
  return {...reports,passed:true};
}
module.exports={visitTsneErrorTrace};
