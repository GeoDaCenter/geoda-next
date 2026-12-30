async function exerciseMdsVisualization(step){
  const kind=step==='pcp'?'pcp':'mds';
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(check,label){
    for(let i=0;i<600;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(check())return;
      await tick();
    }
    throw Error('MDS '+step+' '+label+' '+root()?.innerText.slice(-145));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===value,s);
  }
  async function linked(n){
    await wait(()=>+root().dataset.count===n&&all('[data-embedding-plot] [data-slot][opacity="1"]').length===n,'linked '+n);
  }
  if(step==='pcp'){
    await wait(()=>q('[data-variables40=pcp][open]'),'PCP variables');
    for(const field of 'CAPRAT13,Z_13,LIQASS_13,NPL_13,LLP_13,INTR_13,DEPO_13,EQLN_13,SERV_13,EXPE_13'.split(',')){
      const option=Array.from(q('[data-pcp-list="0"]').options).find(o=>o.value===field);
      option.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      await wait(()=>Array.from(q('[data-pcp-list="1"]').options).some(o=>o.value===field),field);
    }
    q('[data-variable-ok]').click();
    const canvas='canvas[data-layer=fallback]';
    await wait(()=>q('.m20[aria-busy=false]')&&+q(canvas)?.dataset.selected===2,'linked PCP');
    const fields=Array.from({length:10},(_,i)=>q('[data-field="'+i+'"]').value);
    if(fields.join()!=='CAPRAT13,Z_13,LIQASS_13,NPL_13,LLP_13,INTR_13,DEPO_13,EQLN_13,SERV_13,EXPE_13')throw Error('PCP '+fields);
    return {fields,selected:2};
  }
  if(step!=='pair'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
  }
  if(step==='region'){
    await set('[data-mds-method]','smacof');
    await set('[data-mds-distance]','manhattan');
    q('.atool form button[type=submit]').click();
    await wait(()=>q('[data-mds-close]'),'coordinate prompt');
    q('[data-mds-close]').click();
    await set('[data-mds-category]','REGCODE');
    await wait(()=>q('[data-mds-group="4"]'),'Trentino');
    q('[data-mds-group="4"]').click();
    await linked(63);
    return {selected:63};
  }
  const three=step==='rotate';
  if(three){
    await set('[data-mds-dimensions]','3');
    q('.atool form button[type=submit]').click();
    await wait(()=>q('[data-mds-close]'),'coordinate prompt');
    q('[data-mds-close]').click();
  }
  await wait(()=>q('[data-near-panel]'),'inspect');
  q('[data-near-panel] summary').click();
  await set('[data-mds-anchor]',three?'41':'250');
  const ids=all('[data-near-id]').map(t=>t.dataset.nearId);
  if(ids.join()!==(three?'422,8,266':'268'))throw Error('MDS neighbors '+ids);
  q('[data-mds-near-select]').click();
  await linked(three?4:2);
  const read=key=>all('[data-near-id]').map(t=>+t.dataset[key]);
  const distance=read('nearD'),full=read('nearFull');
  if(three){
    await set('[data-mds-rotation="0"]','90');
    await wait(()=>Math.max(...read('nearCurrent'))>6.13,'3D rotation');
    if(Math.max(...distance)>=.314||Math.max(...full)<=6.13)throw Error('Close projected points');
    await linked(4);
  }
  q('[data-near-panel]').scrollIntoView({block:'center'});
  return {ids,distance,full,current:read('nearCurrent'),selected:three?4:2};
}
async function visitMdsVisualization(h){
  await h.load('ItalyBanks',261);
  const report={};
  for(const step of ['region','pair','pcp','rotate']){
    if(step!=='pair')await h.open(step==='pcp'?'pcp':'mds',step==='pcp'?'Explore':'Clusters');
    const r=await h.study(exerciseMdsVisualization,step);
    const keys=await h.selected(r.selected);
    if(step!=='region'&&keys.join()!==(step==='rotate'?'266,41,422,8':'250,268'))throw Error(step+' '+keys);
    report[step]={...r,keys};
    await h.capture('mds-'+step);
    if(step!=='region')await h.close();
  }
  return {...report,passed:true};
}
module.exports={visitMdsVisualization};
