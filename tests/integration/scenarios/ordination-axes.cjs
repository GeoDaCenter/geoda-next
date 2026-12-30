// Figures 3.4–3.6, 3.10. Save all eight coordinates through the original
// analysis dialogs, then compare each pair in Explore → Scatter Plot.
async function computeOrdinationAxes(method,vars){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(test,label){
    for(let i=0;i<700;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(method+' '+error);
      if(test())return;
      await tick();
    }
    throw Error(method+' '+label+' '+document.body.innerText.slice(-200));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===value,s+' '+value);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();
    await tick();
  }
  if(method==='saved'){
    await wait(()=>q('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&
      vars.every(field=>q('[data-column="'+field+'"]')),'saved '+vars.join());
    return;
  }
  if(method==='pca'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await set('[data-pca-method]','SVD');
    await click('.atool form button[type=submit]');
    await set('[data-pca-count]','2');
    await click('[data-pca-save]');
    for(let i=0;i<2;i++)await set('[data-pca-field="'+i+'"]',vars[i]);
    q('[data-pca-apply]').click();
    return {vars,solver:'SVD'};
  }
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
  await set('[data-mds-method]',method==='smacof'?'smacof':'classic');
  if(method==='power')await click('[data-mds-power]');
  await click('.atool form button[type=submit]');
  await wait(()=>q('[data-mds-field]'),'coordinate prompt');
  for(let i=0;i<2;i++)await set('[data-mds-field="'+i+'"]',vars[i]);
  if(q('[data-mds-mirror]').checked)throw Error('Unexpected default mirror');
  if(method!=='smacof')await click('[data-mds-mirror]');
  const options={vars,mirror:q('[data-mds-mirror]').checked,power:q('[data-mds-power]').checked,
    iterations:+q('[data-mds-iterations]').value,solver:q('[data-mds-method]').value};
  q('[data-mds-apply]').click();
  return options;
}

async function regressAxes(fields,reference,brush){
  const root=()=>document.querySelector('[data-study="SCATTER"]');
  const q=s=>root()?.querySelector(s);
  const model=()=>JSON.parse(root()?.dataset.numbers||'null');
  const canvas=()=>q('canvas[data-layer=fallback]');
  async function wait(test,label){
    for(let i=0;i<600;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(error);
      if(test())return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error('Scatter '+fields+' '+label+' '+root()?.innerText.slice(-170));
  }
  for(const [i,axis] of ['X','Y'].entries()){
    const sel='select[aria-label="Scatter Plot '+axis+'"]';
    await wait(()=>q(sel),'controls');
    q(sel).value=fields[i];
    q(sel).dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>canvas()?.dataset.axes&&canvas().getAttribute('aria-label').includes(fields[i]),axis);
  }
  await wait(()=>Math.abs(model()?.full?.slope?.value-reference)<1e-6&&canvas()?.dataset.renderer==='webgpu','fit');
  const {n,full}=model();
  const outcome={fields,n,r2:full.r2,slope:full.slope.value};
  if(brush){
    const el=canvas(),rect=el.getBoundingClientRect(),{x,y,w,h,dx,dy}=JSON.parse(el.dataset.axes);
    function point(action,a,b){
      el.dispatchEvent(new PointerEvent('pointer'+action,{pointerId:41,button:0,bubbles:true,
        clientX:rect.left+x+w*(a-dx[0])/(dx[1]-dx[0]),clientY:rect.top+y+h*(dy[1]-b)/(dy[1]-dy[0])}));
    }
    const linked=()=>+canvas()?.dataset.selected===50&&model()?.marked===50;
    point('down',-2.43,2.43);
    point('move',-.94,.94);
    await wait(linked,'preview');
    point('up',-.94,.94);
    await wait(linked,'selection');
  }
  return outcome;
}
async function visitOrdinationAxes(h){
  await h.load('ItalyBanks',261);
  const saved={},fits={};
  for(const [method,vars] of Object.entries({pca:['PC1','PC2'],classic:['V1','V2'],power:['PW1','PW2'],smacof:['SM1','SM2']})){
    await h.open(method==='pca'?'pca':'mds','Clusters');
    saved[method]=await h.study(computeOrdinationAxes,method,vars);
    await h.table(computeOrdinationAxes,'saved',vars);
  }
  await h.open('SCATTER','Explore');
  const targets={smacof:[-.546988,-.686695],power:[1,1],pca:[-1,1]};
  for(const method of Object.keys(targets))for(const i of [1,0]){
    const fields=[saved.classic.vars[i],saved[method].vars[i]];
    fits[method+(i+1)]=await h.study(regressAxes,fields,targets[method][i],method==='pca'&&i===0);
    if(i===0)await h.capture('axes-'+method);
  }
  const keys=await h.selected(50);
  await h.close();
  return {passed:true,saved,fits,keys};
}
module.exports={visitOrdinationAxes};
