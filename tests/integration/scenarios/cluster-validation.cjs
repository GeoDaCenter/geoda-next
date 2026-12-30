async function runClusterValidation({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('VALIDITY22: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','validity22');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=validity22]')));
    await toolbar(()=>document.querySelector('[data-command=validity22]').click());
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
    const visible=()=>[...document.querySelectorAll('.region21 [data-regions]')].filter(m=>!m.closest('[hidden]'));
    await wait(()=>q('[data-regional-setting=origin]'));
    await set('[data-regional-setting=target]','');
    await set('[data-regional-setting=origin]','field:micro_name');
    q('button[type=submit]').click();
    await wait(()=>q('[data-validity-row]'));
    if(visible().length!==1||q('[data-ari]')||q('[data-regional-setting=k]')||q('[data-candidate]'))throw Error('Single validation');
    q('[data-cluster="0-0"]').click();
    await wait(()=>q('[data-selected=true]'));
    visible()[0].dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu="Selection Shape"]'));
    q('[data-submenu="Selection Shape"]').click();
    await wait(()=>q('[data-cluster-shape=line]'));
    q('[data-cluster-shape=line]').click();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'validity22186');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='validity22'&&w.ready);
  await wait(async()=> (await fitted())?.options.shape==='line');
  const {id,summary:text}=await fitted();
  if(capture)await capture('validation');
  if(text.ids.length!==22||typeof text.ids[0]!=='string'||text.fit||text.ari!=null)throw Error('Text validation');
  const {view:code}=await call('geoda_view_update',{epoch,id,originIndicator:'field:micro_code'});
  if(code.summary.ids.length!==22||code.summary.joins!==text.joins||code.summary.ratio!==text.ratio)throw Error('Different partition');
  const fields='mobility environ housing sanitation infra gdpcap'.split(' ');
  const {view:ward}=await call('geoda_view_open',{epoch,kind:'validity22',fields,originIndicator:'ward',numberOfRegions:12,epsg:32724,inspectConnectivity:true});
  const w=ward.summary;
  if(w.connected||w.detail[0].fragmentation.n!==9||w.detail[0].joins!==64||w.neighbors!==1000||w.joins!==212||+w.balance.entropy.toFixed(4)!==2.3389||+w.balance.simpson.toFixed(4)!==.1065)throw Error('Ward '+JSON.stringify(w).slice(0,440));
  const {view:matrix}=await call('geoda_view_update',{epoch,id:ward.id,targetIndicator:'kmeans',additional:['schc','redcap'],mapIndex:2});
  const m=matrix.summary,d=m.detail[0];
  if(Math.abs(m.ari-.352)>.0005||Math.abs(m.comparisons[1][2].ari-.910)>.0005||!m.connected||d.path.length!==d.diameter+1||!(d.area>0&&d.perimeter>0)||Math.abs(d.ipq-4*Math.PI*d.area/d.perimeter**2)>1e-10)throw Error('Matrix '+JSON.stringify([m.ari,m.comparisons,d]).slice(0,550));
  const rows=await call('geoda_cluster_rows',{epoch,id:ward.id,category:1});
  if(rows.matches!==m.counts[0])throw Error('Wrong active map');
  const out=await call('geoda_cluster_save',{epoch,id:ward.id,field:'CLvalidation'});
  return {text:text.ids.length,joins:text.joins,ward:w.balance,wardJoins:w.joins,ari:m.ari,regional:m.comparisons[1][2].ari,diameter:d.diameter,ipq:d.ipq,rows:out.rows};
}
module.exports={runClusterValidation};
