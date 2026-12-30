async function bankUnits({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('DBScan: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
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
    for(let i=0;i<450&&!q('[data-suggestion]');i++)await new Promise(r=>setTimeout(r,20));
    const suggested=q('[data-suggestion]')?.textContent;
    if(q('[data-radius]').value!==''||suggested!=='124.659981')throw Error('Default '+suggested);
    q('[data-density-preset=dbscan50-10]').click();
    for(let i=0;i<200&&q('[data-radius]').value!=='50';i++)await new Promise(r=>setTimeout(r,20));
    q('button[type=submit]').click();
    return suggested;
  },'bankUnits517');
  const current=async()=>(await state()).windows.find(w=>w.kind==='dbscan30'&&w.ready);
  await wait(current);
  const {id,summary:s}=await current();
  if(s.counts.join()!=='110,19,16,14,11,11,10'||s.noise!==70||s.radius!==50)throw Error('Book result '+s.counts);
  const rows=async()=>{
    const data=[];
    for(const offset of [0,100,200])data.push(...(await call('geoda_cluster_rows',{epoch,id,offset,limit:100})).rows);
    if(new Set(data.map(r=>r.key)).size!==261)throw Error('Incomplete cluster rows');
    return data;
  };
  const km=await rows();
  const update=async patch=>(await call('geoda_view_update',{epoch,id,...patch})).view;
  const automatic=await update({fields:['COORD_X','COORD_Y']});
  const d=automatic.summary.radius;
  if(automatic.options.radius!==''||d.toFixed(6)!=='124659.981205'||Math.abs(d-s.bandwidth*1000)>1e-7)
    throw Error('Expected metre threshold, got '+d);
  const {summary:m}=await update({radius:50000});
  const metres=await rows();
  const byKey=new Map(metres.map(r=>[r.key,r]));
  let error=0;
  for(const a of km){
    const b=byKey.get(a.key);
    if(a.role!==b.role||a.cluster!==b.cluster)throw Error(JSON.stringify({a,b}));
    error=Math.max(error,Math.abs(a.coreDistance*1000-b.coreDistance));
  }
  if(!(error<1e-7)||m.counts.join()!==s.counts.join()||m.noise!==70)throw Error('Metres '+error);
  const standard=await update({fields:['XKM','YKM'],transform:'zscore',radius:0.3});
  if(standard.summary.distanceUnits!=='transformed'||standard.summary.radius!==0.3)throw Error('Manual threshold');
  return {preview,metres:d,groups:m.counts,noise:m.noise,rows:km.length,maxErrorMetres:error};
}
module.exports={bankUnits};
