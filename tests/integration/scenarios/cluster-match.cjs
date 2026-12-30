async function runClusterMatch({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('MATCH22: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','match22');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=match22]')));
    await toolbar(()=>document.querySelector('[data-command=match22]').click());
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
    await wait(()=>q('[data-origin-check="1"]'));
    q('button[type=submit]').click();
    await wait(()=>q('[data-unmatched="143"]'));
    const all=s=>[...document.querySelectorAll('.region21 '+s)];
    if(all('[data-regions]').length!==1||all('[data-regions] [fill="#ffffff"]').length!==143)throw Error('Unmatched map');
    if(q('[data-match-field]').value!=='CL_COM'||all('[data-cluster]:disabled').length!==5)throw Error('Legend or field');
    q('[data-origin-check="0"]').click();
    await wait(()=>+q('[data-unmatched]').dataset.unmatched<143);
    q('[data-origin-check="0"]').click();
    await wait(()=>q('[data-unmatched="143"]'));
    q('[data-cluster="1-2"]').click();
    await wait(()=>all('[data-regions] [data-selected=true]').length===11);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'match22184');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='match22'&&w.ready);
  await wait(async()=> (await fitted())?.summary.unmatched===143);
  const {id,summary:a}=await fitted();
  if(a.counts.join()!=='6,4,11,10,8,1,0,0,0,1,0,0'||a.matched!==41)throw Error('Target legend '+a.counts);
  if(capture)await capture('match');
  const result=await call('geoda_cluster_rows',{epoch,id,category:3});
  if(result.matches!==11||result.rows.some(row=>row.targetId!==3))throw Error('Matched IDs');
  const {view:b}=await call('geoda_view_open',{epoch,kind:'match22',fields:[],originIndicator:'field:zika_d',targetIndicator:'field:micro_code',originIds:[1]});
  const zero=await call('geoda_cluster_rows',{epoch,id:b.id,category:0});
  if(!zero.matches||zero.rows.some(row=>row.targetId!==null))throw Error('Unmatched labels');
  const {view:c}=await call('geoda_view_update',{epoch,id:b.id,originIds:[0,1]});
  const both=await call('geoda_cluster_rows',{epoch,id:c.id});
  if(c.summary.unmatched!==0||both.rows.some(row=>row.targetId!==c.summary.targetIds[row.cluster-1]||row.targetId<23000))throw Error('Target ID changed');
  const out=await call('geoda_cluster_save',{epoch,id,field:'CL_COM'});
  return {counts:a.counts,unmatched:a.unmatched,common:result.matches,indicators:c.summary.targetIds.length,saved:out.rows};
}
module.exports={runClusterMatch};
