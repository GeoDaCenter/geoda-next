async function makespatial({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('MAKESPATIAL: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const first=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  const vars='mobility environ housing sanitation infra gdpcap'.split(' ');
  const {view:km}=await call('geoda_view_open',{epoch:first,kind:'kmeans',fields:vars,k:12,seed:1,starts:150,maxIterations:1000,components:0});
  const {epoch}=await call('geoda_cluster_save',{epoch:first,id:km.id,field:'CLkm'});
  await wait(async()=>(await state()).epoch===epoch);
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','makespatial');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=makespatial]')));
    await toolbar(()=>document.querySelector('[data-command=makespatial]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.region21 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('[data-region-output]'));
    if(!q('button[type=submit]').disabled||q('[data-region-output]').value!=='SC'||q('[data-regional-setting=k]'))throw Error('Make spatial defaults');
    await set('[data-regional-setting=indicator]','CLkm');
    q('[data-trace-repair]').click();
    q('button[type=submit]').click();
    await wait(()=>q('[data-repair-step]'));
    for(const i of [0,1,2]){
      q('[data-preview-step="'+i+'"]').click();
      await wait(()=>q('[data-preview-step="'+i+'"]').ariaPressed==='true');
      const maps=[...document.querySelectorAll('.region21 [data-regions]')].filter(m=>!m.closest('[hidden]'));
      if(maps.length!==1||+(maps[0].closest('[data-move-map]')?.dataset.moveMap??2)!==i)throw Error('Map switch '+i);
    }
    q('[data-final-move]').click();
    q('[data-regional-group="1"]').click();
    await wait(()=>q('[data-cluster-map] [data-selected=true]'));
    q('[data-regions]:not([hidden])').closest('article').querySelector('#hierarchy-field').scrollIntoView({block:'end'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'makespatial185');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='makespatial'&&w.ready);
  await wait(fitted);
  const {id,summary:s}=await fitted();
  if(capture)await capture('repair');
  // Compare clusters by original-unit GDP centers, independently of the
  // numbering of equal-sized source clusters. Check every within SS as well.
  const book=[[33,5.741,211.559],[10,4.7095,53.3834],[77,4.95175,331.368],[10,4.0775,24.9483],
    [5,9.4702,11.5751],[6,4.03,9.90685],[10,4.6727,25.7885],[17,4.78847,79.0082],
    [8,6.24088,20.2301],[3,5.307,5.95639],[1,27.625,0],[4,12.6005,11.0881]];
  const order=book.map(([count,gdp,wss])=>1+s.rawCenters.findIndex((v,i)=>s.counts[i]===count&&
    Math.abs(v[5]-gdp)<.00001&&Math.abs(s.clusterWithin[i]-wss)<.00051));
  if(s.changed!==114||s.components.some(n=>n!==1)||+s.ratio.toFixed(6)!==.285235||
    s.counts.length!==12||order.includes(0)||new Set(order).size!==12)throw Error('Repair '+JSON.stringify({order,centers:s.rawCenters.map(v=>v[5]),within:s.clusterWithin}));
  const {view:before}=await call('geoda_view_update',{epoch,id,sourceClusters:true});
  if(+before.summary.ratio.toFixed(6)!==.682038)throw Error('Initial clusters');
  const {view:again}=await call('geoda_view_open',{epoch,kind:'makespatial',fields:vars,indicator:'CLkm'});
  const out=await call('geoda_cluster_save',{epoch,id:again.id,field:'SC'});
  return {order,changed:s.changed,counts:s.counts,ratio:s.ratio,steps:s.moves,total:s.total,within:s.within,rows:out.rows};
}
module.exports={makespatial};
