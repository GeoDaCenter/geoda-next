// GeoDa I §3.7, Figures 3.27–28. Match Chicago area counts in source order.
async function spatialJoin({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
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
    const batch=async columns=>{
      const el=q('#join61-variable');
      if(!el.multiple)throw Error('Multiple selection disabled');
      for(const opt of el.options)opt.selected=columns.includes(opt.value);
      el.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
    };
    const plan=()=>Array.from(document.querySelectorAll('.join61-item'),row=>
      [row.dataset.joinColumn,row.dataset.joinOperation,row.querySelector('input').value].join('/')).join(',');
    await batch(['Beat','District']);
    await click('#join61-add');
    const first=plan().split(',');
    if(first.length!==2||!first.includes('Beat/sum/SJ_1')||!first.includes('District/sum/SJ_2'))throw Error(plan());
    await batch(['District','Ward']);
    if(!q('#join61-add:disabled')||!q('#join61-hint').innerText.includes('District')||plan()!==first.join(','))throw Error('Partial duplicate');
    await pick('#join61-operation','avg');
    await click('#join61-add');
    if(!plan().endsWith('District/avg/SJ_3,Ward/avg/SJ_4'))throw Error('Second batch '+plan());
    for(let n=0;n<4;n++)await click('#join61-remove-0');
    await batch([]);
    if(!q('#join61-add:disabled')||!q('#tools-preview:disabled'))throw Error('Cleared selection');
    await pick('#join61-operation','sum');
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
