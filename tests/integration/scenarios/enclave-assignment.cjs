async function inspectEnclaveAssignment(task){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(test,label){
    for(let i=0;i<650;i++){
      const error=q('[data-study] [role=alert]')?.textContent;
      if(error)throw Error(task+' · '+error);
      if(test())return;
      await tick();
    }
    throw Error('Max-p '+task+' '+label+' '+document.body.innerText.slice(-180));
  }
  async function set(s,value){
    await wait(()=>q(s)&&!q(s).disabled,s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===String(value),s+' '+value);
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();
    await tick();
  }
  if(task==='saved'){
    await wait(()=>q('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&q('[data-column=CLinit]'),'CLinit');
    return 'CLinit';
  }
  if(task==='save'){q('[data-save-plan]').click();return;}
  const paint=n=>wait(()=>document.querySelectorAll('[data-current-plan] [data-selected="true"]').length===n,'linked '+n);
  const plans='[data-enclave-plans]';
  if(task==='start'){
    await click('[data-study=maxp] button[type=submit]');
    await click('[data-enclave-exercise] summary');
    await click('[data-assign-enclaves]');
    await wait(()=>q(plans),'enclave worksheet');
    const d=q(plans).dataset;
    const scores=Array.from(document.querySelectorAll('[data-plan]')).map(e=>{
      const r=e.dataset;
      return {affected:+r.affected,within:+r.all,valid:r.valid==='true'};
    });
    const start=+q('[data-target="4"]').dataset.sum;
    await click('[data-show-free]');
    await paint(2);
    q(plans).scrollIntoView({block:'start'});
    return {free:d.free,forced:d.forced,best:+d.best,scores,start};
  }
  if(task==='best'){
    await click('[data-plan="0"] button');
    if(!q('[data-save-plan]').disabled||!q('[data-target="4"]').textContent.includes('Below minimum'))throw Error('unenforced minimum');
    await click('[data-plan="3"] button');
    if(q('[data-save-plan]').disabled)throw Error('best not feasible');
    await click('[data-target="4"]');
    await paint(5);
    q('[data-current-plan]').scrollIntoView({block:'start'});
    return {labels:q('[data-current-plan]').dataset.assigned.split(',').map(Number),sum:+q('[data-target="4"]').dataset.sum,blocked:true};
  }
  await set('[data-setting=initialField]','CLinit');
  await set('[data-setting=boundField]','PO90');
  await set('[data-setting=bound]','250000');
  await click('[data-study=azp] button[type=submit]');
  await wait(()=>q('[data-metric=withinSS]'),'AZP');
  const metric=k=>JSON.parse(q('[data-metric="'+k+'"]').title);
  return {initialSS:metric('initialSS'),withinSS:metric('withinSS'),components:metric('components')};
}

async function visitEnclaveAssignment(h){
  await h.load('Arizona14',14);
  await h.open('maxp','Clusters');
  const start=await h.study(inspectEnclaveAssignment,'start');
  start.keys=await h.selected(2);
  await h.capture('enclaves');
  const best=await h.study(inspectEnclaveAssignment,'best');
  best.keys=await h.selected(5);
  await h.capture('feasible');
  await h.study(inspectEnclaveAssignment,'save');
  const saved=await h.table(inspectEnclaveAssignment,'saved');
  await h.closeAfterSave();
  const after=await h.selected(5);
  await h.open('azp','Clusters');
  const azp=await h.study(inspectEnclaveAssignment,'azp');
  await h.close();
  return {passed:true,start,best,saved,after,azp};
}
module.exports={visitEnclaveAssignment};
