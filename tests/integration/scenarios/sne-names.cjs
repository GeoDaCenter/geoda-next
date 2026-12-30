async function sneNames({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>wait(async()=>{
    try{return await call('geoda_workspace_state',{})}
    catch(e){if(!/StaleEpoch|Workspace is busy|active layer changed/i.test(e.message))throw e}
  });
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['ALTID','ppov_10','ppov_20'];
  const fit=()=>wait(async()=> (await state()).windows.find(w=>w.kind==='tsne'&&w.ready));
  const initial=(await call('geoda_view_open',{epoch,kind:'tsne',fields,seed:123456789,
    maxIterations:320,captureIteration:257,displayDigits:5,displayFixed:true})).view;
  const {kl,rank,captureIteration}=initial.summary;
  if(!Number.isFinite(rank)||captureIteration!==257)throw Error('Expected exact frame');
  const rows=async id=>(await call('geoda_analysis_rows',{epoch,id,limit:8})).rows;
  const scores=await rows(initial.id);
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    await wait(()=>q('[data-mds-save]'));
    if(!q('[data-iteration="257"]'))throw Error('Current frame');
    q('[data-mds-save]').click();
    await wait(()=>q('[data-score-dialog][open]'));
    for(const [i,v] of ['TX416','TY416'].entries()){
      const input=q('[data-mds-field="'+i+'"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,v);
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    await wait(()=>!q('[data-mds-apply]').disabled);
    q('[data-mds-apply]').click();
  },'sneNames416');
  epoch=await wait(async()=>{const s=await state();return s.epoch!==epoch&&s.epoch});
  const first=await fit();
  if(first.summary.axisLabels?.join()!=='TX416,TY416'||first.summary.kl!==kl||first.summary.rank!==rank)throw Error('Frame after saving '+JSON.stringify(first).slice(0,715));
  const table=await call('geoda_table_read',{epoch,fields:['TX416','TY416'],limit:8});
  if(table.rows.some((r,i)=>r.values.some((v,k)=>Math.abs(v-scores[i].coordinates[k])>1e-10)))throw Error('Saved another step');
  if(capture)await capture('step257','[data-embedding-plot][aria-label="TX416 × TY416"]');
  const check=await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const n=document.querySelectorAll('.atool circle[data-coordinate]').length;
    const positive=[...document.querySelectorAll('.atool circle[data-coordinate]')].filter(c=>+c.dataset.coordinate.split(',')[0]>=0).length;
    if(n!==570||!q('[data-group="0"]').textContent.endsWith('· '+positive)||
        !q('[data-group="1"]').textContent.endsWith('· '+(n-positive))||
        q('[data-metric=iterations]').textContent!=='257')throw Error('Stale frame');
    q('[data-group="0"]').click();
    for(let i=0;i<160;i++){
      if(+q('[data-embedding-status]').dataset.embeddingStatus===positive)return {rank:+q('[data-metric=rank]').textContent,positive};
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Frame selection');
  },'sneNames416');
  if(Math.abs(check.rank-rank)>1e-10||check.rank===first.summary.finalRank)throw Error('Rank mismatch');
  const move=async captureIteration=>(await call('geoda_view_update',{epoch,id:first.id,captureIteration})).view;
  const final=await move(320);
  if(final.summary.axisLabels||final.summary.kl!==kl||final.summary.captureIteration!==320)throw Error('Incorrect final frame');
  const back=await move(257);
  if(back.summary.axisLabels?.join()!=='TX416,TY416'||back.summary.rank!==rank)throw Error('Lost frame names');
  const other=await call('geoda_embedding_save',{epoch,id:first.id,indices:[2],fields:['YREF416'],reverse:[2]});
  epoch=other.epoch;
  const restored=await fit();
  if(restored.summary.axisLabels?.join()!=='TX416,−YREF416'||restored.summary.captureIteration!==257)throw Error('Partial update');
  return {kl,rank,captureIteration,fields:restored.summary.axisLabels};
}
module.exports={sneNames};
