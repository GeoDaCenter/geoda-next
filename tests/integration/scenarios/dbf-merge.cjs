// Exercise the same key-based merge as Figure 2.23 and an explicit DBF
// naming mode. The profile table has deliberately reversed record order.
async function driveDbfMerge(step,payload){
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const body=()=>q('tbody[data-epoch]'),tick=()=>new Promise(r=>setTimeout(r,24));
  async function wait(ok) {
    for(let i=0;i<800;i++){
      if(q('.tool-error')?.innerText)throw Error(q('.tool-error').innerText);
      if(ok())return;
      await tick();
    }
    throw Error(step+' '+ok+' '+q('[role=alert]')?.innerText+' '+document.body.innerText.slice(-310));
  }
  async function click(s){await wait(()=>q(s)&&!q(s).disabled);q(s).click();await tick();}
  const names=()=>all('[data-merge-field]').map(el=>el.value);
  async function name(column,value){
    const el=q('[data-merge-field="'+column+'"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);
    el.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    if(el.value!==value)throw Error('Not set '+column);
  }
  if(step==='open'){
    await click('[data-source=File]');
    if(window.geo?.drop)q('#connect-file').click();
    else{
      const dataTransfer=new DataTransfer();
      const bytes=await (await fetch('/Chicago101.geojson')).arrayBuffer();
      dataTransfer.items.add(new File([bytes],'Chicago101.geojson'));
      q('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
    }
    if(!window.geo?.drop)return wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes('Chicago101'));
    return;
  }
  if(step==='merge'){
    await click('[data-menu=Table]');return click('[data-command=table-merge]');
  }
  if(step==='prepare'){
    await wait(()=>q('#tools-ready[data-tool=merge][data-ready=true]'));
    const csv=payload||await (await fetch('/Chicago105.csv')).text();
    const upload=new DataTransfer();
    upload.items.add(new File([csv],'Chicago105.csv',{type:'text/csv'}));
    q('#data-files').files=upload.files;
    q('#data-files').dispatchEvent(new Event('change',{bubbles:true}));
    await click('#merge-csv-ok');
    await wait(()=>q('#merge-source')?.value==='overlay'&&q('#merge-exclude')?.options.length===6);
    const keys=[q('#merge-current').value,q('#merge-import').value];
    await click('#merge-all');
    const included=names();
    await click('#merge-skip');
    const skipped=names();
    await click('#merge-dbf');
    const suggested=names();
    await click('#merge-dbf');
    const restored=names();
    await click('#merge-dbf');
    const invalid=[];
    for(const text of ['BadFieldName','geoid']){
      await name('Population 2010',text);
      if(!q('#tools-preview:disabled'))throw Error('Invalid DBF name allowed');
      invalid.push(q('#merge-problem').textContent);
    }
    await name('2000_POP','POP_2000');
    await name('Population 2010','POP_2010');
    await name('Population 2020','POP_2020');
    await wait(()=>q('#tools-preview:enabled'));
    q('#merge-dbf').scrollIntoView({block:'center'});
    return {keys,included,skipped,suggested,restored,invalid,fields:names()};
  }
  if(step==='preview'){
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&q('[data-preview]')?.rows.length===77);
    const rows=Array.from(q('[data-preview]').rows,r=>Array.from(r.cells,c=>c.textContent));
    const picked='[data-preview] tr[data-key="35"]';
    await click(picked);
    await wait(()=>q(picked).ariaSelected==='true');
    return {rows,summary:q('[data-merge-summary]').textContent};
  }
  if(step==='apply'){
    await click('#tools-apply');
    await wait(()=>body()?.rows.length===77&&body().closest('table').ariaBusy==='false'&&
      q('button[data-column="POP_2020"]')&&body().rows[0].ariaSelected==='true');
    const names=['area_num_1','community','shape_area','shape_len','districtno','district','GEOID','GEOG','POP_2000','POP_2010','POP_2020'];
    const index=names.map(key=>q('button[data-column="'+key+'"]').closest('th').dataset.fieldIndex);
    return Array.from(body().rows,row=>index.map((k,j)=>{
      const v=row.querySelector('td[data-cell-index="'+k+'"]').title;
      return [1,5,7].includes(j)?v:Number(v);
    }));
  }
}
async function visitDbfMerge(h){
  await h.file(()=>h.connect(driveDbfMerge,'open'));
  if(h.imported)await h.imported(77);
  if(h.merge)await h.merge();else await h.toolbar(driveDbfMerge,'merge');
  const names=await h.table(driveDbfMerge,'prepare',h.csv);
  await h.capture('dbfnames');
  const preview=await h.table(driveDbfMerge,'preview');
  const selected=await h.selected(1);
  await h.capture('mergekeys');
  const merged=await h.table(driveDbfMerge,'apply');
  const retained=await h.selected(1);
  return {passed:true,names,preview,selected,merged,retained};
}
module.exports={visitDbfMerge};
