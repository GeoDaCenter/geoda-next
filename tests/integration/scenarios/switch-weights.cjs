async function switchWeights({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const weights=args=>call('geoda_weights',{epoch,...args});
  const make=k=>weights({action:'create',kind:'knn',k,idField:'area_num_1',name:'K'+k});
  const {rows}=await call('geoda_table_read',{epoch,fields:['area_num_1'],limit:1});
  const {view}=await call('geoda_view_open',{epoch,kind:'3d',fields:['TOT_POP','2000_POP','2010_POP'],radius:8});
  const {revision}=await call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys:[rows[0].key]});
  const counts=[];
  async function check(n){
    let v,s;
    for(let i=0;i<240;i++){
      s=await state();
      v=s.windows.find(w=>w.id===view.id);
      if(v?.ready&&v.summary.neighborCount===n&&v.summary.connectionCount===n){
        if(s.revision!==revision||s.selectedCount!==1)throw Error('Changed selected records');
        counts.push(n);return;
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Expected '+n+' '+JSON.stringify([s.activeWeights,v]).slice(-600));
  }
  await check(0);await make(4);await check(4);
  await make(2);await check(2);
  await weights({action:'activate',name:'K4'});await check(4);
  const engine=await drive('study',()=>{
    const c=document.querySelector('.m20 canvas[data-layer=fallback]');
    if(c.dataset.selected!=='1'||c.dataset.gpuError)throw Error(JSON.stringify(c.dataset));
    return c.dataset.renderer;
  },'switchWeights252');
  if(capture)await capture('switch','.m20[data-explore="3d"]');
  return {id:rows[0].values[0],counts,engine};
}
module.exports={switchWeights};
