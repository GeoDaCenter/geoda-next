// Each assertion is scoped to one renderer (Desktop) or floating window (Web).
async function inspect(step){
  const source=step==='match'||step==='reopen'?'neighborMatch':step==='cluster'?'lisa26':'mapOutput';
  const root=()=>document.querySelector('[data-study="'+source+'"]');
  const q=sel=>root()?.querySelector(sel);
  const target={match:'[data-group84=both]',reference:'[data-match-graph=reference]',
    reopen:'.reopen-map',cluster:'[data-lisa-map=cluster]',sig:'[data-lisa-significance="1"]'}[step];
  for(let i=0;i<240;i++){
    if(q(target)&&(step!=='reference'||q('[data-marked=true]')))break;
    await new Promise(r=>setTimeout(r,25));
  }
  if(!q(target)||root().querySelectorAll('[data-match-graph],[data-lisa-map]').length!==1)
    throw Error(step+' expected one map '+document.body.innerText.slice(-240));
  if(step==='reference')return root().querySelectorAll('[data-marked=true]').length;
  if(step!=='cluster')q(target).click();
  return true;
}
module.exports=async(h,invoke)=>{
  const state=()=>invoke('geoda_workspace_state',{});
  async function peer(source,role){
    let windows;
    for(let i=0;i<130;i++){
      windows=(await state()).windows;
      const child=windows.find(w=>w.sourceId===source&&w.role===role&&w.ready);
      if(child&&child.id!==source)return child;
      await new Promise(r=>setTimeout(r,45));
    }
    throw Error('Missing '+role+' '+JSON.stringify(windows.map(({id,kind,role,sourceId,ready})=>({id,kind,role,sourceId,ready}))));
  }
  const attach=async kind=>{if(h.attached)await h.attached(kind)};
  await h.load('ChicagoSDOH',791);
  const {epoch}=await state();
  const {view}=await invoke('geoda_view_open',{epoch,kind:'neighborMatch',
    fields:['ChldPvt14','EP_CROWD','EP_UNINSUR'],neighborCount:6,epsg:3435,
    matchPanel:'field',compareField:'ChldPvt14',matchOperator:'ge',matchValue:40});
  const child=await peer(view.id,'reference');
  await attach('neighborMatch');
  await h.study(inspect,'match');
  const both=await h.selected(view.summary.both);
  await h.capture('single-match');
  await attach('mapOutput');
  const marked=await h.study(inspect,'reference');
  if(marked!==both.length||marked!==4)throw Error('Reference selection '+marked);
  await h.capture('single-reference');
  await invoke('geoda_view_close',{epoch,id:child.id});
  await attach('neighborMatch');
  await h.study(inspect,'reopen');
  const again=await peer(view.id,'reference');
  if(again.id===child.id)throw Error('Window did not reopen');
  await h.load('Oaxaca',570);
  const next=(await state()).epoch;
  const {view:local}=await invoke('geoda_view_open',{epoch:next,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  const sig=await peer(local.id,'significance');
  await attach('mapOutput');
  const rows=await invoke('geoda_lisa_map',{epoch:next,id:sig.id,map:'significance',output:'rows',category:1});
  await h.study(inspect,'sig');
  const selected=await h.selected(rows.matches);
  await h.capture('single-significance');
  await attach('lisa26');
  await h.study(inspect,'cluster');
  await h.capture('single-cluster');
  await invoke('geoda_view_close',{epoch:next,id:sig.id});
  await invoke('geoda_view_close',{epoch:next,id:local.id});
  const {view:maps}=await invoke('geoda_view_open',{epoch:next,kind:'compare',fields:['p_PHA10','p_PIND10'],style:'quartiles'});
  await peer(maps.id,'second');
  const titles=[];
  for(const kind of ['compare','mapOutput']){
    await attach(kind);
    titles.push(await h.study(k=>{
      const panels=document.querySelectorAll('[data-study='+k+'] svg[data-panel]');
      if(panels.length!==1)throw Error(k+' has '+panels.length+' maps');
      return panels[0].dataset.panel;
    },kind));
  }
  if(titles[0]===titles[1])throw Error('Expected distinct variables');
  return {both,marked,significant:selected.length,titles};
};
