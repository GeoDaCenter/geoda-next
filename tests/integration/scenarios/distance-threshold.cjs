// Figures 11.4–12. UI-only, intercept the actual GWT download in the test renderer.
async function driveDistanceThreshold(step,n){
  const root=()=>document.querySelector('[data-study=weights22]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<700;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+root()?.innerText.slice(-250));
  }
  async function click(id){
    await wait(()=>q(id)?.matches(':enabled'));
    q(id).scrollIntoView({block:'nearest'});
    q(id).click();await tick();
  }
  async function set(selector,v){
    await wait(()=>q(selector)?.matches(':enabled'));
    const e=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,v);
    e.dispatchEvent(new Event(e.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(e.value!==String(v))throw Error(selector+' = '+e.value);
  }
  async function begin(name,method='band'){
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','idd');
    await click('#weights22-distance');
    await set('#distance22-method',method);
    await set('#distance22-source','xy');
    await wait(()=>+q('[data-threshold]')?.dataset.threshold>124659);
    await set('[aria-label="Coordinate units"]','m');
    await set('#weights22-name',name);
  }
  async function file(){
    await click('#weights32-view');
    await wait(()=>q('#weights32-contents')&&q('#weights32-id'));
    const targets=all('[data-weights32-target]').map(el=>[el.dataset.weights32Target,+el.cells[1].textContent]);
    const create=URL.createObjectURL,link=HTMLAnchorElement.prototype.click;
    let blob,filename;
    try{
      URL.createObjectURL=b=>{blob=b;return create.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){filename=this.download};
      await click('#weights32-save');
      await wait(()=>blob&&filename);
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=link;}
    return {targets,filename,contents:await blob.text()};
  }
  const property=k=>q('[data-property="'+k+'"]')?.textContent;
  const active=()=>q('.wm22')?.dataset.active;
  async function properties(name){
    await wait(()=>q('#weights22-active:enabled')?.value===name&&active()===name&&property('Links')&&!q('#weights22-create'));
    await click('#weights22-graph');
    await wait(()=>q('[data-components120]'));
    const sizes=all('#component120 option').map(e=>+e.dataset.size);
    const count=+q('[data-components120]').dataset.components120;
    return {count,sizes,links:+property('Links'),range:property('Min / Max'),islands:+property('Isolates'),
      units:property('Distance units'),threshold:property('Threshold')??null,density:property('Non-zero')};
  }
  if(step==='default'){
    await begin('italy_banks_te_d');
    await click('#weights22-create');
    const d=await properties('italy_banks_te_d');
    d.file=await file();
    return d;
  }
  if(step==='origin'){
    await click('#weights32-neighbors');
    await wait(()=>+root().dataset.count===28);
    await click('#weights32-close');
    return;
  }
  if(step==='warning'){
    await begin('italy_banks_te_d73');
    await set('#distance22-threshold',73000);
    await click('#weights22-create');
    await wait(()=>q('#threshold120[open]'));
    return {minimum:+q('#threshold120').dataset.minimum,isolates:+q('#threshold120').dataset.islands,
      initial:document.activeElement.id,active:active()};
  }
  if(step==='confirm'){
    await click('#threshold120-no');
    await wait(()=>!q('#threshold120'));
    const cancelled={name:q('#weights22-name').value,current:active(),threshold:+q('#distance22-threshold').value};
    await set('#distance22-threshold',1);
    await click('#weights22-create');
    await wait(()=>q('#threshold120[open]'));
    const empty={n:+q('#threshold120').dataset.islands,blocked:!q('#threshold120-yes')};
    await click('#threshold120-no');
    await set('#distance22-threshold',73000);
    await click('#weights22-create');
    await click('#threshold120-yes');
    const band=await properties('italy_banks_te_d73');
    band.file=await file();
    await click('#weights32-close');
    return {cancelled,empty,band};
  }
  if(step==='knn'){
    await begin('italy_banks_te_k6','knn');
    await set('[aria-label="Number of neighbors"]',6);
    await click('#weights22-create');
    const k=await properties('italy_banks_te_k6');
    k.file=await file();
    await click('#weights32-close');
    return k;
  }
  if(step==='isolates')await click('#weights32-isolates');
  else{
    await set('#component120',step);
    await click('#component120-select');
    await wait(()=>+q('[data-component-count]').dataset.componentCount===n);
  }
  await wait(()=>+root().dataset.count===n);
  return active();
}
async function visitDistanceThreshold(h){
  await h.load('ItalyBanks',261);
  await h.open('weights22','Tools');
  const d={passed:true,automatic:await h.study(driveDistanceThreshold,'default')};
  await h.capture('gwt');
  await h.study(driveDistanceThreshold,'origin');
  d.neighbors=await h.selected(28);
  await h.study(driveDistanceThreshold,1,19);
  d.small=await h.selected(19);
  d.warning=await h.study(driveDistanceThreshold,'warning');
  await h.capture('threshold');
  Object.assign(d,await h.study(driveDistanceThreshold,'confirm'));
  d.parts=[];
  for(const [i,n] of [233,18,8].entries()){
    await h.study(driveDistanceThreshold,i,n);
    d.parts.push(await h.selected(n));
  }
  await h.capture('components');
  await h.study(driveDistanceThreshold,'isolates',2);
  d.isolates=await h.selected(2);
  d.knn=await h.study(driveDistanceThreshold,'knn');
  await h.close();
  return d;
}
module.exports={visitDistanceThreshold};
