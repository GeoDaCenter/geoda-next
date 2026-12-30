// Vol. 2 §§6.2.1–3, 6.3.4.3. Same controls on Web and desktop.
async function inspectRelocation(task){
  const root=()=>document.querySelector('[data-study="kmeans"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const delay=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(test,label){
    for(let i=0;i<1100;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(test())return;
      await delay();
    }
    throw Error('K Means '+label+' '+root()?.innerText.slice(-170));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await delay();
    await wait(()=>q(s)?.value===value,s);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();
    await delay();
  }
  const transform='[data-kmeans-setting="transform"]';
  if(task==='manual'){
    await wait(()=>q('#model-x'),'variables');
    for(const option of q('#model-x').querySelectorAll('[data-candidate]')){
      if(option.checked!==['X','Y'].includes(option.value))option.click();
    }
    await delay();
    await set('#model-k','2');
    await set('#model-seed','12345');
    await set(transform,'raw');
    await click('[data-relocate-steps]');
    await click('[data-seed-row="3"]');
    await click('[data-seed-row="6"]');
    await click('#model-run');
    await wait(()=>q('[data-step-within]'),'initial allocation');
    const result=[];
    for(let i=0;i<4;i++){
      if(i)await click('[data-next-pass]');
      const wss=+q('[data-step-within]').dataset.stepWithin;
      const ratio=+q('[data-step-ratio]').dataset.stepRatio;
      const moved=q('[data-moved-ids]')?.dataset.movedIds||'';
      if(Math.abs(wss-[30.9,22.667,15.333,15.333][i])>.0005||moved!==['','5','4',''][i])throw Error('Reallocation '+i);
      result.push({wss,ratio,moved});
    }
    await set('select[aria-label="Relocation pass"]','1');
    await click('[data-moved-ids]');
    await wait(()=>+root().dataset.count===1&&q('[data-step-slot="4"]')?.getAttribute('fill')==='#ff681d','moved selection');
    q('[data-relocation]').scrollIntoView({block:'center'});
    return {total:+q('[data-step-total]').dataset.stepTotal,steps:result};
  }
  if(task==='plus'){
    await click('[data-seed-row="3"]');
    await click('[data-seed-row="6"]');
    await click('#model-run');
    await wait(()=>q('[data-draws]'),'seed probabilities');
    q('[data-draws] summary').click();
    await delay();
    const table=all('[data-draws] tbody tr').map(tr=>Array.from(tr.querySelectorAll('[data-seed-p]'),node=>({
      p:+node.dataset.seedP,chosen:node.dataset.chosen==='true'
    })));
    if(table.length!==7||!table[2][0].chosen||!table[5][1].chosen)throw Error('KMeans++ seeds');
    q('[data-draws]').scrollIntoView({block:'center'});
    return table;
  }
  if(task==='elbow'){
    await click('[data-partition-example]');
    await set('#model-k','8');
    await set('#model-seed','1');
    await click('input[aria-label="Elbow plot"]');
    await click('#model-run');
    await wait(()=>all('[data-inspect-k]').length===40,'elbow curves');
    const inspect=[];
    for(const k of [8,9,10,15]){
      q('[data-elbow="ratio"] [data-inspect-k="'+k+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
      await wait(()=>q('[data-elbow-k]')?.dataset.elbowK===String(k),'elbow k='+k);
      const el=q('[data-elbow-k]').dataset;
      inspect.push({k,within:+el.elbowWss,ratio:+el.elbowRatio,gain:+q('[data-elbow-gain]').dataset.elbowGain});
    }
    if(q('#model-k').value!=='8')throw Error('Elbow changed fitted partition');
    q('[data-elbow-k]').scrollIntoView({block:'center'});
    return inspect;
  }
  await click('input[aria-label="Elbow plot"]');
  const fits={};
  for(const mode of ['zscore','raw','demean','mad','range','adjust']){
    if(mode!=='zscore'){
      await set(transform,mode);
      await click('#model-run');
    }
    await wait(()=>q('[data-partition-transform]')?.dataset.partitionTransform===mode,'transform '+mode);
    const el=q('[data-partition-transform]').dataset;
    fits[mode]={within:+el.partitionWithin,ratio:+el.partitionRatio};
  }
  return fits;
}

async function visitKmeansRelocation(h){
  await h.load('SevenPoints',7);
  await h.open('kmeans','Clusters');
  const manual=await h.study(inspectRelocation,'manual');
  const keys=await h.selected(1);
  if(keys.join()!=='5')throw Error('Wrong moved ID '+keys);
  await h.capture('relocation');
  const plus=await h.study(inspectRelocation,'plus');
  await h.capture('seed-choice');
  await h.close();
  await h.load('ChicagoSDOH',791);
  await h.open('kmeans','Clusters');
  const elbow=await h.study(inspectRelocation,'elbow');
  await h.capture('elbow');
  const transforms=await h.study(inspectRelocation,'transforms');
  await h.close();
  return {passed:true,manual,keys,plus,elbow,transforms};
}
module.exports={visitKmeansRelocation};
