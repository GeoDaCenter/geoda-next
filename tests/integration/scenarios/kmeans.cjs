// Vol II §6.3 and §7.2. Compare fitted labels after user ordering with actual table writes.
async function checkPartition({menu,toolbar,call,drive,capture},kind){
  const median=kind==='kmedians',step=median?'medians172':'means171';
  async function wait(f,label){
    for(let i=0;i<650;i++){if(await f())return;await new Promise(r=>setTimeout(r,35))}
    throw Error(label||String(f));
  }
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters',kind);
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=kmeans]')));
    if(median)await toolbar(()=>document.querySelector('[data-command=kmedians]').click());
    else await toolbar(()=>document.querySelector('[data-command=kmeans]').click());
  }
  const floor=await drive('study',async step=>{
    const median=step==='medians172';
    const q=s=>document.querySelector('.gdn-models '+s);
    const setting=k=>q('[data-kmeans-setting="'+k+'"]');
    const tick=()=>new Promise(r=>setTimeout(r,25));
    async function wait(f){
      for(let i=0;i<600;i++){if(f())return;await tick()}
      throw Error(f+' '+q('[role=alert]')?.textContent+' '+q('.md-report')?.innerText.slice(0,80));
    }
    async function click(s){await wait(()=>q(s)&&!q(s).disabled);q(s).click();await tick()}
    async function set(el,value){
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
      el.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    }
    await wait(()=>q('[data-partition-example]'));
    if(!q('#model-run').disabled||q('[data-candidate]:checked')||setting('starts').value!=='150'||
       setting('iterations').value!=='1000'||!setting('distance').disabled||setting('init').disabled!==median||
       setting('distance').value!==(median?'manhattan':'euclidean'))throw Error('Partition defaults');
    if(window.study&&!q('.md-options').innerText.includes('最小总量约束'))throw Error('Missing translation');
    await click('[data-partition-example]');
    await click('[data-fixed-seed]');
    if(!q('#model-seed').disabled)throw Error('Seed switch');
    await click('[data-fixed-seed]');
    await click('[aria-label="Minimum Bound"]');
    const floor=+setting('bound').value;
    if(Math.floor(floor)!==271050)throw Error('Minimum '+floor);
    await set(q('[data-bound-slider]'),'5');
    if(Math.abs(+setting('bound').value*2-floor)>1e-6)throw Error('Minimum slider');
    await click('[aria-label="Minimum Bound"]');
    await set(q('[data-cluster-output]'),'CLtrial');
    await click('#model-run');
    await wait(()=>q('[data-partition-ratio]')&&q('#model-chart'));
    if(q('#hierarchy-field').value!=='CLtrial')throw Error('Output field');
    if(!median){
      q('[data-label="5"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',altKey:true,bubbles:true}));
      await tick();
    }
    const open=async page=>{
      q('#model-chart').dispatchEvent(new MouseEvent('contextmenu',{button:2,cancelable:true,bubbles:true}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      await click('[data-submenu="'+page+'"]');await wait(()=>q('[data-back]'));
    };
    await open('Selection Shape');await click('[data-cluster-shape=circle]');
    await wait(()=>q('#model-chart').dataset.shape==='circle');
    if(window.study&&!q('.md-metrics').textContent.includes('总平方和'))throw Error('Untranslated cluster report');
    await click('[data-show-clusters]');
    const legend=q('#cluster-legend').getBoundingClientRect(),chart=q('#model-chart').getBoundingClientRect();
    if(legend.right>chart.left+1||chart.width<180)throw Error('Legend overlap or collapsed cluster map');
    if(!median){
      await open('Save & Export');
      if(window.study)await click('[data-save-plot]');
      else{
        const create=URL.createObjectURL,clickLink=HTMLAnchorElement.prototype.click;
        let image;
        try{
          URL.createObjectURL=b=>{image=b;return create.call(URL,b)};
          HTMLAnchorElement.prototype.click=function(){};
          await click('[data-save-plot]');
          await wait(()=>image?.type==='image/png'&&image.size>3000);
        }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=clickLink}
      }
    }
    return floor;
  },step);
  if(capture)await capture(kind);
  const fitted=async()=>(await call('geoda_workspace_state',{})).windows.find(w=>w.kind===kind&&w.ready);
  await wait(async()=>(await fitted())?.options.shape==='circle','Cluster recipe');
  const {id,summary:r,options:o}=await fitted();
  if(Math.abs(r.total-3160)>1e-5||Math.abs(r.ratio-(median?.663951:.685055))>1e-5||
    r.centers.length!==8||(!median&&o.clusterOrder?.[4]!==5))throw Error(JSON.stringify({o,r}).slice(0,490));
  if(median&&Math.abs(r.distances.ratio-.527177)>1e-5)throw Error('Median distance '+r.distances.ratio);
  const {rows}=await call('geoda_cluster_rows',{epoch,id,limit:100});
  const out=await call('geoda_cluster_save',{epoch,id,field:'CLtrial'});
  const check=await call('geoda_table_read',{epoch:out.epoch,fields:['CLtrial'],limit:100});
  if(rows.some(({cluster},i)=>cluster!==check.rows[i].values[0]))throw Error('Cluster order');
  return {kind,counts:r.counts,ratio:r.ratio,within:r.within,distance:r.distances?.ratio,floor,rows:out.rows};
}
module.exports={means:h=>checkPartition(h,'kmeans'),medians:h=>checkPartition(h,'kmedians')};
