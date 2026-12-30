async function joinInference({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const hit=await f();if(hit)return hit;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','quantileLocal');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=quantileLocal]')));
    await toolbar(()=>document.querySelector('[data-command=quantileLocal]').click());
  }
  const run=fn=>drive('study',fn,'joinInference468');
  await run(async()=>{
    const q=s=>document.querySelector('[data-study=quantileLocal] '+s);
    const wait=async f=>{for(let i=0;i<220;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const set=(s,v)=>{
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    };
    await wait(()=>q('#lisa29-field'));
    if(q('#lisa29-field').value!=='QT'||!q('#lisa29-write').checked)throw Error('Save QT');
    set('#lisa29-variable-0','peduc_20');await wait(()=>q('#lisa29-variable-0').value==='peduc_20');
    set('#lisa29-field','PEDUC_20');await wait(()=>q('[data-quantile-conflict]')&&q('#lisa26-run').disabled);
    q('#lisa29-write').click();await wait(()=>!q('#lisa26-run').disabled);
    q('#lisa29-write').click();await wait(()=>q('#lisa26-run').disabled);
    set('#lisa29-field','QT');await wait(()=>!q('#lisa26-run').disabled);
    q('#lisa26-run').click();
  });
  const state=()=>call('geoda_workspace_state',{});
  const quantile=await wait(async()=>{
    const s=await state().catch(e=>{if(!/busy|StaleEpoch/i.test(e.message))throw e});
    return s&&s.epoch!==start&&s.columns.includes('QT')&&s.windows.find(w=>w.kind==='quantileLocal'&&w.ready);
  });
  const epoch=quantile.id.split('/')[0];
  if(quantile.summary.cuts.join()!=='522,12,20,16')throw Error(JSON.stringify(quantile.summary.cuts));
  const {view}=await call('geoda_view_open',{epoch,kind:'joinLocal',fields:['QT'],permutations:999,seed:123456789,ranges:6});
  const id=view.id,update=correction=>call('geoda_view_update',{epoch,id,threshold:.025,correction}).then(x=>x.view);
  const custom=await update('alpha');
  const map=async(id,page)=>call('geoda_lisa_map',{epoch,id,map:'significance',output:'rows',page});
  const {legend}=await map(id,0);
  if(custom.summary.cuts.join()!=='528,42'||legend[1].color!=='#037406')throw Error(JSON.stringify(legend));
  const bounds=await run(async()=>{
    const q=s=>document.querySelector('[data-study=joinLocal] '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    for(const s of ['#lisa26-options','#lisa-filter-menu','#lisa26-inference']){await wait(()=>q(s));q(s).click()}
    await wait(()=>q('[data-join-population]'));
    return ['bonferroni','fdr'].map(k=>Number(q('[data-bound='+k+']').textContent));
  });
  if(bounds.join()!=='0.000217391,0.0113043')throw Error(JSON.stringify(bounds));
  if(capture)await capture('join-bounds','[data-join-population]');
  const first=await run(async()=>{
    const q=s=>document.querySelector('[data-study=joinLocal] '+s);
    q('#lisa46-ranked').click();
    for(let i=0;i<180&&!q('[data-rank]');i++)await new Promise(r=>setTimeout(r,20));
    const rank=Number(q('[data-rank]').dataset.rank);
    q('#lisa26-done').click();
    return rank;
  });
  const rows=[];
  for(let page=0;page<6;page++){
    const a=(await map(id,page)).rows,b=(await map(quantile.id,page)).rows;
    if(a.some((r,i)=>r.key!==b[i].key||r.local!==b[i].local||r.p!==b[i].p||r.category!==Number(r.p!=null&&r.p<=.025)))throw Error('QT mismatch '+page);
    rows.push(...a);
  }
  const tested=rows.filter(r=>r.p!=null).length;
  if(first!==116-tested||rows.length!==570)throw Error(JSON.stringify({first,tested}));
  const corrected=await update('fdr');
  if(Math.abs(corrected.summary.cutoff-52*.025/115)>1e-12||corrected.summary.significant!==rows.filter(r=>r.p!=null&&r.p<=52*.025/115).length)throw Error(JSON.stringify(corrected.summary.cuts));
  const saved=await call('geoda_lisa_save',{epoch,id,indexField:'JC',neighborField:'NN',significanceField:'PP_VAL'});
  let total=0;
  for(let offset=0;offset<570;offset+=100){
    const page=await call('geoda_table_read',{epoch:saved.epoch,fields:['QT','JC','NN','PP_VAL'],offset,limit:100});
    page.rows.forEach(({key,values:[qt,j,n,p]},i)=>{
      const a=rows[offset+i];total+=qt;
      if(key!==a.key||j!==a.local||n!==a.neighbors||p!==a.p||j===0&&p!==null)throw Error('Saved join '+key);
    });
  }
  if(total!==115)throw Error('QT count '+total);
  return {bounds,first,tested,total,cuts:custom.summary.cuts,fdr:corrected.summary.significant};
}
module.exports={joinInference};
