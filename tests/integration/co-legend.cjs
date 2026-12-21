// Vol I §5.3.2. Compare row keys as well as legend counts on both hosts.
async function exercise(action){
  const root=()=>document.querySelector('[data-study=colocation]');
  const q=s=>root()?.querySelector(s);
  async function wait(test){
    for(let i=0;i<200;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(action+' '+root()?.innerText.slice(-300));
  }
  await wait(()=>q('[data-co-key="1"]'));
  if(action==='filter'){
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:155,clientY:121}));
    const setup=()=>Array.from(root().querySelectorAll('.lisa-actions:not([hidden]) button')).find(b=>b.textContent.includes('Set up Co-locations'));
    await wait(setup);
    setup().click();
    await wait(()=>!q('aside').hidden);
    const scheme=q('#co-scheme');
    if(scheme.options.length!==18)throw Error('Scheme count');
    scheme.value='lisa';
    scheme.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-co-key="1"]').title==='High-High');
    q('[data-co-code="0"]').click();
    await wait(()=>q('[data-co-key="Others"]')?.dataset.count==='167');
    if(!q('[data-co-code="1"]').disabled||q('[data-co-key="0"]'))throw Error('Empty legend allowed');
    q('[data-co-key="1"]').click();
    await wait(()=>q('[data-co-key="1"]').dataset.active==='17');
  }
  return Array.from(root().querySelectorAll('[data-co-key]'),b=>[b.dataset.coKey,b.title,+b.dataset.count]);
}

module.exports=async(h,invoke)=>{
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  const state=()=>invoke('geoda_workspace_state',{});
  await h.load('Ceara',184);
  const {epoch}=await state();
  const fields=['zika_d','mic_d'];
  const {view}=await invoke('geoda_view_open',{epoch,kind:'colocation',fields});
  const {id}=view;
  if(h.attached)await h.attached('colocation');
  const original=await h.study(exercise,'original');
  check(original.map(a=>a[2]).join()==='52,115,17',JSON.stringify(original));
  await h.capture('co-map');
  const filtered=await h.study(exercise,'filter');
  const selected=await h.selected(17);
  await h.capture('co-settings');
  const source=[],result=[];
  for(const offset of [0,100]){
    source.push(...(await invoke('geoda_table_read',{epoch,fields,offset,limit:100})).rows);
    result.push(...(await invoke('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows);
  }
  const keys=source.filter(r=>r.values.every(v=>Number(v)===1)).map(r=>r.key).sort();
  check(keys.length===17&&keys.join()===selected.slice().sort().join(),'Linked source keys');
  check(result.length===184&&result.every((r,i)=>r.key===source[i].key&&r.value===(keys.includes(r.key)?1:-1)),'Filtered assignments');
  const coOrder=['1','0','Others'],coColors=['#235d8c','#aaaabb','#efefef'];
  const updated=await invoke('geoda_view_update',{epoch,id,coOrder,coColors});
  check(updated.view.summary.legend[0].color===coColors[0]&&updated.view.options.excludeCodes[0]===0,'Custom colors');
  const saved=await invoke('geoda_colocation_save',{epoch,id,field:'MATCHED'});
  const read=await invoke('geoda_table_read',{epoch:saved.epoch,fields:['MATCHED'],key:keys[0]});
  check(Number(read.rows[0].values[0])===1&&saved.rows===184,'Output column');
  const other=await invoke('geoda_table_read',{epoch:saved.epoch,fields:['MATCHED'],key:result.find(r=>r.value===-1).key});
  check(Number(other.rows[0].values[0])===-1,'Others not saved');
  return {original,filtered,selected:keys,field:saved.field,rows:saved.rows};
};
