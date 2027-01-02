// Exercise the normal empty startup on each platform, without the preloaded demo.
async function grid(){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
    throw Error('Table timed out '+f+' '+q('[role=alert]')?.textContent+' '+q('.selection-menu')?.textContent+' '+document.activeElement?.className);
  };
  const header=()=>q('button[data-column="Shape_Area"]');
  await wait(()=>header()?.getClientRects().length);
  const popup=async(el,action)=>{
    el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:90,clientY:65}));
    await wait(()=>q('#selection-menu-'+action));
    const items=[...document.querySelectorAll('.selection-menu button')].map(b=>b.textContent);
    if(items.slice(0,2).join()!=='Aggregate,Merge'||!items.includes('Rename Variable "Shape_Area"'))throw Error('Wrong context '+items);
    q('#selection-menu-'+action).click();
  };
  await popup(header(),'rename');
  await wait(()=>q('#variable-name'));
  if(q('#variable-name').value!=='Shape_Area')throw Error('Wrong rename');
  q('#variable-cancel').click();
  const cell=()=>q('td[data-cell-index="'+header().closest('th').dataset.fieldIndex+'"]');
  await popup(cell(),'addVariable');
  await wait(()=>q('#variable-type'));
  if(q('#variable-type').value!=='number'||!q('#variable-apply').disabled)throw Error('New field defaults');
  const set=(el,value)=>{
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
  };
  set(q('#variable-type'),'integer');
  await wait(()=>q('#variable-digits')?.disabled);
  q('#variable-cancel').click();
  await popup(header(),'separators');
  await wait(()=>q('#separator-decimal'));
  set(q('#separator-decimal'),',');
  await wait(()=>q('#table-separators button[type=submit]').disabled);
  set(q('#separator-thousands'),'.');
  await wait(()=>q('#table-separators output')?.textContent==='1.234,56');
  const raw=cell().title;
  q('#table-separators button[type=submit]').click();
  await wait(()=>cell().textContent.includes(','));
  if(cell().title!==raw)throw Error('Formatting changed the raw cell');
  return raw;
}
async function controls({toolbar,information=toolbar,source=toolbar,table,call,info}){
  const wait=async(f,label)=>{
    for(let i=0;i<360;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error('Timeout '+label);
  };
  const empty=()=>toolbar(()=>document.querySelectorAll('[data-tool]:enabled').length===1&&
    document.querySelector('[data-tool=OPEN]:enabled')!==null);
  const state=()=>call('geoda_workspace_state',{});
  await wait(empty,'empty startup');
  if(!(await state()).samples.includes('Oaxaca'))throw Error('No samples');
  await toolbar(()=>document.querySelector('[data-tool=OPEN]').click());
  await wait(()=>source(()=>!!document.querySelector('[data-sample=Oaxaca]')),'Connect');
  await source(()=>document.querySelector('[data-sample=Oaxaca]').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')&&
    !!document.querySelector('[data-tool=OPEN]:disabled')),'active toolbar');
  if(!await toolbar(()=>document.querySelector('[data-tool=time]').disabled))throw Error('Time before grouping');
  const before=await state(),epoch=before.epoch;
  if(!epoch)throw Error('Expected active layer after opening, got '+JSON.stringify(before).slice(0,180));
  const data=await call('geoda_project_info',{epoch});
  if(data.records!==570||data.sourceEpsg!==4326||data.boundsWgs84.map(x=>x.toFixed(6)).join()!=='-98.552707,15.658063,-93.867427,18.669688')
    throw Error('Oaxaca differs '+JSON.stringify(data));
  await info();
  await wait(()=>information(()=>!!document.querySelector('#project-information dd')),'project information');
  const labels=await information(()=>{
    const el=document.querySelector('#project-information');
    const values=[...el.querySelectorAll('dd')].map(x=>x.textContent);
    el.querySelector('button').click();
    return values;
  });
  if(!labels.includes('570')||!labels.includes('EPSG:4326'))throw Error('Info '+labels);
  // Electron hosts Project Information and the toolbar in separate windows.
  await toolbar(()=>document.querySelector('[data-tool=TABLE]').click());
  const raw=await table(grid);
  const add=await call('geoda_table_add',{epoch,name:'AuditTemp',digits:2,initial:'1234.5'});
  if(add.index!==0||add.count!==data.fields+1)throw Error('Add variable order');
  const rename=await call('geoda_table_rename',{epoch:add.epoch,field:add.field,name:'AuditTotal'});
  const read=await call('geoda_table_read',{epoch:rename.epoch,fields:[rename.field],limit:1});
  if(read.rows[0].values[0]!==1234.5)throw Error('Rename changed values');
  await toolbar(()=>document.querySelector('[data-tool=CLOSE]').click());
  await wait(()=>toolbar(()=>!!document.querySelector('.close-workspace[open]')),'close prompt');
  await toolbar(()=>document.querySelector('.close-workspace [value=close]').click());
  await wait(empty,'empty after close');
  await wait(async()=>{try{return (await state()).empty}catch{return false}},'empty tools');
  const reopened=await call('geoda_open_sample',{name:'Ceara'});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'reopened');
  if(!reopened.epoch||reopened.epoch===epoch)throw Error('Reused epoch');
  let stale=false;
  try{await call('geoda_project_info',{epoch})}catch{stale=true}
  const final=await state();
  const revealed=await call('geoda_table_show',{epoch:reopened.epoch});
  if(!revealed.visible)throw Error('Table unavailable');
  if(!stale||final.rowCount!==184||final.selectedCount||final.columns.includes('AuditTotal'))throw Error('State leaked');
  return {labels,raw,fields:data.fields,reopened:final.rowCount,stale};
}
module.exports={controls};
