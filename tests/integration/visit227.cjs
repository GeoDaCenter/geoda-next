// GeoDa I §3.7, Figures 3.27–28. Match Chicago area counts in source order.
async function spatialJoin({call,toolbar,menu,drive,capture}){
  const epoch=await require('./visit145.cjs').sample(toolbar,call,'ChicagoCCA');
  const points=menu?process.getBuiltinModule('fs').readFileSync('assets/demo/Carjackings.geojson','utf8'):
    await (await fetch('/Carjackings.geojson')).text();
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Tools','table-join');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=tools-join]').click());
  }
  const ui=await drive('table',async points=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<500;i++){
        if(f())return;
        if(q('.tool-error'))throw Error(q('.tool-error').innerText);
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+q('#tools-ready')?.innerText);
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    const pick=async(s,v)=>{
      const el=q(s);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(requestAnimationFrame);
    };
    await wait(()=>q('#tools-ready[data-tool=join][data-ready=true]'));
    if(!q('#tools-preview:disabled'))throw Error('Missing layer');
    const upload=new DataTransfer();
    upload.items.add(new File([points],'Carjackings.geojson',{type:'application/geo+json'}));
    q('#data-files').files=upload.files;
    q('#data-files').dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#join-source')?.value==='overlay'&&q('#join61-count:checked')&&q('#join61-variable:disabled'));
    if(q('#join-field').value!=='SC'||q('#join-predicate').value!=='contains')throw Error('Count defaults');
    await click('#join61-mixed');
    if(!q('#tools-preview:disabled')||q('#join61-variable').offsetHeight<95)throw Error('Empty join');
    await pick('#join61-variable','Beat');
    await click('#join61-add');
    if(!q('#join61-add:disabled'))throw Error('Duplicate');
    await click('#join61-remove-0');
    await click('#join61-add');
    await pick('#join61-operation','avg');await click('#join61-add');
    await click('#tools-preview');
    await wait(()=>q('[data-save-join=SJ_2]:checked')&&q('#tools-apply:enabled'));
    await click('[data-save-join=SJ_1]');await click('[data-save-join=SJ_2]');
    if(!q('#tools-apply:disabled'))throw Error('No fields');
    await click('[data-save-join=SJ_2]');
    q('.join61-save').scrollIntoView({block:'center'});
    return {label:q('#join61-count').parentElement.textContent,counts:{...q('#join61-review').dataset}};
  },points);
  if(ui.label!==(menu?'空间计数':'Spatial Count')||ui.counts.used!=='1409'||ui.counts.unmatched!=='2')throw Error(JSON.stringify(ui));
  if(capture)await capture('table');
  const join=params=>call('geoda_spatial_join',{epoch,table:'overlay',...params});
  for(const patch of [{table:'geoda'},{fields:['Beat']},{mode:'mixed',operations:['sum','sum'],fields:['Beat','Beat']},{targets:['TOT_POP']}]){
    let rejected=false;
    try{await join(patch)}catch{rejected=true}
    if(!rejected)throw Error('Accepted '+JSON.stringify(patch));
  }
  const counts=await join({});
  const first=counts.sample.map(r=>r.values[0]);
  if(counts.used!==1409||counts.unused!==3||counts.total!==77||first.join()!=='19,4,10,31,11,3,9,11,20,7')throw Error(JSON.stringify(counts));
  const all=await join({mode:'mixed',fields:Array(4).fill('Beat'),operations:['sum','avg','median','stddev']});
  const preview=await call('geoda_table_preview',{epoch});
  const expected=new Map(preview.rows.map(r=>[r.key,r.values]));
  for(const {key,values} of all.sample)if(values[0]!==expected.get(key)[0]||values[1]!==expected.get(key)[1])throw Error('Mixed');
  await drive('table',async()=>{
    document.querySelector('#tools-apply').click();
    for(let i=0;i<400;i++){
      if(document.querySelector('[data-column=SJ_2]')){
        if(document.querySelector('[data-column=SJ_1]'))throw Error('Skipped column written');
        return;
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('No field '+document.querySelector('.tool-error')?.textContent);
  },'save227');
  const state=await call('geoda_workspace_state',{});
  const rows=(await call('geoda_table_read',{epoch:state.epoch,fields:['SJ_2'],limit:100})).rows;
  if(rows.length!==77||rows.some(r=>expected.get(r.key)[1]!==r.values[0]))throw Error('Applied field');
  return {ui,first,matched:counts.used,rows:rows.length};
}
module.exports={spatialJoin};
