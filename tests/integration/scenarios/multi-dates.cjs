async function multiDates({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,labels,fields:labels.map(v=>name+v.slice(-2))});
  await call('geoda_time_seek',{epoch,index:1});
  if(menu)menu('Space','gearyMulti');
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=gearyMulti]')));
    await toolbar(()=>document.querySelector('[data-command=gearyMulti]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=gearyMulti] '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('#lisa26-next'));
    const weights=q('#lisa26-weights');weights.value='';weights.dispatchEvent(new Event('change',{bubbles:true}));
    q('[data-clear-variables]').click();
    await wait(()=>q('#lisa26-next:disabled'));
    const search=q('#lisa28-fields input[type=search]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'p_PHA (20');
    search.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('.vp-list').querySelectorAll('label').length===3);
    for(const year of ['2000','2010','2020']){
      const item=q('[data-candidate][value="p_PHA'+year.slice(-2)+'"]');
      if(item.getAttribute('aria-label')!=='p_PHA ('+year+')')throw Error(item.outerHTML);
      item.click();await wait(()=>item.checked);
    }
  },'multiDates315');
  if(capture)await capture('picker','[data-study=gearyMulti]');
  const names=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=gearyMulti] '+s);
    const wait=async f=>{for(let i=0;i<280;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    q('#lisa26-next').click();await wait(()=>q('#lisa26-run'));
    q('#lisa26-run').click();await wait(()=>q('[data-lisa-cluster="2"]'));
    const title=q('.lisa-bar h3').textContent;
    if(!title.includes('p_PHA (2000)/p_PHA (2010)/p_PHA (2020)')||q('.cart-tools').querySelectorAll('button').length!==10)throw Error(title);
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#lisa-time-menu'));q('#lisa-time-menu').click();
    await wait(()=>q('[data-lisa-sync-field="2"]'));
    const checks=Array.from(q('.lisa-root')?.querySelectorAll('[data-lisa-sync-field]')||document.querySelectorAll('[data-lisa-sync-field]'));
    if(checks.length!==3||checks.some((c,i)=>!c.checked||!c.parentNode.textContent.includes('p_PHA (20'+i+'0)')))throw Error('Menu');
    return checks.map(c=>c.parentNode.textContent);
  },'multiDates315');
  if(capture)await capture('menu','[data-study=gearyMulti]');
  const src=(await state()).windows.find(w=>w.kind==='gearyMulti');
  if(src.summary.counts.join()!=='383,180,7')throw Error(JSON.stringify(src));
  const {connectivity}=await call('geoda_lisa_navigate',{epoch,id:src.id,map:'cluster',connectivity:{showGraph:true}});
  if(connectivity.edges!==1653)throw Error('Network');
  const fields=['p_PHA10','p_CAR00','p_PJOB10'];
  const args={epoch,kind:'gearyMulti',fields,weights:'',cluster:true,significance:true,scatter:true,permutations:99};
  let bad=false;try{await call('geoda_view_open',{...args,syncFields:[true,false]})}catch{bad=true}
  if(!bad)throw Error('Short mask');
  const {view}=await call('geoda_view_open',{...args,syncFields:[true,true,false]});
  const child=role=>wait(async()=>(await state()).windows.find(w=>w.sourceId===view.id&&w.role===role&&w.ready));
  const {id}=await child('significance');
  await call('geoda_time_seek',{epoch,index:2});
  const target='p_PHA20,p_CAR10,p_PJOB10';
  await wait(async()=> (await child('significance')).fields.join()===target&&(await child('localParallel')).fields.join()===target);
  const pcp=(await child('localParallel')).title;
  if(!pcp.includes('p_PHA (2020), p_CAR (2010), p_PJOB (2010)'))throw Error(pcp);
  await call('geoda_view_update',{epoch,id,syncFields:[false,false,true]});
  await call('geoda_time_seek',{epoch,index:0});
  await wait(async()=> (await child('significance')).fields.join()==='p_PHA20,p_CAR10,p_PJOB00');
  return {names,counts:src.summary.counts,edges:connectivity.edges,pcp,pinned:(await child('significance')).title};
}
module.exports={multiDates};
