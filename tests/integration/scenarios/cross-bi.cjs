async function crossBi({call,toolbar,menu,drive,capture}){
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
  await call('geoda_time_seek',{epoch,index:2});
  if(menu)menu('Space','localBi');
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=localBi]')));
    await toolbar(()=>document.querySelector('[data-command=localBi]').click());
  }
  const order=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=localBi] '+s);
    const wait=async f=>{for(let j=0;j<170;j++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('#lisa26-next'));
    const a=q('#moran24-variable-0'),b=q('#moran24-variable-1'),x=q('#moran24-period-0'),y=q('#moran24-period-1');
    const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    if(a.size!==12||b.size!==12||a.getBoundingClientRect().right>b.getBoundingClientRect().left)throw Error('Column order');
    set(q('#lisa26-weights'),'');
    set(x,'1');set(y,'0');set(a,'p_PHA00');set(b,'p_CAR00');
    const fields=()=>[a.selectedOptions[0].text,b.selectedOptions[0].text].join();
    await wait(()=>fields()==='p_PHA (2010),p_CAR (2000)');
    q('#lisa28-reverse').click();await wait(()=>fields()==='p_CAR (2000),p_PHA (2010)'&&x.value==='0'&&y.value==='1');
    q('#lisa28-reverse').click();await wait(()=>fields()==='p_PHA (2010),p_CAR (2000)');
    return fields();
  },'crossBi313');
  if(capture)await capture('lists','[data-study=localBi] .rate-variables');
  const map=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=localBi] '+s);
    const wait=async f=>{for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    q('#lisa26-next').click();await wait(()=>q('#lisa26-run'));
    q('#lisa26-show-scatter').click();await wait(()=>q('#lisa26-show-scatter').checked);
    q('#lisa26-run').click();await wait(()=>q('[data-lisa-cluster="4"]'));
    const title=q('.lisa-bar h3').textContent;
    if(!title.includes('p_PHA (2010) w/ p_CAR (2000)')||q('.cart-tools').querySelectorAll('button').length!==10)throw Error(title);
    return title;
  },'crossBi313');
  const plot=await wait(async()=>(await state()).windows.find(w=>w.role==='localScatter'&&w.ready));
  const id=plot.sourceId,source=(await state()).windows.find(w=>w.id===id);
  if(source.summary.counts.join()!=='397,51,53,23,46'||plot.plotKind!=='moranBi'||+plot.summary.i.toFixed(3)!==.086||
    plot.summary.axes[0]!=='p_PHA (2010)'||!plot.summary.axes[1].endsWith('p_CAR (2000)'))throw Error(JSON.stringify([source.summary.counts,plot]));
  if(capture)await capture('scatter','.mor-root');
  const graph=await call('geoda_lisa_navigate',{epoch,id,map:'cluster',connectivity:{showGraph:true}});
  if(graph.connectivity.edges!==1653)throw Error('Edges');
  if(capture)await capture('graph','[data-study=localBi] [data-graph-edges]');
  const rows=(await call('geoda_lisa_map',{epoch,id,map:'cluster',output:'rows'})).rows;
  const {rows:fit}=await call('geoda_moran_results',{epoch,id:plot.id});
  if(fit.length!==100||fit.some((r,i)=>r.key!==rows[i].key||Math.abs(r.z*r.lag-rows[i].local)>1e-11))throw Error('Bivariate product');
  const quad=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    if(Math.abs(+q('[data-moran-bound]').dataset.moranBound-4.3)>1e-10)throw Error('Axis bound');
    q('[data-moran-quad="3"]').click();
    return q('[data-moran-quad="3"]').textContent;
  },'linkedDiff308');
  await wait(async()=> (await state()).selectedCount===plot.summary.quadrants[2]);
  return {order,map,axes:plot.summary.axes,i:plot.summary.i,counts:source.summary.counts,edges:graph.connectivity.edges,quad};
}
module.exports={crossBi};
