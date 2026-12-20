// One cross-host lesson: matrix -> histogram -> partition -> switch -> restore.
async function inspect(kind){
  const q=s=>document.querySelector('[data-study="'+kind+'"] '+s);
  const wait=async(f,label)=>{
    for(let i=0;i<180;i++){
      if(f())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(kind+' '+label+' '+document.body.innerText.slice(-190));
  };
  if(kind==='weights22'){
    const chart=q('.wm-chart');
    if(!chart||chart.querySelectorAll('[data-degree]').length!==3||!q('[data-stats108]'))throw Error('Histogram settings');
    chart.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:300,clientY:140,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden]) [data-save-connectivity]'),'connectivity menu');
    q('[data-submenu="View"]').click();
    await wait(()=>q('[data-back]'),'View');
    const axes=q('.lisa-actions>div:not([hidden]) label:last-child input');
    if(!axes?.checked)throw Error('Missing Show Axes');
    axes.click();
    await wait(()=>!chart.querySelector('line'),'hide axes');
  }else{
    await wait(()=>q('[data-folded=true] #model-chart'),'fit');
    q('[data-lisa-trigger]').click();
    await wait(()=>q('.lisa-actions:not([hidden])'),'result options');
  }
}
module.exports=async(h,invoke)=>{
  const check=(ok,why)=>{if(!ok)throw Error(why)};
  const state=()=>invoke('geoda_workspace_state',{});
  await h.load('Guerry',85);
  let {epoch}=await state();
  const call=(cmd,opts={})=>invoke('geoda_'+cmd,{epoch,...opts});
  const view=async(kind,args)=>(await call('view_open',{kind,fields:['Crm_prs','Crm_prp','Litercy'],...args})).view;
  const use=async kind=>{
    if(h.attached)await h.attached(kind);
    await h.study(inspect,kind);
    await h.capture('flow-'+kind);
  };
  const q=await call('weights',{action:'preview',kind:'queen',limit:2});
  check(q.rows.length===2&&q.matches===85,'Queen preview');
  await call('weights',{action:'create',kind:'queen',name:'Class Queen'});
  const first=await call('weights',{action:'inspect',key:q.rows[0].key});
  check(first.count===q.rows[0].neighbors,'Weights IDs');
  const hist=(await call('connectivity',{statistics:true,intervals:3,barColor:'#218077'})).view;
  await use('weights22');
  const km=await view('kmeans',{seed:17,starts:8,k:4,maxIterations:100});
  await use('kmeans');
  const med=await view('kmedians',{seed:3,starts:4,k:3});
  const rows=async id=>(await call('cluster_rows',{id})).rows;
  const before=await rows(km.id),other=await rows(med.id);
  check(before.length===85&&other.length===85&&new Set(other.map(r=>r.cluster)).size===3,'Membership count');
  const selected=await call('cluster_rows',{id:km.id,category:1,offset:1,limit:5});
  check(selected.matches===km.summary.counts[0]&&selected.rows.every(r=>r.cluster===1),'Cluster filter');
  const current=await state();
  check(current.windows.find(v=>v.id===hist.id).options.axes===false,'Axes not saved');
  await h.load('Oaxaca',570,'add');
  const second=await state();
  epoch=second.epoch;
  const switched=await call('layer_activate',{index:0,layerId:second.layers[0].layerId,snapshot:true});
  epoch=switched.epoch;
  check(switched.workspace.epoch===epoch&&switched.workspace.layers[0].active,'Unstable snapshot');
  let restored=switched.workspace;
  for(let i=0;i<100&&restored.windows.filter(w=>w.ready).length<3;i++){
    await new Promise(r=>setTimeout(r,40));restored=await state();
  }
  const get=kind=>restored.windows.find(w=>w.kind===kind&&w.ready);
  check(get('weights22')?.options.axes===false&&get('weights22').options.intervals===3,'Histogram restore '+JSON.stringify(restored.windows).slice(0,550));
  for(const [kind,expected] of [['kmeans',before],['kmedians',other]]){
    check(get(kind)&&JSON.stringify(await rows(get(kind).id))===JSON.stringify(expected),kind+' labels after restore');
  }
  return {queen:first.neighbors,clusters:km.summary.counts,medians:med.summary.counts,matched:before.length+other.length,axes:get('weights22').options.axes};
};
