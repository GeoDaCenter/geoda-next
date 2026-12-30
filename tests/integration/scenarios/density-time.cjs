async function densityTime({menu,call,toolbar,drive,capture}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const fields=['p_PHA00','p_PHA10','p_PHA20'];
  await call('geoda_time_group',{epoch,name:'p_PHA',fields,labels:['2000','2010','2020']});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','dbscan30');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=dbscan30]')));
    await toolbar(()=>document.querySelector('[data-command=dbscan30]').click());
  }
  const preview=await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    const wait=async f=>{
      for(let i=0;i<380;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.region21')?.innerText.slice(-280));
    };
    const set=(el,v)=>{
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    };
    await wait(()=>q('[data-db-method=star]'));
    if(q('[data-candidate]:checked')||q('button[type=submit]:enabled'))throw Error('Unrequested variables');
    q('[value=p_PHA00]').click();
    await wait(()=>q('[value=p_PHA00]').checked);
    q('[value=p_PHA20]').dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));
    await wait(()=>q('[value=p_PHA20]').checked);
    const labels=Array.from(document.querySelectorAll('.region21 [data-candidate]:checked'),el=>el.closest('label').title);
    if(labels.join()!=='p_PHA (2000),p_PHA (2010),p_PHA (2020)')throw Error('Labels '+labels);
    const distance=()=>+q('[data-suggestion]')?.dataset.suggestion;
    await wait(()=>distance()>0);
    const a=distance();
    set(q('[data-regional-setting=distance]'),'manhattan');
    await wait(()=>distance()>a);
    const b=distance();
    set(q('[data-radius]'),'.5');
    await wait(()=>+q('[data-radius]').value===.5);
    q('[data-db-method=star]').click();
    await wait(()=>q('[data-db-method=star]').checked);
    set(q('[data-regional-setting=distance]'),'euclidean');
    await wait(()=>q('[data-regional-setting=distance]').value==='euclidean');
    if(+q('[data-radius]').value!==.5||q('[data-suggestion]'))throw Error('Manual override');
    q('[data-auto-radius]').click();
    await wait(()=>distance()===a);
    q('button[type=submit]').click();
    await wait(()=>q('[data-db-tab=summary]'));
    q('[data-db-tab=summary]').click();
    await wait(()=>q('[data-db-report]')?.open);
    if(labels.some(s=>!q('[data-db-report] table')?.innerText.includes(s)))throw Error('Header');
    return {a,b,labels};
  },'densityTime420');
  const star=await wait(async()=> (await state()).windows.find(w=>w.kind==='dbscan30'&&w.ready));
  if(star.summary.radius!==preview.a||star.options.radius!==''||star.options.method!=='star')throw Error('Radius '+star.summary.radius);
  if(capture)await capture('star','[data-db-report]');
  const {view:explicit}=await call('geoda_view_update',{epoch,id:star.id,method:'dbscan',radius:.5});
  if(explicit.summary.radius!==.5)throw Error('Override');
  const {view:auto}=await call('geoda_view_update',{epoch,id:star.id,autoRadius:true,distance:'manhattan'});
  if(auto.summary.radius!==preview.b)throw Error('Auto restore');
  await call('geoda_view_close',{epoch,id:star.id});
  const {view:hdb}=await call('geoda_view_open',{epoch,kind:'hdbscan30',fields,minPts:10,minSize:10,panel:'summary'});
  for(const w of [star,auto,hdb]){
    if(w.summary.inputLabels?.join()!==preview.labels.join()||w.summary.counts.reduce((a,b)=>a+b,w.summary.noise)!==570)
      throw Error(JSON.stringify(w.summary).slice(0,250));
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    for(let i=0;i<350&&!q('[data-hdb-panel=summary]');i++)await new Promise(r=>setTimeout(r,20));
    if(!q('[data-db-report] table')?.textContent.includes('p_PHA (2020)'))throw Error('HDBSCAN headers');
  },'densityTime420');
  return {preview,noise:[star,explicit,auto,hdb].map(w=>w.summary.noise)};
}
module.exports={densityTime};
