// Vol II §6.3.3.1 and §6.4. An eight-way partition with tied clusters
// at positions 5 and 6. Preserve the C++ defaults and exercise relabeling.
async function inspectClusterProfile(step,arg){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function wait(check,label){
    for(let i=0;i<1200;i++){
      const error=q('[role=alert]')?.textContent;
      if(error)throw Error(step+' '+error);
      if(check())return;
      await tick();
    }
    throw Error(step+' '+label+' '+document.body.innerText.slice(-200));
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    if(el.value===value)return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    await wait(()=>q(s)?.value===value,s+' '+value);
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();await tick();
  }
  if(step==='pca'){
    await wait(()=>q('[data-study-example]'),'textbook fields');
    q('[data-study-example]').click();
    await wait(()=>q('[data-variable]'),'selected fields');
    await wait(()=>all('[data-variable]').length===16,'16 SDOH fields');
    await click('.atool form button[type=submit]');
    await set('[data-pca-count]','1');
    await click('[data-pca-save]');
    if(q('[data-pca-field="0"]')?.value!=='PC1')throw Error('PCA name');
    q('[data-pca-apply]').click();
    return;
  }
  if(step==='table'){
    await wait(()=>q('tbody[data-epoch]')?.closest('table').ariaBusy==='false'&&q('[data-column="'+arg+'"]'),'saved '+arg);
    return;
  }
  if(step==='kmeans'){
    await click('[data-partition-example]');
    await set('#model-k','8');
    await set('#model-seed','1');
    await click('#model-run');
    await wait(()=>q('#hierarchy-save')&&q('[data-sdoh-variance]')?.innerText.includes('77.4%'),'K-Means');
    const fifth=q('#cluster-legend [data-label="5"]');
    if(!fifth.draggable||!fifth.innerText.includes('89'))throw Error('Cluster reordering');
    fifth.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'ArrowDown',altKey:true}));
    await tick();
    await set('#hierarchy-field','CLkm');
    q('#hierarchy-save').click();
    return;
  }
  if(step==='box'){
    await click('[data-variables40="conditional"][open] [data-variable-ok]');
    const sel=s=>'.m20 select[aria-label="'+s+'"]';
    await set(sel('Plot'),'box');
    await set(sel('X'),'PC1');
    await set(sel('Columns'),'CLkm');
    await set(sel('Vertical Bins Breaks'),'none');
    await set(sel('Horizontal Bins Breaks'),'unique');
    const panels=()=>all('.m20 [data-panel]');
    await wait(()=>q('.m20')?.ariaBusy==='false'&&panels().length===8,'eight categories');
    const entries=panels().map(({dataset:d})=>[+d.count,+d.mean,+d.median,+d.q1,+d.q3]);
    const means=[2.986762,2.097787,-1.131468,-3.530331,-1.095214,1.239938,-2.545937,-1.104567];
    if(!entries.every(([n,m,b,l,u],i)=>n===arg[i][1]&&Math.abs(m-means[i])<1e-6&&l<=b&&b<=u))
      throw Error('PC1 conditional statistics '+JSON.stringify(entries));
    await click('.m20 [data-panel="6"]');
    await wait(()=>q('[data-study="conditional"]')?.dataset.count==='60','selected cluster 7');
    return entries;
  }
  if(step==='back'){
    await click(q('#sql-close')?'#sql-close':'#tools-close');
    await wait(()=>q('tbody[data-epoch]')&&!q('.sql-workspace'),'table');
    return;
  }
  const table=step==='aggregate';
  await wait(()=>q('#tools-ready')?.dataset.ready==='true','DuckDB ready');
  await set(table?'#aggregate-group':'#spatial-group','CLkm');
  await set('#join-aggregate','sum');
  await set('#join-column','Pop2014');
  await click(table?'#aggregate-run':'#tools-preview');
  const rows=()=>all(table?'tbody[data-sql] tr':'tbody[data-preview] tr');
  await wait(()=>rows().length===8,'8 groups');
  const values=rows().map(row=>{
    const cells=Array.from(row.cells,c=>Number(c.innerText));
    return table?cells.slice(0,3):[cells[0],cells[2],cells[3]];
  });
  if(JSON.stringify(values)!==JSON.stringify(arg))throw Error(step+' '+JSON.stringify(values));
  const index=table?7:6;
  rows()[index].click();
  await wait(()=>rows()[index]?.ariaSelected==='true','selection');
  return values;
}
async function visitClusterProfile(h){
  const result={};
  const expected=[[1,154,413926],[2,125,519489],[3,116,470395],[4,114,354970],
    [5,89,329598],[6,89,285996],[7,60,213285],[8,44,122842]];
  await h.load('ChicagoSDOH',791);
  for(const [kind,field] of [['pca','PC1'],['kmeans','CLkm']]){
    await h.open(kind,'Clusters');
    await h.study(inspectClusterProfile,kind);
    await h.table(inspectClusterProfile,'table',field);
  }
  await h.open('conditional-box','Explore');
  result.box=await h.study(inspectClusterProfile,'box',expected);
  result.seventh=await h.selected(60);
  await h.capture('sdoh-box');
  await h.close();
  await h.aggregate();
  result.aggregate=await h.table(inspectClusterProfile,'aggregate',expected);
  result.eighth=await h.selected(44);
  await h.table(inspectClusterProfile,'back');
  await h.dissolve();
  result.dissolve=await h.table(inspectClusterProfile,'dissolve',expected);
  const again=await h.selected(60);
  if(again.join()!==result.seventh.join())throw Error('Conditional plot and dissolved regions selected different tracts.');
  if(result.eighth.some(key=>again.includes(key)))throw Error('Disjoint clusters overlap.');
  await h.table(inspectClusterProfile,'back');
  return {...result,passed:true};
}
module.exports={visitClusterProfile};
